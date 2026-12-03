import type { Db, PoolClient, QueryResult, QueryResultRow } from './pool.ts';

/**
 * Transaction context (IMP-008, IMP-010). Every business transaction declares the centers it may
 * see; the values are applied with SET LOCAL so PostgreSQL row-level security enforces the same
 * scope as the application (defence in depth).
 */
export interface TxScope {
  /** Every center visible (HQ-wide principal or system job). */
  allCenters: boolean;
  /** Explicit center ids (ignored when allCenters). */
  centerIds: readonly string[];
  /** Audit/diagnostic actor label, e.g. 'user:<uuid>', 'device:<uuid>', 'system:day-close'. */
  actor: string;
  requestId?: string | undefined;
}

export interface Tx {
  readonly scope: TxScope;
  query<R extends QueryResultRow = QueryResultRow>(
    text: string,
    params?: readonly unknown[],
  ): Promise<QueryResult<R>>;
  /** Run after a successful COMMIT (e.g. in-process notifications). Errors are swallowed. */
  onCommit(fn: () => void | Promise<void>): void;
}

export const SYSTEM_SCOPE: TxScope = Object.freeze({
  allCenters: true,
  centerIds: [],
  actor: 'system',
});

export function scopeFor(centerIds: readonly string[], actor: string, requestId?: string): TxScope {
  return { allCenters: false, centerIds, actor, requestId };
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const RETRYABLE = new Set(['40001', '40P01']); // serialization_failure, deadlock_detected

export interface TransactionOptions {
  isolation?: 'read committed' | 'repeatable read' | 'serializable';
  readOnly?: boolean;
  /** Retries on serialization failure / deadlock (the whole callback is re-run). Default 2. */
  retries?: number;
}

class TxImpl implements Tx {
  readonly commitHooks: Array<() => void | Promise<void>> = [];
  readonly client: PoolClient;
  readonly scope: TxScope;
  constructor(client: PoolClient, scope: TxScope) {
    this.client = client;
    this.scope = scope;
  }
  query<R extends QueryResultRow = QueryResultRow>(
    text: string,
    params: readonly unknown[] = [],
  ): Promise<QueryResult<R>> {
    return this.client.query<R>(text, params as unknown[]);
  }
  onCommit(fn: () => void | Promise<void>): void {
    this.commitHooks.push(fn);
  }
}

async function applyScope(client: PoolClient, scope: TxScope): Promise<void> {
  for (const id of scope.centerIds) {
    if (!UUID_RE.test(id)) throw new Error('Invalid center id in transaction scope');
  }
  await client.query(
    `SELECT set_config('app.all_centers', $1, true),
            set_config('app.center_ids', $2, true),
            set_config('app.actor', $3, true),
            set_config('app.request_id', $4, true)`,
    [
      scope.allCenters ? 'on' : 'off',
      scope.allCenters ? '' : scope.centerIds.join(','),
      scope.actor.slice(0, 120),
      (scope.requestId ?? '').slice(0, 64),
    ],
  );
}

/**
 * Run `fn` in one database transaction with the given center scope. Commits on success, rolls back on
 * any error. Serialization failures and deadlocks are retried (the callback must not have external
 * side effects before commit; use tx.onCommit for those).
 */
export async function withTransaction<T>(
  db: Db,
  scope: TxScope,
  fn: (tx: Tx) => Promise<T>,
  opts: TransactionOptions = {},
): Promise<T> {
  const maxRetries = opts.retries ?? 2;
  for (let attempt = 0; ; attempt++) {
    const client = await db.connect();
    const tx = new TxImpl(client, scope);
    let released = false;
    try {
      const mode = [
        opts.isolation ? `ISOLATION LEVEL ${opts.isolation.toUpperCase()}` : '',
        opts.readOnly ? 'READ ONLY' : '',
      ]
        .filter(Boolean)
        .join(' ');
      await client.query(`BEGIN ${mode}`.trim());
      await applyScope(client, scope);
      const result = await fn(tx);
      await client.query('COMMIT');
      client.release();
      released = true;
      for (const hook of tx.commitHooks) {
        try {
          await hook();
        } catch {
          // post-commit hooks are best effort by design
        }
      }
      return result;
    } catch (err) {
      let broken = false;
      if (!released) {
        try {
          await client.query('ROLLBACK');
        } catch {
          broken = true; // connection is unusable; destroy it instead of returning it to the pool
        }
        client.release(broken ? true : undefined);
        released = true;
      }
      const code = (err as { code?: unknown }).code;
      if (typeof code === 'string' && RETRYABLE.has(code) && attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 10 * (attempt + 1) + Math.random() * 20));
        continue;
      }
      throw err;
    }
  }
}

/** Read-only convenience wrapper. */
export function withReadTransaction<T>(
  db: Db,
  scope: TxScope,
  fn: (tx: Tx) => Promise<T>,
): Promise<T> {
  return withTransaction(db, scope, fn, { readOnly: true });
}
