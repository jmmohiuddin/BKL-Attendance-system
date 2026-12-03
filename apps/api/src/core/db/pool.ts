import { AsyncLocalStorage } from 'node:async_hooks';
import pg from 'pg';

const { Pool, types } = pg;

/** Default wait for a pooled connection (writes, scans, sync, jobs): DATABASE_POOL_ACQUIRE_TIMEOUT_MS. */
export const DEFAULT_ACQUIRE_TIMEOUT_MS = 10_000;

/**
 * Raised when no pooled connection became free (or could be opened) within the acquire budget. The
 * error handler answers it with 503 service-unavailable and Retry-After (API-002, DOC-039 §8).
 */
export class PoolAcquireTimeoutError extends Error {
  override readonly name = 'PoolAcquireTimeoutError';
  readonly code = 'BKL_POOL_ACQUIRE_TIMEOUT';
  readonly timeoutMs: number;
  /**
   * What the request was waiting for when the budget ran out: `free_connection` = every pooled
   * connection was in use (overload, answered `database_busy`); `new_connection` = the pool had
   * room but opening a connection did not finish (database unreachable or black-holed, answered
   * `database_unavailable`).
   */
  readonly waitingFor: 'free_connection' | 'new_connection';
  constructor(
    timeoutMs: number,
    waitingFor: 'free_connection' | 'new_connection' = 'free_connection',
  ) {
    super(`timeout exceeded when trying to connect (acquire budget ${timeoutMs} ms)`);
    this.timeoutMs = timeoutMs;
    this.waitingFor = waitingFor;
  }
}

/**
 * Per-request acquire budget (R-2). The HTTP layer sets it for the whole request
 * (`registerAcquireBudget`); code outside a request (jobs, CLIs) uses the pool default.
 */
const acquireBudget = new AsyncLocalStorage<{ timeoutMs: number }>();

/** Run `fn` with a connection-acquire budget for every Db.connect() inside it. */
export function runWithAcquireTimeout<T>(timeoutMs: number, fn: () => T): T {
  return acquireBudget.run({ timeoutMs }, fn);
}

/** The acquire budget in force for the current async context, if any. */
export function currentAcquireTimeout(): number | undefined {
  return acquireBudget.getStore()?.timeoutMs;
}

// Type parsing: int8 -> number (counts, sequences, identity ids stay far below 2^53);
// numeric -> number; date -> 'YYYY-MM-DD' string (never a local-midnight Date, IMP-015).
types.setTypeParser(types.builtins.INT8, (v) => Number(v));
types.setTypeParser(types.builtins.NUMERIC, (v) => Number(v));
types.setTypeParser(types.builtins.DATE, (v) => v);

export type PoolClient = pg.PoolClient;
export type QueryResultRow = pg.QueryResultRow;
export type QueryResult<R extends QueryResultRow = QueryResultRow> = pg.QueryResult<R>;

export interface DbOptions {
  connectionString: string;
  /** Role assumed on every new connection (SET ROLE), e.g. 'bkl_app'; null keeps the login role. */
  appRole: string | null;
  max?: number;
  applicationName?: string;
  statementTimeoutMs?: number;
  /**
   * Longest wait for a pooled connection, including opening a new one (default 10 s). Requests may
   * use a shorter budget (runWithAcquireTimeout); never a longer one.
   */
  acquireTimeoutMs?: number;
}

/**
 * Connection pool that guarantees every connection runs as the least-privilege application role
 * before any query is issued (IMP-008: the API connects as non-owner role bkl_app).
 */
export class Db {
  readonly pool: pg.Pool;
  readonly appRole: string | null;
  readonly acquireTimeoutMs: number;
  private readonly prepared = new WeakSet<pg.PoolClient>();

  constructor(opts: DbOptions) {
    this.appRole = opts.appRole;
    this.acquireTimeoutMs = opts.acquireTimeoutMs ?? DEFAULT_ACQUIRE_TIMEOUT_MS;
    this.pool = new Pool({
      connectionString: opts.connectionString,
      max: opts.max ?? 20,
      application_name: opts.applicationName ?? 'bkl-api',
      statement_timeout: opts.statementTimeoutMs ?? 30_000,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: this.acquireTimeoutMs,
    });
    // Idle client errors (e.g. server restart) must not crash the process.
    this.pool.on('error', () => undefined);
  }

  /**
   * Check out a connection. The wait is bounded by `timeoutMs`, else the budget of the current request
   * (runWithAcquireTimeout), else the pool's acquire timeout. A connection that arrives after the
   * budget ran out is returned to the pool at once.
   */
  async connect(timeoutMs?: number): Promise<pg.PoolClient> {
    const client = await this.acquire(
      timeoutMs ?? currentAcquireTimeout() ?? this.acquireTimeoutMs,
    );
    if (!this.prepared.has(client)) {
      // A connection lost while checked out (server restart, pg_terminate_backend, network cut)
      // is emitted as an 'error' event on the client after the running query has failed. Without a
      // listener that event is an uncaught exception that would stop the whole API (R-1). The
      // failing query already rejects; the transaction releases the broken client for destruction.
      client.on('error', () => undefined);
      try {
        if (this.appRole) {
          await client.query(`SET ROLE ${quoteIdent(this.appRole)}`);
        }
        await client.query(`SET TIME ZONE 'UTC'`);
        this.prepared.add(client);
      } catch (err) {
        client.release(err instanceof Error ? err : true);
        throw err;
      }
    }
    return client;
  }

  private acquire(timeoutMs: number): Promise<pg.PoolClient> {
    const pending = this.pool.connect().catch((err: unknown) => {
      // pg-pool's own wait limit (connectionTimeoutMillis) uses a plain Error; give it a typed one.
      if (err instanceof Error && /timeout exceeded when trying to connect/i.test(err.message)) {
        throw new PoolAcquireTimeoutError(this.acquireTimeoutMs);
      }
      throw err;
    });
    if (timeoutMs >= this.acquireTimeoutMs) return pending;
    return new Promise<pg.PoolClient>((resolve, reject) => {
      let expired = false;
      const timer = setTimeout(
        () => {
          expired = true;
          // pg-pool queues a request only while every connection is in use; a request that is not
          // queued any more (waitingCount 0) is waiting for a new connection to open.
          const waitingFor = this.pool.waitingCount > 0 ? 'free_connection' : 'new_connection';
          reject(new PoolAcquireTimeoutError(timeoutMs, waitingFor));
        },
        Math.max(1, timeoutMs),
      );
      pending.then(
        (client) => {
          if (expired) client.release();
          else {
            clearTimeout(timer);
            resolve(client);
          }
        },
        (err: unknown) => {
          if (expired) return; // already answered with the timeout
          clearTimeout(timer);
          reject(err instanceof Error ? err : new Error(String(err)));
        },
      );
    });
  }

  /** One-off query outside a transaction (no center scope: RLS-protected tables return nothing). */
  async query<R extends QueryResultRow = QueryResultRow>(
    text: string,
    params: readonly unknown[] = [],
  ): Promise<QueryResult<R>> {
    const client = await this.connect();
    try {
      return await client.query<R>(text, params as unknown[]);
    } finally {
      client.release();
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}

export function quoteIdent(name: string): string {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) throw new Error(`Invalid SQL identifier: ${name}`);
  return `"${name}"`;
}
