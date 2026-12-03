import { beforeAll, describe, expect, it } from 'vitest';
import type {
  CorrectionsListResponse,
  HistoryActivityResponse,
  HistoryListResponse,
  SessionEvidence,
} from '@bkl/contracts';
import { useTestApp } from '../../core/testing/app.ts';
import {
  createCredential,
  createStudent,
  createUser,
  type TestUser,
} from '../../core/testing/factories.ts';
import { signIn, type TestSession } from '../../core/testing/session.ts';
import {
  at,
  daysAgo,
  decideCorrection,
  seedCorrection,
  seedRejectedScan,
  seedSession,
  setupCenter,
  type ReportCenter,
} from '../../core/testing/reporting-fixtures.ts';

/**
 * WP-C13 history and search: FR-041, FR-042, FR-043, FR-044, UX-013, NFR-008 (TC-STF-003,
 * TC-STF-004, TC-FR-006, TC-BK-007 functional part).
 */
describe('attendance history, search and evidence', () => {
  const ctx = useTestApp();
  let admin: TestUser;
  let hq: TestSession;
  let a: ReportCenter;
  let b: ReportCenter;
  let rina: string; // Bangla name
  let karim: string;
  let duplicate: string; // merged into karim
  let rinaCode: string;
  const d1 = daysAgo(5);
  const d2 = daysAgo(3);
  const old = daysAgo(60);
  let closedA: string;
  let correctedId: string;
  let correctionId: string;

  beforeAll(async () => {
    admin = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'hq_admin' }],
      mfa: true,
    });
    hq = await signIn(ctx.app, ctx.ownerDb, admin);
    a = await setupCenter(ctx);
    b = await setupCenter(ctx);
    rina = (
      await createStudent(ctx.ownerDb, {
        centerId: a.centerId,
        createdBy: admin.userId,
        displayName: 'রিনা আক্তার',
        shortName: 'রিনা',
      })
    ).studentId;
    await ctx.ownerDb.query(
      `UPDATE student SET display_name_alt = 'Rina Akter', student_number = 'BKL-0042' WHERE student_id = $1`,
      [rina],
    );
    rinaCode = (
      await createCredential(ctx.ownerDb, ctx.config, {
        studentId: rina,
        centerId: a.centerId,
        createdBy: admin.userId,
        value: 'WS77AB12',
      })
    ).value;
    karim = (
      await createStudent(ctx.ownerDb, {
        centerId: a.centerId,
        createdBy: admin.userId,
        displayName: 'Karim Uddin',
        shortName: 'Karim',
      })
    ).studentId;
    duplicate = (
      await createStudent(ctx.ownerDb, {
        centerId: a.centerId,
        createdBy: admin.userId,
        displayName: 'Karim Udin',
        shortName: 'Karim',
      })
    ).studentId;

    closedA = (
      await seedSession(ctx.ownerDb, {
        centerId: a.centerId,
        studentId: rina,
        deviceId: a.deviceId,
        arrival: at(d1, '15:00'),
        departure: at(d1, '16:30:59'),
      })
    ).sessionId;
    const corrected = await seedSession(ctx.ownerDb, {
      centerId: a.centerId,
      studentId: rina,
      deviceId: a.deviceId,
      arrival: at(d2, '15:00'),
      departure: at(d2, '17:00'),
      flags: ['corrected'],
    });
    correctedId = corrected.sessionId;
    correctionId = await seedCorrection(ctx.ownerDb, {
      centerId: a.centerId,
      studentId: rina,
      sessionId: correctedId,
      businessDate: corrected.businessDate,
      actorId: a.leadUser.userId,
      before: { departure_time: null },
      after: { departure_time: at(d2, '17:00').toISOString() },
    });
    await seedSession(ctx.ownerDb, {
      centerId: a.centerId,
      studentId: karim,
      deviceId: a.deviceId,
      arrival: at(d2, '14:00'),
      departure: null,
      state: 'incomplete',
      flags: ['needs_review', 'departure_not_recorded'],
    });
    // Visit recorded under the duplicate record, later merged into Karim (FR-063).
    await seedSession(ctx.ownerDb, {
      centerId: a.centerId,
      studentId: duplicate,
      deviceId: a.deviceId,
      arrival: at(d1, '10:00'),
      departure: at(d1, '11:00'),
      source: 'staff',
      actorId: a.leadUser.userId,
    });
    await ctx.ownerDb.query(
      `UPDATE student SET status = 'merged', merged_into = $2 WHERE student_id = $1`,
      [duplicate, karim],
    );
    await seedSession(ctx.ownerDb, {
      centerId: a.centerId,
      studentId: rina,
      deviceId: a.deviceId,
      arrival: at(old, '15:00'),
      departure: at(old, '16:00'),
    });
    // Center B: a session that must never appear for center A users.
    const other = await createStudent(ctx.ownerDb, {
      centerId: b.centerId,
      createdBy: admin.userId,
      displayName: 'রিনা বেগম',
      shortName: 'রিনা',
    });
    await seedSession(ctx.ownerDb, {
      centerId: b.centerId,
      studentId: other.studentId,
      deviceId: b.deviceId,
      arrival: at(d1, '15:00'),
      departure: at(d1, '16:00'),
    });
    await seedRejectedScan(ctx.ownerDb, {
      centerId: a.centerId,
      deviceId: a.deviceId,
      outcome: 'unknown',
      at: at(d1, '15:05'),
      reason: 'unknown_code',
    });
    await ctx.ownerDb.query(
      `INSERT INTO station_status_log (device_id, center_id, event, readiness, at) VALUES ($1, $2, 'readiness_changed', 'receiving', $3)`,
      [a.deviceId, a.centerId, at(d1, '09:00')],
    );
  });

  const history = (s: TestSession, query: string) =>
    s.request({ method: 'GET', url: `/api/v1/history/sessions?${query}` });

  describe('FR-042 history per student and per day', () => {
    it('TC-STF-004 FR-042 per-student history shows state, source, times and whole-minute duration', async () => {
      const res = await history(
        a.lead,
        `center_id=${a.centerId}&student_id=${rina}&from=${old}&to=${daysAgo(0)}`,
      );
      expect(res.statusCode).toBe(200);
      const body = res.json<HistoryListResponse>();
      expect(body.items.map((s) => s.business_date)).toEqual([d2, d1, old]);
      const first = body.items.find((s) => s.session_id === closedA)!;
      expect(first.state).toBe('closed');
      expect(first.source_mark).toBe('scanned');
      expect(first.duration_seconds).toBe(5459);
      expect(first.duration_minutes).toBe(90); // 90 min 59 s rounded down (BR-ATT-012)
      expect(first.arrival.source).toBe('scan');
      const corrected = body.items.find((s) => s.session_id === correctedId)!;
      expect(corrected.source_mark).toBe('corrected');
      expect(corrected.correction_count).toBe(1);
    });

    it('TC-STF-004 FR-042 history of a merged student includes the merged duplicate record', async () => {
      const res = await history(a.lead, `center_id=${a.centerId}&student_id=${karim}`);
      const body = res.json<HistoryListResponse>();
      expect(body.items).toHaveLength(2);
      expect(body.items.map((s) => s.source_mark).sort()).toEqual(['manual', 'scanned']);
    });

    it('FR-042 per-day view with state, flag and source filters', async () => {
      const day = await history(a.lead, `center_id=${a.centerId}&from=${d2}&to=${d2}`);
      expect(day.json<HistoryListResponse>().items).toHaveLength(2);
      const incomplete = await history(a.lead, `center_id=${a.centerId}&state=incomplete`);
      expect(incomplete.json<HistoryListResponse>().items.map((s) => s.student_id)).toEqual([
        karim,
      ]);
      const flagged = await history(a.lead, `center_id=${a.centerId}&flag=needs_review`);
      expect(flagged.json<HistoryListResponse>().items).toHaveLength(1);
      const manual = await history(a.lead, `center_id=${a.centerId}&source=manual`);
      expect(manual.json<HistoryListResponse>().items.map((s) => s.student_id)).toEqual([
        duplicate,
      ]);
    });

    it('API-008 history pages with a stable cursor and no duplicates', async () => {
      const seen: string[] = [];
      let cursor: string | null = null;
      do {
        const res = await history(
          a.lead,
          `center_id=${a.centerId}&from=${old}&to=${daysAgo(0)}&limit=2${cursor ? `&cursor=${cursor}` : ''}`,
        );
        const body = res.json<HistoryListResponse>();
        seen.push(...body.items.map((s) => s.session_id));
        cursor = body.next_cursor;
      } while (cursor);
      expect(seen).toHaveLength(5);
      expect(new Set(seen).size).toBe(5);
    });

    it('API-018 range and cursor validation: from after to, range over 400 days, bad cursor', async () => {
      expect((await history(a.lead, `from=${d2}&to=${d1}`)).statusCode).toBe(400);
      expect((await history(a.lead, `from=2024-01-01&to=2026-01-01`)).statusCode).toBe(400);
      expect((await history(a.lead, `cursor=not-a-cursor`)).statusCode).toBe(400);
      expect((await history(a.lead, `unknown=1`)).statusCode).toBe(400);
    });
  });

  describe('FR-041 UX-013 search in either script', () => {
    it('TC-STF-003 FR-041 finds sessions by Bangla name, English name and student number', async () => {
      const bn = await history(a.lead, `center_id=${a.centerId}&q=${encodeURIComponent('রিনা')}`);
      expect(new Set(bn.json<HistoryListResponse>().items.map((s) => s.student_id))).toEqual(
        new Set([rina]),
      );
      const en = await history(a.lead, `center_id=${a.centerId}&q=rina%20akt`);
      expect(en.json<HistoryListResponse>().items.length).toBeGreaterThan(0);
      const num = await history(a.lead, `center_id=${a.centerId}&q=BKL-0042`);
      expect(num.json<HistoryListResponse>().items.length).toBeGreaterThan(0);
    });

    it('TC-STF-003 FR-041 code search is for lead roles only', async () => {
      const lead = await history(a.lead, `center_id=${a.centerId}&q=${rinaCode}`);
      expect(lead.json<HistoryListResponse>().items.length).toBeGreaterThan(0);
      const staff = await history(a.staff, `center_id=${a.centerId}&q=${rinaCode}`);
      expect(staff.statusCode).toBe(200);
      expect(staff.json<HistoryListResponse>().items).toHaveLength(0);
    });

    it('SEC-006 search never returns another center (HQ without a center filter sees both)', async () => {
      const own = await history(a.lead, `q=${encodeURIComponent('রিনা')}`);
      expect(own.json<HistoryListResponse>().items.every((s) => s.center_id === a.centerId)).toBe(
        true,
      );
      const all = await history(hq, `q=${encodeURIComponent('রিনা')}`);
      expect(new Set(all.json<HistoryListResponse>().items.map((s) => s.center_id))).toEqual(
        new Set([a.centerId, b.centerId]),
      );
    });
  });

  describe('FR-043 session evidence', () => {
    it('TC-STF-004 FR-043 detail shows the original scans and events beside the correction', async () => {
      const res = await a.lead.request({
        method: 'GET',
        url: `/api/v1/history/sessions/${correctedId}`,
      });
      expect(res.statusCode).toBe(200);
      const body = res.json<SessionEvidence>();
      expect(body.session.session_id).toBe(correctedId);
      expect(body.events.map((e) => e.type)).toEqual(['arrival', 'departure']);
      expect(body.scans).toHaveLength(2);
      expect(body.scans[0]!.value_masked).toBe('***123');
      expect(body.corrections).toHaveLength(1);
      const c = body.corrections[0]!;
      expect(c.correction_id).toBe(correctionId);
      expect(c.before).toEqual({ departure_time: null });
      expect(c.after).toHaveProperty('departure_time');
      expect(c.actor?.display_name).toBe('Lead Person');
      expect(c.reason_code).toBe('missed_scan');
      expect(c.approval_status).toBe('not_required');
    });

    it('IMP-008 a session of another center is 404; Center Staff outside the window are 403', async () => {
      const otherCenter = (
        await ctx.ownerDb.query<{ session_id: string }>(
          'SELECT session_id FROM attendance_session WHERE center_id = $1',
          [b.centerId],
        )
      ).rows[0]!.session_id;
      const res = await a.lead.request({
        method: 'GET',
        url: `/api/v1/history/sessions/${otherCenter}`,
      });
      expect(res.statusCode).toBe(404);
      const oldSession = (
        await ctx.ownerDb.query<{ session_id: string }>(
          'SELECT session_id FROM attendance_session WHERE center_id = $1 AND business_date = $2',
          [a.centerId, old],
        )
      ).rows[0]!.session_id;
      const staff = await a.staff.request({
        method: 'GET',
        url: `/api/v1/history/sessions/${oldSession}`,
      });
      expect(staff.statusCode).toBe(403);
      expect(staff.json().code).toBe('history_limit');
    });
  });

  describe('FR-044 corrections and activity tabs', () => {
    it('TC-FR-006 FR-044 corrections tab lists corrections with approval state', async () => {
      const pending = await seedCorrection(ctx.ownerDb, {
        centerId: a.centerId,
        studentId: rina,
        sessionId: closedA,
        businessDate: d1,
        actorId: a.staffUser.userId,
        type: 'void',
        pending: true,
      });
      await decideCorrection(ctx.ownerDb, pending, a.centerId, a.leadUser.userId, 'rejected');
      const res = await a.lead.request({
        method: 'GET',
        url: `/api/v1/history/corrections?center_id=${a.centerId}`,
      });
      expect(res.statusCode).toBe(200);
      const body = res.json<CorrectionsListResponse>();
      expect(body.items.map((c) => c.approval_status)).toEqual(['not_required', 'rejected']);
      expect(body.items[1]!.approver?.display_name).toBe('Lead Person');
      const other = await b.lead.request({
        method: 'GET',
        url: `/api/v1/history/corrections?center_id=${a.centerId}`,
      });
      expect(other.statusCode).toBe(404);
    });

    it('TC-FR-006 FR-044 activity log lists scans, rejected scans and station events of the center', async () => {
      const all = await a.lead.request({
        method: 'GET',
        url: `/api/v1/history/activity?center_id=${a.centerId}&from=${d1}&to=${d1}`,
      });
      expect(all.statusCode).toBe(200);
      const body = all.json<HistoryActivityResponse>();
      expect(
        body.items.some((i) => i.kind === 'device_event' && i.event === 'readiness_changed'),
      ).toBe(true);
      expect(body.items.some((i) => i.rejected && i.value_masked === '***9Z1')).toBe(true);
      expect(body.items.every((i) => i.device_label === 'Front desk')).toBe(true);
      const rejected = await a.lead.request({
        method: 'GET',
        url: `/api/v1/history/activity?center_id=${a.centerId}&from=${d1}&to=${d1}&kind=rejected_scan`,
      });
      expect(rejected.json<HistoryActivityResponse>().items.map((i) => i.event)).toEqual([
        'unknown',
      ]);
      // Paging walks the whole log once.
      const ids: string[] = [];
      let cursor: string | null = null;
      do {
        const r = await a.lead.request({
          method: 'GET',
          url: `/api/v1/history/activity?center_id=${a.centerId}&from=${d1}&to=${d1}&limit=1${cursor ? `&cursor=${cursor}` : ''}`,
        });
        const p = r.json<HistoryActivityResponse>();
        ids.push(...p.items.map((i) => i.activity_id));
        cursor = p.next_cursor;
      } while (cursor);
      expect(ids).toEqual(body.items.map((i) => i.activity_id));
    });
  });

  describe('RBAC and center isolation (SEC-006, IMP-008, DOC-017 §9)', () => {
    it('DOC-017 Center Staff read the last 30 days only; older explicit ranges are 403', async () => {
      const dflt = await history(a.staff, `center_id=${a.centerId}`);
      expect(dflt.statusCode).toBe(200);
      expect(
        dflt.json<HistoryListResponse>().items.every((s) => s.business_date >= daysAgo(30)),
      ).toBe(true);
      const older = await history(a.staff, `center_id=${a.centerId}&from=${old}`);
      expect(older.statusCode).toBe(403);
      expect(older.json().code).toBe('history_limit');
    });

    it('SEC-006 other center 404, HQ viewer and technical admin 403, anonymous 401, station 403', async () => {
      expect((await history(b.lead, `center_id=${a.centerId}`)).statusCode).toBe(404);
      const viewer = await createUser(ctx.ownerDb, ctx.config, { roles: [{ role: 'hq_viewer' }] });
      const v = await signIn(ctx.app, ctx.ownerDb, viewer);
      expect((await history(v, `center_id=${a.centerId}`)).statusCode).toBe(403);
      const tech = await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'technical_admin' }],
        mfa: true,
      });
      const t = await signIn(ctx.app, ctx.ownerDb, tech);
      expect((await history(t, `center_id=${a.centerId}`)).statusCode).toBe(403);
      const anon = await ctx.app.inject({ method: 'GET', url: '/api/v1/history/sessions' });
      expect(anon.statusCode).toBe(401);
      const station = await ctx.app.inject({
        method: 'GET',
        url: '/api/v1/history/sessions',
        headers: { authorization: `Bearer ${a.deviceToken}` },
      });
      expect(station.statusCode).toBe(403);
    });

    it('SEC-006 another center student id is 404 for a center lead', async () => {
      const other = (
        await ctx.ownerDb.query<{ student_id: string }>(
          'SELECT student_id FROM attendance_session WHERE center_id = $1',
          [b.centerId],
        )
      ).rows[0]!.student_id;
      expect((await history(a.lead, `student_id=${other}`)).statusCode).toBe(404);
    });
  });
});
