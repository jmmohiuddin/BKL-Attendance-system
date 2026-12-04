import { beforeAll, describe, expect, it } from 'vitest';
import type { ScanBatchResult, ScanResult } from '@bkl/contracts';
import { localDate } from '../../core/time/index.ts';
import { useTestApp } from '../../core/testing/app.ts';
import {
  createCenter,
  createCredential,
  createDevice,
  createStudent,
  createUser,
  type TestUser,
} from '../../core/testing/factories.ts';
import { newId } from './repo.ts';

/**
 * TC-RES-015 (FR-028, BR-ATT-031, DATA-010; DOC-044 "Wrong system clock"): a station clock set back
 * a year, forward a day, or to 1 January 2000 (dead CMOS). Expected: the event is flagged with the
 * clock offset, server time is kept for audit, and nothing is silently rewritten.
 *
 * The students here are assigned and enrolled since 1999, so every wrong-clock scan is otherwise
 * eligible and creates attendance: the flag must reach the raw scan, the attendance event and the
 * session in every case (not only where the dates happen to line up). Offline scans are covered
 * too: the server cannot measure their offset at capture, so it uses the offset the station's own
 * heartbeat reported (BR-ATT-031), and the flag must still appear.
 */

const DAY_MS = 86_400_000;
const TOLERANCE_S = 60;

function noonZone(now = new Date()): string {
  const offset = 12 - now.getUTCHours();
  if (offset === 0) return 'Etc/UTC';
  return offset > 0 ? `Etc/GMT-${offset}` : `Etc/GMT+${-offset}`;
}

interface Station {
  centerId: string;
  zone: string;
  deviceId: string;
  token: string;
  seq: number;
}

