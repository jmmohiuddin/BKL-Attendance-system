import type { FastifyBaseLogger } from 'fastify';
import type { Db } from '../db/pool.ts';
import { SYSTEM_SCOPE, withTransaction } from '../db/tx.ts';
import { localDate, zonedLocalToInstant } from '../time/index.ts';
import { enqueueJob } from './queue.ts';

/**
 * In-process scheduler (IMP-013). It only ENQUEUES jobs with deterministic dedupe keys, so any number
 * of API instances can run it; the job queue executes each occurrence once.
 *
 *  - interval schedules: one job per time bucket ('<name>:<bucket>').
 *  - daily-local schedules per active center: one job per center and local date once the center's
 *    local time reaches `localTime` (e.g. day close at day_close_local, Asia/Dhaka). If the process was
 *    down at that moment the job is enqueued on the next tick of the same local day.
 */

export interface IntervalSchedule {
  kind: 'interval';
  name: string;
  jobName: string;
  everySeconds: number;
  payload?: Record<string, unknown>;
}

export interface DailyPerCenterSchedule {
  kind: 'daily_per_center';
  name: string;
  jobName: string;
  /** Local HH:MM for a center (e.g. read from the center's day_close_local setting). */
  localTime: (centerId: string) => Promise<string>;
  payload?: (centerId: string, localDate: string) => Record<string, unknown>;
}

export interface DailyGlobalSchedule {
  kind: 'daily_global';
  name: string;
  jobName: string;
  localTime: string;
  timeZone: string;
  payload?: (localDate: string) => Record<string, unknown>;
}

export type Schedule = IntervalSchedule | DailyPerCenterSchedule | DailyGlobalSchedule;

export class Scheduler {
  private readonly schedules = new Map<string, Schedule>();
  private timer: NodeJS.Timeout | null = null;

  private readonly db: Db;
  private readonly log: FastifyBaseLogger;

  constructor(db: Db, log: FastifyBaseLogger) {
    this.db = db;
    this.log = log;
  }

  add(schedule: Schedule): void {
    if (this.schedules.has(schedule.name))
      throw new Error(`Schedule already registered: ${schedule.name}`);
    this.schedules.set(schedule.name, schedule);
  }

  get names(): string[] {
    return [...this.schedules.keys()];
  }

  start(tickMs = 30_000): void {
    if (this.timer) return;
    const run = () => {
      void this.tick().catch((err: unknown) =>
        this.log.error({ err: { message: (err as Error).message } }, 'scheduler tick failed'),
      );
    };
    run();
    this.timer = setInterval(run, tickMs);
    this.timer.unref();
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  /** Evaluate every schedule at `now` and enqueue due occurrences. Returns the number enqueued. */
  async tick(now: Date = new Date()): Promise<number> {
    let enqueued = 0;
    for (const s of this.schedules.values()) {
      try {
        enqueued += await this.evaluate(s, now);
      } catch (err) {
        this.log.error(
          { err: { message: (err as Error).message }, schedule: s.name },
          'schedule failed',
        );
      }
    }
    return enqueued;
  }

  private async evaluate(s: Schedule, now: Date): Promise<number> {
    if (s.kind === 'interval') {
      const bucket = Math.floor(now.getTime() / 1000 / s.everySeconds);
      const id = await withTransaction(this.db, SYSTEM_SCOPE, (tx) =>
        enqueueJob(tx, {
          name: s.jobName,
          payload: { ...(s.payload ?? {}), bucket },
          dedupeKey: `${s.name}:${bucket}`,
        }),
      );
      return id === null ? 0 : 1;
    }
    if (s.kind === 'daily_global') {
      const date = localDate(now, s.timeZone);
      if (now < zonedLocalToInstant(date, s.localTime, s.timeZone)) return 0;
      const id = await withTransaction(this.db, SYSTEM_SCOPE, (tx) =>
        enqueueJob(tx, {
          name: s.jobName,
          payload: { ...(s.payload?.(date) ?? {}), local_date: date },
          dedupeKey: `${s.name}:${date}`,
        }),
      );
      return id === null ? 0 : 1;
    }
    const centers = await withTransaction(
      this.db,
      SYSTEM_SCOPE,
      async (tx) =>
        (
          await tx.query<{ center_id: string; time_zone: string }>(
            `SELECT center_id, time_zone FROM center WHERE status = 'active' ORDER BY center_id`,
          )
        ).rows,
      { readOnly: true },
    );
    let n = 0;
    for (const c of centers) {
      const time = await s.localTime(c.center_id);
      const date = localDate(now, c.time_zone);
      if (now < zonedLocalToInstant(date, time, c.time_zone)) continue;
      const id = await withTransaction(this.db, SYSTEM_SCOPE, (tx) =>
        enqueueJob(tx, {
          name: s.jobName,
          centerId: c.center_id,
          payload: {
            ...(s.payload?.(c.center_id, date) ?? {}),
            center_id: c.center_id,
            local_date: date,
          },
          dedupeKey: `${s.name}:${c.center_id}:${date}`,
        }),
      );
      if (id !== null) n++;
    }
    return n;
  }
}
