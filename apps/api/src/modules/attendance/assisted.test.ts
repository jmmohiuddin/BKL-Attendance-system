import { beforeAll, describe, expect, it } from 'vitest';
import type {
  ActivityListResponse,
  DailyRegisterResponse,
  HistoryActivityResponse,
  HistoryListResponse,
  ScanResult,
} from '@bkl/contracts';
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
import { newId } from './repo.ts';

/**
 * UX-024 / TC-UX-007 (staff-UI gap closure): a staff-assisted scan at the station produces the same
 * record as a self-scan, flagged 'assisted' on the raw scan and on the attendance event, live and
 * after an offline replay; history, the activity feed, the scan log and the Daily Register show the
 * mark; it is never a rejection or a failure.
 */

function noonZone(now = new Date()): string {
  const offset = 12 - now.getUTCHours();
  if (offset === 0) return 'Etc/UTC';
  return offset > 0 ? `Etc/GMT-${offset}` : `Etc/GMT+${-offset}`;
}
const T0 = Date.now();
const minutesAgo = (m: number) => new Date(T0 - m * 60_000);

interface Center {
  centerId: string;
  zone: string;
  token: string;
  deviceId: string;
  seq: number;
  lead: TestSession;
}

describe('UX-024 staff-assisted station scans', () => {
  const ctx = useTestApp();
  let admin: TestUser;

  const setSetting = (center: string, key: string, value: unknown) =>
    ctx.ownerDb.query(
      `INSERT INTO configuration (center_id, key, value, changed_by) VALUES ($1, $2, $3, $4)`,
      [center, key, JSON.stringify(value), admin.userId],
    );

  async function newCenter(): Promise<Center> {
    const zone = noonZone();
    const { centerId } = await createCenter(ctx.ownerDb, { timeZone: zone });
    const d = await createDevice(ctx.ownerDb, { centerId });
    await setSetting(centerId, 'clock_tolerance_s', 3600);
    const lead = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'center_lead', centerId }],
      mfa: true,
    });
    return {
      centerId,
      zone,
      token: d.token!,
      deviceId: d.deviceId,
      seq: 1,
      lead: await signIn(ctx.app, ctx.ownerDb, lead),
    };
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

  const envelope = (c: Center, value: string, at: Date, extra: Record<string, unknown> = {}) => ({
    event_id: newId(),
    station_id: c.deviceId,
    occurred_at: at.toISOString(),
    sequence: c.seq++,
    value,
    ...extra,
  });

  const send = (c: Center, payload: Record<string, unknown>) =>
    ctx.app.inject({
      method: 'POST',
      url: '/api/v1/scans',
      headers: {
        authorization: `Bearer ${c.token}`,
        'idempotency-key': typeof payload['event_id'] === 'string' ? payload['event_id'] : newId(),
      },
      payload,
    });

  const eventsOf = async (studentId: string) =>
    (
      await ctx.ownerDb.query<{ type: string; source: string; flags: string[]; status: string }>(
        `SELECT type, source, flags, status FROM attendance_event WHERE student_id = $1
          ORDER BY effective_time, recorded_at`,
        [studentId],
      )
    ).rows;

  beforeAll(async () => {
    admin = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'hq_admin', centerId: null }],
      mfa: true,
    });
  });

  it('TC-UX-007 UX-024 an assisted arrival is the same record as a self-scan, flagged assisted', async () => {
    const c = await newCenter();
    const self = await newStudent(c);
    const helped = await newStudent(c);

    const a = await send(c, envelope(c, self.value, minutesAgo(30)));
    const b = await send(c, envelope(c, helped.value, minutesAgo(30), { assisted: true }));
    expect(a.statusCode, a.body).toBe(200);
    expect(b.statusCode, b.body).toBe(200);
    // Same outcome and same child-screen feedback: never a failure.
    const ra = a.json<ScanResult>();
    const rb = b.json<ScanResult>();
    expect(rb.outcome).toBe('arrival');
    expect(rb.display.family).toBe(ra.display.family);

    const [selfEvent] = await eventsOf(self.studentId);
    const [helpedEvent] = await eventsOf(helped.studentId);
    expect(selfEvent).toMatchObject({ type: 'arrival', source: 'scan', status: 'effective' });
    expect(selfEvent!.flags).not.toContain('assisted');
    expect(helpedEvent).toMatchObject({ type: 'arrival', source: 'scan', status: 'effective' });
    expect(helpedEvent!.flags).toContain('assisted');
    const raw = await ctx.ownerDb.query<{ flags: string[]; outcome: string }>(
      `SELECT flags, outcome FROM raw_scan_event WHERE student_id = $1`,
      [helped.studentId],
    );
    expect(raw.rows[0]).toMatchObject({ outcome: 'arrival' });
    expect(raw.rows[0]!.flags).toContain('assisted');
    const audit = await ctx.ownerDb.query<{ after_summary: Record<string, unknown> }>(
      `SELECT after_summary FROM audit_event WHERE action = 'scan.recorded' AND object_id = $1`,
      [rb.event_id],
    );
    expect(audit.rows[0]!.after_summary).toMatchObject({ assisted: true, outcome: 'arrival' });

    // Shown as a source mark everywhere staff read the record (history, feed, scan log, register).
    const today = localDate(new Date(), c.zone);
    const history = await c.lead.request({
      method: 'GET',
      url: `/api/v1/history/sessions?center_id=${c.centerId}`,
    });
    expect(history.statusCode, history.body).toBe(200);
    const rows = history.json<HistoryListResponse>().items;
    expect(rows.find((r) => r.student_id === helped.studentId)).toMatchObject({
      assisted: true,
      source_mark: 'scanned',
      state: 'open',
    });
    expect(rows.find((r) => r.student_id === self.studentId)?.assisted).toBe(false);

    const feed = await c.lead.request({
      method: 'GET',
      url: `/api/v1/centers/${c.centerId}/activity`,
    });
    expect(feed.statusCode, feed.body).toBe(200);
    const items = feed.json<ActivityListResponse>().items;
    expect(items.find((i) => i.student_id === helped.studentId)).toMatchObject({
      kind: 'arrival',
      assisted: true,
      source_mark: 'scanned',
    });
    expect(items.find((i) => i.student_id === self.studentId)?.assisted).toBe(false);

    const log = await c.lead.request({
      method: 'GET',
      url: `/api/v1/history/activity?center_id=${c.centerId}&kind=scan`,
    });
    expect(log.statusCode, log.body).toBe(200);
    const logItems = log.json<HistoryActivityResponse>().items;
    expect(logItems.find((i) => i.student_id === helped.studentId)).toMatchObject({
      assisted: true,
      rejected: false,
    });

    const register = await c.lead.request({
      method: 'GET',
      url: `/api/v1/reports/daily-register?center_id=${c.centerId}&date=${today}`,
    });
    expect(register.statusCode, register.body).toBe(200);
    const reg = register.json<DailyRegisterResponse>();
    expect(reg.totals).toMatchObject({ visits: 2, assisted: 1, unresolved: 0 });
    expect(reg.totals.by_source.scanned).toBe(2);
  });

  it('UX-024 an assisted departure is flagged on the departure; the visit is marked assisted', async () => {
    const c = await newCenter();
    const s = await newStudent(c);
    expect((await send(c, envelope(c, s.value, minutesAgo(120)))).statusCode).toBe(200);
    const out = await send(c, envelope(c, s.value, minutesAgo(10), { assisted: true }));
    expect(out.statusCode, out.body).toBe(200);
    expect(out.json<ScanResult>().outcome).toBe('departure');
    const [arrival, departure] = await eventsOf(s.studentId);
    expect(arrival!.flags).not.toContain('assisted');
    expect(departure!.flags).toContain('assisted');
    const history = await c.lead.request({
      method: 'GET',
      url: `/api/v1/history/sessions?center_id=${c.centerId}&student_id=${s.studentId}`,
    });
    expect(history.json<HistoryListResponse>().items[0]).toMatchObject({
      state: 'closed',
      assisted: true,
    });
  });

  it('UX-024 assisted is not part of the scan identity: a re-send returns the stored result', async () => {
    const c = await newCenter();
    const s = await newStudent(c);
    const e = envelope(c, s.value, minutesAgo(20), { assisted: true });
    const first = await send(c, e);
    expect(first.statusCode, first.body).toBe(200);
    const again = await send(c, { ...e, assisted: false });
    expect(again.statusCode, again.body).toBe(200);
    expect(again.json<ScanResult>()).toMatchObject({
      event_id: e.event_id,
      outcome: first.json<ScanResult>().outcome,
    });
    const events = await eventsOf(s.studentId);
    expect(events).toHaveLength(1);
    expect(events[0]!.flags).toContain('assisted');
  });

  it('UX-024 an assisted scan synced late keeps the flag through the replay (BR-ATT-032)', async () => {
    const c = await newCenter();
    const s = await newStudent(c);
    // Online departure-less arrival first, then the offline assisted arrival captured earlier.
    expect((await send(c, envelope(c, s.value, minutesAgo(60)))).statusCode).toBe(200);
    const late = await send(
      c,
      envelope(c, s.value, minutesAgo(200), {
        offline: true,
        provisional_outcome: 'arrival',
        assisted: true,
      }),
    );
    expect(late.statusCode, late.body).toBe(200);
    const raw = await ctx.ownerDb.query<{ flags: string[]; offline: boolean }>(
      `SELECT flags, offline FROM raw_scan_event WHERE student_id = $1 AND offline`,
      [s.studentId],
    );
    expect(raw.rows[0]!.flags).toContain('assisted');
    const events = await eventsOf(s.studentId);
    const effective = events.filter((e) => e.status === 'effective');
    // The replayed day: the early assisted arrival opens the visit, the later scan closes it.
    expect(effective[0]).toMatchObject({ type: 'arrival' });
    expect(effective[0]!.flags).toContain('assisted');
    expect(effective.slice(1).every((e) => !e.flags.includes('assisted'))).toBe(true);
    // The late scan's audit entry and live event say it was assisted, like a live scan's.
    const lateId = late.json<{ event_id: string }>().event_id;
    const audit = await ctx.ownerDb.query<{ after_summary: Record<string, unknown> }>(
      `SELECT after_summary FROM audit_event WHERE action = 'scan.recorded' AND object_id = $1`,
      [lateId],
    );
    expect(audit.rows[0]!.after_summary).toMatchObject({ assisted: true, offline: true });
    const live = await ctx.ownerDb.query<{ data: { flags: string[] } }>(
      `SELECT data FROM live_feed WHERE center_id = $1 AND event_type = 'scan'
          AND data->>'scan_id' = $2`,
      [c.centerId, lateId],
    );
    expect(live.rows[0]!.data.flags).toContain('assisted');
  });

  it('UX-024 assisted must be a boolean (400) and an assisted unknown code is still just unknown', async () => {
    const c = await newCenter();
    const s = await newStudent(c);
    const bad = await send(c, envelope(c, s.value, minutesAgo(5), { assisted: 'yes' }));
    expect(bad.statusCode, bad.body).toBe(400);
    const unknown = await send(c, envelope(c, 'WSNOSUCH1', minutesAgo(5), { assisted: true }));
    expect(unknown.statusCode, unknown.body).toBe(200);
    expect(unknown.json<ScanResult>().outcome).toBe('unknown');
    const ev = await ctx.ownerDb.query(`SELECT 1 FROM attendance_event WHERE center_id = $1`, [
      c.centerId,
    ]);
    expect(ev.rows).toHaveLength(0);
  });
});
