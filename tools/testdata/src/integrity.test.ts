import { randomBytes } from 'node:crypto';
import { mkdtemp, readdir, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { MIGRATIONS_DIR } from '../../../apps/api/src/core/db/migrate.ts';
import { Db } from '../../../apps/api/src/core/db/pool.ts';
import { createTestDatabase, type TestDatabase } from '../../../apps/api/src/core/testing/index.ts';
import { HOT_QUERIES } from './capacity.ts';
import { generateRun } from './generate.ts';
import { scenario } from './scenarios.ts';

/**
 * WP-E1: the DATA-011 integrity constraints hold against generated history (each violation is
 * attempted on real rows and must be refused by PostgreSQL itself), the capacity-review migrations
 * stay expand-only (OPS-003), and the hot scan query uses the index added for finding F-1.
 */

const env = { NODE_ENV: 'test' } as NodeJS.ProcessEnv;
let database: TestDatabase;
let db: Db;

beforeAll(async () => {
  database = await createTestDatabase(inject('bklTemplateDb'));
  await generateRun({
    databaseUrl: database.url,
    scenario: scenario('small', { centers: 1, studentsPerCenter: 15, historyMonths: 2 }),
    seed: 'tc-int-003',
    asOf: '2026-11-15',
    outDir: await mkdtemp(join(tmpdir(), 'bkl-testdata-')),
    secrets: { credentialPepper: randomBytes(32), dataEncryptionKey: randomBytes(32) },
    env,
  });
  db = new Db({ connectionString: database.url, appRole: null, max: 2 });
});
afterAll(async () => {
  await db?.close();
  await database?.drop();
});

/** Run `sql` in a transaction that is always rolled back; resolve to the PostgreSQL error. */
async function violation(
  sql: string,
  params: unknown[] = [],
): Promise<{ code?: string; constraint?: string }> {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    await client.query(sql, params);
    return {};
  } catch (err) {
    return err as { code?: string; constraint?: string };
  } finally {
    await client.query('ROLLBACK').catch(() => undefined);
    client.release();
  }
}

/** A copy of one existing row with a new primary key (and optional overrides). */
function copyRow(table: string, pk: string, overrides = ''): string {
  return `INSERT INTO ${table}
          SELECT (jsonb_populate_record(NULL::${table},
                    to_jsonb(t) || jsonb_build_object('${pk}', gen_random_uuid())${overrides})).*
            FROM ${table} t`;
}

describe('TC-INT-003 DATA-011 integrity constraints on generated history', () => {
  it('TC-INT-003 DATA-011 one Open session per student per center (partial unique index)', async () => {
    const { rows } = await db.query<{ ids: string[] }>(
      `SELECT array_agg(session_id) AS ids FROM (
         SELECT session_id, student_id, center_id,
                count(*) OVER (PARTITION BY student_id, center_id) AS n
           FROM attendance_session WHERE state = 'closed') x
        WHERE n >= 2 GROUP BY student_id, center_id LIMIT 1`,
    );
    const [a, b] = rows[0]!.ids;
    const err = await violation(
      `UPDATE attendance_session
          SET state = 'open', departure_event_id = NULL, departure_time = NULL, duration_seconds = NULL
        WHERE session_id IN ($1, $2)`,
      [a, b],
    );
    expect(err).toMatchObject({ code: '23505', constraint: 'attendance_session_one_open' });
  });

  it('TC-INT-003 DATA-011 departure after arrival (CHECK)', async () => {
    const err = await violation(
      `UPDATE attendance_session SET departure_time = arrival_time
        WHERE session_id = (SELECT session_id FROM attendance_session WHERE state = 'closed' LIMIT 1)`,
    );
    expect(err).toMatchObject({
      code: '23514',
      constraint: 'attendance_session_departure_after_arrival',
    });
  });

  it('TC-INT-003 TC-DUP-004 DATA-011 UNIQUE event ID: a station event is stored once', async () => {
    const err = await violation(
      `INSERT INTO raw_scan_event SELECT * FROM raw_scan_event WHERE outcome = 'arrival' LIMIT 1`,
    );
    expect(err).toMatchObject({ code: '23505', constraint: 'raw_scan_event_pkey' });
    const second = await violation(
      `${copyRow('attendance_event', 'attendance_event_id')} WHERE t.scan_id IS NOT NULL LIMIT 1`,
    );
    expect(second).toMatchObject({ code: '23505', constraint: 'attendance_event_scan_id_key' });
  });

  it('TC-INT-003 DATA-011 UNIQUE credential value (value hash for all time)', async () => {
    const err = await violation(`${copyRow('scan_credential', 'credential_id')} LIMIT 1`);
    expect(err).toMatchObject({ code: '23505', constraint: 'scan_credential_value_hash_key' });
  });

  it('TC-INT-003 DATA-011 one active assignment per credential (exclusion constraint)', async () => {
    const err = await violation(
      `${copyRow('credential_assignment', 'assignment_id')} WHERE t.valid_to IS NULL LIMIT 1`,
    );
    expect(err).toMatchObject({ code: '23P01', constraint: 'credential_assignment_no_overlap' });
  });
});

