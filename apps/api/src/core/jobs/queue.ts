import { hostname } from 'node:os';
import type { FastifyBaseLogger } from 'fastify';
import type { Db } from '../db/pool.ts';
import { SYSTEM_SCOPE, withTransaction, type Tx } from '../db/tx.ts';

/**
 * Database-backed job queue (IMP-013). Jobs are rows in `job`; workers claim them with
 * FOR UPDATE SKIP LOCKED, so several API instances can run workers safely. Failed jobs retry with
 * exponential backoff until max_attempts, then become 'dead' (visible to ops).
 *
 * Handlers run outside any transaction and open their own (usually withTransaction(db, SYSTEM_SCOPE)
 * or a center scope). A handler must be idempotent: a crash after commit but before the job is marked
 * succeeded re-runs it.
 */

export interface JobRow {
  job_id: number;
  name: string;
  payload: Record<string, unknown>;
  center_id: string | null;
  attempts: number;
  max_attempts: number;
  run_at: Date;
  dedupe_key: string | null;
}

export interface JobContext {
  db: Db;
  log: FastifyBaseLogger;
  job: JobRow;
}

export type JobHandler = (ctx: JobContext) => Promise<unknown>;

export interface EnqueueOptions {
  name: string;
  payload?: Record<string, unknown>;
  centerId?: string | null;
  runAt?: Date;
  /** Unique forever (e.g. 'day-close:<center>:<date>'); a duplicate enqueue is a no-op. */
  dedupeKey?: string;
  maxAttempts?: number;
}

const STUCK_AFTER_MS = 15 * 60_000;

export async function enqueueJob(tx: Tx, opts: EnqueueOptions): Promise<number | null> {
  const { rows } = await tx.query<{ job_id: number }>(
    `INSERT INTO job (name, payload, center_id, run_at, dedupe_key, max_attempts)
     VALUES ($1, $2, $3, coalesce($4, now()), $5, $6)
     ON CONFLICT (dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING
     RETURNING job_id`,
    [
      opts.name,
      JSON.stringify(opts.payload ?? {}),
      opts.centerId ?? null,
      opts.runAt ?? null,
      opts.dedupeKey ?? null,
      opts.maxAttempts ?? 5,
    ],
  );
  return rows[0]?.job_id ?? null;
}

export class JobQueue {
  private readonly handlers = new Map<string, JobHandler>();
  private timer: NodeJS.Timeout | null = null;
  private running = 0;
  private stopping = false;
  private readonly workerId = `${hostname()}:${process.pid}`;

  private readonly db: Db;
  private readonly log: FastifyBaseLogger;

  constructor(db: Db, log: FastifyBaseLogger) {
    this.db = db;
    this.log = log;
  }

  register(name: string, handler: JobHandler): void {
    if (this.handlers.has(name)) throw new Error(`Job handler already registered: ${name}`);
    this.handlers.set(name, handler);
  }

  get registeredNames(): string[] {
    return [...this.handlers.keys()];
  }

  enqueue(opts: EnqueueOptions): Promise<number | null> {
    return withTransaction(this.db, SYSTEM_SCOPE, (tx) => enqueueJob(tx, opts));
  }

  start(opts: { pollMs?: number; concurrency?: number } = {}): void {
    if (this.timer) return;
    this.stopping = false;
    const pollMs = opts.pollMs ?? 2000;
    const concurrency = opts.concurrency ?? 2;
    const tick = async () => {
      if (this.stopping) return;
      try {
        if (this.running < concurrency) await this.runAvailable(concurrency - this.running);
      } catch (err) {
        this.log.error({ err: { message: (err as Error).message } }, 'job worker tick failed');
      } finally {
        if (!this.stopping) {
          this.timer = setTimeout(() => void tick(), pollMs);
          this.timer.unref();
        }
      }
    };
    this.timer = setTimeout(() => void tick(), 50);
    this.timer.unref();
  }

  async stop(): Promise<void> {
    this.stopping = true;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const deadline = Date.now() + 10_000;
    while (this.running > 0 && Date.now() < deadline) await new Promise((r) => setTimeout(r, 50));
  }

  /** Claim and run up to `max` due jobs; resolves when they finish. Used by the worker and by tests. */
  async runAvailable(max = 10): Promise<number> {
    const names = this.registeredNames;
    if (names.length === 0) return 0;
    await this.requeueStuck();
    const jobs = await withTransaction(this.db, SYSTEM_SCOPE, async (tx) => {
      const { rows } = await tx.query<JobRow>(
        `UPDATE job SET status = 'running', locked_by = $3, locked_at = now(), started_at = now(),
                        attempts = attempts + 1
          WHERE job_id IN (
            SELECT job_id FROM job
             WHERE status = 'queued' AND run_at <= now() AND name = ANY($1::text[])
             ORDER BY run_at, job_id
             LIMIT $2
             FOR UPDATE SKIP LOCKED)
          RETURNING job_id, name, payload, center_id, attempts, max_attempts, run_at, dedupe_key`,
        [names, max, this.workerId],
      );
      return rows;
    });
    await Promise.all(jobs.map((j) => this.execute(j)));
    return jobs.length;
  }

  private async execute(job: JobRow): Promise<void> {
    const handler = this.handlers.get(job.name);
    if (!handler) return;
    this.running++;
    const log = this.log.child({ job_id: job.job_id, job: job.name });
    try {
      const result = await handler({ db: this.db, log, job });
      await withTransaction(this.db, SYSTEM_SCOPE, (tx) =>
        tx.query(
          `UPDATE job SET status = 'succeeded', finished_at = now(), result = $2, last_error = NULL,
                          locked_by = NULL, locked_at = NULL
            WHERE job_id = $1`,
          [job.job_id, result === undefined ? null : JSON.stringify(result)],
        ),
      );
    } catch (err) {
      const message = (err as Error)?.message ?? String(err);
      const dead = job.attempts >= job.max_attempts;
      log.error({ err: { message }, attempts: job.attempts, dead }, 'job failed');
      await withTransaction(this.db, SYSTEM_SCOPE, (tx) =>
        tx.query(
          `UPDATE job SET status = $2, last_error = left($3, 2000), locked_by = NULL, locked_at = NULL,
                          finished_at = CASE WHEN $2 = 'dead' THEN now() ELSE NULL END,
                          run_at = CASE WHEN $2 = 'dead' THEN run_at
                                        ELSE now() + make_interval(secs => least(3600, 30 * power(2, $4 - 1))) END
            WHERE job_id = $1`,
          [job.job_id, dead ? 'dead' : 'queued', message, job.attempts],
        ),
      ).catch(() => undefined);
    } finally {
      this.running--;
    }
  }

  /** Jobs left 'running' by a crashed worker are re-queued after 15 minutes. */
  private async requeueStuck(): Promise<void> {
    await withTransaction(this.db, SYSTEM_SCOPE, (tx) =>
      tx.query(
        `UPDATE job SET status = 'queued', locked_by = NULL, locked_at = NULL,
                        last_error = 'worker lost (requeued)'
          WHERE status = 'running' AND locked_at < now() - make_interval(secs => $1)`,
        [STUCK_AFTER_MS / 1000],
      ),
    );
  }
}
