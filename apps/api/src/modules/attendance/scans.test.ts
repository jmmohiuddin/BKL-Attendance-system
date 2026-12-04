import { beforeAll, describe, expect, it } from 'vitest';
import type { ScanBatchResult, ScanResult } from '@bkl/contracts';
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
import { scopeFor, withTransaction } from '../../core/db/tx.ts';
import { newId } from './repo.ts';

/**
 * WP-C1/C2 scan ingestion: POST /api/v1/scans (INTEGRATION_CONTRACTS §5, DOC-015, IMP-010).
 * Times are chosen around local noon (a per-run Etc/GMT zone) so that scans never straddle a day.
 */

function noonZone(now = new Date()): string {
  const offset = 12 - now.getUTCHours();
  if (offset === 0) return 'Etc/UTC';
  return offset > 0 ? `Etc/GMT-${offset}` : `Etc/GMT+${-offset}`;
}
const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000);

interface Station {
  deviceId: string;
  token: string;
  seq: number;
}

describe('POST /api/v1/scans', () => {
  const ctx = useTestApp();
  let admin: TestUser;
  let lead: TestSession;
  let staff: TestSession;
  let centerId: string;
  let otherCenterId: string;
  let station: Station;
  let otherStation: Station;

  const setSetting = (center: string, key: string, value: unknown) =>
    ctx.ownerDb.query(
      `INSERT INTO configuration (center_id, key, value, changed_by) VALUES ($1, $2, $3, $4)`,
      [center, key, JSON.stringify(value), admin.userId],
    );

  async function newCenter(settings: Record<string, unknown> = {}) {
    const { centerId: id } = await createCenter(ctx.ownerDb, { timeZone: noonZone() });
    const d = await createDevice(ctx.ownerDb, { centerId: id });
    await setSetting(id, 'clock_tolerance_s', 3600);
    for (const [k, v] of Object.entries(settings)) await setSetting(id, k, v);
    return { centerId: id, station: { deviceId: d.deviceId, token: d.token!, seq: 1 } };
  }

  async function newStudent(center: string, shortName = 'Rafi') {
    const { studentId } = await createStudent(ctx.ownerDb, {
      centerId: center,
      createdBy: admin.userId,
      shortName,
    });
    const { value, credentialId } = await createCredential(ctx.ownerDb, ctx.config, {
      studentId,
      centerId: center,
      createdBy: admin.userId,
    });
    return { studentId, value, credentialId };
  }

  function scan(
    st: Station,
    value: string,
    o: {
      at?: Date;
      seq?: number;
      offline?: boolean;
      eventId?: string;
      key?: string | null;
      stationId?: string;
    } = {},
  ) {
    const eventId = o.eventId ?? newId();
    return ctx.app.inject({
      method: 'POST',
      url: '/api/v1/scans',
      headers: {
        authorization: `Bearer ${st.token}`,
        ...(o.key === null ? {} : { 'idempotency-key': o.key ?? eventId }),
      },
      payload: {
        event_id: eventId,
        station_id: o.stationId ?? st.deviceId,
        occurred_at: (o.at ?? new Date()).toISOString(),
        sequence: o.seq ?? st.seq++,
        value,
        ...(o.offline ? { offline: true } : {}),
      },
    });
  }

  const sessionsOf = async (studentId: string) =>
    (
      await ctx.ownerDb.query<{
        session_id: string;
        state: string;
        flags: string[];
        duration_seconds: number | null;
        arrival_event_id: string;
        departure_event_id: string | null;
        gaps: unknown[];
      }>(
        `SELECT session_id, state, flags, duration_seconds, arrival_event_id, departure_event_id, gaps
           FROM attendance_session WHERE student_id = $1 ORDER BY arrival_time`,
        [studentId],
      )
    ).rows;

  beforeAll(async () => {
    admin = await createUser(ctx.ownerDb, ctx.config, { roles: [{ role: 'hq_admin' }], mfa: true });
    const a = await newCenter();
    centerId = a.centerId;
    station = a.station;
    const b = await newCenter();
    otherCenterId = b.centerId;
    otherStation = b.station;
    const leadUser = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'center_lead', centerId }],
      mfa: true,
    });
    lead = await signIn(ctx.app, ctx.ownerDb, leadUser);
    const staffUser = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'center_staff', centerId }],
    });
    staff = await signIn(ctx.app, ctx.ownerDb, staffUser);
  });

  it('TC-ARR-001 TC-DATA-003 FR-018 BR-ATT-005 DATA-005 API-003 first scan records an arrival, opens a session and audits it', async () => {
    const s = await newStudent(centerId);
    const r = await scan(station, s.value, { at: minutesAgo(40) });
    expect(r.statusCode).toBe(200);
    const body = r.json<ScanResult>();
    expect(body.outcome).toBe('arrival');
    // confirmation_mode defaults to short_name (FR-034): arrivals show the approved short name.
    expect(body.display).toEqual({ family: 'youre_in', short_name: 'Rafi' });
    const sessions = await sessionsOf(s.studentId);
    expect(sessions).toHaveLength(1);
    expect(sessions[0]!.state).toBe('open');
    const raw = await ctx.ownerDb.query(
      `SELECT outcome, reason, rule, value_masked, attendance_event_id, session_id FROM raw_scan_event WHERE scan_id = $1`,
      [body.event_id],
    );
    expect(raw.rows[0]).toMatchObject({
      outcome: 'arrival',
      reason: 'arrival_accepted',
      rule: 'BR-ATT-005',
      attendance_event_id: sessions[0]!.arrival_event_id,
      session_id: sessions[0]!.session_id,
    });
    expect(raw.rows[0]!.value_masked).toBe(`•••${s.value.slice(-3)}`);
    const ev = await ctx.ownerDb.query(
      `SELECT source, status, scan_id FROM attendance_event WHERE attendance_event_id = $1`,
      [sessions[0]!.arrival_event_id],
    );
    expect(ev.rows[0]).toEqual({ source: 'scan', status: 'effective', scan_id: body.event_id });
    const audit = await ctx.ownerDb.query(
      `SELECT after_summary FROM audit_event WHERE action = 'scan.recorded' AND object_id = $1`,
      [body.event_id],
    );
    expect(audit.rows).toHaveLength(1);
    expect(JSON.stringify(audit.rows[0]!.after_summary)).not.toContain(s.value);
    const live = await ctx.ownerDb.query<{ event_type: string }>(
      `SELECT event_type FROM live_feed WHERE data ->> 'scan_id' = $1 OR data ->> 'session_id' = $2 ORDER BY id`,
      [body.event_id, sessions[0]!.session_id],
    );
    expect(live.rows.map((x) => x.event_type)).toEqual(
      expect.arrayContaining(['scan', 'session.opened']),
    );
    const outbox = await ctx.ownerDb.query(
      `SELECT event_type, payload FROM outbox WHERE aggregate_id = $1`,
      [sessions[0]!.session_id],
    );
    expect(outbox.rows[0]!.event_type).toBe('attendance.session.opened');
    expect(outbox.rows[0]!.payload.schema_version).toBe('attendance.event.v1');
  });

  it('TC-DUP-001 FR-019 BR-ATT-007 a repeat inside the arrival guard is an ignored repeat linked to the session', async () => {
    const s = await newStudent(centerId);
    await scan(station, s.value, { at: minutesAgo(10) });
    const r = await scan(station, s.value, { at: minutesAgo(9) });
    expect(r.json<ScanResult>()).toMatchObject({
      outcome: 'ignored_repeat',
      display: { family: 'already_done' },
    });
    const sessions = await sessionsOf(s.studentId);
    expect(sessions).toHaveLength(1);
    const raw = await ctx.ownerDb.query(
      `SELECT reason, attendance_event_id, session_id FROM raw_scan_event WHERE scan_id = $1`,
      [r.json<ScanResult>().event_id],
    );
    expect(raw.rows[0]).toEqual({
      reason: 'repeat_within_arrival_guard',
      attendance_event_id: null,
      session_id: sessions[0]!.session_id,
    });
  });

  it('TC-DEP-001 TC-DATA-004 FR-020 BR-ATT-008 DATA-006 a scan after the guard closes the session with floor minutes', async () => {
    const s = await newStudent(centerId);
    const arrival = minutesAgo(70);
    const departure = new Date(arrival.getTime() + 58 * 60_000 + 59_000); // 58 min 59 s, in the past
    await scan(station, s.value, { at: arrival });
    const r = await scan(station, s.value, { at: departure });
    expect(r.json<ScanResult>()).toMatchObject({
      outcome: 'departure',
      display: { family: 'goodbye' },
    });
    const [session] = await sessionsOf(s.studentId);
    expect(session!.state).toBe('closed');
    expect(session!.duration_seconds).toBe(58 * 60 + 59);
    const view = await lead.request({
      method: 'GET',
      url: `/api/v1/sessions/${session!.session_id}`,
    });
    expect(view.statusCode).toBe(200);
    expect(view.json()).toMatchObject({
      state: 'closed',
      duration_minutes: 58,
      so_far_min: null,
      departure: { source: 'scan' },
    });
    // DATA-006: two effective scan events, departure after arrival, linked to their raw scans.
    const events = await ctx.ownerDb.query(
      `SELECT e.type, e.source, e.status, e.effective_time, r.attendance_event_id = e.attendance_event_id AS linked
         FROM attendance_event e JOIN raw_scan_event r ON r.scan_id = e.scan_id
        WHERE e.attendance_event_id IN ($1, $2) ORDER BY e.effective_time`,
      [session!.arrival_event_id, session!.departure_event_id],
    );
    expect(events.rows).toEqual([
      {
        type: 'arrival',
        source: 'scan',
        status: 'effective',
        effective_time: arrival,
        linked: true,
      },
      {
        type: 'departure',
        source: 'scan',
        status: 'effective',
        effective_time: departure,
        linked: true,
      },
    ]);
  });

  it('TC-DUP-002 FR-021 BR-ATT-010 a repeat inside the departure guard is ignored', async () => {
    const s = await newStudent(centerId);
    await scan(station, s.value, { at: minutesAgo(30) });
    await scan(station, s.value, { at: minutesAgo(20) });
    const r = await scan(station, s.value, { at: minutesAgo(19) });
    expect(r.json<ScanResult>().outcome).toBe('ignored_repeat');
    expect(await sessionsOf(s.studentId)).toHaveLength(1);
  });

  it('TC-MVS-001 FR-022 BR-ATT-011 P2 (default) a later return opens a second visit', async () => {
    const s = await newStudent(centerId);
    await scan(station, s.value, { at: minutesAgo(60) });
    await scan(station, s.value, { at: minutesAgo(50) });
    const r = await scan(station, s.value, { at: minutesAgo(10) });
    expect(r.json<ScanResult>().outcome).toBe('arrival');
    const sessions = await sessionsOf(s.studentId);
    expect(sessions.map((x) => x.state)).toEqual(['closed', 'open']);
    expect(sessions[1]!.flags).toContain('second_visit');
  });

  it('TC-MVS-002 FR-022 BR-ATT-011 P1 a return after check-out is checked_out_today (ask teacher)', async () => {
    const c = await newCenter({ multi_visit_policy: 'P1' });
    const s = await newStudent(c.centerId);
    await scan(c.station, s.value, { at: minutesAgo(60) });
    await scan(c.station, s.value, { at: minutesAgo(50) });
    const r = await scan(c.station, s.value, { at: minutesAgo(10) });
    expect(r.json<ScanResult>()).toMatchObject({
      outcome: 'checked_out_today',
      display: { family: 'ask_teacher' },
    });
    expect(await sessionsOf(s.studentId)).toHaveLength(1);
  });

  it('FR-022 BR-ATT-011 P3 a re-entry within the gap reopens the visit and supersedes the departure', async () => {
    const c = await newCenter({ multi_visit_policy: 'P3', reentry_gap_s: 900 });
    const s = await newStudent(c.centerId);
    await scan(c.station, s.value, { at: minutesAgo(60) });
    await scan(c.station, s.value, { at: minutesAgo(40) });
    const [closed] = await sessionsOf(s.studentId);
    const r = await scan(c.station, s.value, { at: minutesAgo(35) });
    expect(r.json<ScanResult>().outcome).toBe('arrival');
    const sessions = await sessionsOf(s.studentId);
    expect(sessions).toHaveLength(1);
    expect(sessions[0]!.state).toBe('open');
    expect(sessions[0]!.flags).toContain('re_entry_merged');
    expect(sessions[0]!.gaps).toHaveLength(1);
    const dep = await ctx.ownerDb.query(
      `SELECT status FROM attendance_event WHERE attendance_event_id = $1`,
      [closed!.departure_event_id],
    );
    expect(dep.rows[0]!.status).toBe('superseded');
    const reentry = await ctx.ownerDb.query(
      `SELECT supersedes FROM attendance_event WHERE scan_id = $1`,
      [r.json<ScanResult>().event_id],
    );
    expect(reentry.rows[0]!.supersedes).toBe(closed!.departure_event_id);
    // Leaving again closes the merged visit; the gap is not counted (Track 9 §9).
    await scan(c.station, s.value, { at: minutesAgo(20) });
    const [final] = await sessionsOf(s.studentId);
    expect(final!.state).toBe('closed');
    expect(final!.duration_seconds).toBe((40 - 5) * 60);
  });

  it('FR-022 BR-ATT-011 P4 a second visit is allowed but needs review', async () => {
    const c = await newCenter({ multi_visit_policy: 'P4' });
    const s = await newStudent(c.centerId);
    await scan(c.station, s.value, { at: minutesAgo(60) });
    await scan(c.station, s.value, { at: minutesAgo(50) });
    await scan(c.station, s.value, { at: minutesAgo(10) });
    const sessions = await sessionsOf(s.studentId);
    expect(sessions[1]!.flags).toEqual(expect.arrayContaining(['second_visit', 'needs_review']));
  });

  describe('idempotency (API-004, BR-ATT-017)', () => {
    it('TC-DUP-004 TC-INT-002 FR-024 API-004 NFR-014 the same key and payload returns the original result without a second record', async () => {
      const s = await newStudent(centerId);
      const eventId = newId();
      const at = minutesAgo(5);
      const first = await scan(station, s.value, { eventId, at, seq: 9001 });
      const second = await scan(station, s.value, { eventId, at, seq: 9001 });
      expect(second.statusCode).toBe(200);
      expect(second.json()).toEqual(first.json());
      const n = await ctx.ownerDb.query(
        `SELECT count(*)::int AS n FROM raw_scan_event WHERE scan_id = $1`,
        [eventId],
      );
      expect(n.rows[0]!.n).toBe(1);
    });

    it('TC-DUP-006 FR-024 API-004 the same key with a different payload is 422 and raises an alert', async () => {
      const s = await newStudent(centerId);
      const eventId = newId();
      await scan(station, s.value, { eventId, seq: 9101 });
      const r = await scan(station, s.value, { eventId, seq: 9102 });
      expect(r.statusCode).toBe(422);
      expect(r.json().type).toMatch(/idempotency-key-mismatch$/);
      // FR-024: the conflict raises an alert (audit + staff attention), with the value masked only.
      const audit = await ctx.ownerDb.query<{ actor_type: string; after_summary: unknown }>(
        `SELECT actor_type, after_summary FROM audit_event
          WHERE action = 'scan.event_id_conflict' AND object_id = $1`,
        [eventId],
      );
      expect(audit.rows).toHaveLength(1);
      expect(audit.rows[0]!.actor_type).toBe('device');
      expect(JSON.stringify(audit.rows[0]!.after_summary)).not.toContain(s.value);
      const live = await ctx.ownerDb.query(
        `SELECT data FROM live_feed
          WHERE event_type = 'attention.changed' AND data ->> 'scan_id' = $1`,
        [eventId],
      );
      expect(live.rows.map((x) => (x.data as { reason: string }).reason)).toEqual([
        'event_id_conflict',
      ]);
      // The original record is untouched.
      const raw = await ctx.ownerDb.query(
        `SELECT sequence FROM raw_scan_event WHERE scan_id = $1`,
        [eventId],
      );
      expect(raw.rows).toEqual([{ sequence: 9101 }]);
    });

    it('TC-SEC-022 SEC-016 API-004 a missing Idempotency-Key is 400; a key different from event_id is 400', async () => {
      const s = await newStudent(centerId);
      expect((await scan(station, s.value, { key: null })).statusCode).toBe(400);
      const r = await scan(station, s.value, { key: newId() });
      expect(r.statusCode).toBe(400);
      expect(await sessionsOf(s.studentId)).toHaveLength(0);
    });

    it('TC-SEC-022 SEC-016 API-004 a request still in flight with the same key is 409', async () => {
      const s = await newStudent(centerId);
      const eventId = newId();
      const client = await ctx.ownerDb.connect();
      try {
        await client.query('BEGIN');
        await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [
          `idem:device:${station.deviceId}:${eventId}`,
        ]);
        const r = await scan(station, s.value, { eventId });
        expect(r.statusCode).toBe(409);
        expect(r.headers['retry-after']).toBe('1');
      } finally {
        await client.query('ROLLBACK');
        client.release();
      }
      expect((await scan(station, s.value, { eventId })).statusCode).toBe(200);
    });

    it('TC-DUP-004 FR-024 BR-ATT-017 duplicates are dropped by event ID for all time (after the key expired)', async () => {
      const s = await newStudent(centerId);
      const eventId = newId();
      const at = minutesAgo(3);
      const first = await scan(station, s.value, { eventId, at, seq: 9201 });
      await ctx.ownerDb.query(`DELETE FROM idempotency_key WHERE key = $1`, [eventId]);
      const again = await scan(station, s.value, { eventId, at, seq: 9201 });
      expect(again.statusCode).toBe(200);
      expect(again.json<ScanResult>().outcome).toBe(first.json<ScanResult>().outcome);
      expect(again.json<ScanResult>().recorded_at).toBe(first.json<ScanResult>().recorded_at);
      await ctx.ownerDb.query(`DELETE FROM idempotency_key WHERE key = $1`, [eventId]);
      const changed = await scan(station, `${s.value}X`, { eventId, at, seq: 9201 });
      expect(changed.statusCode).toBe(422);
      const n = await ctx.ownerDb.query(
        `SELECT count(*)::int AS n FROM raw_scan_event WHERE scan_id = $1`,
        [eventId],
      );
      expect(n.rows[0]!.n).toBe(1);
    });
    it('FR-013 BR-ATT-017 a dropped duplicate is logged as an attempt that a center lead can see, without a second ledger row', async () => {
      const s = await newStudent(centerId);
      const eventId = newId();
      const at = minutesAgo(2);
      const first = await scan(station, s.value, { eventId, at, seq: 9301 });
      expect(first.statusCode).toBe(200);
      // 1. Retry caught by the idempotency store; 2. retry after the key expired (ledger check).
      const replay = await scan(station, s.value, { eventId, at, seq: 9301 });
      expect(replay.json()).toEqual(first.json());
      await ctx.ownerDb.query(`DELETE FROM idempotency_key WHERE key = $1`, [eventId]);
      const late = await scan(station, s.value, { eventId, at, seq: 9301 });
      expect(late.json<ScanResult>().recorded_at).toBe(first.json<ScanResult>().recorded_at);

      const raw = await ctx.ownerDb.query<{ n: number }>(
        `SELECT count(*)::int AS n FROM raw_scan_event WHERE scan_id = $1`,
        [eventId],
      );
      expect(raw.rows[0]!.n).toBe(1);
      const log = await ctx.ownerDb.query<{ center_id: string; detail: Record<string, unknown> }>(
        `SELECT center_id, detail FROM station_status_log
          WHERE event = 'duplicate_dropped' AND detail ->> 'scan_id' = $1 ORDER BY id`,
        [eventId],
      );
      expect(log.rows.map((r) => r.detail.detected_by)).toEqual(['idempotency_replay', 'ledger']);
      for (const r of log.rows) {
        expect(r.center_id).toBe(centerId);
        expect(r.detail).toMatchObject({ sequence: 9301, received_at: expect.any(String) });
        expect(JSON.stringify(r.detail)).not.toContain(s.value);
      }
      // Visible to the center lead in the station activity (history), as device events.
      const day = new Intl.DateTimeFormat('en-CA', { timeZone: noonZone() }).format(new Date());
      const activity = await lead.request({
        method: 'GET',
        url: `/api/v1/history/activity?center_id=${centerId}&from=${day}&to=${day}&kind=device_event`,
      });
      expect(activity.statusCode, activity.body).toBe(200);
      const events = activity
        .json<{ items: Array<{ event: string }> }>()
        .items.filter((i) => i.event === 'duplicate_dropped');
      expect(events.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe('rejections are logged with a masked value and create no attendance (FR-013..FR-017)', () => {
    const expectNoAttendance = async (eventId: string, value: string) => {
      const raw = await ctx.ownerDb.query(
        `SELECT outcome, reason, value_masked, attendance_event_id FROM raw_scan_event WHERE scan_id = $1`,
        [eventId],
      );
      expect(raw.rows).toHaveLength(1);
      expect(raw.rows[0]!.attendance_event_id).toBeNull();
      expect(raw.rows[0]!.value_masked).not.toContain(value.slice(0, -3));
      const audit = await ctx.ownerDb.query(
        `SELECT after_summary FROM audit_event WHERE object_id = $1`,
        [eventId],
      );
      expect(JSON.stringify(audit.rows)).not.toContain(value);
      const live = await ctx.ownerDb.query(
        `SELECT data FROM live_feed WHERE data ->> 'scan_id' = $1`,
        [eventId],
      );
      expect(JSON.stringify(live.rows)).not.toContain(value);
      return raw.rows[0] as { outcome: string; reason: string };
    };

    it('TC-UNK-001 FR-014 BR-ATT-001 NFR-011 an unknown code is "unknown" (ask teacher)', async () => {
      const value = 'NOSUCHCODE123';
      const r = await scan(station, value);
      expect(r.statusCode).toBe(200);
      expect(r.json<ScanResult>()).toMatchObject({
        outcome: 'unknown',
        display: { family: 'ask_teacher' },
      });
      expect(await expectNoAttendance(r.json<ScanResult>().event_id, value)).toMatchObject({
        reason: 'unknown_code',
      });
    });

    it('TC-UNK-002 FR-003 FR-014 a value that fails the scan pattern is unknown (invalid identifier)', async () => {
      const value = 'bad value!';
      const r = await scan(station, value);
      expect(r.json<ScanResult>().outcome).toBe('unknown');
      expect(await expectNoAttendance(r.json<ScanResult>().event_id, value)).toMatchObject({
        reason: 'invalid_identifier',
      });
    });

    it('TC-UNK-003 FR-015 BR-ATT-002 a revoked or suspended credential is "revoked"', async () => {
      const s = await newStudent(centerId);
      await ctx.ownerDb.query(
        `UPDATE scan_credential SET status = 'suspended' WHERE credential_id = $1`,
        [s.credentialId],
      );
      const r1 = await scan(station, s.value);
      expect(r1.json<ScanResult>().outcome).toBe('revoked');
      expect(await expectNoAttendance(r1.json<ScanResult>().event_id, s.value)).toMatchObject({
        reason: 'credential_suspended',
      });
      await ctx.ownerDb.query(
        `UPDATE scan_credential SET status = 'revoked' WHERE credential_id = $1`,
        [s.credentialId],
      );
      const r2 = await scan(station, s.value);
      expect(await expectNoAttendance(r2.json<ScanResult>().event_id, s.value)).toMatchObject({
        outcome: 'revoked',
        reason: 'credential_revoked',
      });
      expect(await sessionsOf(s.studentId)).toHaveLength(0);
    });

    it('TC-UNK-004 FR-016 BR-ATT-003 an inactive student is "inactive"', async () => {
      const s = await newStudent(centerId);
      await ctx.ownerDb.query(`UPDATE student SET status = 'inactive' WHERE student_id = $1`, [
        s.studentId,
      ]);
      const r = await scan(station, s.value);
      expect(await expectNoAttendance(r.json<ScanResult>().event_id, s.value)).toMatchObject({
        outcome: 'inactive',
        reason: 'student_inactive',
      });
      expect(await sessionsOf(s.studentId)).toHaveLength(0);
    });

    it('TC-UNK-005 FR-017 BR-ATT-004 a student of another center is "other_center"', async () => {
      const s = await newStudent(otherCenterId);
      const r = await scan(station, s.value);
      expect(await expectNoAttendance(r.json<ScanResult>().event_id, s.value)).toMatchObject({
        outcome: 'other_center',
        reason: 'other_center',
      });
      expect(await sessionsOf(s.studentId)).toHaveLength(0);
    });

    it('TC-BR-004 TC-DATA-009 BR-ATT-034 DATA-018 FR-016 BR-ATT-003 a student without an active enrollment at the center is "inactive"', async () => {
      const s = await newStudent(centerId);
      await ctx.ownerDb.query(
        `UPDATE program_enrollment SET status = 'ended', end_date = current_date - 2 WHERE student_id = $1`,
        [s.studentId],
      );
      const r = await scan(station, s.value);
      expect(await expectNoAttendance(r.json<ScanResult>().event_id, s.value)).toMatchObject({
        outcome: 'inactive',
        reason: 'no_active_enrollment',
      });
    });
  });

  describe('pairing, durations and the immutable ledger (FR-013, FR-020, DATA-005..007)', () => {
    it('TC-DEP-002 FR-020 BR-ATT-009 arrival and departure pair by student across two codes', async () => {
      const s = await newStudent(centerId);
      const second = await createCredential(ctx.ownerDb, ctx.config, {
        studentId: s.studentId,
        centerId,
        createdBy: admin.userId,
      });
      expect(
        (await scan(station, s.value, { at: minutesAgo(30) })).json<ScanResult>().outcome,
      ).toBe('arrival');
      const dep = await scan(station, second.value, { at: minutesAgo(5) });
      expect(dep.json<ScanResult>().outcome).toBe('departure');
      const sessions = await sessionsOf(s.studentId);
      expect(sessions).toHaveLength(1);
      expect(sessions[0]).toMatchObject({ state: 'closed', duration_seconds: 25 * 60 });
      const raw = await ctx.ownerDb.query<{ credential_id: string }>(
        `SELECT credential_id FROM raw_scan_event WHERE student_id = $1 ORDER BY occurred_at`,
        [s.studentId],
      );
      expect(raw.rows.map((x) => x.credential_id)).toEqual([s.credentialId, second.credentialId]);
    });

    it('TC-DEP-003 BR-ATT-012 DATA-007 durations are stored in seconds and shown as whole minutes rounded down', async () => {
      const s = await newStudent(centerId);
      const arrival = new Date(Date.now() - (30 * 60 + 59) * 1000);
      await scan(station, s.value, { at: arrival });
      await scan(station, s.value, { at: new Date(arrival.getTime() + (25 * 60 + 59) * 1000) });
      const [session] = await sessionsOf(s.studentId);
      expect(session!.duration_seconds).toBe(25 * 60 + 59);
      const r = await lead.request({
        method: 'GET',
        url: `/api/v1/sessions/${session!.session_id}`,
      });
      expect(r.statusCode).toBe(200);
      expect(r.json()).toMatchObject({ state: 'closed', duration_minutes: 25, so_far_min: null });
    });

    it('TC-FR-002 TC-DATA-003 FR-013 DATA-005 the raw scan ledger is immutable and complete', async () => {
      const s = await newStudent(centerId);
      const eventId = newId();
      const at = minutesAgo(4);
      await scan(station, s.value, { eventId, at, seq: 4242 });
      const raw = await ctx.ownerDb.query(
        `SELECT device_id, center_id, credential_id, student_id, value_masked, value_hash IS NOT NULL AS hashed,
                occurred_at, recorded_at, received_at, sequence, outcome, attendance_event_id, reason, rule
           FROM raw_scan_event WHERE scan_id = $1`,
        [eventId],
      );
      const row = raw.rows[0]!;
      expect(row).toMatchObject({
        device_id: station.deviceId,
        center_id: centerId,
        credential_id: s.credentialId,
        student_id: s.studentId,
        hashed: true,
        sequence: 4242,
        outcome: 'arrival',
        reason: 'arrival_accepted',
        rule: 'BR-ATT-005',
      });
      expect((row.occurred_at as Date).getTime()).toBe(at.getTime());
      expect((row.received_at as Date).getTime()).toBeLessThanOrEqual(
        (row.recorded_at as Date).getTime(),
      );
      expect(row.attendance_event_id).not.toBeNull();
      for (const sql of [
        `UPDATE raw_scan_event SET outcome = 'unknown' WHERE scan_id = $1`,
        `DELETE FROM raw_scan_event WHERE scan_id = $1`,
      ]) {
        await expect(
          withTransaction(ctx.appDb, scopeFor([centerId], 'test'), (tx) =>
            tx.query(sql, [eventId]),
          ),
        ).rejects.toThrow();
        await expect(ctx.ownerDb.query(sql, [eventId])).rejects.toThrow();
      }
      // Attendance events allow only the effective -> voided/superseded transition (IMP-009).
      await expect(
        ctx.ownerDb.query(
          `UPDATE attendance_event SET effective_time = now() WHERE attendance_event_id = $1`,
          [row.attendance_event_id],
        ),
      ).rejects.toThrow();
    });

    it('FR-013 BR-ATT-016 a read suppressed by the station debounce is logged and never interpreted', async () => {
      const s = await newStudent(centerId);
      const eventId = newId();
      const r = await ctx.app.inject({
        method: 'POST',
        url: '/api/v1/scans',
        headers: { authorization: `Bearer ${station.token}`, 'idempotency-key': eventId },
        payload: {
          event_id: eventId,
          station_id: station.deviceId,
          occurred_at: new Date().toISOString(),
          sequence: station.seq++,
          value: s.value,
          provisional_outcome: 'suppressed',
        },
      });
      expect(r.statusCode).toBe(200);
      expect(r.json<ScanResult>()).toMatchObject({
        outcome: 'suppressed',
        display: { family: 'already_done' },
      });
      const raw = await ctx.ownerDb.query(
        `SELECT outcome, reason, student_id, attendance_event_id, value_masked FROM raw_scan_event WHERE scan_id = $1`,
        [eventId],
      );
      expect(raw.rows[0]).toEqual({
        outcome: 'suppressed',
        reason: 'debounce_suppressed',
        student_id: null,
        attendance_event_id: null,
        value_masked: `•••${s.value.slice(-3)}`,
      });
      expect(await sessionsOf(s.studentId)).toHaveLength(0);
    });

    it('TC-DUP-001 NFR-012 a burst of five scans in ten seconds records one arrival only', async () => {
      const s = await newStudent(centerId);
      const start = minutesAgo(2);
      const outcomes: string[] = [];
      for (let i = 0; i < 5; i++) {
        const r = await scan(station, s.value, { at: new Date(start.getTime() + i * 2_000) });
        outcomes.push(r.json<ScanResult>().outcome);
      }
      expect(outcomes).toEqual([
        'arrival',
        'ignored_repeat',
        'ignored_repeat',
        'ignored_repeat',
        'ignored_repeat',
      ]);
      expect(await sessionsOf(s.studentId)).toHaveLength(1);
      const events = await ctx.ownerDb.query(
        `SELECT count(*)::int AS n FROM attendance_event WHERE student_id = $1`,
        [s.studentId],
      );
      expect(events.rows[0]!.n).toBe(1);
    });

    it('TC-E2E-003 FR-014 FR-019 mixed outcomes at one station leave exactly the right attendance', async () => {
      const c = await newCenter();
      const a = await newStudent(c.centerId);
      const b = await newStudent(c.centerId);
      const elsewhere = await newStudent(otherCenterId);
      const plan: Array<[string, number, string]> = [
        [a.value, 50, 'arrival'],
        ['ZZ-NOT-A-CODE-1', 49, 'unknown'],
        [a.value, 48, 'ignored_repeat'],
        [b.value, 47, 'arrival'],
        [elsewhere.value, 46, 'other_center'],
        [a.value, 20, 'departure'],
        [a.value, 19, 'ignored_repeat'],
      ];
      const got: string[] = [];
      for (const [value, ago] of plan) {
        got.push(
          (await scan(c.station, value, { at: minutesAgo(ago) })).json<ScanResult>().outcome,
        );
      }
      expect(got).toEqual(plan.map((p) => p[2]));
      expect((await sessionsOf(a.studentId)).map((x) => x.state)).toEqual(['closed']);
      expect((await sessionsOf(b.studentId)).map((x) => x.state)).toEqual(['open']);
      expect(await sessionsOf(elsewhere.studentId)).toHaveLength(0);
      const counts = await ctx.ownerDb.query(
        `SELECT (SELECT count(*) FROM raw_scan_event WHERE center_id = $1)::int AS raw,
                (SELECT count(*) FROM attendance_event WHERE center_id = $1)::int AS events`,
        [c.centerId],
      );
      expect(counts.rows[0]).toEqual({ raw: 7, events: 3 });
    });
  });

  describe('station authentication (API-006)', () => {
    it('API-006 station_id must be the authenticated station (403)', async () => {
      const s = await newStudent(centerId);
      const r = await scan(station, s.value, { stationId: otherStation.deviceId });
      expect(r.statusCode).toBe(403);
      expect(r.json().code).toBe('station_mismatch');
      expect(await sessionsOf(s.studentId)).toHaveLength(0);
    });

    it('API-006 a staff session cannot submit scans and a missing or revoked bearer is 401', async () => {
      const s = await newStudent(centerId);
      const eventId = newId();
      const asStaff = await staff.request({
        method: 'POST',
        url: '/api/v1/scans',
        headers: { 'idempotency-key': eventId },
        payload: {
          event_id: eventId,
          station_id: station.deviceId,
          occurred_at: new Date().toISOString(),
          sequence: 1,
          value: s.value,
        },
      });
      expect([401, 403]).toContain(asStaff.statusCode);
      const none = await ctx.app.inject({
        method: 'POST',
        url: '/api/v1/scans',
        headers: { 'idempotency-key': eventId },
        payload: {
          event_id: eventId,
          station_id: station.deviceId,
          occurred_at: new Date().toISOString(),
          sequence: 1,
          value: s.value,
        },
      });
      expect(none.statusCode).toBe(401);
      const revoked = await createDevice(ctx.ownerDb, { centerId });
      await ctx.ownerDb.query(
        `UPDATE device SET status = 'revoked', revoked_at = now() WHERE device_id = $1`,
        [revoked.deviceId],
      );
      const r = await scan({ deviceId: revoked.deviceId, token: revoked.token!, seq: 1 }, s.value);
      expect(r.statusCode).toBe(401);
      expect(await sessionsOf(s.studentId)).toHaveLength(0);
    });
  });

  it('FR-032 BR-ATT-035 short-name confirmation shows the short name for arrivals only', async () => {
    const generic = await newCenter({ confirmation_mode: 'generic' });
    const g = await newStudent(generic.centerId, 'Mitu');
    expect((await scan(generic.station, g.value)).json<ScanResult>().display).toEqual({
      family: 'youre_in',
    });
    const c = await newCenter({ confirmation_mode: 'short_name' });
    const s = await newStudent(c.centerId, 'Mitu');
    const r = await scan(c.station, s.value, { at: minutesAgo(30) });
    expect(r.json<ScanResult>().display).toEqual({ family: 'youre_in', short_name: 'Mitu' });
    const rep = await scan(c.station, s.value, { at: minutesAgo(29) });
    expect(rep.json<ScanResult>().display).toEqual({ family: 'already_done' });
    const unknown = await scan(c.station, 'UNKNOWN-777');
    expect(unknown.json<ScanResult>().display).toEqual({ family: 'ask_teacher' });
  });

  it('BR-ATT-031 a capture time far from the server clock flags the session for review', async () => {
    const c = await newCenter();
    await setSetting(c.centerId, 'clock_tolerance_s', 60);
    const s = await newStudent(c.centerId);
    const r = await scan(c.station, s.value, { at: minutesAgo(20) });
    expect(r.json<ScanResult>().outcome).toBe('arrival');
    const [session] = await sessionsOf(s.studentId);
    expect(session!.flags).toEqual(expect.arrayContaining(['clock_offset', 'needs_review']));
    const raw = await ctx.ownerDb.query<{ clock_offset_s: number }>(
      `SELECT clock_offset_s FROM raw_scan_event WHERE scan_id = $1`,
      [r.json<ScanResult>().event_id],
    );
    expect(Math.abs(raw.rows[0]!.clock_offset_s)).toBeGreaterThanOrEqual(1199);
  });

  describe('reserved test card (FR-010)', () => {
    it('TC-FR-001 FR-010 scanning the test card checks readiness and creates no attendance', async () => {
      const issued = await lead.request({
        method: 'POST',
        url: `/api/v1/centers/${centerId}/test-card`,
        payload: {},
      });
      expect(issued.statusCode).toBe(201);
      const card = issued.json<{ value: string; value_masked: string }>();
      const before = await ctx.ownerDb.query(`SELECT count(*)::int AS n FROM raw_scan_event`);
      const r = await scan(station, card.value);
      expect(r.statusCode).toBe(200);
      expect(r.json<ScanResult>()).toMatchObject({
        outcome: 'ignored_repeat',
        display: { family: 'already_done' },
        readiness_check: true,
      });
      const after = await ctx.ownerDb.query(`SELECT count(*)::int AS n FROM raw_scan_event`);
      expect(after.rows[0]!.n).toBe(before.rows[0]!.n);
      const log = await ctx.ownerDb.query(
        `SELECT detail FROM station_status_log WHERE device_id = $1 AND event = 'self_test'`,
        [station.deviceId],
      );
      expect(log.rows.at(-1)!.detail.scan_id).toBe(r.json<ScanResult>().event_id);
      const got = await lead.request({
        method: 'GET',
        url: `/api/v1/centers/${centerId}/test-card`,
      });
      expect(got.json().value).toBe(card.value);

      // Re-issuing retires the old card: it is then an unknown code.
      const reissued = await lead.request({
        method: 'POST',
        url: `/api/v1/centers/${centerId}/test-card`,
        payload: {},
      });
      expect(reissued.json().value).not.toBe(card.value);
      expect((await scan(station, card.value)).json<ScanResult>().outcome).toBe('unknown');
      // A test code can never become a student credential.
      const s = await newStudent(centerId);
      await expect(
        createCredential(ctx.ownerDb, ctx.config, {
          studentId: s.studentId,
          centerId,
          createdBy: admin.userId,
          value: reissued.json().value as string,
        }),
      ).rejects.toThrow(/reserved as a center test card/);
    });

    it('TC-FR-001 RBAC center staff cannot issue a test card (403); another center is 404', async () => {
      const r = await staff.request({
        method: 'POST',
        url: `/api/v1/centers/${centerId}/test-card`,
        payload: {},
      });
      expect(r.statusCode).toBe(403);
      const other = await lead.request({
        method: 'POST',
        url: `/api/v1/centers/${otherCenterId}/test-card`,
        payload: {},
      });
      expect(other.statusCode).toBe(404);
    });
  });

  describe('concurrency (FR-025, NFR-003, NFR-004, NFR-014)', () => {
    it('NFR-003 NFR-004 TC-INT-003 50 concurrent scans of different students each open exactly one session', async () => {
      const c = await newCenter();
      const students = await Promise.all(Array.from({ length: 50 }, () => newStudent(c.centerId)));
      const started = Date.now();
      const results = await Promise.all(students.map((s) => scan(c.station, s.value)));
      const elapsed = Date.now() - started;
      expect(results.every((r) => r.statusCode === 200)).toBe(true);
      expect(results.every((r) => r.json<ScanResult>().outcome === 'arrival')).toBe(true);
      const open = await ctx.ownerDb.query(
        `SELECT count(*)::int AS n FROM attendance_session WHERE center_id = $1 AND state = 'open'`,
        [c.centerId],
      );
      expect(open.rows[0]!.n).toBe(50);
      expect(elapsed).toBeLessThan(20_000);
    });

    it('TC-DUP-005 FR-025 DATA-011 concurrent scans of the same student never open two sessions', async () => {
      const c = await newCenter();
      const s = await newStudent(c.centerId);
      const at = new Date();
      const results = await Promise.all(
        Array.from({ length: 10 }, (_, i) => scan(c.station, s.value, { at, seq: 100 + i })),
      );
      expect(results.every((r) => r.statusCode === 200)).toBe(true);
      const outcomes = results.map((r) => r.json<ScanResult>().outcome).sort();
      expect(outcomes.filter((o) => o === 'arrival')).toHaveLength(1);
      expect(outcomes.filter((o) => o === 'ignored_repeat')).toHaveLength(9);
      expect(await sessionsOf(s.studentId)).toHaveLength(1);
    });

    it('TC-NFR-002 TC-PERF-003 NFR-003 NFR-004 NFR-005 single-scan latency stays within the p95 target (smoke)', async () => {
      const c = await newCenter();
      const students = [];
      for (let i = 0; i < 40; i++) students.push(await newStudent(c.centerId));
      // Warm-up (connection pool, settings cache).
      await scan(c.station, students[0]!.value);
      const ms: number[] = [];
      for (const s of students.slice(1)) {
        const t = performance.now();
        const r = await scan(c.station, s.value);
        ms.push(performance.now() - t);
        expect(r.json<ScanResult>().outcome).toBe('arrival');
      }
      ms.sort((a, b) => a - b);
      const p95 = ms[Math.ceil(ms.length * 0.95) - 1]!;
      // NFR-003 p95 <= 200 ms (end to end, in process). Staging load tests (k6) remain the evidence.
      expect(p95, `p95 ${p95.toFixed(1)} ms`).toBeLessThan(200);
    });

    it('TC-DUP-005 FR-025 two stations scanning the same student within one second produce one arrival', async () => {
      const c = await newCenter();
      const d2 = await createDevice(ctx.ownerDb, { centerId: c.centerId, label: 'Side door' });
      const second: Station = { deviceId: d2.deviceId, token: d2.token!, seq: 1 };
      const s = await newStudent(c.centerId);
      const t = minutesAgo(1);
      const results = await Promise.all([
        scan(c.station, s.value, { at: t }),
        scan(second, s.value, { at: new Date(t.getTime() + 600) }),
      ]);
      expect(results.map((r) => r.statusCode)).toEqual([200, 200]);
      const live = (await sessionsOf(s.studentId)).filter((x) => x.state !== 'voided');
      expect(live).toHaveLength(1);
      expect(live[0]!.state).toBe('open');
      const arrivals = await ctx.ownerDb.query(
        `SELECT count(*)::int AS n FROM attendance_event
          WHERE student_id = $1 AND type = 'arrival' AND status = 'effective'`,
        [s.studentId],
      );
      expect(arrivals.rows[0]!.n).toBe(1);
      const open = await ctx.ownerDb.query(
        `SELECT count(*)::int AS n FROM attendance_session WHERE student_id = $1 AND state = 'open'`,
        [s.studentId],
      );
      expect(open.rows[0]!.n).toBe(1);
    });

    it('TC-DUP-004 NFR-014 API-004 concurrent duplicates of one event ID produce one record (replay or 409)', async () => {
      const c = await newCenter();
      const s = await newStudent(c.centerId);
      const eventId = newId();
      const at = new Date();
      const results = await Promise.all(
        Array.from({ length: 6 }, () => scan(c.station, s.value, { eventId, at, seq: 7 })),
      );
      for (const r of results) expect([200, 409]).toContain(r.statusCode);
      const ok = results.filter((r) => r.statusCode === 200);
      expect(ok.length).toBeGreaterThanOrEqual(1);
      expect(new Set(ok.map((r) => r.json<ScanResult>().outcome))).toEqual(new Set(['arrival']));
      const n = await ctx.ownerDb.query(
        `SELECT count(*)::int AS n FROM raw_scan_event WHERE scan_id = $1`,
        [eventId],
      );
      expect(n.rows[0]!.n).toBe(1);
      expect(await sessionsOf(s.studentId)).toHaveLength(1);
    });
  });

  describe('batch (API-003, FR-099)', () => {
    const post = (st: Station, payload: Record<string, unknown>, key: string | null = newId()) =>
      ctx.app.inject({
        method: 'POST',
        url: '/api/v1/scans',
        headers: {
          authorization: `Bearer ${st.token}`,
          ...(key ? { 'idempotency-key': key } : {}),
        },
        payload,
      });
    const env = (st: Station, value: string, at: Date, extra: Record<string, unknown> = {}) => ({
      event_id: newId(),
      station_id: st.deviceId,
      occurred_at: at.toISOString(),
      sequence: st.seq++,
      value,
      ...extra,
    });

    it('TC-INT-002 API-003 a batch returns one result per envelope in request order with per-item errors', async () => {
      const c = await newCenter();
      const a = await newStudent(c.centerId);
      const b = await newStudent(c.centerId);
      const e1 = env(c.station, a.value, minutesAgo(10));
      const e2 = env(c.station, 'NOT-A-STUDENT', minutesAgo(9));
      const e3 = { ...env(c.station, b.value, minutesAgo(8)), station_id: station.deviceId };
      const r = await post(c.station, { batch: [e1, e2, e3, e1] });
      expect(r.statusCode).toBe(200);
      const results = r.json<ScanBatchResult>().results;
      expect(results).toHaveLength(4);
      expect(results[0]).toMatchObject({ event_id: e1.event_id, outcome: 'arrival' });
      expect(results[1]).toMatchObject({ event_id: e2.event_id, outcome: 'unknown' });
      expect(results[2]).toMatchObject({ event_id: e3.event_id, error: { status: 403 } });
      expect(results[3]).toEqual(results[0]);
      // DATA-005: every scan of the request carries the same central receipt time.
      const received = await ctx.ownerDb.query<{ received_at: Date; recorded_at: Date }>(
        `SELECT received_at, recorded_at FROM raw_scan_event WHERE scan_id = ANY($1::uuid[])`,
        [[e1.event_id, e2.event_id]],
      );
      expect(new Set(received.rows.map((x) => x.received_at.getTime())).size).toBe(1);
      for (const x of received.rows) {
        expect(x.received_at.getTime()).toBeLessThanOrEqual(x.recorded_at.getTime());
      }
    });

    it('API-004 FR-024 a repeated event ID with different content inside a batch is refused', async () => {
      const c = await newCenter();
      const a = await newStudent(c.centerId);
      const e1 = env(c.station, a.value, minutesAgo(10));
      const tampered = { ...e1, value: `${a.value}9` };
      const r = await post(c.station, { batch: [e1, tampered] });
      expect(r.statusCode).toBe(200);
      const results = r.json<ScanBatchResult>().results;
      expect(results[0]).toMatchObject({ event_id: e1.event_id, outcome: 'arrival' });
      expect(results[1]).toMatchObject({ event_id: e1.event_id, error: { status: 422 } });
      const n = await ctx.ownerDb.query(
        `SELECT count(*)::int AS n FROM raw_scan_event WHERE scan_id = $1`,
        [e1.event_id],
      );
      expect(n.rows[0]!.n).toBe(1);
    });

    it('API-003 a batch needs an Idempotency-Key and holds at most 100 envelopes', async () => {
      const c = await newCenter();
      const s = await newStudent(c.centerId);
      expect(
        (await post(c.station, { batch: [env(c.station, s.value, new Date())] }, null)).statusCode,
      ).toBe(400);
      const big = Array.from({ length: 101 }, () => env(c.station, s.value, new Date()));
      expect((await post(c.station, { batch: big })).statusCode).toBe(400);
      expect(await sessionsOf(s.studentId)).toHaveLength(0);
    });
  });
});
