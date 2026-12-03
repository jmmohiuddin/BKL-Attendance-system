import pg from 'pg';

const { Pool, types } = pg;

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
}

/**
 * Connection pool that guarantees every connection runs as the least-privilege application role
 * before any query is issued (IMP-008: the API connects as non-owner role bkl_app).
 */
export class Db {
  readonly pool: pg.Pool;
  readonly appRole: string | null;
  private readonly prepared = new WeakSet<pg.PoolClient>();

  constructor(opts: DbOptions) {
    this.appRole = opts.appRole;
    this.pool = new Pool({
      connectionString: opts.connectionString,
      max: opts.max ?? 20,
      application_name: opts.applicationName ?? 'bkl-api',
      statement_timeout: opts.statementTimeoutMs ?? 30_000,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
    });
    // Idle client errors (e.g. server restart) must not crash the process.
    this.pool.on('error', () => undefined);
  }

  async connect(): Promise<pg.PoolClient> {
    const client = await this.pool.connect();
    if (!this.prepared.has(client)) {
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
