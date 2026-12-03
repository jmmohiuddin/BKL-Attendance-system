import type { QueryResult, QueryResultRow } from '../../../apps/api/src/core/db/pool.ts';

/** Anything that can run a query: the API's `Db` pool or a `Tx` of `withTransaction`. */
export interface Queryable {
  query<R extends QueryResultRow = QueryResultRow>(
    text: string,
    params?: readonly unknown[],
  ): Promise<QueryResult<R>>;
}

/**
 * Column of a bulk insert. `type` is the PostgreSQL element type the values are sent as (one array
 * parameter per column, expanded with unnest). Array-valued columns (text[], uuid[]) cannot be sent
 * as ragged 2-D arrays, so they are sent as a comma-joined `text` and converted by `expr`
 * (see `csvArray`).
 */
export interface BulkColumn {
  name: string;
  type: string;
  /** SQL expression over `u.<name>`; defaults to the column itself. */
  expr?: string;
}

const IDENT = /^[a-z_][a-z0-9_]*$/;

/** `text` column holding "a,b,c" converted to `<elem>[]` ('' = empty array). */
export function csvArray(name: string, elemType: 'text' | 'uuid'): BulkColumn {
  return {
    name,
    type: 'text',
    expr: `CASE WHEN u.${name} = '' THEN '{}'::${elemType}[] ELSE string_to_array(u.${name}, ',')::${elemType}[] END`,
  };
}

/**
 * Multi-row insert through `INSERT … SELECT … FROM unnest($1::t1[], $2::t2[], …)`: one round trip per
 * chunk, parameters typed, no SQL built from values. Returns the number of rows inserted.
 */
export async function bulkInsert(
  db: Queryable,
  table: string,
  columns: readonly BulkColumn[],
  rows: ReadonlyArray<readonly unknown[]>,
  chunkSize = 5000,
): Promise<number> {
  if (!IDENT.test(table)) throw new Error(`invalid table name ${table}`);
  for (const c of columns) {
    if (!IDENT.test(c.name)) throw new Error(`invalid column name ${c.name}`);
    if (!/^[a-z_][a-z0-9_ ]*$/.test(c.type)) throw new Error(`invalid column type ${c.type}`);
  }
  const names = columns.map((c) => c.name).join(', ');
  const unnest = columns.map((c, i) => `$${i + 1}::${c.type}[]`).join(', ');
  const select = columns.map((c) => c.expr ?? `u.${c.name}`).join(', ');
  const sql = `INSERT INTO ${table} (${names}) SELECT ${select} FROM unnest(${unnest}) AS u(${names})`;
  let inserted = 0;
  for (let start = 0; start < rows.length; start += chunkSize) {
    const chunk = rows.slice(start, start + chunkSize);
    const params = columns.map((_, i) => chunk.map((r) => r[i] ?? null));
    const res = await db.query(sql, params);
    inserted += res.rowCount ?? 0;
  }
  return inserted;
}
