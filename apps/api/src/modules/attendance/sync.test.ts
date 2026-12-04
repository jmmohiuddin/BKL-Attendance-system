import { beforeAll, describe, expect, it } from 'vitest';
import type { ScanBatchResult, ScanResult } from '@bkl/contracts';
import { scopeFor, withTransaction } from '../../core/db/tx.ts';
import { useTestApp } from '../../core/testing/app.ts';
import {
  createCenter,
  createCredential,
  createDevice,
  createStudent,
  createUser,
  type TestUser,
} from '../../core/testing/factories.ts';
import { signIn, type TestSession } from '../../core/testing/session.ts';
import { localDate } from '../../core/time/index.ts';
import { checkSessionRebuild, runIntegrityChecks } from './reconciliation.ts';
import { loadCenterConfig, newId } from './repo.ts';

/**
 * WP-C4 offline sync: late and out-of-order scans are re-applied in capture order, changed sessions
 * are flagged, duplicates are dropped by event ID for all time, and the daily integrity checks
 * reconcile station sequences and rebuild sessions from events (FR-099, BR-ATT-032, NFR-029, OPS-021).
 */

function noonZone(now = new Date()): string {
  const offset = 12 - now.getUTCHours();
  if (offset === 0) return 'Etc/UTC';
  return offset > 0 ? `Etc/GMT-${offset}` : `Etc/GMT+${-offset}`;
}
// One base instant per file so durations between test timestamps are exact whole minutes.
const T0 = Date.now();
const minutesAgo = (m: number) => new Date(T0 - m * 60_000);
const DAY = 86_400_000;

interface Center {
  centerId: string;
  zone: string;
  token: string;
  deviceId: string;
  seq: number;
}

interface Envelope {
  event_id: string;
  station_id: string;
  occurred_at: string;
  sequence: number;
  value: string;
  offline?: boolean;
  provisional_outcome?: string;
}