describe('TC-OPS-003 OPS-003 capacity-review migrations are expand-only', () => {
  it('TC-OPS-003 OPS-003 0080-0089 and 0180-0189 only add indexes or constraints, never drop or rewrite', async () => {
    const files = (await readdir(MIGRATIONS_DIR)).filter((f) => /^0(08|18)\d_.*\.sql$/.test(f));
    expect(files.some((f) => f.startsWith('018'))).toBe(true);
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const sql = (await readFile(join(MIGRATIONS_DIR, file), 'utf8'))
        .split('\n')
        .filter((l) => !l.trimStart().startsWith('--'))
        .join('\n');
      const statements = sql
        .split(';')
        .map((s) => s.trim())
        .filter(Boolean);
      for (const s of statements) {
        expect(s, file).toMatch(
          /^(CREATE (UNIQUE )?INDEX CONCURRENTLY IF NOT EXISTS|ALTER TABLE \w+ (ADD CONSTRAINT \w+ .* NOT VALID|VALIDATE CONSTRAINT))/s,
        );
        expect(s, file).not.toMatch(/\b(DROP|RENAME|ALTER COLUMN|TRUNCATE|DELETE|UPDATE)\b/i);
      }
      // CREATE INDEX CONCURRENTLY cannot run in a transaction: one statement per no-transaction file.
      if (statements.some((s) => /CONCURRENTLY/.test(s))) {
        expect(statements, file).toHaveLength(1);
        expect(await readFile(join(MIGRATIONS_DIR, file), 'utf8'), file).toMatch(
          /^-- migrate:no-transaction\n/,
        );
      }
    }
  });
});

describe('TC-NFR-002 NFR-004 hot scan query index (finding F-1)', () => {
  it('TC-NFR-002 NFR-004 the last-Closed-session lock reads one index entry, no sort', async () => {
    const q04 = HOT_QUERIES.find((q) => q.id === 'Q04')!;
    const { rows } = await db.query<{ student_id: string; center_id: string }>(
      `SELECT student_id, center_id FROM attendance_session WHERE state = 'closed'
        GROUP BY 1, 2 ORDER BY count(*) DESC LIMIT 1`,
    );
    const client = await db.connect();
    try {
      await client.query('BEGIN');
      await client.query('SET LOCAL enable_seqscan = off');
      await client.query('SET LOCAL enable_bitmapscan = off');
      const plan = await client.query<{ 'QUERY PLAN': string }>(
        `EXPLAIN ${q04.sql.replace('$1', '$1::uuid').replace('$2', '$2::uuid')}`,
        [rows[0]!.student_id, rows[0]!.center_id],
      );
      const text = plan.rows.map((r) => r['QUERY PLAN']).join('\n');
      expect(text).toContain('attendance_session_last_closed_idx');
      expect(text).not.toMatch(/\bSort\b/);
    } finally {
      await client.query('ROLLBACK');
      client.release();
    }
  });
});
