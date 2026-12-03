/**
 * Schema backward-compatibility rules for expand-then-contract migrations (OPS-003, DOC-022, TRD §16).
 * A schema change is "expand" when the previous release's SQL keeps working against the new schema:
 * nothing it reads or writes disappears or changes type, and nothing it inserts starts failing.
 */

/** One column of a table or view in the public schema (information_schema.columns). */
export interface ColumnInfo {
  table: string;
  tableType: string;
  column: string;
  /** information_schema udt_name (e.g. text, uuid, timestamptz, int4, _text). */
  type: string;
  nullable: boolean;
  /** Has a default, is an identity column or is generated (INSERTs may omit it). */
  hasDefault: boolean;
}

/** A migration that deliberately contracts the schema says so on a line of its own. */
export const CONTRACT_DIRECTIVE = /^--\s*migrate:contract\s+\S/m;

/** Breaking differences between the schema the previous release ran on and the new one. */
export function compareSchemas(prev: readonly ColumnInfo[], next: readonly ColumnInfo[]): string[] {
  const key = (c: ColumnInfo) => `${c.table}.${c.column}`;
  const nextCols = new Map(next.map((c) => [key(c), c]));
  const prevCols = new Map(prev.map((c) => [key(c), c]));
  const prevTables = new Map(prev.map((c) => [c.table, c.tableType]));
  const nextTables = new Set(next.map((c) => c.table));
  const problems: string[] = [];
  for (const [table, type] of prevTables) {
    if (!nextTables.has(table)) {
      problems.push(`${type === 'VIEW' ? 'view' : 'table'} ${table} was dropped or renamed`);
    }
  }
  for (const p of prev) {
    if (!nextTables.has(p.table)) continue;
    const n = nextCols.get(key(p));
    if (!n) {
      problems.push(`column ${key(p)} was dropped or renamed`);
      continue;
    }
    if (n.type !== p.type) problems.push(`column ${key(p)} changed type ${p.type} -> ${n.type}`);
    if (p.nullable && !n.nullable && p.tableType === 'BASE TABLE') {
      problems.push(`column ${key(p)} was made NOT NULL`);
    }
  }
  for (const n of next) {
    if (!prevTables.has(n.table) || prevCols.has(key(n))) continue;
    if (n.tableType === 'BASE TABLE' && !n.nullable && !n.hasDefault) {
      problems.push(
        `column ${key(n)} was added NOT NULL without a default (previous release inserts fail)`,
      );
    }
  }
  return problems;
}
