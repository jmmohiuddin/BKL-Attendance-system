import { beforeAll, describe, expect, it } from 'vitest';
import type { PresentListResponse, ScanResult, Session } from '@bkl/contracts';
import { SESSION_COOKIE } from '../../core/auth/session.ts';
import { localDate, localTime } from '../../core/time/index.ts';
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
import { sweepCenter } from './day-close.ts';
import { checkSessionRebuild } from './reconciliation.ts';
import { loadCenterConfig, newId } from './repo.ts';

/**
 * WP-C2/C3: staff session queries, day close, long-stay presence, unresolved visits and their
 * resolution (FR-018..FR-026, FR-054..FR-056, BR-ATT-013/014/015, DATA-005..007).
 */

function noonZone(now = new Date()): string {
  const offset = 12 - now.getUTCHours();
  if (offset === 0) return 'Etc/UTC';
  return offset > 0 ? `Etc/GMT-${offset}` : `Etc/GMT+${-offset}`;
}
const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000);

interface Center {
  centerId: string;
  zone: string;
  token: string;
  deviceId: string;
  seq: number;
  lead: TestSession;
  staff: TestSession;
}

describe('attendance sessions, day close and unresolved visits', () => {
  const ctx = useTestApp();
  let admin: TestUser;
  let hq: TestSession;
  let viewer: TestSession;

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
    const leadUser = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'center_lead', centerId }],
      mfa: true,
    });
    const staffUser = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'center_staff', centerId }],
    });
    return {
      centerId,
      zone,
      token: d.token!,
      deviceId: d.deviceId,
      seq: 1,
      lead: await signIn(ctx.app, ctx.ownerDb, leadUser),
      staff: await signIn(ctx.app, ctx.ownerDb, staffUser),
    };
  }

  async function newStudent(c: Center) {
    const { studentId } = await createStudent(ctx.ownerDb, {
      centerId: c.centerId,
      createdBy: admin.userId,
      displayName: 'Nusrat Jahan',
      shortName: 'Nusrat',
    });
    const { value } = await createCredential(ctx.ownerDb, ctx.config, {
      studentId,
      centerId: c.centerId,
      createdBy: admin.userId,
    });
    return { studentId, value };
  }

  async function scan(c: Center, value: string, at: Date): Promise<ScanResult> {
    const eventId = newId();
    const r = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/scans',
      headers: { authorization: `Bearer ${c.token}`, 'idempotency-key': eventId },
      payload: {
        event_id: eventId,
        station_id: c.deviceId,
        occurred_at: at.toISOString(),
        sequence: c.seq++,
        value,
      },
    });
    expect(r.statusCode).toBe(200);
    return r.json<ScanResult>();
  }

  const sessionsOf = async (studentId: string) =>
    (
      await ctx.ownerDb.query<{
        session_id: string;
        state: string;
        flags: string[];
        version: number;
        departure_time: Date | null;
        duration_seconds: number | null;
        departure_unknown: boolean;
        arrival_event_id: string;
        departure_event_id: string | null;
      }>(
        `SELECT session_id, state, flags, version, departure_time, duration_seconds, departure_unknown,
                arrival_event_id, departure_event_id
           FROM attendance_session WHERE student_id = $1 ORDER BY arrival_time`,
        [studentId],
      )
    ).rows;

  /** Day close at the local minute before now: the open sessions of today are due. */
  const closeDayNow = (c: Center) =>
    setSetting(c.centerId, 'day_close_local', localTime(minutesAgo(1), c.zone));

  const rebuildOk = (c: Center) =>
    withTransaction(ctx.appDb, scopeFor([c.centerId], 'test'), async (tx) => {
      const cfg = await loadCenterConfig(tx, ctx.app.services.settings, c.centerId);
      return checkSessionRebuild(tx, cfg, localDate(new Date(), c.zone), new Date());
    });

  beforeAll(async () => {
    admin = await createUser(ctx.ownerDb, ctx.config, { roles: [{ role: 'hq_admin' }], mfa: true });
    hq = await signIn(ctx.app, ctx.ownerDb, admin);
    const viewerUser = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'hq_viewer' }],
    });
    viewer = await signIn(ctx.app, ctx.ownerDb, viewerUser);
  });

  describe('queries (FR-018..FR-022, FR-037, NFR-015)', () => {
    it('FR-037 BR-ATT-006 the present list shows Open sessions of today with elapsed minutes', async () => {
      const c = await newCenter();
      const a = await newStudent(c);
      const b = await newStudent(c);
      await scan(c, a.value, minutesAgo(45));
      await scan(c, b.value, minutesAgo(40));
      await scan(c, b.value, minutesAgo(20)); // b left
      const r = await c.staff.request({
        method: 'GET',
        url: `/api/v1/centers/${c.centerId}/present`,
      });
      expect(r.statusCode).toBe(200);
      const body = r.json<PresentListResponse>();
      expect(body.count).toBe(1);
      expect(body.items[0]).toMatchObject({
        student_id: a.studentId,
        display_name: 'Nusrat Jahan',
        source: 'scan',
        presence_uncertain: false,
      });
      expect(body.items[0]!.so_far_min).toBeGreaterThanOrEqual(44);
      expect(body.business_date).toBe(localDate(new Date(), c.zone));
    });

    it('TC-DATA-005 DATA-007 FR-020 sessions of a day are listed with states and paginated by cursor', async () => {
      const c = await newCenter();
      for (let i = 0; i < 3; i++) {
        const s = await newStudent(c);
        await scan(c, s.value, minutesAgo(50 - i));
      }
      const first = await c.lead.request({
        method: 'GET',
        url: `/api/v1/centers/${c.centerId}/sessions?limit=2`,
      });
      expect(first.statusCode).toBe(200);
      const p1 = first.json<{ items: Session[]; next_cursor: string | null }>();
      expect(p1.items).toHaveLength(2);
      expect(p1.next_cursor).not.toBeNull();
      const second = await c.lead.request({
        method: 'GET',
        url: `/api/v1/centers/${c.centerId}/sessions?limit=2&cursor=${p1.next_cursor}`,
      });
      const p2 = second.json<{ items: Session[]; next_cursor: string | null }>();
      expect(p2.items).toHaveLength(1);
      expect(p2.next_cursor).toBeNull();
      expect(p1.items[0]).toMatchObject({ state: 'open', duration_minutes: null, departure: null });
      // A forged cursor is a 400, never a database cast error.
      const forged = Buffer.from(JSON.stringify(['not-a-time', 'not-a-uuid'])).toString(
        'base64url',
      );
      for (const path of ['sessions', 'unresolved-visits', 'scans']) {
        const bad = await c.lead.request({
          method: 'GET',
          url: `/api/v1/centers/${c.centerId}/${path}?cursor=${forged}`,
        });
        expect(bad.statusCode).toBe(400);
      }
    });

    it('DOC-017 SEC-006 center staff see the last staff_history_days days only; leads are not limited', async () => {
      const c = await newCenter();
      const old = localDate(new Date(Date.now() - 40 * 86_400_000), c.zone);
      const asStaff = await c.staff.request({
        method: 'GET',
        url: `/api/v1/centers/${c.centerId}/sessions?date=${old}`,
      });
      expect(asStaff.statusCode).toBe(403);
      expect(asStaff.json().code).toBe('history_limit');
      const asLead = await c.lead.request({
        method: 'GET',
        url: `/api/v1/centers/${c.centerId}/sessions?date=${old}`,
      });
      expect(asLead.statusCode).toBe(200);
    });

    it('SEC-006 center isolation: another center is 404, a role without the permission is 403', async () => {
      const c = await newCenter();
      const other = await newCenter();
      const s = await newStudent(other);
      await scan(other, s.value, minutesAgo(30));
      const [session] = await sessionsOf(s.studentId);
      expect(
        (await c.lead.request({ method: 'GET', url: `/api/v1/centers/${other.centerId}/present` }))
          .statusCode,
      ).toBe(404);
      expect(
        (await c.lead.request({ method: 'GET', url: `/api/v1/sessions/${session!.session_id}` }))
          .statusCode,
      ).toBe(404);
      expect(
        (await viewer.request({ method: 'GET', url: `/api/v1/centers/${c.centerId}/present` }))
          .statusCode,
      ).toBe(403);
      expect(
        (
          await viewer.request({
            method: 'GET',
            url: `/api/v1/centers/${c.centerId}/unresolved-visits`,
          })
        ).statusCode,
      ).toBe(403);
      const station = await ctx.app.inject({
        method: 'GET',
        url: `/api/v1/centers/${other.centerId}/present`,
        headers: { authorization: `Bearer ${other.token}` },
      });
      expect([401, 403]).toContain(station.statusCode);
      // HQ admin sees every center.
      expect(
        (await hq.request({ method: 'GET', url: `/api/v1/sessions/${session!.session_id}` }))
          .statusCode,
      ).toBe(200);
    });

    it('FR-013 BR-ATT-034 the raw scan log shows masked values and staff-facing reasons', async () => {
      const c = await newCenter();
      const s = await newStudent(c);
      await scan(c, s.value, minutesAgo(30));
      await scan(c, 'NOPE-NOPE-123', minutesAgo(29));
      const r = await c.staff.request({
        method: 'GET',
        url: `/api/v1/centers/${c.centerId}/scans`,
      });
      expect(r.statusCode).toBe(200);
      const items = r.json<{ items: Array<Record<string, unknown>> }>().items;
      expect(items.map((i) => [i.outcome, i.reason, i.value_masked])).toEqual([
        ['arrival', 'arrival_accepted', `•••${s.value.slice(-3)}`],
        ['unknown', 'unknown_code', '•••123'],
      ]);
      expect(r.body).not.toContain(s.value);
    });
  });

  describe('day close (FR-054, BR-ATT-015) and long stay (FR-026, BR-ATT-014)', () => {
    it('TC-DAY-001 FR-054 at day close Open sessions become Incomplete + Needs review with no invented departure', async () => {
      const c = await newCenter();
      const s = await newStudent(c);
      const done = await newStudent(c);
      await scan(c, s.value, minutesAgo(45));
      await scan(c, done.value, minutesAgo(44));
      await scan(c, done.value, minutesAgo(30));
      await closeDayNow(c);
      await ctx.app.services.scheduler.tick(new Date());
      await ctx.app.services.jobs.runAvailable(200);
      const [closed] = await sessionsOf(s.studentId);
      expect(closed).toMatchObject({
        state: 'incomplete',
        departure_time: null,
        duration_seconds: null,
        departure_event_id: null,
      });
      expect(closed!.flags).toEqual(
        expect.arrayContaining(['needs_review', 'departure_not_recorded']),
      );
      expect((await sessionsOf(done.studentId))[0]!.state).toBe('closed');
      const audit = await ctx.ownerDb.query(
        `SELECT count(*)::int AS n FROM audit_event WHERE action = 'session.day_closed' AND object_id = $1`,
        [closed!.session_id],
      );
      expect(audit.rows[0]!.n).toBe(1);
      // Idempotent: a second run changes nothing.
      const again = await sweepCenter(
        ctx.appDb,
        ctx.app.services.settings,
        c.centerId,
        new Date(),
        {
          flagLongStays: true,
        },
      );
      expect(again).toEqual({ dayClosed: 0, flagged: 0 });
      expect((await sessionsOf(s.studentId))[0]!.version).toBe(closed!.version);
      // The day-close job also ran the daily integrity checks for the closed day (NFR-029).
      const checks = await hq.request({
        method: 'GET',
        url: `/api/v1/centers/${c.centerId}/integrity-checks`,
      });
      expect(checks.statusCode).toBe(200);
      const kinds = checks
        .json<{ items: Array<{ kind: string; status: string }> }>()
        .items.map((i) => [i.kind, i.status])
        .sort();
      expect(kinds).toEqual([
        ['session_rebuild', 'ok'],
        ['station_reconciliation', 'ok'],
      ]);
      expect(
        (
          await c.lead.request({
            method: 'GET',
            url: `/api/v1/centers/${c.centerId}/integrity-checks`,
          })
        ).statusCode,
      ).toBe(403);
    });

    it('TC-E2E-004 FR-054 BR-ATT-015 missed check-out: the next day the first scan is an arrival', async () => {
      const c = await newCenter();
      const s = await newStudent(c);
      await scan(c, s.value, minutesAgo(30));
      const [left] = await sessionsOf(s.studentId);
      // The visit was left open overnight and the day-close job has not run yet.
      const yesterday = localDate(new Date(Date.now() - 86_400_000), c.zone);
      await ctx.ownerDb.query(
        `UPDATE attendance_session
            SET business_date = $2, arrival_time = arrival_time - interval '1 day'
          WHERE session_id = $1`,
        [left!.session_id, yesterday],
      );
      const r = await scan(c, s.value, minutesAgo(1));
      expect(r.outcome).toBe('arrival');
      const sessions = await sessionsOf(s.studentId);
      expect(sessions.map((x) => x.state)).toEqual(['incomplete', 'open']);
      expect(sessions[0]).toMatchObject({ departure_time: null, duration_seconds: null });
      expect(sessions[0]!.flags).toEqual(
        expect.arrayContaining(['needs_review', 'departure_not_recorded']),
      );
    });

    it('TC-DAY-003 FR-026 BR-ATT-014 past the long-stay threshold a visit shows Presence uncertain and stays Open', async () => {
      const c = await newCenter({ long_stay_min: 30 });
      const s = await newStudent(c);
      await scan(c, s.value, minutesAgo(40));
      const present = await c.staff.request({
        method: 'GET',
        url: `/api/v1/centers/${c.centerId}/present`,
      });
      expect(present.json<PresentListResponse>().items[0]!.presence_uncertain).toBe(true);
      const r = await sweepCenter(ctx.appDb, ctx.app.services.settings, c.centerId, new Date(), {
        flagLongStays: true,
      });
      expect(r).toEqual({ dayClosed: 0, flagged: 1 });
      const [session] = await sessionsOf(s.studentId);
      expect(session!.state).toBe('open');
      expect(session!.flags).toEqual(
        expect.arrayContaining(['presence_uncertain', 'long_stay', 'needs_review']),
      );
      const queue = await c.staff.request({
        method: 'GET',
        url: `/api/v1/centers/${c.centerId}/unresolved-visits`,
      });
      expect(queue.json<{ items: Session[] }>().items.map((i) => i.session_id)).toEqual([
        session!.session_id,
      ]);
      // The student still leaves normally; the flag is cleared on departure.
      await scan(c, s.value, new Date());
      const [left] = await sessionsOf(s.studentId);
      expect(left!.state).toBe('closed');
      expect(left!.flags).not.toContain('presence_uncertain');
    });
  });

  describe('unresolved visits and resolution (FR-055, FR-056)', () => {
    async function closedDay(c: Center, count = 2) {
      const students = [];
      for (let i = 0; i < count; i++) {
        const s = await newStudent(c);
        await scan(c, s.value, minutesAgo(50 - i * 2));
        students.push(s);
      }
      await closeDayNow(c);
      await sweepCenter(ctx.appDb, ctx.app.services.settings, c.centerId, new Date(), {
        flagLongStays: false,
      });
      return students;
    }
    const resolve = (who: TestSession, sessionId: string, body: Record<string, unknown>) =>
      who.request({
        method: 'POST',
        url: `/api/v1/sessions/${sessionId}/resolution`,
        payload: body,
      });

    it('TC-STF-005 FR-055 close the day: every child still present is checked out or explained', async () => {
      const c = await newCenter();
      const known = await newStudent(c);
      const unknown = await newStudent(c);
      const left = await newStudent(c);
      await scan(c, known.value, minutesAgo(50));
      await scan(c, unknown.value, minutesAgo(48));
      await scan(c, left.value, minutesAgo(46));
      const present = async () =>
        (
          await c.staff.request({ method: 'GET', url: `/api/v1/centers/${c.centerId}/present` })
        ).json<PresentListResponse>();
      const list = await present();
      expect(list.items.map((i) => i.student_id)).toEqual([
        known.studentId,
        unknown.studentId,
        left.studentId,
      ]);
      const [k, u, l] = list.items;
      // Nothing flagged these visits yet: confirm/void are not close-the-day actions.
      const notQueued = await resolve(c.staff, k!.session_id, {
        resolution: 'confirm',
        reason_code: 'staff_error',
        version: k!.version,
      });
      expect(notQueued.statusCode).toBe(409);
      expect(notQueued.json().code).toBe('not_unresolved');

      const departed = await resolve(c.staff, k!.session_id, {
        resolution: 'departure_known',
        departure_time: minutesAgo(5).toISOString(),
        source: 'staff',
        reason_code: 'missed_scan',
        version: k!.version,
      });
      expect(departed.statusCode).toBe(200);
      expect(departed.json<Session>()).toMatchObject({
        state: 'closed',
        departure: { source: 'staff' },
        duration_minutes: 45,
      });
      const explained = await resolve(c.staff, u!.session_id, {
        resolution: 'departure_unknown',
        reason_code: 'forgot_sheet',
        version: u!.version,
      });
      expect(explained.statusCode).toBe(200);
      expect(explained.json<Session>()).toMatchObject({
        state: 'incomplete',
        departure: null,
        duration_minutes: null,
        departure_unknown: true,
      });
      expect(explained.json<Session>().flags).not.toContain('needs_review');
      // Only the child left for the review queue is still listed as present.
      expect((await present()).items.map((i) => i.session_id)).toEqual([l!.session_id]);
      const outbox = await ctx.ownerDb.query<{ event_type: string }>(
        `SELECT event_type FROM outbox WHERE aggregate_id = $1 ORDER BY created_at`,
        [k!.session_id],
      );
      expect(outbox.rows.map((x) => x.event_type)).toEqual([
        'attendance.session.opened',
        'attendance.session.closed',
      ]);
      // Left for the review queue: day close makes it Incomplete + Needs review (FR-054).
      await closeDayNow(c);
      await sweepCenter(ctx.appDb, ctx.app.services.settings, c.centerId, new Date(), {
        flagLongStays: false,
      });
      const queue = await c.staff.request({
        method: 'GET',
        url: `/api/v1/centers/${c.centerId}/unresolved-visits`,
      });
      expect(queue.json<{ items: Session[] }>().items.map((i) => i.session_id)).toEqual([
        l!.session_id,
      ]);
      expect((await rebuildOk(c)).ok).toBe(true);
    });

    it('TC-STF-005 FR-055 leave for review records the decision with its reason and keeps the visit open', async () => {
      const c = await newCenter();
      const child = await newStudent(c);
      const other = await newStudent(c);
      await scan(c, child.value, minutesAgo(40));
      await scan(c, other.value, minutesAgo(38));
      const present = async () =>
        (
          await c.staff.request({ method: 'GET', url: `/api/v1/centers/${c.centerId}/present` })
        ).json<PresentListResponse>();
      const item = (await present()).items.find((i) => i.student_id === child.studentId)!;

      // A reason is required, like every close-the-day action.
      const noReason = await resolve(c.staff, item.session_id, {
        resolution: 'leave_for_review',
        version: item.version,
      });
      expect(noReason.statusCode).toBe(400);
      // Note is required for Other.
      const otherNoNote = await resolve(c.staff, item.session_id, {
        resolution: 'leave_for_review',
        reason_code: 'other',
        version: item.version,
      });
      expect(otherNoNote.statusCode).toBe(400);

      const left = await resolve(c.staff, item.session_id, {
        resolution: 'leave_for_review',
        reason_code: 'other',
        note: 'Parent is on the way, will confirm tomorrow',
        version: item.version,
      });
      expect(left.statusCode).toBe(200);
      const body = left.json<Session>();
      expect(body).toMatchObject({
        state: 'open',
        departure: null,
        departure_unknown: false,
        version: item.version + 1,
      });
      expect(body.flags).toContain('needs_review');

      // The decision survives a reload: still present, now in the review queue too.
      const again = (await present()).items.find((i) => i.session_id === item.session_id)!;
      expect(again.flags).toContain('needs_review');
      const queue = await c.staff.request({
        method: 'GET',
        url: `/api/v1/centers/${c.centerId}/unresolved-visits`,
      });
      expect(queue.json<{ items: Session[] }>().items.map((i) => i.session_id)).toEqual([
        item.session_id,
      ]);

      const audit = await ctx.ownerDb.query<{
        actor_id: string;
        reason: string;
        center_id: string;
        after_summary: { state: string; resolution: string };
      }>(
        `SELECT actor_id, reason, center_id, after_summary FROM audit_event
          WHERE action = 'session.left_for_review' AND object_id = $1`,
        [item.session_id],
      );
      expect(audit.rows).toHaveLength(1);
      expect(audit.rows[0]).toMatchObject({
        actor_id: c.staff.me!.user_id,
        reason: 'other: Parent is on the way, will confirm tomorrow',
        center_id: c.centerId,
        after_summary: { state: 'open', resolution: 'leave_for_review' },
      });
      // No attendance fact changed: no correction row, no outbox event beyond the arrival.
      const corrections = await ctx.ownerDb.query(
        'SELECT 1 FROM correction WHERE session_id = $1',
        [item.session_id],
      );
      expect(corrections.rowCount).toBe(0);
      const outbox = await ctx.ownerDb.query<{ event_type: string }>(
        `SELECT event_type FROM outbox WHERE aggregate_id = $1 ORDER BY created_at`,
        [item.session_id],
      );
      expect(outbox.rows.map((x) => x.event_type)).toEqual(['attendance.session.opened']);

      // Already in the queue: a second leave is refused; stale versions are refused (FR-053).
      const twice = await resolve(c.staff, item.session_id, {
        resolution: 'leave_for_review',
        reason_code: 'missed_scan',
        version: body.version,
      });
      expect(twice.statusCode).toBe(409);
      expect(twice.json().code).toBe('already_in_review');
      const stale = await resolve(c.staff, item.session_id, {
        resolution: 'leave_for_review',
        reason_code: 'missed_scan',
        version: item.version,
      });
      expect(stale.statusCode).toBe(409);

      // A read-only role cannot leave a visit for review; another center sees 404.
      const viewerTry = await resolve(viewer, item.session_id, {
        resolution: 'leave_for_review',
        reason_code: 'missed_scan',
        version: body.version,
      });
      expect(viewerTry.statusCode).toBe(403);
      const elsewhere = await newCenter();
      const foreign = await resolve(elsewhere.lead, item.session_id, {
        resolution: 'leave_for_review',
        reason_code: 'missed_scan',
        version: body.version,
      });
      expect(foreign.statusCode).toBe(404);

      // The day close still makes it Incomplete + Needs review (FR-054), with no time invented.
      await closeDayNow(c);
      await sweepCenter(ctx.appDb, ctx.app.services.settings, c.centerId, new Date(), {
        flagLongStays: false,
      });
      const [closed] = await sessionsOf(child.studentId);
      expect(closed).toMatchObject({ state: 'incomplete', departure_time: null });
      expect(closed!.flags).toContain('needs_review');

      // A visit that is no longer open cannot be left for review.
      const notOpen = await resolve(c.staff, item.session_id, {
        resolution: 'leave_for_review',
        reason_code: 'missed_scan',
        version: closed!.version,
      });
      expect(notOpen.statusCode).toBe(409);
      expect(notOpen.json().code).toBe('session_not_open');
      expect((await rebuildOk(c)).ok).toBe(true);
    });

    it('TC-DAY-001 FR-056 FR-085 the unresolved queue lists visits oldest first', async () => {
      const c = await newCenter();
      const [a, b] = await closedDay(c);
      const r = await c.staff.request({
        method: 'GET',
        url: `/api/v1/centers/${c.centerId}/unresolved-visits`,
      });
      expect(r.statusCode).toBe(200);
      const items = r.json<{ items: Session[] }>().items;
      expect(items.map((i) => i.student_id)).toEqual([a!.studentId, b!.studentId]);
      expect(items[0]).toMatchObject({
        state: 'incomplete',
        departure: null,
        duration_minutes: null,
      });
    });

    it('TC-DAY-001 FR-056 a known departure closes the incomplete visit with its source and a correction record', async () => {
      const c = await newCenter();
      const [a] = await closedDay(c, 1);
      const [session] = await sessionsOf(a!.studentId);
      const departure = minutesAgo(35);
      const stale = await resolve(c.staff, session!.session_id, {
        resolution: 'departure_known',
        departure_time: departure.toISOString(),
        source: 'paper',
        source_ref: 'REG-14',
        reason_code: 'paper_fallback',
        version: session!.version + 1,
      });
      expect(stale.statusCode).toBe(409);
      expect(stale.json().code).toBe('version_mismatch');
      const r = await resolve(c.staff, session!.session_id, {
        resolution: 'departure_known',
        departure_time: departure.toISOString(),
        source: 'paper',
        source_ref: 'REG-14',
        reason_code: 'paper_fallback',
        version: session!.version,
      });
      expect(r.statusCode).toBe(200);
      const body = r.json<Session>();
      expect(body).toMatchObject({
        state: 'closed',
        departure: { source: 'paper', time: departure.toISOString() },
      });
      expect(body.flags).toEqual(expect.arrayContaining(['corrected', 'manual']));
      expect(body.flags).not.toContain('needs_review');
      expect(body.duration_minutes).toBe(15);
      const correction = await ctx.ownerDb.query(
        `SELECT type, source, source_ref, reason_code FROM correction WHERE session_id = $1`,
        [session!.session_id],
      );
      expect(correction.rows).toEqual([
        {
          type: 'add_departure',
          source: 'paper',
          source_ref: 'REG-14',
          reason_code: 'paper_fallback',
        },
      ]);
      const queue = await c.staff.request({
        method: 'GET',
        url: `/api/v1/centers/${c.centerId}/unresolved-visits`,
      });
      expect(queue.json<{ items: Session[] }>().items).toHaveLength(0);
      expect((await rebuildOk(c)).ok).toBe(true);
    });

    it('FR-056 BR-ATT-015 a departure after the day close or in the future is refused (422)', async () => {
      const c = await newCenter();
      const [a] = await closedDay(c, 1);
      const [session] = await sessionsOf(a!.studentId);
      const r = await resolve(c.lead, session!.session_id, {
        resolution: 'departure_known',
        departure_time: new Date(Date.now() + 60_000).toISOString(),
        reason_code: 'missed_scan',
        version: session!.version,
      });
      expect(r.statusCode).toBe(422);
      expect(r.json<{ errors: Array<{ message: string }> }>().errors.map((e) => e.message)).toEqual(
        expect.arrayContaining(['time_in_future', 'after_day_close']),
      );
      const bad = await resolve(c.lead, session!.session_id, {
        resolution: 'departure_known',
        reason_code: 'other',
        version: session!.version,
      });
      expect(bad.statusCode).toBe(400);
    });

    it('FR-056 departure unknown keeps the visit Incomplete without a duration and clears the review', async () => {
      const c = await newCenter();
      const [a] = await closedDay(c, 1);
      const [session] = await sessionsOf(a!.studentId);
      const r = await resolve(c.staff, session!.session_id, {
        resolution: 'departure_unknown',
        reason_code: 'forgot_sheet',
        version: session!.version,
      });
      expect(r.statusCode).toBe(200);
      expect(r.json<Session>()).toMatchObject({
        state: 'incomplete',
        departure: null,
        duration_minutes: null,
        departure_unknown: true,
      });
      expect(r.json<Session>().flags).not.toContain('needs_review');
      expect((await rebuildOk(c)).ok).toBe(true);
    });

    it('FR-056 BR-ATT-026 void needs a center lead (staff get approval_required) and voids the events', async () => {
      const c = await newCenter();
      const [a] = await closedDay(c, 1);
      const [session] = await sessionsOf(a!.studentId);
      const body = {
        resolution: 'void',
        reason_code: 'other',
        note: 'Scanned by a visiting sibling',
        version: session!.version,
      };
      const asStaff = await resolve(c.staff, session!.session_id, body);
      expect(asStaff.statusCode).toBe(409);
      expect(asStaff.json().code).toBe('approval_required');
      const r = await resolve(c.lead, session!.session_id, body);
      expect(r.statusCode).toBe(200);
      expect(r.json<Session>().state).toBe('voided');
      const ev = await ctx.ownerDb.query(
        `SELECT status, status_correction_id FROM attendance_event WHERE attendance_event_id = $1`,
        [session!.arrival_event_id],
      );
      expect(ev.rows[0]!.status).toBe('voided');
      expect(ev.rows[0]!.status_correction_id).not.toBeNull();
      const audit = await ctx.ownerDb.query(
        `SELECT reason FROM audit_event WHERE action = 'session.voided' AND object_id = $1`,
        [session!.session_id],
      );
      expect(audit.rows[0]!.reason).toBe('other: Scanned by a visiting sibling');
      expect((await rebuildOk(c)).ok).toBe(true);
    });

    it('SEC-006 CSRF and scope: resolution without the CSRF token is 403, another center is 404', async () => {
      const c = await newCenter();
      const other = await newCenter();
      const [a] = await closedDay(c, 1);
      const [session] = await sessionsOf(a!.studentId);
      const noCsrf = await ctx.app.inject({
        method: 'POST',
        url: `/api/v1/sessions/${session!.session_id}/resolution`,
        headers: { cookie: `${SESSION_COOKIE}=${c.lead.cookie}` },
        payload: { resolution: 'confirm', reason_code: 'staff_error', version: session!.version },
      });
      expect([401, 403]).toContain(noCsrf.statusCode);
      const r = await resolve(other.lead, session!.session_id, {
        resolution: 'departure_unknown',
        reason_code: 'forgot_sheet',
        version: session!.version,
      });
      expect(r.statusCode).toBe(404);
      expect((await sessionsOf(a!.studentId))[0]!.version).toBe(session!.version);
    });

    it('TC-E2E-004 FR-054 FR-056 DATA-005 arrive, day close, resolve; sessions rebuild from events', async () => {
      const c = await newCenter({ multi_visit_policy: 'P3' });
      const s = await newStudent(c);
      await scan(c, s.value, minutesAgo(55));
      await scan(c, s.value, minutesAgo(45));
      await scan(c, s.value, minutesAgo(40)); // re-entry merged (P3)
      await scan(c, s.value, minutesAgo(30));
      const t = await newStudent(c);
      await scan(c, t.value, minutesAgo(25));
      expect((await rebuildOk(c)).ok).toBe(true);
      await closeDayNow(c);
      await sweepCenter(ctx.appDb, ctx.app.services.settings, c.centerId, new Date(), {
        flagLongStays: true,
      });
      const [open] = await sessionsOf(t.studentId);
      expect(open!.state).toBe('incomplete');
      const r = await resolve(c.lead, open!.session_id, {
        resolution: 'departure_known',
        departure_time: minutesAgo(10).toISOString(),
        source: 'staff',
        reason_code: 'missed_scan',
        version: open!.version,
      });
      expect(r.statusCode).toBe(200);
      const rebuild = await rebuildOk(c);
      expect(rebuild.detail).toMatchObject({ mismatch_count: 0, stored_sessions: 2 });
    });
  });
});