describe('offline sync and integrity (WP-C4)', () => {
  const ctx = useTestApp();
  let admin: TestUser;
  let hq: TestSession;

  const setSetting = (center: string, key: string, value: unknown) =>
    ctx.ownerDb.query(
      `INSERT INTO configuration (center_id, key, value, changed_by) VALUES ($1, $2, $3, $4)`,
      [center, key, JSON.stringify(value), admin.userId],
    );

  async function newCenter(settings: Record<string, unknown> = {}): Promise<Center> {
    const zone = noonZone();
    const { centerId } = await createCenter(ctx.ownerDb, { timeZone: zone });
    const d = await createDevice(ctx.ownerDb, { centerId });
    await setSetting(centerId, 'clock_tolerance_s', 3600);
    for (const [k, v] of Object.entries(settings)) await setSetting(centerId, k, v);
    return { centerId, zone, token: d.token!, deviceId: d.deviceId, seq: 1 };
  }

  async function newStudent(c: Center) {
    const { studentId } = await createStudent(ctx.ownerDb, {
      centerId: c.centerId,
      createdBy: admin.userId,
    });
    const { value } = await createCredential(ctx.ownerDb, ctx.config, {
      studentId,
      centerId: c.centerId,
      createdBy: admin.userId,
    });
    return { studentId, value };
  }

  const envelope = (
    c: Center,
    value: string,
    at: Date,
    extra: Partial<Envelope> = {},
  ): Envelope => ({
    event_id: newId(),
    station_id: c.deviceId,
    occurred_at: at.toISOString(),
    sequence: c.seq++,
    value,
    ...extra,
  });
  const offline = (c: Center, value: string, at: Date, provisional: string) =>
    envelope(c, value, at, { offline: true, provisional_outcome: provisional });

  const send = (c: Center, payload: Envelope | { batch: Envelope[] }, key?: string) =>
    ctx.app.inject({
      method: 'POST',
      url: '/api/v1/scans',
      headers: {
        authorization: `Bearer ${c.token}`,
        'idempotency-key': key ?? ('batch' in payload ? newId() : payload.event_id),
      },
      payload,
    });

  const sessionsOf = async (studentId: string) =>
    (
      await ctx.ownerDb.query<{
        session_id: string;
        business_date: string;
        state: string;
        flags: string[];
        version: number;
        duration_seconds: number | null;
        arrival_event_id: string;
        departure_event_id: string | null;
        state_before_void: string | null;
      }>(
        `SELECT session_id, business_date, state, flags, version, duration_seconds, arrival_event_id,
                departure_event_id, state_before_void
           FROM attendance_session WHERE student_id = $1 ORDER BY arrival_time, created_at`,
        [studentId],
      )
    ).rows;

  const rebuild = (c: Center, date = localDate(new Date(), c.zone)) =>
    withTransaction(ctx.appDb, scopeFor([c.centerId], 'test'), async (tx) => {
      const cfg = await loadCenterConfig(tx, ctx.app.services.settings, c.centerId);
      return checkSessionRebuild(tx, cfg, date, new Date());
    });

  beforeAll(async () => {
    admin = await createUser(ctx.ownerDb, ctx.config, { roles: [{ role: 'hq_admin' }], mfa: true });
    hq = await signIn(ctx.app, ctx.ownerDb, admin);
  });

  it('TC-OFF-001 FR-099 an offline batch is applied in capture order and flagged late_sync', async () => {
    const c = await newCenter();
    const s = await newStudent(c);
    const dep = offline(c, s.value, minutesAgo(20), 'departure');
    const arr = offline(c, s.value, minutesAgo(50), 'arrival');
    // Sent out of order on purpose: the server sorts by occurred_at, then sequence.
    const r = await send(c, { batch: [dep, arr] });
    expect(r.statusCode).toBe(200);
    const results = r.json<ScanBatchResult>().results as ScanResult[];
    expect(results.map((x) => [x.event_id, x.outcome])).toEqual([
      [dep.event_id, 'departure'],
      [arr.event_id, 'arrival'],
    ]);
    const [session] = await sessionsOf(s.studentId);
    expect(session!.state).toBe('closed');
    expect(session!.flags).toContain('late_sync');
    expect(session!.flags).not.toContain('sync_conflict');
    expect(session!.duration_seconds).toBe(30 * 60);
    const ev = await ctx.ownerDb.query(
      `SELECT flags FROM attendance_event WHERE attendance_event_id = $1`,
      [session!.arrival_event_id],
    );
    expect(ev.rows[0]!.flags).toContain('late_sync');
    const raw = await ctx.ownerDb.query(
      `SELECT offline, provisional_outcome FROM raw_scan_event WHERE scan_id = $1`,
      [arr.event_id],
    );
    expect(raw.rows[0]).toEqual({ offline: true, provisional_outcome: 'arrival' });
    // The synced departure is an ordinary close for downstream consumers (outbox, live feed).
    const outbox = await ctx.ownerDb.query<{ event_type: string }>(
      `SELECT event_type FROM outbox WHERE aggregate_id = $1 ORDER BY created_at`,
      [session!.session_id],
    );
    expect(outbox.rows.map((x) => x.event_type)).toEqual([
      'attendance.session.opened',
      'attendance.session.closed',
    ]);
    expect((await rebuild(c)).ok).toBe(true);
  });

  it('TC-OFF-001 BR-ATT-032 FR-099 a late scan that changes meaning re-derives events and flags the session', async () => {
    const c = await newCenter();
    const s = await newStudent(c);
    // The station was offline at 40 min ago; the server first saw only the scan 10 min ago.
    const live = await send(c, envelope(c, s.value, minutesAgo(10)));
    expect(live.json<ScanResult>().outcome).toBe('arrival');
    const [before] = await sessionsOf(s.studentId);
    const late = offline(c, s.value, minutesAgo(40), 'arrival');
    const r = await send(c, late);
    expect(r.json<ScanResult>().outcome).toBe('arrival');

    const sessions = await sessionsOf(s.studentId);
    const voided = sessions.find((x) => x.session_id === before!.session_id)!;
    expect(voided.state).toBe('voided');
    expect(voided.state_before_void).toBe('open');
    expect(voided.flags).toEqual(expect.arrayContaining(['sync_conflict', 'needs_review']));
    const rebuilt = sessions.find((x) => x.state !== 'voided')!;
    expect(rebuilt.state).toBe('closed');
    expect(rebuilt.duration_seconds).toBe(30 * 60);
    expect(rebuilt.flags).toEqual(expect.arrayContaining(['sync_conflict', 'needs_review']));

    // The earlier arrival event is superseded; a system event records the new meaning (departure).
    const old = await ctx.ownerDb.query(
      `SELECT status FROM attendance_event WHERE attendance_event_id = $1`,
      [before!.arrival_event_id],
    );
    expect(old.rows[0]!.status).toBe('superseded');
    const replacement = await ctx.ownerDb.query(
      `SELECT type, source, source_ref, supersedes, status FROM attendance_event WHERE attendance_event_id = $1`,
      [rebuilt.departure_event_id],
    );
    expect(replacement.rows[0]).toEqual({
      type: 'departure',
      source: 'system',
      source_ref: live.json<ScanResult>().event_id,
      supersedes: before!.arrival_event_id,
      status: 'effective',
    });
    const re = await ctx.ownerDb.query(
      `SELECT previous_outcome, new_outcome, trigger_scan_id FROM scan_reinterpretation WHERE scan_id = $1`,
      [live.json<ScanResult>().event_id],
    );
    expect(re.rows).toEqual([
      { previous_outcome: 'arrival', new_outcome: 'departure', trigger_scan_id: late.event_id },
    ]);
    // Staff see the reinterpretation in the raw scan log; the raw ledger itself is unchanged.
    const lead = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'center_lead', centerId: c.centerId }],
      mfa: true,
    });
    const leadSession = await signIn(ctx.app, ctx.ownerDb, lead);
    const log = await leadSession.request({
      method: 'GET',
      url: `/api/v1/centers/${c.centerId}/scans`,
    });
    const items = log.json<{ items: Array<Record<string, unknown>> }>().items;
    expect(items.find((i) => i.scan_id === live.json<ScanResult>().event_id)).toMatchObject({
      outcome: 'arrival',
      reinterpreted_as: 'departure',
    });
    const audit = await ctx.ownerDb.query(
      `SELECT count(*)::int AS n FROM audit_event WHERE action = 'attendance.replayed' AND object_id = $1`,
      [late.event_id],
    );
    expect(audit.rows[0]!.n).toBe(1);
    expect((await rebuild(c)).ok).toBe(true);
  });

  it('TC-RES-017 FR-099 BR-ATT-017 a re-sent batch is dropped by event ID for all time', async () => {
    const c = await newCenter();
    const s = await newStudent(c);
    const batch = [
      offline(c, s.value, minutesAgo(50), 'arrival'),
      offline(c, s.value, minutesAgo(20), 'departure'),
    ];
    const first = await send(c, { batch });
    const count = async () =>
      (
        await ctx.ownerDb.query(
          `SELECT (SELECT count(*) FROM raw_scan_event WHERE center_id = $1)::int AS raw,
                  (SELECT count(*) FROM attendance_event WHERE center_id = $1)::int AS events,
                  (SELECT count(*) FROM attendance_session WHERE center_id = $1)::int AS sessions`,
          [c.centerId],
        )
      ).rows[0];
    const before = await count();
    const again = await send(c, { batch });
    expect(again.json()).toEqual(first.json());
    await ctx.ownerDb.query(`DELETE FROM idempotency_key WHERE principal = $1`, [c.deviceId]);
    const afterExpiry = await send(c, { batch });
    expect(
      (afterExpiry.json<ScanBatchResult>().results as ScanResult[]).map((x) => x.outcome),
    ).toEqual(['arrival', 'departure']);
    expect(await count()).toEqual(before);
  });

  it('FR-099 BR-ATT-015 scans of an earlier day are applied to that day; an open visit is day-closed', async () => {
    const c = await newCenter();
    const a = await newStudent(c);
    const b = await newStudent(c);
    const yesterday = (m: number) => new Date(T0 - DAY - m * 60_000);
    const r = await send(c, {
      batch: [
        offline(c, a.value, yesterday(60), 'arrival'),
        offline(c, a.value, yesterday(20), 'departure'),
        offline(c, b.value, yesterday(50), 'arrival'),
      ],
    });
    expect((r.json<ScanBatchResult>().results as ScanResult[]).map((x) => x.outcome)).toEqual([
      'arrival',
      'departure',
      'arrival',
    ]);
    const day = localDate(yesterday(60), c.zone);
    const [closed] = await sessionsOf(a.studentId);
    expect(closed).toMatchObject({
      business_date: day,
      state: 'closed',
      duration_seconds: 40 * 60,
    });
    const [incomplete] = await sessionsOf(b.studentId);
    expect(incomplete).toMatchObject({ business_date: day, state: 'incomplete' });
    expect(incomplete!.flags).toEqual(
      expect.arrayContaining(['needs_review', 'departure_not_recorded', 'late_sync']),
    );
    expect((await rebuild(c, day)).ok).toBe(true);
  });

  it('BR-ATT-032 a day already corrected by staff is not rebuilt: the late scan is flagged out of order', async () => {
    const c = await newCenter();
    const s = await newStudent(c);
    const yesterday = (m: number) => new Date(T0 - DAY - m * 60_000);
    await send(c, offline(c, s.value, yesterday(60), 'arrival'));
    const [incomplete] = await sessionsOf(s.studentId);
    const lead = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'center_lead', centerId: c.centerId }],
      mfa: true,
    });
    const leadSession = await signIn(ctx.app, ctx.ownerDb, lead);
    const resolved = await leadSession.request({
      method: 'POST',
      url: `/api/v1/sessions/${incomplete!.session_id}/resolution`,
      payload: {
        resolution: 'departure_known',
        departure_time: yesterday(10).toISOString(),
        source: 'staff',
        reason_code: 'missed_scan',
        version: incomplete!.version,
      },
    });
    expect(resolved.statusCode).toBe(200);
    const late = offline(c, s.value, yesterday(30), 'departure');
    const r = await send(c, late);
    expect(r.json<ScanResult>().outcome).toBe('ignored_repeat');
    const raw = await ctx.ownerDb.query(
      `SELECT reason, flags, attendance_event_id FROM raw_scan_event WHERE scan_id = $1`,
      [late.event_id],
    );
    expect(raw.rows[0]).toMatchObject({ reason: 'out_of_order_scan', attendance_event_id: null });
    expect(raw.rows[0]!.flags).toEqual(expect.arrayContaining(['out_of_order', 'needs_review']));
    const [after] = await sessionsOf(s.studentId);
    expect(after!.state).toBe('closed');
    expect(after!.flags).toEqual(expect.arrayContaining(['sync_conflict', 'needs_review']));
  });

  it('TC-INT-007 DATA-007 OPS-021 after a P3 replay the sessions rebuild exactly from events', async () => {
    const c = await newCenter({ multi_visit_policy: 'P3', reentry_gap_s: 900 });
    const s = await newStudent(c);
    await send(c, envelope(c, s.value, minutesAgo(60)));
    await send(c, envelope(c, s.value, minutesAgo(40)));
    const reentry = offline(c, s.value, minutesAgo(35), 'arrival');
    expect((await send(c, reentry)).json<ScanResult>().outcome).toBe('arrival');
    const [merged] = await sessionsOf(s.studentId);
    expect(merged!.state).toBe('open');
    expect(merged!.flags).toContain('re_entry_merged');
    const ev = await ctx.ownerDb.query(
      `SELECT e.supersedes, d.status AS merged_status
         FROM attendance_event e JOIN attendance_event d ON d.attendance_event_id = e.supersedes
        WHERE e.scan_id = $1`,
      [reentry.event_id],
    );
    expect(ev.rows[0]!.merged_status).toBe('superseded');
    expect((await rebuild(c)).ok).toBe(true);
    await send(c, envelope(c, s.value, minutesAgo(10)));
    const [closed] = await sessionsOf(s.studentId);
    expect(closed!.state).toBe('closed');
    expect(closed!.duration_seconds).toBe((50 - 5) * 60);
    const check = await rebuild(c);
    expect(check).toMatchObject({ ok: true, detail: { mismatch_count: 0, stored_sessions: 1 } });
  });

  it('TC-RES-016 NFR-014 FR-099 a sync retried ten times creates every record exactly once', async () => {
    const c = await newCenter();
    const a = await newStudent(c);
    const b = await newStudent(c);
    const batch = [
      offline(c, a.value, minutesAgo(70), 'arrival'),
      offline(c, b.value, minutesAgo(65), 'arrival'),
      offline(c, a.value, minutesAgo(30), 'departure'),
    ];
    const first = await send(c, { batch });
    for (let i = 0; i < 9; i++) {
      // Each retry is a fresh request (new batch key) after an interrupted response.
      const again = await send(c, { batch });
      expect(again.statusCode).toBe(200);
      expect(again.json()).toEqual(first.json());
    }
    const counts = await ctx.ownerDb.query(
      `SELECT (SELECT count(*) FROM raw_scan_event WHERE center_id = $1)::int AS raw,
              (SELECT count(*) FROM attendance_event WHERE center_id = $1)::int AS events,
              (SELECT count(*) FROM attendance_session WHERE center_id = $1)::int AS sessions`,
      [c.centerId],
    );
    expect(counts.rows[0]).toEqual({ raw: 3, events: 3, sessions: 2 });
  });

  it('BR-ATT-032 a replay that changes nothing leaves a merged P3 visit untouched', async () => {
    const c = await newCenter({ multi_visit_policy: 'P3', reentry_gap_s: 900 });
    const s = await newStudent(c);
    await send(c, envelope(c, s.value, minutesAgo(60)));
    await send(c, envelope(c, s.value, minutesAgo(40)));
    await send(c, envelope(c, s.value, minutesAgo(35))); // re-entry merged
    const [before] = await sessionsOf(s.studentId);
    expect(before!.flags).toContain('re_entry_merged');
    const outboxCount = async () =>
      (
        await ctx.ownerDb.query(`SELECT count(*)::int AS n FROM outbox WHERE aggregate_id = $1`, [
          before!.session_id,
        ])
      ).rows[0]!.n as number;
    const outboxBefore = await outboxCount();
    // A buffered repeat inside the arrival guard of the re-entry: same meaning for every scan.
    const late = offline(c, s.value, minutesAgo(34), 'ignored_repeat');
    expect((await send(c, late)).json<ScanResult>().outcome).toBe('ignored_repeat');
    const [after] = await sessionsOf(s.studentId);
    expect(after!.version).toBe(before!.version);
    expect(await outboxCount()).toBe(outboxBefore);
  });

  it('BR-ATT-032 BR-ATT-028 a visit voided by staff is never resurrected by a late scan', async () => {
    const c = await newCenter();
    const s = await newStudent(c);
    const yesterday = (m: number) => new Date(T0 - DAY - m * 60_000);
    await send(c, offline(c, s.value, yesterday(60), 'arrival'));
    const [incomplete] = await sessionsOf(s.studentId);
    const lead = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'center_lead', centerId: c.centerId }],
      mfa: true,
    });
    const leadSession = await signIn(ctx.app, ctx.ownerDb, lead);
    const voided = await leadSession.request({
      method: 'POST',
      url: `/api/v1/sessions/${incomplete!.session_id}/resolution`,
      payload: {
        resolution: 'void',
        reason_code: 'duplicate_scan',
        version: incomplete!.version,
      },
    });
    expect(voided.statusCode).toBe(200);
    const late = offline(c, s.value, yesterday(20), 'departure');
    expect((await send(c, late)).json<ScanResult>().outcome).toBe('ignored_repeat');
    const sessions = await sessionsOf(s.studentId);
    expect(sessions.map((x) => x.state)).toEqual(['voided']);
    const effective = await ctx.ownerDb.query(
      `SELECT count(*)::int AS n FROM attendance_event WHERE student_id = $1 AND status = 'effective'`,
      [s.studentId],
    );
    expect(effective.rows[0]!.n).toBe(0);
    const raw = await ctx.ownerDb.query(`SELECT reason FROM raw_scan_event WHERE scan_id = $1`, [
      late.event_id,
    ]);
    expect(raw.rows[0]!.reason).toBe('out_of_order_scan');
  });

  it('BR-ATT-032 a correction record on the day also stops the automatic rebuild', async () => {
    const c = await newCenter();
    const s = await newStudent(c);
    const yesterday = (m: number) => new Date(T0 - DAY - m * 60_000);
    await send(c, offline(c, s.value, yesterday(60), 'arrival'));
    const [session] = await sessionsOf(s.studentId);
    // A correction proposed through the corrections workflow (pending approval, nothing applied yet).
    await ctx.ownerDb.query(
      `INSERT INTO correction (center_id, type, target_ids, student_id, session_id, business_date,
              reason_code, actor_id, approval_status, period_state)
       VALUES ($1, 'add_departure', ARRAY[$2::uuid], $3, $2, $4, 'missed_scan', $5, 'pending', 'open')`,
      [c.centerId, session!.session_id, s.studentId, session!.business_date, admin.userId],
    );
    const late = offline(c, s.value, yesterday(20), 'departure');
    expect((await send(c, late)).json<ScanResult>().outcome).toBe('ignored_repeat');
    const [after] = await sessionsOf(s.studentId);
    expect(after!.state).toBe('incomplete');
    expect(after!.flags).toEqual(expect.arrayContaining(['sync_conflict', 'needs_review']));
  });

  it('NFR-013 an offline scan of an unknown code is logged as a rejection, never replayed', async () => {
    const c = await newCenter();
    const e = offline(c, 'LOST-CODE-404', minutesAgo(5), 'unknown');
    const r = await send(c, e);
    expect(r.json<ScanResult>().outcome).toBe('unknown');
    const raw = await ctx.ownerDb.query(
      `SELECT offline, value_masked FROM raw_scan_event WHERE scan_id = $1`,
      [e.event_id],
    );
    expect(raw.rows[0]).toEqual({ offline: true, value_masked: '•••404' });
  });

  it('TC-OPS-018 TC-NFR-009 NFR-029 OPS-021 the daily reconciliation reports station sequence gaps', async () => {
    const c = await newCenter();
    const s = await newStudent(c);
    await send(c, envelope(c, s.value, minutesAgo(30), { sequence: 1 }));
    await send(c, envelope(c, s.value, minutesAgo(29), { sequence: 2 }));
    await send(c, envelope(c, s.value, minutesAgo(10), { sequence: 5 }));
    const date = localDate(new Date(), c.zone);
    const result = await withTransaction(ctx.appDb, scopeFor([c.centerId], 'test'), (tx) =>
      runIntegrityChecks(tx, ctx.app.services.settings, c.centerId, date, new Date()),
    );
    expect(result).toEqual({ sessionRebuild: true, stationReconciliation: false });
    const r = await hq.request({
      method: 'GET',
      url: `/api/v1/centers/${c.centerId}/integrity-checks?date=${date}`,
    });
    expect(r.statusCode).toBe(200);
    const station = r
      .json<{ items: Array<{ kind: string; status: string; detail: { stations: unknown[] } }> }>()
      .items.find((i) => i.kind === 'station_reconciliation')!;
    expect(station.status).toBe('mismatch');
    expect(station.detail.stations[0]).toMatchObject({
      device_id: c.deviceId,
      received_scans: 3,
      first_sequence: 1,
      last_sequence: 5,
      missing_sequence_count: 2,
      missing_sequences: [3, 4],
      status: 'mismatch',
    });
  });
  it('FR-098 NFR-013 a code revoked while the station was offline: accepted provisionally, refused on sync and surfaced for review even after midnight', async () => {
    const c = await newCenter();
    const { studentId } = await createStudent(ctx.ownerDb, {
      centerId: c.centerId,
      createdBy: admin.userId,
    });
    const { value, credentialId } = await createCredential(ctx.ownerDb, ctx.config, {
      studentId,
      centerId: c.centerId,
      createdBy: admin.userId,
    });
    await ctx.ownerDb.query(
      `UPDATE scan_credential SET status = 'revoked' WHERE credential_id = $1`,
      [credentialId],
    );
    // Captured yesterday while offline (the station's roster still had the code); synced today.
    const e = offline(c, value, new Date(Date.now() - DAY), 'arrival');
    const r = await send(c, e);
    expect(r.statusCode, r.body).toBe(200);
    expect(r.json<ScanResult>()).toMatchObject({
      outcome: 'revoked',
      display: { family: 'ask_teacher' },
    });
    const raw = await ctx.ownerDb.query(
      `SELECT outcome, provisional_outcome, offline, reason, attendance_event_id
         FROM raw_scan_event WHERE scan_id = $1`,
      [e.event_id],
    );
    expect(raw.rows[0]).toEqual({
      outcome: 'revoked',
      provisional_outcome: 'arrival',
      offline: true,
      reason: 'credential_revoked',
      attendance_event_id: null,
    });
    expect(await sessionsOf(studentId)).toEqual([]);

    const attention = await hq.request({
      method: 'GET',
      url: `/api/v1/centers/${c.centerId}/attention`,
    });
    expect(attention.statusCode, attention.body).toBe(200);
    const item = attention
      .json<{
        items: Array<{ kind: string; scan_id: string | null; detail: Record<string, unknown> }>;
      }>()
      .items.find((i) => i.scan_id === e.event_id);
    expect(item).toBeDefined();
    expect(item!.kind).toBe('rejected_scan');
    expect(item!.detail).toMatchObject({
      offline: true,
      reason: 'credential_revoked',
      provisional_outcome: 'arrival',
      provisional_overturned: true,
    });
  });
});
