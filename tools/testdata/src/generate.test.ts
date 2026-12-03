import { createHash, randomBytes } from 'node:crypto';
import { mkdtemp, readFile, stat } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { buildApp } from '../../../apps/api/src/app.ts';
import { verifyAuditChain } from '../../../apps/api/src/core/audit/writer.ts';
import { Db } from '../../../apps/api/src/core/db/pool.ts';
import { SYSTEM_SCOPE, withTransaction } from '../../../apps/api/src/core/db/tx.ts';
import {
  createTestDatabase,
  TEST_RATE_LIMITS,
  testConfig,
  type TestDatabase,
} from '../../../apps/api/src/core/testing/index.ts';
import {
  createCenter,
  createStudent,
  createUser,
} from '../../../apps/api/src/core/testing/factories.ts';
import { burst, localDayStart, scriptedDay, scriptedVisitClock } from './api-load.ts';
import { capacityMarkdown, capacityReport, HOT_QUERIES } from './capacity.ts';
import { findNonSynthetic, generateRun, type GenerateResult } from './generate.ts';
import { scenario } from './scenarios.ts';

type FastifyInstance = Awaited<ReturnType<typeof buildApp>>;

const secrets = {
  credentialPepper: randomBytes(32),
  dataEncryptionKey: randomBytes(32),
};
const env = { NODE_ENV: 'test' } as NodeJS.ProcessEnv;
const AS_OF = '2026-11-15';

const dbs: TestDatabase[] = [];
async function freshDb(): Promise<TestDatabase> {
  const d = await createTestDatabase(inject('bklTemplateDb'));
  dbs.push(d);
  return d;
}
afterAll(async () => {
  for (const d of dbs) await d.drop();
});

async function digest(url: string): Promise<string> {
  const db = new Db({ connectionString: url, appRole: null, max: 1 });
  try {
    const h = createHash('sha256');
    for (const sql of [
      `SELECT student_id, display_name, display_name_alt, short_display_name, student_number, status
         FROM student ORDER BY student_number`,
      `SELECT scan_id, occurred_at, outcome, reason, sequence, credential_id, student_id
         FROM raw_scan_event ORDER BY occurred_at, scan_id`,
      `SELECT session_id, state, flags, duration_seconds, arrival_time, departure_time
         FROM attendance_session ORDER BY arrival_time, session_id`,
      `SELECT credential_id, value_masked, status, kind FROM scan_credential ORDER BY credential_id`,
    ]) {
      const { rows } = await db.query(sql);
      h.update(JSON.stringify(rows));
    }
    return h.digest('hex');
  } finally {
    await db.close();
  }
}

describe('TC-TEST-006 scripted day placement is independent of the time of day', () => {
  const dhakaDate = (d: Date) =>
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(d);

  it('localDayStart is local midnight in Asia/Dhaka (UTC+6)', () => {
    expect(localDayStart(new Date('2026-12-03T19:30:00Z'), 'Asia/Dhaka').toISOString()).toBe(
      '2026-12-03T18:00:00.000Z',
    );
    expect(localDayStart(new Date('2026-12-03T03:00:00Z'), 'Asia/Dhaka').toISOString()).toBe(
      '2026-12-02T18:00:00.000Z',
    );
  });

  it('every offline visit and the clock share one business day at any hour', () => {
    for (let minute = 0; minute < 24 * 60; minute += 5) {
      const now = new Date(Date.UTC(2026, 11, 3, 0, minute));
      const clock = scriptedVisitClock(now);
      expect(clock.getTime()).toBeLessThanOrEqual(now.getTime());
      // Earliest arrival (240 min back) and the latest departure (before the clock): one day.
      expect(dhakaDate(new Date(clock.getTime() - 240 * 60_000))).toBe(dhakaDate(clock));
    }
    // 19:30 UTC = 01:30 Dhaka: previous business day, one minute before its close.
    expect(scriptedVisitClock(new Date('2026-12-03T19:30:00Z')).toISOString()).toBe(
      '2026-12-03T17:59:00.000Z',
    );
    // 03:00 UTC = 09:00 Dhaka: enough of today behind now.
    expect(scriptedVisitClock(new Date('2026-12-03T03:00:00Z')).toISOString()).toBe(
      '2026-12-03T03:00:00.000Z',
    );
  });
});

