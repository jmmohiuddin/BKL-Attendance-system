import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { quoteIdent } from './pool.ts';

/**
 * Forward-only SQL migration runner (IMP-003, DOC-013 §20, TRD §16).
 *  - Files: apps/api/migrations/NNNN_name.sql, applied in version order.
 *  - Each file runs in its own transaction (unless its first line is `-- migrate:no-transaction`).
 *  - schema_migration records version, name and SHA-256 checksum; an applied file whose content
 *    changed, or an applied version missing on disk, stops the runner (never edit applied files).
 *  - A session advisory lock prevents concurrent runners.
 */

export const MIGRATIONS_DIR = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../../migrations',
);
const LOCK_KEY = 7_420_042_017; // arbitrary constant for pg_advisory_lock
const FILE_RE = /^(\d{4})_([a-z0-9_]+)\.sql$/;

export interface MigrationFile {
  version: string;
  name: string;
  file: string;
  sql: string;
  checksum: string;
  transactional: boolean;
}

export interface AppliedMigration {
  version: string;
  name: string;
  checksum: string;
  applied_at: Date;
}

export class MigrationError extends Error {
  override readonly name = 'MigrationError';
}

export async function loadMigrationFiles(dir: string = MIGRATIONS_DIR): Promise<MigrationFile[]> {
  const entries = (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort();
  const out: MigrationFile[] = [];
  const seen = new Set<string>();
  for (const file of entries) {
    const m = FILE_RE.exec(file);
    if (!m) throw new MigrationError(`Migration file name must match NNNN_name.sql: ${file}`);
    const version = m[1]!;
    if (seen.has(version)) throw new MigrationError(`Duplicate migration version ${version}`);
    seen.add(version);
    const raw = await readFile(join(dir, file), 'utf8');
    const sql = raw.replace(/\r\n/g, '\n');
    out.push({
      version,
      name: m[2]!,
      file,
      sql,
      checksum: createHash('sha256').update(sql).digest('hex'),
      transactional: !/^--\s*migrate:no-transaction\b/.test(sql),
    });
  }
  return out;
}

/** Combined checksum of all migration files (used to key test template databases). */
export function migrationsFingerprint(files: readonly MigrationFile[]): string {
  const h = createHash('sha256');
  for (const f of files) h.update(`${f.version}:${f.checksum}\n`);
  return h.digest('hex');
}

const CREATE_TABLE = `
CREATE TABLE IF NOT EXISTS schema_migration (
  version      text PRIMARY KEY,
  name         text NOT NULL,
  checksum     text NOT NULL,
  applied_at   timestamptz NOT NULL DEFAULT now(),
  execution_ms integer NOT NULL
)`;

export interface MigrateOptions {
  connectionString: string;
  dir?: string;
  /** Login user to grant membership of bkl_app after migrating (DATABASE_APP_LOGIN_USER). */
  appLoginUser?: string | undefined;
  log?: (msg: string) => void;
}

export interface MigrateResult {
  applied: string[];
  skipped: string[];
}

export async function migrate(opts: MigrateOptions): Promise<MigrateResult> {
  const log = opts.log ?? (() => undefined);
  const files = await loadMigrationFiles(opts.dir);
  const client = new pg.Client({
    connectionString: opts.connectionString,
    application_name: 'bkl-migrate',
  });
  await client.connect();
  const applied: string[] = [];
  const skipped: string[] = [];
  try {
    await client.query('SELECT pg_advisory_lock($1)', [LOCK_KEY]);
    await client.query(CREATE_TABLE);
    const { rows } = await client.query<AppliedMigration>(
      'SELECT version, name, checksum, applied_at FROM schema_migration ORDER BY version',
    );
    verifyApplied(rows, files);
    const done = new Set(rows.map((r) => r.version));
    for (const f of files) {
      if (done.has(f.version)) {
        skipped.push(f.file);
        continue;
      }
      const started = Date.now();
      if (f.transactional) {
        await client.query('BEGIN');
        try {
          await client.query(f.sql);
          await client.query(
            'INSERT INTO schema_migration (version, name, checksum, execution_ms) VALUES ($1, $2, $3, $4)',
            [f.version, f.name, f.checksum, Date.now() - started],
          );
          await client.query('COMMIT');
        } catch (err) {
          await client.query('ROLLBACK');
          throw new MigrationError(`Migration ${f.file} failed: ${(err as Error).message}`);
        }
      } else {
        try {
          await client.query(f.sql);
        } catch (err) {
          throw new MigrationError(
            `Migration ${f.file} (no-transaction) failed: ${(err as Error).message}`,
          );
        }
        await client.query(
          'INSERT INTO schema_migration (version, name, checksum, execution_ms) VALUES ($1, $2, $3, $4)',
          [f.version, f.name, f.checksum, Date.now() - started],
        );
      }
      applied.push(f.file);
      log(`applied ${f.file} (${Date.now() - started} ms)`);
    }
    if (opts.appLoginUser) {
      await client.query(`GRANT bkl_app TO ${quoteIdent(opts.appLoginUser)}`);
      log(`granted bkl_app to ${opts.appLoginUser}`);
    }
  } finally {
    try {
      await client.query('SELECT pg_advisory_unlock($1)', [LOCK_KEY]);
    } finally {
      await client.end();
    }
  }
  return { applied, skipped };
}

/**
 * Check the applied migrations against this build. Versions newer than every file of this build
 * belong to a later release: under expand-then-contract (OPS-003) the schema they leave stays usable
 * by this build, so the previous artifact can be redeployed against it (rollback RB-04). They are
 * returned, not refused. An unknown version inside this build's range, or an edited file, is refused.
 */
function verifyApplied(
  applied: readonly AppliedMigration[],
  files: readonly MigrationFile[],
): string[] {
  const byVersion = new Map(files.map((f) => [f.version, f]));
  const latestKnown = files.at(-1)?.version ?? '';
  const ahead: string[] = [];
  for (const row of applied) {
    const f = byVersion.get(row.version);
    if (!f && row.version > latestKnown) {
      ahead.push(`${row.version}_${row.name}`);
      continue;
    }
    if (!f) {
      throw new MigrationError(
        `Database has migration ${row.version}_${row.name} that is not present in this build (unknown schema version)`,
      );
    }
    if (f.checksum !== row.checksum) {
      throw new MigrationError(
        `Applied migration ${f.file} was edited (checksum mismatch). Applied migrations are immutable; add a new migration instead.`,
      );
    }
  }
  return ahead;
}

export interface SchemaStatus {
  current: boolean;
  latestApplied: string | null;
  latestKnown: string | null;
  pending: string[];
  /** Applied migrations of a later release (this build is the previous artifact; OPS-003). */
  ahead: string[];
  problem: string | null;
}

/**
 * Compare the database schema with the migrations shipped in this build. The application refuses to
 * serve an outdated, edited or unknown schema (DOC-013 §20); a schema of the next release is served
 * (expand-then-contract keeps it backward compatible, OPS-003) and listed in `ahead`.
 */
export async function schemaStatus(
  query: (
    sql: string,
  ) => Promise<{ rows: Array<{ version: string; name: string; checksum: string }> }>,
  dir?: string,
): Promise<SchemaStatus> {
  const files = await loadMigrationFiles(dir);
  const latestKnown = files.at(-1)?.version ?? null;
  let rows: Array<{ version: string; name: string; checksum: string }>;
  try {
    rows = (await query('SELECT version, name, checksum FROM schema_migration ORDER BY version'))
      .rows;
  } catch (err) {
    // Only a missing table means "not migrated". Anything else (refused or lost connection, pool
    // timeout, permission) is rethrown so callers report the database as unavailable instead of
    // presenting an outage as a schema problem (/ready, ops status, API-002).
    if ((err as { code?: unknown } | null)?.code !== '42P01') throw err;
    return {
      current: false,
      latestApplied: null,
      latestKnown,
      pending: files.map((f) => f.file),
      ahead: [],
      problem: 'schema_migration table missing',
    };
  }
  let ahead: string[];
  try {
    ahead = verifyApplied(
      rows.map((r) => ({ ...r, applied_at: new Date(0) })),
      files,
    );
  } catch (err) {
    return {
      current: false,
      latestApplied: rows.at(-1)?.version ?? null,
      latestKnown,
      pending: [],
      ahead: [],
      problem: (err as Error).message,
    };
  }
  const done = new Set(rows.map((r) => r.version));
  const pending = files.filter((f) => !done.has(f.version)).map((f) => f.file);
  return {
    current: pending.length === 0,
    latestApplied: rows.at(-1)?.version ?? null,
    latestKnown,
    pending,
    ahead,
    problem: pending.length ? `${pending.length} migration(s) not applied` : null,
  };
}
