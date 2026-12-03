import { randomUUID } from 'node:crypto';
import { request as httpRequest, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { freshnessOf } from '@bkl/contracts';
import type {
  ActivityListResponse,
  AttentionItem,
  AttentionListResponse,
  TodayResponse,
} from '@bkl/contracts';
import { SESSION_COOKIE } from '../../core/auth/session.ts';
import { useTestApp } from '../../core/testing/app.ts';
import {
  createCenter,
  createCredential,
  createDevice,
  createStudent,
  createUser,
} from '../../core/testing/factories.ts';
import { signIn, type TestSession } from '../../core/testing/session.ts';
import { stripStationState } from './today.ts';

/**
 * WP-C9 live presence: Today screen (FR-036..FR-038, TC-STF-001, TC-STF-002), arrivals and
 * departures feed (FR-039, TC-FR-005 source marks), needs-attention queue with acknowledge / dismiss
 * (FR-040, TC-STF-006, TC-ARR-002), the SSE stream with replay by Last-Event-ID header and
 * ?last_event_id= (TC-INT-004), RBAC and center isolation (404).
 */

type Problem = { code?: string };

interface SseEvent {
  id?: string;
  event?: string;
  data?: string;
}

function connect(
  port: number,
  path: string,
  headers: Record<string, string>,
): Promise<{
  status: number;
  events: SseEvent[];
  waitFor(p: (e: SseEvent) => boolean): Promise<void>;
  close(): void;
}> {
  return new Promise((resolve, reject) => {
    const req = httpRequest({ host: '127.0.0.1', port, path, headers }, (res: IncomingMessage) => {
      const events: SseEvent[] = [];
      const waiters: Array<() => void> = [];
      let buf = '';
      res.setEncoding('utf8');
      res.on('data', (chunk: string) => {
        buf += chunk;
        let idx;
        while ((idx = buf.indexOf('\n\n')) >= 0) {
          const block = buf.slice(0, idx);
          buf = buf.slice(idx + 2);
          const e: SseEvent = {};
          for (const line of block.split('\n')) {
            const [k, ...rest] = line.split(': ');
            const v = rest.join(': ');
            if (k === 'id') e.id = v;
            if (k === 'event') e.event = v;
            if (k === 'data') e.data = v;
          }
          if (e.event) events.push(e);
          for (const w of waiters.splice(0)) w();
        }
      });
      resolve({
        status: res.statusCode ?? 0,
        events,
        close: () => req.destroy(),
        waitFor: (pred) =>
          new Promise<void>((ok, fail) => {
            const deadline = setTimeout(
              () => fail(new Error(`timeout; got ${JSON.stringify(events)}`)),
              5000,
            );
            const check = () => {
              if (events.some(pred)) {
                clearTimeout(deadline);
                ok();
              } else waiters.push(check);
            };
            check();
          }),
      });
    });
    req.on('error', reject);
    req.end();
  });
}

describe('WP-C9 live presence', () => {
  const ctx = useTestApp();
  let c1: string;
  let c2: string;
  let adminId: string;
  let staff1: TestSession;
  let lead2: TestSession;
  let tech: TestSession;
  let hq: TestSession;
  let st: { deviceId: string; token: string; seq: number };

  const hb = (body: Record<string, unknown> = {}) =>
    ctx.app.inject({
      method: 'POST',
      url: `/api/v1/devices/${st.deviceId}/heartbeat`,
      headers: { authorization: `Bearer ${st.token}` },
      payload: {
        app_version: '1.4.0',
        queue_depth: 0,
        persistence_granted: true,
        scanner_mode: 'keyboard_wedge',
        readiness: 'ready',
        device_time: new Date().toISOString(),
        ...body,
      },
    });
  const scan = (value: string) => {
    const eventId = randomUUID();
    return ctx.app.inject({
      method: 'POST',
      url: '/api/v1/scans',
      headers: { authorization: `Bearer ${st.token}`, 'idempotency-key': eventId },
      payload: {
        event_id: eventId,
        station_id: st.deviceId,
        occurred_at: new Date().toISOString(),
        sequence: st.seq++,
        value,
      },
    });
  };
  const attention = async (s: TestSession = staff1) => {
    const r = await s.request({ method: 'GET', url: `/api/v1/centers/${c1}/attention?limit=200` });
    expect(r.statusCode, r.body).toBe(200);
    return r.json<AttentionListResponse>();
  };
  const act = (
    kind: string,
    subject: string,
    action: 'acknowledgement' | 'resolution',
    s = staff1,
  ) =>
    s.request({
      method: 'POST',
      url: `/api/v1/centers/${c1}/attention/${kind}/${subject}/${action}`,
      payload: { note: 'Checked it' },
    });

  beforeAll(async () => {
    c1 = (await createCenter(ctx.ownerDb, { code: 'LIVE1' })).centerId;
    c2 = (await createCenter(ctx.ownerDb, { code: 'LIVE2' })).centerId;
    const admin = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'hq_admin', centerId: null }],
      mfa: true,
    });
    adminId = admin.userId;
    hq = await signIn(ctx.app, ctx.ownerDb, admin);
    staff1 = await signIn(
      ctx.app,
      ctx.ownerDb,
      await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'center_staff', centerId: c1 }],
      }),
    );
    lead2 = await signIn(
      ctx.app,
      ctx.ownerDb,
      await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'center_lead', centerId: c2 }],
        mfa: true,
      }),
    );
    tech = await signIn(
      ctx.app,
      ctx.ownerDb,
      await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'technical_admin', centerId: null }],
        mfa: true,
      }),
    );
  });

  it('TC-STF-001 Today has the four zones; no station yet', async () => {
    const r = await staff1.request({ method: 'GET', url: `/api/v1/centers/${c1}/today` });
    expect(r.statusCode, r.body).toBe(200);
    const t = r.json<TodayResponse>();
    expect(Object.keys(t)).toEqual(
      expect.arrayContaining([
        'status_strip',
        'needs_attention',
        'in_center_now',
        'recent_activity',
      ]),
    );
    expect(t.status_strip).toMatchObject({
      station_state: 'no_station',
      unsent_count: 0,
      present_count: 0,
      stations_freshness: 'offline',
    });
  });

  it('RBAC: other center 404, technical admin without break-glass 403, station 403', async () => {
    expect(
      (await lead2.request({ method: 'GET', url: `/api/v1/centers/${c1}/today` })).statusCode,
    ).toBe(404);
    expect(
      (await tech.request({ method: 'GET', url: `/api/v1/centers/${c1}/today` })).statusCode,
    ).toBe(403);
    expect(
      (await hq.request({ method: 'GET', url: `/api/v1/centers/${randomUUID()}/today` }))
        .statusCode,
    ).toBe(404);
    expect(
      (await lead2.request({ method: 'GET', url: `/api/v1/centers/${c1}/attention` })).statusCode,
    ).toBe(404);
    expect(
      (await lead2.request({ method: 'GET', url: `/api/v1/centers/${c1}/activity` })).statusCode,
    ).toBe(404);
    expect(
      (await lead2.request({ method: 'GET', url: `/api/v1/centers/${c1}/stream` })).statusCode,
    ).toBe(404);
  });

  it('TC-STF-001 TC-FR-039 arrivals and rejected scans show in the feed with source marks', async () => {
    const d = await createDevice(ctx.ownerDb, { centerId: c1, label: 'Desk' });
    st = { deviceId: d.deviceId, token: d.token!, seq: 1 };
    await hb();
    const { studentId } = await createStudent(ctx.ownerDb, {
      centerId: c1,
      createdBy: adminId,
      displayName: 'Rafiq Hasan',
      shortName: 'Rafiq',
    });
    const cred = await createCredential(ctx.ownerDb, ctx.config, {
      studentId,
      centerId: c1,
      createdBy: adminId,
    });
    expect((await scan(cred.value)).json<{ outcome: string }>().outcome).toBe('arrival');
    expect((await scan('ZZUNKNOWN99')).json<{ outcome: string }>().outcome).toBe('unknown');

    const t = (
      await staff1.request({ method: 'GET', url: `/api/v1/centers/${c1}/today` })
    ).json<TodayResponse>();
    expect(t.status_strip).toMatchObject({
      station_state: 'ok',
      present_count: 1,
      stations_freshness: 'live',
    });
    expect(t.in_center_now.items[0]).toMatchObject({
      student_id: studentId,
      short_display_name: 'Rafiq',
    });
    const kinds = t.recent_activity.items.map((i) => i.kind);
    expect(kinds).toEqual(['rejected', 'arrival']);
    expect(t.recent_activity.items[1]).toMatchObject({
      student_id: studentId,
      display_name: 'Rafiq Hasan',
      source_mark: 'scanned',
      event_status: 'effective',
    });
    expect(t.recent_activity.items[0]!.value_masked).toMatch(/99$/);
    expect(t.recent_activity.items[0]!.value_masked).not.toContain('ZZUNKNOWN');

    const onlyAccepted = await staff1.request({
      method: 'GET',
      url: `/api/v1/centers/${c1}/activity?include_rejected=false`,
    });
    expect(onlyAccepted.json<ActivityListResponse>().items.map((i) => i.kind)).toEqual(['arrival']);
    const page1 = await staff1.request({
      method: 'GET',
      url: `/api/v1/centers/${c1}/activity?limit=1`,
    });
    const p1 = page1.json<ActivityListResponse>();
    const page2 = await staff1.request({
      method: 'GET',
      url: `/api/v1/centers/${c1}/activity?limit=1&cursor=${p1.next_cursor}`,
    });
    expect(page2.json<ActivityListResponse>().items[0]!.activity_id).not.toBe(
      p1.items[0]!.activity_id,
    );
    const future = await staff1.request({
      method: 'GET',
      url: `/api/v1/centers/${c1}/activity?date=2999-01-01`,
    });
    expect(future.statusCode).toBe(422);
    expect(future.json<Problem>().code).toBe('date_out_of_range');
  });

  it('TC-STF-006 TC-ARR-002 an unknown code needs attention; acknowledge, then dismiss', async () => {
    const q = await attention();
    const item = q.items.find((i) => i.kind === 'unknown_code')!;
    expect(item).toMatchObject({
      status: 'open',
      fix: 'review_scan',
      can_dismiss: true,
      device_id: st.deviceId,
    });
    expect(item.value_masked).toMatch(/99$/);
    expect(q.counts.unknown_code).toBe(1);

    const ack = await act('unknown_code', item.subject_id, 'acknowledgement');
    expect(ack.statusCode, ack.body).toBe(200);
    expect(ack.json<AttentionItem>()).toMatchObject({ status: 'acknowledged' });
    // Idempotent.
    expect((await act('unknown_code', item.subject_id, 'acknowledgement')).statusCode).toBe(200);
    const audits = await ctx.ownerDb.query(
      `SELECT 1 FROM audit_event WHERE action = 'attention.acknowledged' AND center_id = $1`,
      [c1],
    );
    expect(audits.rowCount).toBe(1);

    const res = await act('unknown_code', item.subject_id, 'resolution');
    expect(res.statusCode, res.body).toBe(200);
    expect(res.json<AttentionItem>().status).toBe('resolved');
    expect((await attention()).items.some((i) => i.subject_id === item.subject_id)).toBe(false);
    const again = await act('unknown_code', item.subject_id, 'resolution');
    expect(again.statusCode).toBe(409);
    expect(again.json<Problem>().code).toBe('already_resolved');

    expect((await act('unknown_code', randomUUID(), 'acknowledgement')).statusCode).toBe(404);
    expect((await act('unknown_code', item.subject_id, 'acknowledgement', lead2)).statusCode).toBe(
      404,
    );
  });

  it('station conditions cannot be dismissed; they clear when the station recovers', async () => {
    await hb({ persistence_granted: false });
    const item = (await attention()).items.find((i) => i.kind === 'station_storage')!;
    expect(item).toMatchObject({
      subject_id: st.deviceId,
      fix: 'check_storage',
      can_dismiss: false,
    });
    const t = (
      await staff1.request({ method: 'GET', url: `/api/v1/centers/${c1}/today` })
    ).json<TodayResponse>();
    expect(t.status_strip.station_state).toBe('attention');
    const r = await act('station_storage', st.deviceId, 'resolution');
    expect(r.statusCode).toBe(409);
    expect(r.json<Problem>().code).toBe('clears_automatically');
    expect((await act('station_storage', st.deviceId, 'acknowledgement')).statusCode).toBe(200);
    await hb({ persistence_granted: true });
    expect((await attention()).items.some((i) => i.kind === 'station_storage')).toBe(false);
  });

  it('unresolved visits are resolved on the visit, not dismissed', async () => {
    const s = await ctx.ownerDb.query<{ session_id: string }>(
      `SELECT session_id FROM attendance_session WHERE center_id = $1 LIMIT 1`,
      [c1],
    );
    const sessionId = s.rows[0]!.session_id;
    await ctx.ownerDb.query(
      `UPDATE attendance_session SET flags = array_append(flags, 'needs_review') WHERE session_id = $1`,
      [sessionId],
    );
    const item = (await attention()).items.find((i) => i.kind === 'unresolved_visit')!;
    expect(item).toMatchObject({ subject_id: sessionId, fix: 'resolve_visit', can_dismiss: false });
    const r = await act('unresolved_visit', sessionId, 'resolution');
    expect(r.statusCode).toBe(409);
    expect(r.json<Problem>().code).toBe('resolve_via_session');
    expect((await act('unresolved_visit', sessionId, 'acknowledgement')).statusCode).toBe(200);
  });

  it('status strip: worst station wins', () => {
    const base = { status: 'active', connection: 'online', scanner_status: 'receiving' } as const;
    type D = Parameters<typeof stripStationState>[0][number];
    expect(stripStationState([], 0)).toBe('no_station');
    expect(stripStationState([base as unknown as D], 0)).toBe('ok');
    expect(stripStationState([{ ...base, scanner_status: 'not_ready' } as unknown as D], 0)).toBe(
      'attention',
    );
    expect(
      stripStationState(
        [base as unknown as D, { ...base, connection: 'not_connected' } as unknown as D],
        1,
      ),
    ).toBe('not_connected');
  });

  it('FR-040 BR-ATT-006 a visit past the long-stay threshold needs attention (check out)', async () => {
    const { studentId } = await createStudent(ctx.ownerDb, { centerId: c1, createdBy: adminId });
    const cred = await createCredential(ctx.ownerDb, ctx.config, {
      studentId,
      centerId: c1,
      createdBy: adminId,
    });
    expect((await scan(cred.value)).json<{ outcome: string }>().outcome).toBe('arrival');
    const s = await ctx.ownerDb.query<{ session_id: string }>(
      `UPDATE attendance_session SET arrival_time = now() - interval '200 minutes'
        WHERE student_id = $1 AND state = 'open' RETURNING session_id`,
      [studentId],
    );
    const sessionId = s.rows[0]!.session_id;
    const item = (await attention()).items.find((i) => i.subject_id === sessionId)!;
    expect(item).toMatchObject({
      kind: 'long_stay',
      student_id: studentId,
      fix: 'check_out',
      can_dismiss: true,
    });
    expect((await act('long_stay', sessionId, 'acknowledgement')).statusCode).toBe(200);
    const today = (
      await staff1.request({ method: 'GET', url: `/api/v1/centers/${c1}/today` })
    ).json<TodayResponse>();
    expect(today.in_center_now.items.find((i) => i.session_id === sessionId)).toMatchObject({
      presence_uncertain: true,
    });
  });

  it('TC-FR-005 FR-039 manual and corrected rows carry their source mark and link the correction', async () => {
    const { studentId } = await createStudent(ctx.ownerDb, { centerId: c1, createdBy: adminId });
    const day = (
      await staff1.request({ method: 'GET', url: `/api/v1/centers/${c1}/activity?limit=1` })
    ).json<ActivityListResponse>().business_date;
    const at = new Date(Date.now() - 60_000);
    await ctx.ownerDb.query(
      `INSERT INTO attendance_event (student_id, center_id, type, effective_time, business_date,
                                     source, created_by)
       VALUES ($1, $2, 'arrival', $3, $4, 'staff', $5)`,
      [studentId, c1, at, day, adminId],
    );
    const corr = await ctx.ownerDb.query<{ correction_id: string }>(
      `INSERT INTO correction (center_id, type, student_id, business_date, reason_code, actor_id,
                               approval_status, period_state)
       VALUES ($1, 'add_departure', $2, $3, 'missed_scan', $4, 'not_required', 'open')
       RETURNING correction_id`,
      [c1, studentId, day, adminId],
    );
    const correctionId = corr.rows[0]!.correction_id;
    await ctx.ownerDb.query(
      `INSERT INTO attendance_event (student_id, center_id, type, effective_time, business_date,
                                     source, created_by, correction_id)
       VALUES ($1, $2, 'departure', $3, $4, 'staff', $5, $6)`,
      [studentId, c1, new Date(at.getTime() + 30_000), day, adminId, correctionId],
    );
    const feed = (
      await staff1.request({
        method: 'GET',
        url: `/api/v1/centers/${c1}/activity?include_rejected=false&limit=200`,
      })
    ).json<ActivityListResponse>();
    const mine = feed.items.filter((i) => i.student_id === studentId);
    expect(mine.map((i) => [i.kind, i.source_mark, i.correction_id])).toEqual([
      ['departure', 'corrected', correctionId],
      ['arrival', 'manual', null],
    ]);
  });

  it('TC-STF-002 NFR-021 FR-038 freshness: Live <= 10 s, Updating <= 30 s, Not updated <= 2 min, Offline', () => {
    expect(freshnessOf(0)).toBe('live');
    expect(freshnessOf(10)).toBe('live');
    expect(freshnessOf(15)).toBe('delayed');
    expect(freshnessOf(30)).toBe('delayed');
    expect(freshnessOf(40)).toBe('stale');
    expect(freshnessOf(120)).toBe('stale');
    expect(freshnessOf(180)).toBe('offline');
    expect(freshnessOf(null)).toBe('offline');
    // A clock slightly ahead of the server never reads as older than it is.
    expect(freshnessOf(-3)).toBe('live');
  });

  it('TC-INT-004 last_event_id stays behind events that may still be committing', async () => {
    const old = await ctx.ownerDb.query<{ id: string }>(
      `INSERT INTO live_feed (center_id, event_type, data, created_at)
       VALUES ($1, 'station.status', '{}'::jsonb, now() - interval '1 minute') RETURNING id`,
      [c1],
    );
    const fresh = await ctx.ownerDb.query<{ id: string }>(
      `INSERT INTO live_feed (center_id, event_type, data) VALUES ($1, 'station.status', '{}'::jsonb)
       RETURNING id`,
      [c1],
    );
    const t = (
      await staff1.request({ method: 'GET', url: `/api/v1/centers/${c1}/today` })
    ).json<TodayResponse>();
    expect(t.last_event_id).toBeGreaterThanOrEqual(Number(old.rows[0]!.id));
    expect(t.last_event_id).toBeLessThan(Number(fresh.rows[0]!.id));
  });

  describe('SSE stream (TC-INT-004)', () => {
    let port: number;
    beforeAll(async () => {
      await ctx.app.services.live.start();
      await ctx.app.listen({ port: 0, host: '127.0.0.1' });
      port = (ctx.app.server.address() as AddressInfo).port;
    });
    afterAll(async () => {
      await ctx.app.services.live.stop();
    });

    it('replays events after the Today snapshot with ?last_event_id= and with Last-Event-ID', async () => {
      const t = (
        await staff1.request({ method: 'GET', url: `/api/v1/centers/${c1}/today` })
      ).json<TodayResponse>();
      // A change after the snapshot: readiness changes -> station.status event.
      await hb({ readiness: 'not_ready' });
      const cookie = `${SESSION_COOKIE}=${staff1.cookie}`;
      const viaQuery = await connect(
        port,
        `/api/v1/centers/${c1}/stream?last_event_id=${t.last_event_id}`,
        {
          cookie,
        },
      );
      try {
        expect(viaQuery.status).toBe(200);
        const isReadiness = (e: SseEvent) =>
          e.event === 'station.status' && JSON.parse(e.data!).change === 'readiness';
        await viaQuery.waitFor(isReadiness);
        const first = viaQuery.events.find(isReadiness)!;
        expect(Number(first.id)).toBeGreaterThan(t.last_event_id);
        expect(JSON.parse(first.data!)).toMatchObject({
          device_id: st.deviceId,
          change: 'readiness',
        });
      } finally {
        viaQuery.close();
      }
      const viaHeader = await connect(port, `/api/v1/centers/${c1}/stream`, {
        cookie,
        'last-event-id': String(t.last_event_id),
      });
      try {
        await viaHeader.waitFor((e) => e.event === 'station.status');
        // Live delivery after the replay.
        await hb({ readiness: 'ready' });
        await viaHeader.waitFor(
          (e) => e.event === 'station.status' && JSON.parse(e.data!).readiness === 'ready',
        );
      } finally {
        viaHeader.close();
      }
    });

    it('a station credential cannot open the stream', async () => {
      const r = await ctx.app.inject({
        method: 'GET',
        url: `/api/v1/centers/${c1}/stream`,
        headers: { authorization: `Bearer ${st.token}` },
      });
      expect(r.statusCode).toBe(403);
    });
  });
});
