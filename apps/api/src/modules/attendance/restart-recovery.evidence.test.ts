import type { FastifyInstance } from 'fastify';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import type { ScanBatchResult, ScanResult, TodayResponse } from '@bkl/contracts';
import { buildApp } from '../../app.ts';
import type { AppConfig } from '../../config.ts';
import { quoteIdent, Db } from '../../core/db/pool.ts';
import { TEST_RATE_LIMITS, testConfig } from '../../core/testing/app.ts';
import {
  createTestDatabase,
  urlForDatabase,
  testServerUrl,
  withAdminClient,
  type TestDatabase,
} from '../../core/testing/db.ts';
import {
  createCenter,
  createCredential,
  createDevice,
  createStudent,
  createUser,
  type TestUser,
} from '../../core/testing/factories.ts';
import { signIn } from '../../core/testing/session.ts';
import { newId } from './repo.ts';

/**
 * TEST-003 core regression, restart suite: the software-only parts of the DOC-044 fault-injection
 * cases that can be proven at the API and database level (the station side is covered by
 * apps/web/src/station and e2e/resilience; the hardware bench parts stay manual):
 *
 * - TC-RES-003 / TC-RES-005 (FR-008, NFR-013): the server process or its database connection dies in
 *   the middle of a scan transaction -> nothing partial is stored and the station's resend of the
 *   same event ID is recorded exactly once.
 * - TC-RES-003 (FR-008, FR-099): an API restart (new process, new pools, same database) keeps every
 *   saved record and treats the station's replay as duplicates.
 * - TC-RES-014 (NFR-033, NFR-034, NFR-036): after a restore from a backup, the stations' resend of
 *   the kept events fills the gap and nothing is duplicated.
 * - TC-RES-015 (FR-028, BR-ATT-031): a wrong station clock (back a year, forward a day, dead CMOS) is
 *   flagged with its offset, server time is kept and the capture time is never rewritten.
 *
 * Every test runs against real PostgreSQL. The tests own their databases (not useTestApp) because
 * they stop and start API instances and copy databases.
 */

/** A fixed-offset zone where it is now about noon, so "today" has room on both sides. */
function noonZone(now = new Date()): string {
  const offset = 12 - now.getUTCHours();
  if (offset === 0) return 'Etc/UTC';
  return offset > 0 ? `Etc/GMT-${offset}` : `Etc/GMT+${-offset}`;
}
const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000);

interface Envelope {
  event_id: string;
  station_id: string;
  occurred_at: string;
  sequence: number;
  value: string;
  offline?: boolean;
  provisional_outcome?: string;
}

/** One running API process: its own pools and Fastify instance on a database. */
interface ApiInstance {
  app: FastifyInstance;
  ownerDb: Db;
  appDb: Db;
  stop(): Promise<void>;
}

async function startApi(config: AppConfig, databaseUrl: string): Promise<ApiInstance> {
  const ownerDb = new Db({ connectionString: databaseUrl, appRole: null, max: 4 });
  const appDb = new Db({
    connectionString: databaseUrl,
    appRole: 'bkl_app',
    max: 10,
    applicationName: 'bkl-evidence-app',
  });
  const app = await buildApp({ config, db: appDb, logger: false, rateLimits: TEST_RATE_LIMITS });
  await app.ready();
  return {
    app,
    ownerDb,
    appDb,
    stop: async () => {
      await app.close();
      await appDb.close();
      await ownerDb.close();
    },
  };
}

interface Station {
  centerId: string;
  deviceId: string;
  token: string;
  seq: number;
}

function envelope(st: Station, value: string, at: Date, extra: Partial<Envelope> = {}): Envelope {
  return {
    event_id: newId(),
    station_id: st.deviceId,
    occurred_at: at.toISOString(),
    sequence: st.seq++,
    value,
    ...extra,
  };
}

function sendScan(app: FastifyInstance, st: Station, e: Envelope) {
  return app.inject({
    method: 'POST',
    url: '/api/v1/scans',
    headers: { authorization: `Bearer ${st.token}`, 'idempotency-key': e.event_id },
    payload: e,
  });
}

function sendBatch(app: FastifyInstance, st: Station, batch: Envelope[]) {
  return app.inject({
    method: 'POST',
    url: '/api/v1/scans',
    headers: { authorization: `Bearer ${st.token}`, 'idempotency-key': newId() },
    payload: { batch },
  });
}

