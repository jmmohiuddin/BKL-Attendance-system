import { randomBytes } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  loadMigrationFiles,
  migrate,
  schemaStatus,
  type MigrationFile,
} from '../../../apps/api/src/core/db/migrate.ts';
import { Db, quoteIdent } from '../../../apps/api/src/core/db/pool.ts';
import {
  testServerUrl,
  urlForDatabase,
  WORKER_PREFIX,
  withAdminClient,
} from '../../../apps/api/src/core/testing/index.ts';
import { compareSchemas, CONTRACT_DIRECTIVE, type ColumnInfo } from './schema-compat.ts';

/**
 * TC-OPS-003 OPS-003 (DOC-022, DOC-048): expand-then-contract. Every migration after the foundation
 * release (0001-0006) is applied one file at a time to a blank database; after each file the schema
 * must still serve the previous artifact: no table or column dropped or renamed, no column type
 * changed, no nullable column made NOT NULL, and no NOT NULL column without a default added to an
 * existing table (the previous release's INSERTs would fail). A deliberate contract step must say so
 * with a `-- migrate:contract <reason>` line, and must ship at least one release after its expand.
 */

const BASELINE_VERSION = '0006';
let dbName: string;
let dbUrl: string;
let files: MigrationFile[];
const snapshots: Array<{ file: string; contract: boolean; columns: ColumnInfo[] }> = [];

async function snapshot(url: string): Promise<ColumnInfo[]> {
  const client = new Db({ connectionString: url, appRole: null, max: 1 });
  try {
    const { rows } = await client.query<ColumnInfo>(
      `SELECT c.table_name AS "table", t.table_type AS "tableType", c.column_name AS "column",
              c.udt_name AS "type", c.is_nullable = 'YES' AS nullable,
              (c.column_default IS NOT NULL OR c.is_identity = 'YES' OR c.is_generated = 'ALWAYS')
                AS "hasDefault"
         FROM information_schema.columns c
         JOIN information_schema.tables t USING (table_schema, table_name)
        WHERE c.table_schema = 'public' AND c.table_name <> 'schema_migration'
        ORDER BY 1, 3`,
    );
    return rows;
  } finally {
    await client.close();
  }
}

beforeAll(async () => {
  files = await loadMigrationFiles();
  dbName = `${WORKER_PREFIX}${process.pid}_mig_${randomBytes(4).toString('hex')}`;
  dbUrl = urlForDatabase(testServerUrl(), dbName);
  await withAdminClient((c) => c.query(`CREATE DATABASE ${quoteIdent(dbName)} TEMPLATE template0`));
  const dir = await mkdtemp(join(tmpdir(), 'bkl-migrations-'));
  try {
    for (const f of files) {
      // The runner applies only the files present: add one file at a time.
      await writeFile(join(dir, f.file), f.sql);
      await migrate({ connectionString: dbUrl, dir });
      if (f.version >= BASELINE_VERSION) {
        snapshots.push({
          file: f.file,
          contract: CONTRACT_DIRECTIVE.test(f.sql),
          columns: await snapshot(dbUrl),
        });
      }
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}, 300_000);

afterAll(async () => {
  if (dbName) {
    await withAdminClient((c) =>
      c.query(`DROP DATABASE IF EXISTS ${quoteIdent(dbName)} WITH (FORCE)`),
    );
  }
});

describe('TC-OPS-003 OPS-003 expand-then-contract migrations', () => {
  it('TC-OPS-003 OPS-003 every migration after the foundation keeps the previous schema usable', () => {
    expect(snapshots.length).toBeGreaterThan(1);
    const problems: string[] = [];
    for (let i = 1; i < snapshots.length; i++) {
      const prev = snapshots[i - 1]!;
      const next = snapshots[i]!;
      if (next.contract) continue;
      for (const p of compareSchemas(prev.columns, next.columns))
        problems.push(`${next.file}: ${p}`);
    }
    expect(problems).toEqual([]);
  });

  it('TC-OPS-003 OPS-003 the compatibility check catches every breaking change kind', () => {
    const col = (over: Partial<ColumnInfo> = {}): ColumnInfo => ({
      table: 'student',
      tableType: 'BASE TABLE',
      column: 'full_name',
      type: 'text',
      nullable: true,
      hasDefault: false,
      ...over,
    });
    const before = [col(), col({ column: 'status', nullable: false, hasDefault: true })];
    expect(compareSchemas(before, before)).toEqual([]);
    // Expand: new table, new nullable column, new NOT NULL column with default, relaxed NOT NULL.
    expect(
      compareSchemas(before, [
        col(),
        col({ column: 'status', nullable: true, hasDefault: true }),
        col({ column: 'note' }),
        col({ column: 'flag', nullable: false, hasDefault: true }),
        col({ table: 'new_table', column: 'id', nullable: false }),
      ]),
    ).toEqual([]);
    expect(compareSchemas(before, [col()])).toEqual([
      'column student.status was dropped or renamed',
    ]);
    expect(compareSchemas(before, [col({ type: 'varchar' }), before[1]!])).toEqual([
      'column student.full_name changed type text -> varchar',
    ]);
    expect(compareSchemas(before, [col({ nullable: false }), before[1]!])).toEqual([
      'column student.full_name was made NOT NULL',
    ]);
    expect(compareSchemas(before, [...before, col({ column: 'code', nullable: false })])).toEqual([
      'column student.code was added NOT NULL without a default (previous release inserts fail)',
    ]);
    expect(compareSchemas(before, [])).toEqual(['table student was dropped or renamed']);
  });

  it('TC-OPS-003 OPS-003 an applied migration that was edited stops the runner (never edit applied files)', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'bkl-migrations-'));
    try {
      for (const f of files) await writeFile(join(dir, f.file), f.sql);
      const last = files[files.length - 1]!;
      await writeFile(join(dir, last.file), `${last.sql}\n-- edited after it was applied\n`);
      await expect(migrate({ connectionString: dbUrl, dir })).rejects.toThrow(last.version);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('TC-OPS-003 OPS-003 the previous artifact is deployable against the new schema (rollback RB-04)', async () => {
    // The previous build ships every file except the newest; the database already has the newest.
    const dir = await mkdtemp(join(tmpdir(), 'bkl-migrations-'));
    const client = new Db({ connectionString: dbUrl, appRole: null, max: 1 });
    try {
      const previous = files.slice(0, -1);
      const newest = files[files.length - 1]!;
      for (const f of previous) await writeFile(join(dir, f.file), f.sql);
      const status = await schemaStatus((sql) => client.query(sql), dir);
      expect(status).toMatchObject({
        current: true,
        problem: null,
        pending: [],
        ahead: [`${newest.version}_${newest.name}`],
      });
      // Its migrate step (if run) applies nothing and does not fail.
      expect(await migrate({ connectionString: dbUrl, dir })).toMatchObject({ applied: [] });

      // An unknown version INSIDE the build's range is not a later release: still refused.
      const middle = previous[Math.floor(previous.length / 2)]!;
      await rm(join(dir, middle.file));
      const gap = await schemaStatus((sql) => client.query(sql), dir);
      expect(gap.current).toBe(false);
      expect(gap.problem).toContain(middle.version);
    } finally {
      await client.close();
      await rm(dir, { recursive: true, force: true });
    }
  });
});