describe('TC-RES-015 FR-028 BR-ATT-031 a wrong station clock is flagged, never rewritten', () => {
  const ctx = useTestApp();
  let admin: TestUser;

  beforeAll(async () => {
    admin = await createUser(ctx.ownerDb, ctx.config, { roles: [{ role: 'hq_admin' }], mfa: true });
  });

  async function newStation(): Promise<Station> {
    const zone = noonZone();
    const { centerId } = await createCenter(ctx.ownerDb, { timeZone: zone });
    const d = await createDevice(ctx.ownerDb, { centerId });
    await ctx.ownerDb.query(
      `INSERT INTO configuration (center_id, key, value, changed_by) VALUES ($1, 'clock_tolerance_s', $2, $3)`,
      [centerId, JSON.stringify(TOLERANCE_S), admin.userId],
    );
    return { centerId, zone, deviceId: d.deviceId, token: d.token!, seq: 1 };
  }

  /** A student whose assignment and enrolment cover every date a broken clock can produce. */
  async function longStandingStudent(st: Station) {
    const { studentId } = await createStudent(ctx.ownerDb, {
      centerId: st.centerId,
      createdBy: admin.userId,
    });
    const { value } = await createCredential(ctx.ownerDb, ctx.config, {
      studentId,
      centerId: st.centerId,
      createdBy: admin.userId,
    });
    await ctx.ownerDb.query(
      `UPDATE student_center_assignment SET valid_from = '1999-01-01' WHERE student_id = $1`,
      [studentId],
    );
    await ctx.ownerDb.query(
      `UPDATE program_enrollment SET start_date = '1999-01-01' WHERE student_id = $1`,
      [studentId],
    );
    return { studentId, value };
  }

  function envelope(
    st: Station,
    value: string,
    at: Date,
    offline = false,
    clockOffsetS?: number | null,
  ) {
    return {
      event_id: newId(),
      station_id: st.deviceId,
      occurred_at: at.toISOString(),
      sequence: st.seq++,
      value,
      ...(offline ? { offline: true, provisional_outcome: 'arrival' } : {}),
      ...(clockOffsetS !== undefined ? { clock_offset_s: clockOffsetS } : {}),
    };
  }

  async function heartbeat(st: Station, deviceTime: Date) {
    const r = await ctx.app.inject({
      method: 'POST',
      url: `/api/v1/devices/${st.deviceId}/heartbeat`,
      headers: { authorization: `Bearer ${st.token}` },
      payload: {
        app_version: '1.0.0',
        queue_depth: 0,
        persistence_granted: true,
        scanner_mode: 'keyboard_wedge',
        readiness: 'ready',
        device_time: deviceTime.toISOString(),
      },
    });
    expect(r.statusCode, r.body).toBe(200);
    return r.json<{ server_time: string; clock_offset_s: number }>();
  }

  /** Everything the ledger holds about one scan. */
  async function ledgerOf(scanId: string) {
    const raw = await ctx.ownerDb.query<{
      occurred_at: Date;
      received_at: Date;
      recorded_at: Date;
      clock_offset_s: number | null;
      flags: string[];
      attendance_event_id: string | null;
      session_id: string | null;
    }>(
      `SELECT occurred_at, received_at, recorded_at, clock_offset_s, flags, attendance_event_id,
              session_id
         FROM raw_scan_event WHERE scan_id = $1`,
      [scanId],
    );
    expect(raw.rows).toHaveLength(1);
    const r = raw.rows[0]!;
    expect(r.attendance_event_id, 'the eligible scan created no attendance').not.toBeNull();
    const ev = await ctx.ownerDb.query<{ effective_time: Date; flags: string[] }>(
      `SELECT effective_time, flags FROM attendance_event WHERE attendance_event_id = $1`,
      [r.attendance_event_id],
    );
    const e = ev.rows[0]!;
    const sess = await ctx.ownerDb.query<{
      arrival_time: Date;
      flags: string[];
      business_date: string;
    }>(
      `SELECT arrival_time, flags, business_date::text FROM attendance_session WHERE session_id = $1`,
      [r.session_id],
    );
    return { raw: r, event: e, session: sess.rows[0]! };
  }

  const cases: Array<{ name: string; at: (now: number) => Date }> = [
    { name: 'back a year', at: (now) => new Date(now - 365 * DAY_MS) },
    { name: 'forward a day', at: (now) => new Date(now + DAY_MS) },
    { name: 'dead CMOS (1 January 2000)', at: () => new Date('2000-01-01T06:00:30.000Z') },
  ];

  for (const k of cases) {
    it(`TC-RES-015 FR-028 BR-ATT-031 DATA-010 online, ${k.name}: raw scan, event and session are flagged; the station time is kept as sent`, async () => {
      const st = await newStation();
      const s = await longStandingStudent(st);
      const t0 = Date.now();
      const sentAt = k.at(t0);
      const e = envelope(st, s.value, sentAt);
      const r = await ctx.app.inject({
        method: 'POST',
        url: '/api/v1/scans',
        headers: { authorization: `Bearer ${st.token}`, 'idempotency-key': e.event_id },
        payload: e,
      });
      const t1 = Date.now();
      expect(r.statusCode, r.body).toBe(200);
      expect(r.json<ScanResult>().outcome).toBe('arrival');

      const { raw, event, session } = await ledgerOf(e.event_id);
      expect(raw.occurred_at.toISOString()).toBe(sentAt.toISOString());
      for (const server of [raw.received_at, raw.recorded_at]) {
        expect(server.getTime()).toBeGreaterThanOrEqual(t0 - 1000);
        expect(server.getTime()).toBeLessThanOrEqual(t1 + 1000);
      }
      expect(Math.abs(raw.clock_offset_s!)).toBeGreaterThan(TOLERANCE_S);
      expect(raw.flags).toContain('clock_offset');
      expect(event.flags).toContain('clock_offset');
      expect(event.effective_time.toISOString()).toBe(sentAt.toISOString());
      expect(session.flags).toEqual(expect.arrayContaining(['clock_offset', 'needs_review']));
      expect(session.arrival_time.toISOString()).toBe(sentAt.toISOString());
    });
  }

  it('TC-RES-015 FR-028 BR-ATT-031 offline, clock back a year: the offset from the station heartbeat flags the queued scan', async () => {
    const st = await newStation();
    const s = await longStandingStudent(st);
    const wrong = new Date(Date.now() - 365 * DAY_MS);
    const hb = await heartbeat(st, wrong);
    expect(hb.clock_offset_s).toBeLessThan(-364 * 86_400);

    const e = envelope(st, s.value, new Date(wrong.getTime() + 5_000), true);
    const r = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/scans',
      headers: { authorization: `Bearer ${st.token}`, 'idempotency-key': newId() },
      payload: { batch: [e] },
    });
    expect(r.statusCode, r.body).toBe(200);
    expect((r.json<ScanBatchResult>().results[0] as ScanResult).outcome).toBe('arrival');
    const { raw, event, session } = await ledgerOf(e.event_id);
    expect(raw.occurred_at.toISOString()).toBe(e.occurred_at);
    expect(raw.clock_offset_s).toBe(hb.clock_offset_s);
    expect(raw.flags).toEqual(expect.arrayContaining(['clock_offset', 'late_sync']));
    expect(event.flags).toEqual(expect.arrayContaining(['clock_offset', 'late_sync']));
    expect(event.effective_time.toISOString()).toBe(e.occurred_at);
    expect(session.flags).toEqual(expect.arrayContaining(['clock_offset', 'needs_review']));
  });

  it('TC-RES-015 FR-028 BR-ATT-031 offline, clock forward a day: a capture in the server future is flagged even without a heartbeat', async () => {
    const st = await newStation();
    const s = await longStandingStudent(st);
    const e = envelope(st, s.value, new Date(Date.now() + DAY_MS), true);
    const r = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/scans',
      headers: { authorization: `Bearer ${st.token}`, 'idempotency-key': newId() },
      payload: { batch: [e] },
    });
    expect(r.statusCode, r.body).toBe(200);
    const { raw, event, session } = await ledgerOf(e.event_id);
    expect(raw.occurred_at.toISOString()).toBe(e.occurred_at);
    expect(raw.flags).toContain('clock_offset');
    expect(event.flags).toContain('clock_offset');
    expect(session.flags).toEqual(expect.arrayContaining(['clock_offset', 'needs_review']));
  });

  async function syncOffline(st: Station, e: ReturnType<typeof envelope>) {
    const r = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/scans',
      headers: { authorization: `Bearer ${st.token}`, 'idempotency-key': newId() },
      payload: { batch: [e] },
    });
    expect(r.statusCode, r.body).toBe(200);
    return r.json<ScanBatchResult>().results[0] as ScanResult;
  }

  // Regression (found in review): a power cut resets the station clock (dead CMOS) and the station
  // syncs its offline queue before its first heartbeat after the reboot. The last reported offset is
  // then missing or stale (about 0), so the year-2000 capture used to be stored without any clock
  // flag. A capture before the station was registered is impossible and is now flagged.
  for (const variant of ['no heartbeat yet', 'a stale heartbeat from before the reboot'] as const) {
    it(`TC-RES-015 FR-028 BR-ATT-031 offline, dead CMOS (1 January 2000) with ${variant}: the scan is flagged with the proven offset`, async () => {
      const st = await newStation();
      const s = await longStandingStudent(st);
      if (variant !== 'no heartbeat yet') {
        expect((await heartbeat(st, new Date())).clock_offset_s).toBeLessThanOrEqual(1);
      }
      const { rows: dev } = await ctx.ownerDb.query<{ registered_at: Date }>(
        'SELECT registered_at FROM device WHERE device_id = $1',
        [st.deviceId],
      );
      const capturedAt = new Date('2000-01-01T06:00:30.000Z');
      const e = envelope(st, s.value, capturedAt, true);
      expect((await syncOffline(st, e)).outcome).toBe('arrival');
      const { raw, event, session } = await ledgerOf(e.event_id);
      expect(raw.occurred_at.toISOString()).toBe(e.occurred_at);
      const gapS = (dev[0]!.registered_at.getTime() - capturedAt.getTime()) / 1000;
      expect(raw.clock_offset_s).toBeLessThanOrEqual(-Math.floor(gapS));
      expect(raw.flags).toEqual(expect.arrayContaining(['clock_offset', 'late_sync']));
      expect(event.flags).toEqual(expect.arrayContaining(['clock_offset', 'late_sync']));
      expect(event.effective_time.toISOString()).toBe(e.occurred_at);
      // The attendance stays on the (wrong) station day; nothing is moved onto the server clock.
      expect(session.business_date).toBe(localDate(capturedAt, st.zone));
      expect(session.flags).toEqual(expect.arrayContaining(['clock_offset', 'needs_review']));
    });
  }

  it('TC-RES-015 BR-ATT-031 BR-ATT-032 control: a genuine offline scan after registration with a good clock is synced late, not clock-flagged', async () => {
    const st = await newStation();
    const s = await longStandingStudent(st);
    await heartbeat(st, new Date());
    // Registered earlier; the scan was captured an hour ago while the internet was down.
    await ctx.ownerDb.query(
      `UPDATE device SET registered_at = now() - interval '30 days' WHERE device_id = $1`,
      [st.deviceId],
    );
    const e = envelope(st, s.value, new Date(Date.now() - 3_600_000), true);
    expect((await syncOffline(st, e)).outcome).toBe('arrival');
    const { raw, event, session } = await ledgerOf(e.event_id);
    expect(raw.flags).toContain('late_sync');
    expect(raw.flags).not.toContain('clock_offset');
    expect(event.flags).not.toContain('clock_offset');
    expect(session.flags).not.toContain('clock_offset');
    expect(Math.abs(raw.clock_offset_s ?? 0)).toBeLessThanOrEqual(TOLERANCE_S);
  });
  // KI-27: a station clock set back while offline, to a date AFTER the station was registered, with
  // no heartbeat in between. Neither the last heartbeat (about 0) nor the registration time can show
  // it; the station's own per-scan estimate (heartbeat offset corrected by its monotonic clock) does.
  async function registeredLongAgo(st: Station) {
    await heartbeat(st, new Date());
    await ctx.ownerDb.query(
      `UPDATE device SET registered_at = now() - interval '60 days' WHERE device_id = $1`,
      [st.deviceId],
    );
  }

  it('TC-RES-015 FR-028 BR-ATT-031 KI-27 offline, clock set back 10 days after a good heartbeat: the per-scan station offset flags the scan', async () => {
    const st = await newStation();
    const s = await longStandingStudent(st);
    await registeredLongAgo(st);
    const backS = 10 * 86_400;
    const capturedAt = new Date(Date.now() - backS * 1000);
    const e = envelope(st, s.value, capturedAt, true, -backS);
    expect((await syncOffline(st, e)).outcome).toBe('arrival');
    const { raw, event, session } = await ledgerOf(e.event_id);
    expect(raw.occurred_at.toISOString()).toBe(e.occurred_at);
    expect(raw.clock_offset_s).toBe(-backS);
    expect(raw.flags).toEqual(expect.arrayContaining(['clock_offset', 'late_sync']));
    expect(event.flags).toEqual(expect.arrayContaining(['clock_offset', 'late_sync']));
    expect(event.effective_time.toISOString()).toBe(e.occurred_at);
    expect(session.flags).toEqual(expect.arrayContaining(['clock_offset', 'needs_review']));
    const stored = await ctx.ownerDb.query<{ station_clock_offset_s: number | null }>(
      'SELECT station_clock_offset_s FROM raw_scan_event WHERE scan_id = $1',
      [e.event_id],
    );
    expect(stored.rows[0]!.station_clock_offset_s).toBe(-backS);
  });

  it('TC-RES-015 FR-028 BR-ATT-031 KI-27 offline, clock set back with no estimate (station restarted): a capture earlier than the previous scan of the station flags it', async () => {
    const st = await newStation();
    const s = await longStandingStudent(st);
    const other = await longStandingStudent(st);
    await registeredLongAgo(st);
    // A live scan with a good clock, then the clock goes back 2 hours and the station restarts
    // offline (no monotonic baseline: it sends null).
    const first = envelope(st, other.value, new Date());
    const live = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/scans',
      headers: { authorization: `Bearer ${st.token}`, 'idempotency-key': first.event_id },
      payload: first,
    });
    expect(live.statusCode, live.body).toBe(200);
    const e = envelope(st, s.value, new Date(Date.now() - 2 * 3_600_000), true, null);
    expect((await syncOffline(st, e)).outcome).toBe('arrival');
    const { raw, session } = await ledgerOf(e.event_id);
    expect(raw.occurred_at.toISOString()).toBe(e.occurred_at);
    expect(raw.clock_offset_s).toBeLessThanOrEqual(-2 * 3600 + 5);
    expect(raw.flags).toEqual(expect.arrayContaining(['clock_offset', 'late_sync']));
    expect(session.flags).toEqual(expect.arrayContaining(['clock_offset', 'needs_review']));
  });

  it('TC-RES-015 FR-028 BR-ATT-031 KI-27 control: a small per-scan offset is not flagged, and a re-send with another estimate is the same scan', async () => {
    const st = await newStation();
    const s = await longStandingStudent(st);
    await registeredLongAgo(st);
    const e = envelope(st, s.value, new Date(Date.now() - 3_600_000), true, 4);
    expect((await syncOffline(st, e)).outcome).toBe('arrival');
    const { raw } = await ledgerOf(e.event_id);
    expect(raw.flags).toContain('late_sync');
    expect(raw.flags).not.toContain('clock_offset');
    // clock_offset_s is not part of the scan identity (no 422 idempotency-key mismatch).
    const again = await syncOffline(st, { ...e, clock_offset_s: 7 });
    expect(again.outcome).toBe('arrival');
    const count = await ctx.ownerDb.query<{ n: number }>(
      'SELECT count(*)::int AS n FROM raw_scan_event WHERE scan_id = $1',
      [e.event_id],
    );
    expect(count.rows[0]!.n).toBe(1);
  });

  it('TC-RES-015 FR-028 BR-ATT-031 KI-27 control: a previous scan taken with a clock running ahead (flagged) proves nothing about a later good-clock offline scan', async () => {
    const st = await newStation();
    const ahead = await longStandingStudent(st);
    const s = await longStandingStudent(st);
    await registeredLongAgo(st);
    // The clock ran 10 minutes ahead for one live scan (flagged), then a heartbeat corrected it.
    const first = envelope(st, ahead.value, new Date(Date.now() + 10 * 60_000));
    const live = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/scans',
      headers: { authorization: `Bearer ${st.token}`, 'idempotency-key': first.event_id },
      payload: first,
    });
    expect(live.statusCode, live.body).toBe(200);
    expect((await ledgerOf(first.event_id)).raw.flags).toContain('clock_offset');
    await heartbeat(st, new Date());
    const e = envelope(st, s.value, new Date(Date.now() - 60_000), true, 0);
    expect((await syncOffline(st, e)).outcome).toBe('arrival');
    const { raw } = await ledgerOf(e.event_id);
    expect(raw.flags).not.toContain('clock_offset');
  });

  it('FR-028 an out-of-range per-scan offset is a validation error', async () => {
    const st = await newStation();
    const s = await longStandingStudent(st);
    const e = envelope(st, s.value, new Date(), true, 2 ** 40);
    const r = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/scans',
      headers: { authorization: `Bearer ${st.token}`, 'idempotency-key': e.event_id },
      payload: e,
    });
    expect(r.statusCode).toBe(400);
  });
});