/** Ledger counts of one center: raw scans, attendance events, sessions, scan audit entries. */
async function ledgerCounts(db: Db, centerId: string) {
  const { rows } = await db.query<{
    raw: number;
    events: number;
    sessions: number;
    audits: number;
  }>(
    `SELECT (SELECT count(*) FROM raw_scan_event WHERE center_id = $1)::int AS raw,
            (SELECT count(*) FROM attendance_event WHERE center_id = $1)::int AS events,
            (SELECT count(*) FROM attendance_session WHERE center_id = $1)::int AS sessions,
            (SELECT count(*) FROM audit_event
              WHERE center_id = $1 AND action IN ('scan.recorded', 'attendance.replayed'))::int AS audits`,
    [centerId],
  );
  return rows[0]!;
}

/** Per-student sessions in a comparable form (state, arrival and departure instants). */
async function sessionShape(db: Db, centerId: string) {
  const { rows } = await db.query<{
    student_id: string;
    state: string;
    arrival_time: Date;
    departure_time: Date | null;
  }>(
    `SELECT student_id, state, arrival_time, departure_time
       FROM attendance_session WHERE center_id = $1 ORDER BY student_id, arrival_time`,
    [centerId],
  );
  return rows.map((r) => ({
    student_id: r.student_id,
    state: r.state,
    arrival: r.arrival_time.toISOString(),
    departure: r.departure_time?.toISOString() ?? null,
  }));
}

async function setClockTolerance(db: Db, centerId: string, admin: TestUser, seconds: number) {
  await db.query(
    `INSERT INTO configuration (center_id, key, value, changed_by) VALUES ($1, 'clock_tolerance_s', $2, $3)`,
    [centerId, JSON.stringify(seconds), admin.userId],
  );
}

async function seedCenter(db: Db, config: AppConfig, admin: TestUser, students: number) {
  const { centerId } = await createCenter(db, { timeZone: noonZone() });
  const d = await createDevice(db, { centerId });
  await setClockTolerance(db, centerId, admin, 3600);
  const values: Array<{ studentId: string; value: string }> = [];
  for (let i = 0; i < students; i++) {
    const { studentId } = await createStudent(db, { centerId, createdBy: admin.userId });
    const { value } = await createCredential(db, config, {
      studentId,
      centerId,
      createdBy: admin.userId,
    });
    values.push({ studentId, value });
  }
  const station: Station = { centerId, deviceId: d.deviceId, token: d.token!, seq: 1 };
  return { centerId, station, students: values };
}