describe('WP-E2 synthetic data generator against PostgreSQL', () => {
  let main: TestDatabase;
  let run: GenerateResult;
  let outDir: string;

  beforeAll(async () => {
    main = await freshDb();
    outDir = await mkdtemp(join(tmpdir(), 'bkl-testdata-'));
    run = await generateRun({
      databaseUrl: main.url,
      scenario: scenario('small', { studentsPerCenter: 40, centers: 2 }),
      seed: 'tc-test-006',
      asOf: AS_OF,
      outDir,
      secrets,
      env,
    });
  });

  it('TC-TEST-006 TEST-011 the same seed reproduces the same data set', async () => {
    const twin = await freshDb();
    await generateRun({
      databaseUrl: twin.url,
      scenario: scenario('small', { studentsPerCenter: 40, centers: 2 }),
      seed: 'tc-test-006',
      asOf: AS_OF,
      outDir: await mkdtemp(join(tmpdir(), 'bkl-testdata-')),
      secrets,
      env,
    });
    expect(await digest(twin.url)).toBe(await digest(main.url));
    const other = await freshDb();
    await generateRun({
      databaseUrl: other.url,
      scenario: scenario('small', { studentsPerCenter: 40, centers: 2 }),
      seed: 'another-seed',
      asOf: AS_OF,
      outDir: await mkdtemp(join(tmpdir(), 'bkl-testdata-')),
      secrets,
      env,
    });
    expect(await digest(other.url)).not.toBe(await digest(main.url));
  });

  it('TC-TEST-008 TEST-016 SEC-042 every generated record carries the synthetic markers', async () => {
    const db = new Db({ connectionString: main.url, appRole: null, max: 1 });
    try {
      expect(await findNonSynthetic(db)).toEqual({ students: 0, centers: 0, staff: 0 });
      const { rows } = await db.query<{ n: number; bn: number }>(
        `SELECT count(*)::int AS n,
                count(*) FILTER (WHERE display_name ~ '[ঀ-৿]' OR display_name_alt ~ '[ঀ-৿]')::int AS bn
           FROM student`,
      );
      expect(rows[0]!.n).toBe(80);
      expect(rows[0]!.bn).toBe(80); // every record has a Bangla-script name (either field)
    } finally {
      await db.close();
    }
    expect(run.manifest.counts.students).toBe(80);
    expect(run.manifest.counts.rawScans).toBeGreaterThan(1000);
  });

  it('TC-SEC-038 secrets stay out of the manifest; the secrets file is private (0600)', async () => {
    const manifest = await readFile(run.manifestPath, 'utf8');
    expect(manifest).not.toContain(run.secrets.password);
    for (const s of run.secrets.staff) expect(manifest).not.toContain(s.totpSecret);
    for (const c of run.secrets.centers)
      for (const d of c.devices) expect(manifest).not.toContain(d.token);
    expect(manifest).not.toContain(main.url.split('@')[0]!.replace('postgres://', '') + '@');
    const mode = (await stat(run.secretsPath)).mode & 0o777;
    expect(mode).toBe(0o600);
  });

  it('TC-SEC-038 refuses a target that already holds non-synthetic student records', async () => {
    const dirty = await freshDb();
    const db = new Db({ connectionString: dirty.url, appRole: null, max: 1 });
    try {
      const config = testConfig(dirty.url);
      const { centerId } = await createCenter(db);
      const u = await createUser(db, config, { roles: [{ role: 'hq_admin' }] });
      await createStudent(db, { centerId, createdBy: u.userId, displayName: 'Real Looking Name' });
      await expect(
        generateRun({
          databaseUrl: dirty.url,
          scenario: scenario('d1'),
          seed: 'x',
          asOf: AS_OF,
          outDir,
          secrets,
          env,
        }),
      ).rejects.toThrow(/without synthetic markers/);
      expect((await findNonSynthetic(db)).students).toBe(1);
    } finally {
      await db.close();
    }
    await expect(
      generateRun({
        databaseUrl: 'postgres://postgres@localhost:5432/bkl',
        scenario: scenario('d1'),
        seed: 'x',
        outDir,
        secrets,
        env,
      }),
    ).rejects.toThrow(/no environment marker/);
  });

  it('TC-SEC-038 SEC-042 refuses a configured real-looking target before its first student exists', async () => {
    const dirty = await freshDb();
    const db = new Db({ connectionString: dirty.url, appRole: null, max: 1 });
    try {
      // A production database right after go-live configuration: a center and staff, no students.
      await createCenter(db);
      await createUser(db, testConfig(dirty.url), { roles: [{ role: 'hq_admin' }] });
      expect(await findNonSynthetic(db)).toMatchObject({ students: 0, centers: 1, staff: 1 });
      await expect(
        generateRun({
          databaseUrl: dirty.url,
          scenario: scenario('d1'),
          seed: 'x',
          asOf: AS_OF,
          outDir,
          secrets,
          env,
        }),
      ).rejects.toThrow(/1 center\(s\), 1 staff account\(s\)/);
      const { rows } = await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM student`);
      expect(rows[0]!.n).toBe(0);
    } finally {
      await db.close();
    }
  });

  it('TC-DUP-005 TC-INT-003 DATA-011 generated history satisfies the integrity rules', async () => {
    const db = new Db({ connectionString: main.url, appRole: null, max: 1 });
    try {
      const { rows } = await db.query<Record<string, number>>(
        `SELECT
           (SELECT count(*)::int FROM (SELECT student_id, center_id FROM attendance_session
              WHERE state = 'open' GROUP BY 1, 2 HAVING count(*) > 1) x) AS two_open,
           (SELECT count(*)::int FROM attendance_session
              WHERE departure_time IS NOT NULL AND departure_time <= arrival_time) AS bad_order,
           (SELECT count(*)::int FROM attendance_session
              WHERE state = 'closed' AND duration_seconds
                    <> extract(epoch FROM departure_time - arrival_time)::int) AS bad_duration,
           (SELECT count(*)::int FROM raw_scan_event r
              WHERE r.outcome IN ('arrival', 'departure')
                AND NOT EXISTS (SELECT 1 FROM attendance_event e WHERE e.scan_id = r.scan_id)) AS orphan_scans,
           (SELECT count(*)::int FROM attendance_session
              WHERE state = 'incomplete' AND NOT ('needs_review' = ANY (flags))) AS incomplete_unflagged,
           (SELECT count(*)::int FROM attendance_session WHERE state = 'incomplete') AS incomplete,
           (SELECT count(*)::int FROM (SELECT device_id, sequence FROM raw_scan_event
              GROUP BY 1, 2 HAVING count(*) > 1) x) AS dup_sequence`,
      );
      expect(rows[0]).toMatchObject({
        two_open: 0,
        bad_order: 0,
        bad_duration: 0,
        orphan_scans: 0,
        incomplete_unflagged: 0,
        dup_sequence: 0,
      });
      expect(rows[0]!.incomplete).toBe(run.manifest.counts.incompleteSessions);
      const chain = await withTransaction(db, SYSTEM_SCOPE, (tx) => verifyAuditChain(tx));
      expect(chain.ok).toBe(true);
      expect(chain.checked).toBe(run.history.audit + 1); // + testdata.generated
    } finally {
      await db.close();
    }
  });

  describe('through the real API (station contract)', () => {
    let app: FastifyInstance;
    let appDb: Db;
    let apiUrl: string;
    beforeAll(async () => {
      const config = testConfig(main.url, {
        CREDENTIAL_PEPPER: secrets.credentialPepper.toString('base64'),
        DATA_ENCRYPTION_KEY: secrets.dataEncryptionKey.toString('base64'),
      });
      appDb = new Db({ connectionString: main.url, appRole: 'bkl_app', max: 10 });
      app = await buildApp({ config, db: appDb, logger: false, rateLimits: TEST_RATE_LIMITS });
      await app.listen({ port: 0, host: '127.0.0.1' });
      apiUrl = `http://127.0.0.1:${(app.server.address() as AddressInfo).port}`;
    });
    afterAll(async () => {
      await app?.close();
      await appDb?.close();
    });

    it('TC-TEST-006 D-2 scripted day: every scan gets the expected outcome', async () => {
      const report = await scriptedDay({
        apiUrl,
        secrets: run.secrets,
        visitsPerCenter: 6,
        presentPerCenter: 2,
        env,
      });
      expect(report.mismatches).toEqual([]);
      expect(report.actual.arrival).toBe(16);
      expect(report.actual.departure).toBe(12);
      expect(report.actual.unknown).toBe(4);
      expect(report.actual.revoked).toBeGreaterThanOrEqual(2); // D-4 revoked code per center
      expect(report.actual.inactive).toBeGreaterThanOrEqual(2); // D-4 inactive student per center
    });

    it('TC-PERF-002 H-2 burst harness: 10 arrivals per center at once, latency measured', async () => {
      const report = await burst({
        apiUrl,
        secrets: run.secrets,
        arrivalsPerCenter: 10,
        windowS: 0,
        codeOffset: 10,
        env,
      });
      expect(report.requests).toBe(20);
      expect(report.outcomes).toEqual({ arrival: 20 });
      expect(report.latency.count).toBe(20);
      expect(report.latency.p95).toBeGreaterThan(0);
    });

    it('refuses an unmarked, non-loopback API host before sending anything', async () => {
      await expect(
        burst({ apiUrl: 'https://attendance.example.org', secrets: run.secrets, env }),
      ).rejects.toThrow(/no environment marker/);
    });
  });

  it('TC-NFR-029 NFR-066 capacity review runs every hot query as bkl_app with plans', async () => {
    const report = await capacityReport({ databaseUrl: main.url, runs: 3, env });
    expect(report.queries).toHaveLength(HOT_QUERIES.length);
    for (const q of report.queries) {
      expect(q.plan).toMatch(/Execution Time/);
      expect(q.timing.count).toBe(3);
    }
    expect(capacityMarkdown(report)).toContain('| Q01 |');
    expect(report.counts.students).toBe(80);
    expect(report.activeCenters).toBe(2); // NFR-066 center-count input
  });
});