describe('TEST-003 restart and recovery (software-only DOC-044 cases at the API level)', () => {
  let database: TestDatabase;
  let config: AppConfig;
  let api: ApiInstance;
  let admin: TestUser;

  beforeAll(async () => {
    database = await createTestDatabase(inject('bklTemplateDb'));
    config = testConfig(database.url);
    api = await startApi(config, database.url);
    admin = await createUser(api.ownerDb, config, { roles: [{ role: 'hq_admin' }], mfa: true });
  });
  afterAll(async () => {
    await api?.stop();
    await database?.drop();
  });

  it('TC-RES-003 TC-RES-005 TC-RES-009 NFR-013 FR-008 TEST-003 a scan transaction killed mid-write stores nothing; the resend of the same event ID is recorded exactly once', async () => {
    const { centerId, station, students } = await seedCenter(api.ownerDb, config, admin, 1);
    const s = students[0]!;
    const e = envelope(station, s.value, minutesAgo(15));

    // Hold the per-student lock from another connection so the scan transaction stops half-way:
    // after its idempotency claim, before the ledger rows are written.
    const holder = new pg.Client({ connectionString: database.url });
    await holder.connect();
    let response: Awaited<ReturnType<typeof sendScan>>;
    try {
      await holder.query('BEGIN');
      await holder.query('SELECT 1 FROM student WHERE student_id = $1 FOR UPDATE', [s.studentId]);
      // The callback form of inject() dispatches the request at once (the promise form is lazy).
      const inFlight = new Promise<Awaited<ReturnType<typeof sendScan>>>((resolve, reject) => {
        void api.app.inject(
          {
            method: 'POST',
            url: '/api/v1/scans',
            headers: { authorization: `Bearer ${station.token}`, 'idempotency-key': e.event_id },
            payload: e,
          },
          (err, res) => (err || !res ? reject(err ?? new Error('no response')) : resolve(res)),
        );
      });
      // Wait until the API's scan transaction is blocked on the lock, then kill its backend (the
      // server process "crashes" mid-write from the database's point of view).
      let pid: number | null = null;
      for (let i = 0; i < 200 && pid === null; i++) {
        // pg_stat_clear_snapshot(): the holder is inside a transaction, where pg_stat_activity is
        // otherwise read from a snapshot taken at its first access.
        await holder.query('SELECT pg_stat_clear_snapshot()');
        const { rows } = await holder.query<{ pid: number }>(
          `SELECT pid FROM pg_stat_activity
            WHERE datname = current_database() AND application_name = 'bkl-evidence-app'
              AND wait_event_type = 'Lock' AND state = 'active'`,
        );
        pid = rows[0]?.pid ?? null;
        if (pid === null) await new Promise((r) => setTimeout(r, 25));
      }
      expect(pid, 'the scan transaction never reached the student lock').not.toBeNull();
      // The claim was taken inside the open transaction (not yet visible to anyone else).
      await holder.query('SELECT pg_terminate_backend($1)', [pid]);
      response = await inFlight;
    } finally {
      await holder.query('ROLLBACK').catch(() => undefined);
      await holder.end();
    }

    // The station is told the scan was NOT saved (no false success, NFR-013): a retryable 503.
    expect(response.statusCode, response.body).toBe(503);
    expect(response.headers['retry-after']).toBeDefined();
    const left = await api.ownerDb.query<{ raw: number; idem: number; audit: number }>(
      `SELECT (SELECT count(*) FROM raw_scan_event WHERE scan_id = $1::uuid)::int AS raw,
              (SELECT count(*) FROM idempotency_key WHERE key = $1::text)::int AS idem,
              (SELECT count(*) FROM audit_event WHERE object_id::text = $1::text)::int AS audit`,
      [e.event_id],
    );
    expect(left.rows[0]).toEqual({ raw: 0, idem: 0, audit: 0 });
    expect(await ledgerCounts(api.ownerDb, centerId)).toEqual({
      raw: 0,
      events: 0,
      sessions: 0,
      audits: 0,
    });

    // The station resends the same envelope (same event ID): recorded once, then answered from the
    // ledger on every later resend.
    const first = await sendScan(api.app, station, e);
    expect(first.statusCode, first.body).toBe(200);
    expect(first.json<ScanResult>()).toMatchObject({ event_id: e.event_id, outcome: 'arrival' });
    const again = await sendScan(api.app, station, e);
    expect(again.statusCode, again.body).toBe(200);
    expect(again.json<ScanResult>()).toEqual(first.json<ScanResult>());
    expect(await ledgerCounts(api.ownerDb, centerId)).toEqual({
      raw: 1,
      events: 1,
      sessions: 1,
      audits: 1,
    });
  });

  it('TC-RES-003 FR-008 FR-099 TEST-003 after an API restart every saved record is still there and the station replay is dropped as duplicates', async () => {
    const { centerId, station, students } = await seedCenter(api.ownerDb, config, admin, 3);
    const [a, b, c] = students as [
      (typeof students)[0],
      (typeof students)[0],
      (typeof students)[0],
    ];
    const sent = [
      envelope(station, a.value, minutesAgo(90)),
      envelope(station, b.value, minutesAgo(80)),
      envelope(station, c.value, minutesAgo(70)),
      envelope(station, a.value, minutesAgo(20)),
    ];
    const answers: ScanResult[] = [];
    for (const e of sent) {
      const r = await sendScan(api.app, station, e);
      expect(r.statusCode, r.body).toBe(200);
      answers.push(r.json<ScanResult>());
    }
    expect(answers.map((x) => x.outcome)).toEqual(['arrival', 'arrival', 'arrival', 'departure']);
    const before = await ledgerCounts(api.ownerDb, centerId);
    const shapeBefore = await sessionShape(api.ownerDb, centerId);

    // Stop the API process (pools closed, in-memory state gone) and start a new one.
    await api.stop();
    api = await startApi(config, database.url);

    // The station did not get the last answer (crash) and replays its whole queue as a batch.
    const replay = await sendBatch(api.app, station, sent);
    expect(replay.statusCode, replay.body).toBe(200);
    const replayed = replay.json<ScanBatchResult>().results as ScanResult[];
    expect(replayed.map((x) => [x.event_id, x.outcome])).toEqual(
      answers.map((x) => [x.event_id, x.outcome]),
    );
    expect(await ledgerCounts(api.ownerDb, centerId)).toEqual(before);
    expect(await sessionShape(api.ownerDb, centerId)).toEqual(shapeBefore);

    // Staff on the restarted API see the same presence (rebuilt from the saved records).
    const leadUser = await createUser(api.ownerDb, config, {
      roles: [{ role: 'center_lead', centerId }],
      mfa: true,
    });
    const lead = await signIn(api.app, api.ownerDb, leadUser);
    const today = await lead.request({ method: 'GET', url: `/api/v1/centers/${centerId}/today` });
    expect(today.statusCode, today.body).toBe(200);
    const body = today.json<TodayResponse>();
    expect(body.status_strip.present_count).toBe(2);
    expect(body.in_center_now.count).toBe(2);
  });

  it('TC-RES-014 NFR-033 NFR-034 NFR-036 TEST-003 after a restore from backup the stations resend their kept events: the gap is filled and nothing is duplicated', async () => {
    // A separate "production" database so it can be backed up and lost.
    const prod = await createTestDatabase(inject('bklTemplateDb'));
    const backupName = `${prod.name}_bk`;
    const backupUrl = urlForDatabase(testServerUrl(), backupName);
    let live: ApiInstance | null = await startApi(config, prod.url);
    let restored: ApiInstance | null = null;
    try {
      const hq = await createUser(live.ownerDb, config, { roles: [{ role: 'hq_admin' }] });
      const { centerId, station, students } = await seedCenter(live.ownerDb, config, hq, 4);
      const [s1, s2, s3, s4] = students as [
        (typeof students)[0],
        (typeof students)[0],
        (typeof students)[0],
        (typeof students)[0],
      ];
      // Scans saved before the backup.
      const beforeBackup = [
        envelope(station, s1.value, minutesAgo(120)),
        envelope(station, s2.value, minutesAgo(110)),
        envelope(station, s3.value, minutesAgo(100)),
      ];
      for (const e of beforeBackup)
        expect((await sendScan(live.app, station, e)).statusCode).toBe(200);

      // Backup: a consistent copy of the database (the API is stopped so the copy is quiescent).
      await live.stop();
      live = null;
      await withAdminClient((c) =>
        c.query(`CREATE DATABASE ${quoteIdent(backupName)} TEMPLATE ${quoteIdent(prod.name)}`),
      );
      live = await startApi(config, prod.url);

      // Scans acknowledged after the backup (lost with the primary database), one of them offline.
      const afterBackup = [
        envelope(station, s1.value, minutesAgo(40)),
        envelope(station, s4.value, minutesAgo(35)),
        envelope(station, s2.value, minutesAgo(30), {
          offline: true,
          provisional_outcome: 'departure',
        }),
      ];
      for (const e of afterBackup) {
        const r = e.offline
          ? await sendBatch(live.app, station, [e])
          : await sendScan(live.app, station, e);
        expect(r.statusCode, r.body).toBe(200);
      }
      const expectedCounts = await ledgerCounts(live.ownerDb, centerId);
      const expectedShape = await sessionShape(live.ownerDb, centerId);
      expect(expectedCounts.raw).toBe(6);

      // Disaster: the primary database is lost; the service is restored from the backup.
      await live.stop();
      live = null;
      await prod.drop();
      restored = await startApi(config, backupUrl);
      expect((await ledgerCounts(restored.ownerDb, centerId)).raw).toBe(3);

      // NFR-036: the station sends again every event it kept (last 7 days), in capture order.
      const kept = [...beforeBackup, ...afterBackup];
      const resend = await sendBatch(restored.app, station, kept);
      expect(resend.statusCode, resend.body).toBe(200);
      const outcomes = (resend.json<ScanBatchResult>().results as ScanResult[]).map(
        (x) => x.outcome,
      );
      expect(outcomes).toEqual([
        'arrival',
        'arrival',
        'arrival',
        'departure',
        'arrival',
        'departure',
      ]);
      expect(await sessionShape(restored.ownerDb, centerId)).toEqual(expectedShape);
      const afterResend = await ledgerCounts(restored.ownerDb, centerId);
      expect({
        raw: afterResend.raw,
        events: afterResend.events,
        sessions: afterResend.sessions,
      }).toEqual({
        raw: expectedCounts.raw,
        events: expectedCounts.events,
        sessions: expectedCounts.sessions,
      });

      // A second resend (the station did not see the answer) changes nothing.
      const twice = await sendBatch(restored.app, station, kept);
      expect(twice.statusCode, twice.body).toBe(200);
      expect(await ledgerCounts(restored.ownerDb, centerId)).toEqual(afterResend);
      expect(await sessionShape(restored.ownerDb, centerId)).toEqual(expectedShape);
    } finally {
      await live?.stop();
      await restored?.stop();
      await prod.drop();
      await withAdminClient((c) =>
        c.query(`DROP DATABASE IF EXISTS ${quoteIdent(backupName)} WITH (FORCE)`),
      );
    }
  });

  describe('TC-RES-015 FR-028 BR-ATT-031 wrong station clock', () => {
    const DAY_S = 86_400;
    // Each case gives the station's (wrong) capture time for a server time `now`.
    const cases: Array<{ name: string; at: (now: number) => Date }> = [
      { name: 'back a year', at: (now) => new Date(now - 365 * DAY_S * 1000) },
      { name: 'forward a day', at: (now) => new Date(now + DAY_S * 1000) },
      { name: 'dead CMOS (1 January 2000)', at: () => new Date('2000-01-01T00:00:30.000Z') },
    ];

    for (const k of cases) {
      it(`TC-RES-015 FR-028 BR-ATT-031 DATA-010 ${k.name}: the scan keeps the station time, server time is recorded, the offset is flagged and nothing is rewritten`, async () => {
        const { centerId, station, students } = await seedCenter(api.ownerDb, config, admin, 1);
        await setClockTolerance(api.ownerDb, centerId, admin, 60);
        const s = students[0]!;
        const t0 = Date.now();
        const sentAt = k.at(t0);
        const e = envelope(station, s.value, sentAt);
        const r = await sendScan(api.app, station, e);
        const t1 = Date.now();
        expect(r.statusCode, r.body).toBe(200);

        const raw = await api.ownerDb.query<{
          occurred_at: Date;
          received_at: Date;
          recorded_at: Date;
          clock_offset_s: number | null;
          flags: string[];
          attendance_event_id: string | null;
        }>(
          `SELECT occurred_at, received_at, recorded_at, clock_offset_s, flags, attendance_event_id
             FROM raw_scan_event WHERE scan_id = $1`,
          [e.event_id],
        );
        expect(raw.rows).toHaveLength(1);
        const row = raw.rows[0]!;
        // Device time stored exactly as sent; server receipt/commit time is the server's clock.
        expect(row.occurred_at.toISOString()).toBe(sentAt.toISOString());
        for (const serverTime of [row.received_at, row.recorded_at]) {
          expect(serverTime.getTime()).toBeGreaterThanOrEqual(t0 - 1000);
          expect(serverTime.getTime()).toBeLessThanOrEqual(t1 + 1000);
        }
        // The offset is recorded (within the request time) and exceeds the tolerance.
        expect(row.clock_offset_s).not.toBeNull();
        const offsetLow = (sentAt.getTime() - t1) / 1000;
        const offsetHigh = (sentAt.getTime() - t0) / 1000;
        expect(row.clock_offset_s!).toBeGreaterThanOrEqual(Math.floor(offsetLow) - 1);
        expect(row.clock_offset_s!).toBeLessThanOrEqual(Math.ceil(offsetHigh) + 1);
        expect(Math.abs(row.clock_offset_s!)).toBeGreaterThan(60);
        // The raw scan itself carries the flag, whether or not it created attendance (these students
        // are enrolled only since 30 days ago; clock-offset.evidence.test.ts covers the cases where
        // every wrong-clock scan creates attendance).
        expect(row.flags).toContain('clock_offset');

        // If the scan created attendance, the event keeps the station time and carries the flag;
        // the session is marked for review. Nothing is moved onto the server clock.
        if (row.attendance_event_id) {
          const ev = await api.ownerDb.query<{ effective_time: Date; flags: string[] }>(
            `SELECT effective_time, flags FROM attendance_event WHERE attendance_event_id = $1`,
            [row.attendance_event_id],
          );
          expect(ev.rows[0]!.effective_time.toISOString()).toBe(sentAt.toISOString());
          expect(ev.rows[0]!.flags).toContain('clock_offset');
          const sess = await api.ownerDb.query<{ flags: string[] }>(
            `SELECT flags FROM attendance_session WHERE center_id = $1`,
            [centerId],
          );
          for (const x of sess.rows)
            expect(x.flags).toEqual(expect.arrayContaining(['clock_offset', 'needs_review']));
        }
        // No ledger row anywhere carries a rewritten capture time for this scan.
        const rewritten = await api.ownerDb.query(
          `SELECT 1 FROM attendance_event WHERE scan_id = $1 AND effective_time <> $2`,
          [e.event_id, sentAt],
        );
        expect(rewritten.rows).toHaveLength(0);
      });
    }
  });
});
