import { beforeAll, describe, expect, it } from 'vitest';
import type {
  Correction,
  PaperEntriesResult,
  PaperIncident,
  ReportingPeriod,
  ScanResult,
} from '@bkl/contracts';
import { addDays, localDate, previousMonth, zonedLocalToInstant } from '../../core/time/index.ts';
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
import { newId } from '../attendance/repo.ts';

/**
 * WP-C10 / WP-C11: corrections, authority matrix, approvals, optimistic locking, undo and reversal,
 * reporting-period locks and the paper-fallback back-entry (FR-045..FR-053, FR-090, FR-101, FR-105,
 * BR-ATT-021..BR-ATT-028, DATA-008, NFR-028, NFR-055, NFR-076, OPS-016).
 */

/** A fixed-offset zone where it is now about noon, so "today" has room on both sides. */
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
  leadUser: TestUser;
  staff: TestSession | null;
}

interface SessionRow {
  session_id: string;
  state: string;
  flags: string[];
  version: number;
  arrival_time: Date;
  departure_time: Date | null;
  student_id: string;
}

describe('corrections, approvals, periods and paper back-entry', () => {
  const ctx = useTestApp();
  let admin: TestUser;
  let hq: TestSession;
  let auditor: TestSession;

  const setSetting = (center: string | null, key: string, value: unknown) =>
    ctx.ownerDb.query(
      `INSERT INTO configuration (center_id, key, value, changed_by) VALUES ($1, $2, $3, $4)`,
      [center, key, JSON.stringify(value), admin.userId],
    );

  async function newCenter(opts: { staff?: boolean } = {}): Promise<Center> {
    const zone = noonZone();
    const { centerId } = await createCenter(ctx.ownerDb, { timeZone: zone });
    const d = await createDevice(ctx.ownerDb, { centerId });
    await setSetting(centerId, 'clock_tolerance_s', 3600);
    const leadUser = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'center_lead', centerId }],
      mfa: true,
    });
    let staff: TestSession | null = null;
    if (opts.staff !== false) {
      const staffUser = await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'center_staff', centerId }],
      });
      staff = await signIn(ctx.app, ctx.ownerDb, staffUser);
    }
    return {
      centerId,
      zone,
      token: d.token!,
      deviceId: d.deviceId,
      seq: 1,
      lead: await signIn(ctx.app, ctx.ownerDb, leadUser),
      leadUser,
      staff,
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
    // Registered at the center well before the dates the tests correct.
    await ctx.ownerDb.query(
      `UPDATE student_center_assignment SET valid_from = '2020-01-01' WHERE student_id = $1`,
      [studentId],
    );
    await ctx.ownerDb.query(
      `UPDATE program_enrollment SET start_date = '2020-01-01' WHERE student_id = $1`,
      [studentId],
    );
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
    expect(r.statusCode, r.body).toBe(200);
    return r.json<ScanResult>();
  }

  const sessionsOf = async (studentId: string): Promise<SessionRow[]> =>
    (
      await ctx.ownerDb.query<SessionRow>(
        `SELECT session_id, state, flags, version, arrival_time, departure_time, student_id
           FROM attendance_session WHERE student_id = $1 ORDER BY arrival_time`,
        [studentId],
      )
    ).rows;

  const correct = (who: TestSession, payload: Record<string, unknown>, headers = {}) =>
    who.request({ method: 'POST', url: '/api/v1/corrections', payload, headers });

  const liveTypes = async (centerId: string) =>
    (
      await ctx.ownerDb.query<{ event_type: string; data: Record<string, unknown> }>(
        'SELECT event_type, data FROM live_feed WHERE center_id = $1 ORDER BY id',
        [centerId],
      )
    ).rows;

  /** Local instant on `date` at HH:MM in the center's zone. */
  const at = (c: Center, date: string, time: string) => zonedLocalToInstant(date, time, c.zone);
  const today = (c: Center) => localDate(new Date(), c.zone);

  beforeAll(async () => {
    admin = await createUser(ctx.ownerDb, ctx.config, { roles: [{ role: 'hq_admin' }], mfa: true });
    hq = await signIn(ctx.app, ctx.ownerDb, admin);
    const auditorUser = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'auditor' }],
      mfa: true,
    });
    auditor = await signIn(ctx.app, ctx.ownerDb, auditorUser);
  });

  // -------------------------------------------------------------------------------------------
  describe('manual arrival and departure (FR-045, FR-046, BR-ATT-021, BR-ATT-022)', () => {
    it('TC-COR-001 TC-DATA-006 FR-046 DATA-008 staff add a missing departure; the original stays visible, audit + outbox + live in one transaction', async () => {
      const c = await newCenter();
      const s = await newStudent(c);
      await scan(c, s.value, minutesAgo(120));
      const [open] = await sessionsOf(s.studentId);
      const departure = minutesAgo(30).toISOString();
      const r = await correct(c.staff!, {
        type: 'add_departure',
        session_id: open!.session_id,
        departure_time: departure,
        version: open!.version,
        reason_code: 'missed_scan',
      });
      expect(r.statusCode, r.body).toBe(201);
      const body = r.json<Correction>();
      expect(body).toMatchObject({
        type: 'add_departure',
        approval_status: 'not_required',
        reason_code: 'missed_scan',
        source: 'staff',
        session_id: open!.session_id,
        changed_after_reporting: false,
      });
      expect(body.application?.session_id).toBe(open!.session_id);
      expect(body.before).toMatchObject({ state: 'open' });
      const [closed] = await sessionsOf(s.studentId);
      expect(closed).toMatchObject({ state: 'closed' });
      expect(closed!.departure_time!.toISOString()).toBe(departure);
      expect(closed!.flags).toContain('manual');
      // The original scan arrival event is untouched and still effective.
      const events = await ctx.ownerDb.query<{ type: string; source: string; status: string }>(
        `SELECT type, source, status FROM attendance_event WHERE student_id = $1 ORDER BY effective_time`,
        [s.studentId],
      );
      expect(events.rows).toEqual([
        { type: 'arrival', source: 'scan', status: 'effective' },
        { type: 'departure', source: 'staff', status: 'effective' },
      ]);
      // DATA-008 / FR-102: audit, outbox and live event exist for the correction.
      const audit = await ctx.ownerDb.query(
        `SELECT 1 FROM audit_event WHERE action = 'correction.created' AND object_id = $1`,
        [body.correction_id],
      );
      expect(audit.rows).toHaveLength(1);
      const outbox = await ctx.ownerDb.query<{ event_type: string }>(
        `SELECT event_type FROM outbox WHERE center_id = $1 AND aggregate_id = $2`,
        [c.centerId, open!.session_id],
      );
      expect(outbox.rows.map((o) => o.event_type)).toContain('attendance.session.closed');
      expect((await liveTypes(c.centerId)).map((e) => e.event_type)).toContain('session.closed');
    });

    it('TC-COR-002 FR-045 BR-ATT-021 a manual arrival needs a reason, cannot be in the future and never creates a second Open session', async () => {
      const c = await newCenter();
      const s = await newStudent(c);
      const base = {
        type: 'add_arrival',
        center_id: c.centerId,
        student_id: s.studentId,
        arrival_time: minutesAgo(60).toISOString(),
      };
      const noReason = await correct(c.staff!, base);
      expect(noReason.statusCode, noReason.body).toBe(400);
      const future = await correct(c.staff!, {
        ...base,
        arrival_time: new Date(Date.now() + 30 * 60_000).toISOString(),
        reason_code: 'missed_scan',
      });
      expect(future.statusCode, future.body).toBe(422);
      const otherNoNote = await correct(c.staff!, { ...base, reason_code: 'other' });
      expect(otherNoNote.statusCode, otherNoNote.body).toBe(400);
      const ok = await correct(c.staff!, { ...base, reason_code: 'missed_scan' });
      expect(ok.statusCode, ok.body).toBe(201);
      const [session] = await sessionsOf(s.studentId);
      expect(session).toMatchObject({ state: 'open' });
      expect(session!.flags).toContain('manual');
      const again = await correct(c.staff!, {
        ...base,
        arrival_time: minutesAgo(20).toISOString(),
        reason_code: 'missed_scan',
      });
      expect(again.statusCode, again.body).toBe(409);
      expect(await sessionsOf(s.studentId)).toHaveLength(1);
    });

    it('TC-COR-007 FR-048 NFR-028 a departure before the arrival is refused', async () => {
      const c = await newCenter();
      const s = await newStudent(c);
      await scan(c, s.value, minutesAgo(60));
      const [open] = await sessionsOf(s.studentId);
      const r = await correct(c.staff!, {
        type: 'add_departure',
        session_id: open!.session_id,
        departure_time: minutesAgo(90).toISOString(),
        version: open!.version,
        reason_code: 'missed_scan',
      });
      expect(r.statusCode, r.body).toBe(422);
      expect((await sessionsOf(s.studentId))[0]).toMatchObject({ state: 'open' });
      const count = await ctx.ownerDb.query('SELECT 1 FROM correction WHERE center_id = $1', [
        c.centerId,
      ]);
      expect(count.rows).toHaveLength(0);
    });

    it('TC-COR-003 FR-047 BR-ATT-023 an ignored repeat becomes the departure with its own capture time, once', async () => {
      const c = await newCenter();
      const s = await newStudent(c);
      await scan(c, s.value, minutesAgo(60));
      const repeatAt = minutesAgo(58);
      const repeat = await scan(c, s.value, repeatAt);
      expect(repeat.outcome).toBe('ignored_repeat');
      const [open] = await sessionsOf(s.studentId);
      const req = {
        type: 'convert_repeat',
        session_id: open!.session_id,
        scan_id: repeat.event_id,
        version: open!.version,
        reason_code: 'duplicate_scan',
      };
      const r = await correct(c.staff!, req);
      expect(r.statusCode, r.body).toBe(201);
      const [closed] = await sessionsOf(s.studentId);
      expect(closed).toMatchObject({ state: 'closed' });
      expect(closed!.departure_time!.toISOString()).toBe(repeatAt.toISOString());
      const twice = await correct(c.staff!, { ...req, version: closed!.version });
      expect(twice.statusCode, twice.body).toBe(409);
    });
  });

  // -------------------------------------------------------------------------------------------
  describe('void, replace and move (FR-049, FR-052, BR-ATT-025)', () => {
    it('TC-COR-004 TC-COR-009 FR-049 FR-052 a wrong-student visit is moved atomically after confirmation and can be reversed', async () => {
      const c = await newCenter();
      const a = await newStudent(c);
      const b = await newStudent(c);
      await scan(c, a.value, minutesAgo(90));
      await scan(c, a.value, minutesAgo(30));
      const [orig] = await sessionsOf(a.studentId);
      const req = {
        type: 'move_student',
        session_id: orig!.session_id,
        to_student_id: b.studentId,
        version: orig!.version,
        reason_code: 'wrong_sheet_used',
      };
      const unconfirmed = await correct(c.lead, req);
      expect(unconfirmed.statusCode, unconfirmed.body).toBe(422);
      expect(unconfirmed.json<{ code?: string }>().code).toBe('confirmation_required');
      const moved = await correct(c.lead, { ...req, confirmed: true });
      expect(moved.statusCode, moved.body).toBe(201);
      const correction = moved.json<Correction>();
      expect(correction.undo_until).toBeNull(); // destructive: no quick undo
      expect((await sessionsOf(a.studentId))[0]).toMatchObject({ state: 'voided' });
      const [copy] = await sessionsOf(b.studentId);
      expect(copy).toMatchObject({ state: 'closed' });
      expect(copy!.arrival_time.toISOString()).toBe(orig!.arrival_time.toISOString());

      // TC-NFR-032 NFR-076: reversible with a linked correction.
      const rev = await c.lead.request({
        method: 'POST',
        url: `/api/v1/corrections/${correction.correction_id}/reversal`,
        payload: {
          reason_code: 'staff_error',
          confirmed: true,
          version: correction.application!.session_version,
        },
      });
      expect(rev.statusCode, rev.body).toBe(201);
      expect(rev.json<Correction>().reverses).toBe(correction.correction_id);
      const restored = (await sessionsOf(a.studentId)).filter((x) => x.state !== 'voided');
      expect(restored).toHaveLength(1);
      expect((await sessionsOf(b.studentId)).filter((x) => x.state !== 'voided')).toHaveLength(0);
      const again = await c.lead.request({
        method: 'POST',
        url: `/api/v1/corrections/${correction.correction_id}/reversal`,
        payload: { reason_code: 'staff_error', confirmed: true, version: 99 },
      });
      expect(again.statusCode, again.body).toBe(409);
      const read = await c.lead.request({
        method: 'GET',
        url: `/api/v1/corrections/${correction.correction_id}`,
      });
      expect(read.json<Correction>().reversed_by).toBe(rev.json<Correction>().correction_id);
    });

    it('TC-COR-009 FR-052 a routine correction can be undone by its actor within the window, not by another person', async () => {
      const c = await newCenter();
      const s = await newStudent(c);
      await scan(c, s.value, minutesAgo(100));
      const [open] = await sessionsOf(s.studentId);
      const r = await correct(c.staff!, {
        type: 'add_departure',
        session_id: open!.session_id,
        departure_time: minutesAgo(10).toISOString(),
        version: open!.version,
        reason_code: 'missed_scan',
      });
      const created = r.json<Correction>();
      expect(created.undo_until).not.toBeNull();
      const byLead = await c.lead.request({
        method: 'POST',
        url: `/api/v1/corrections/${created.correction_id}/undo`,
        payload: {},
      });
      expect(byLead.statusCode, byLead.body).toBe(403);
      const undo = await c.staff!.request({
        method: 'POST',
        url: `/api/v1/corrections/${created.correction_id}/undo`,
        payload: {},
      });
      expect(undo.statusCode, undo.body).toBe(201);
      expect(undo.json<Correction>().reverses).toBe(created.correction_id);
      expect((await sessionsOf(s.studentId))[0]).toMatchObject({ state: 'open' });
    });

    it('TC-COR-008 FR-053 concurrent edits are detected by optimistic locking', async () => {
      const c = await newCenter();
      const s = await newStudent(c);
      await scan(c, s.value, minutesAgo(100));
      const [open] = await sessionsOf(s.studentId);
      const req = (min: number) => ({
        type: 'add_departure',
        session_id: open!.session_id,
        departure_time: minutesAgo(min).toISOString(),
        version: open!.version,
        reason_code: 'missed_scan',
      });
      const [x, y] = await Promise.all([correct(c.staff!, req(20)), correct(c.lead, req(15))]);
      expect([x.statusCode, y.statusCode].sort()).toEqual([201, 409]);
      const stale = await correct(c.lead, {
        type: 'replace_time',
        session_id: open!.session_id,
        departure_time: minutesAgo(5).toISOString(),
        version: open!.version,
        reason_code: 'staff_error',
      });
      expect(stale.statusCode, stale.body).toBe(409);
      const corrections = await ctx.ownerDb.query('SELECT 1 FROM correction WHERE center_id = $1', [
        c.centerId,
      ]);
      expect(corrections.rows).toHaveLength(1);
    });

    it('API-004 an Idempotency-Key retry returns the first correction, not a second one', async () => {
      const c = await newCenter();
      const s = await newStudent(c);
      const payload = {
        type: 'add_arrival',
        center_id: c.centerId,
        student_id: s.studentId,
        arrival_time: minutesAgo(40).toISOString(),
        reason_code: 'missed_scan',
      };
      const key = { 'idempotency-key': newId() };
      const first = await correct(c.staff!, payload, key);
      const second = await correct(c.staff!, payload, key);
      expect(first.statusCode, first.body).toBe(201);
      expect(second.statusCode, second.body).toBe(201);
      expect(second.json<Correction>().correction_id).toBe(first.json<Correction>().correction_id);
      const mismatch = await correct(c.staff!, { ...payload, reason_code: 'forgot_sheet' }, key);
      expect(mismatch.statusCode, mismatch.body).toBe(422);
    });
  });

  // -------------------------------------------------------------------------------------------
  describe('authority matrix and approvals (FR-050, BR-ATT-026, NFR-055)', () => {
    it('TC-COR-005 TC-NFR-021 TC-E2E-005 staff propose a void; the lead approves it; live attention events follow', async () => {
      const c = await newCenter();
      const s = await newStudent(c);
      await scan(c, s.value, minutesAgo(80));
      const [open] = await sessionsOf(s.studentId);
      const proposed = await correct(c.staff!, {
        type: 'void',
        session_id: open!.session_id,
        version: open!.version,
        confirmed: true,
        reason_code: 'staff_error',
      });
      expect(proposed.statusCode, proposed.body).toBe(201);
      const p = proposed.json<Correction>();
      expect(p).toMatchObject({
        approval_status: 'pending',
        approval_reason: 'propose_only',
        approver_roles: ['center_lead'],
        application: null,
      });
      expect((await sessionsOf(s.studentId))[0]).toMatchObject({ state: 'open' });
      const attention = (await liveTypes(c.centerId)).filter(
        (e) => e.event_type === 'attention.changed',
      );
      expect(attention.at(-1)?.data).toMatchObject({ reason: 'approval_pending' });

      // Staff cannot decide; HQ cannot approve a center-level proposal.
      const staffApprove = await c.staff!.request({
        method: 'POST',
        url: `/api/v1/corrections/${p.correction_id}/approval`,
        payload: {},
      });
      expect(staffApprove.statusCode, staffApprove.body).toBe(403);
      const hqApprove = await hq.request({
        method: 'POST',
        url: `/api/v1/corrections/${p.correction_id}/approval`,
        payload: {},
      });
      expect(hqApprove.statusCode, hqApprove.body).toBe(403);

      const pending = await c.lead.request({
        method: 'GET',
        url: `/api/v1/corrections?center_id=${c.centerId}&status=pending`,
      });
      expect(pending.json<{ items: Correction[] }>().items.map((x) => x.correction_id)).toEqual([
        p.correction_id,
      ]);
      const approved = await c.lead.request({
        method: 'POST',
        url: `/api/v1/corrections/${p.correction_id}/approval`,
        payload: {},
      });
      expect(approved.statusCode, approved.body).toBe(200);
      expect(approved.json<Correction>()).toMatchObject({
        approval_status: 'approved',
        approval: { decision: 'approved', self_approval: false },
      });
      expect((await sessionsOf(s.studentId))[0]).toMatchObject({ state: 'voided' });
      const twice = await c.lead.request({
        method: 'POST',
        url: `/api/v1/corrections/${p.correction_id}/approval`,
        payload: {},
      });
      expect(twice.statusCode, twice.body).toBe(409);
      const types = (await liveTypes(c.centerId)).map((e) => e.event_type);
      expect(types).toContain('session.updated');
      const audits = await ctx.ownerDb.query<{ action: string }>(
        `SELECT action FROM audit_event WHERE object_id = $1 ORDER BY seq`,
        [p.correction_id],
      );
      expect(audits.rows.map((x) => x.action)).toEqual([
        'correction.created',
        'correction.approved',
      ]);
    });

    it('TC-COR-005 a rejected proposal changes nothing; the proposer cannot reject their own', async () => {
      const c = await newCenter();
      const s = await newStudent(c);
      await scan(c, s.value, minutesAgo(80));
      await scan(c, s.value, minutesAgo(20));
      const [closed] = await sessionsOf(s.studentId);
      const p = await correct(c.lead, {
        type: 'replace_time',
        session_id: closed!.session_id,
        departure_time: minutesAgo(25).toISOString(),
        version: closed!.version,
        reason_code: 'staff_error',
      });
      // A lead edits today directly (no approval needed).
      expect(p.json<Correction>().approval_status).toBe('not_required');
      const [now] = await sessionsOf(s.studentId);
      const proposal = await correct(c.staff!, {
        type: 'replace_time',
        session_id: now!.session_id,
        departure_time: minutesAgo(22).toISOString(),
        version: now!.version,
        reason_code: 'staff_error',
      });
      const id = proposal.json<Correction>().correction_id;
      expect(proposal.json<Correction>().approval_status).toBe('pending');
      const rejected = await c.lead.request({
        method: 'POST',
        url: `/api/v1/corrections/${id}/rejection`,
        payload: { note: 'The departure time was right' },
      });
      expect(rejected.statusCode, rejected.body).toBe(200);
      expect(rejected.json<Correction>().approval_status).toBe('rejected');
      expect((await sessionsOf(s.studentId))[0]!.version).toBe(now!.version);
    });

    it('TC-COR-005 BR-ATT-026 older records: staff are refused; a lead needs HQ approval by a different person', async () => {
      const c = await newCenter();
      const s = await newStudent(c);
      const old = addDays(`${previousMonth(previousMonth(today(c).slice(0, 7)))}-01`, 9);
      const req = {
        type: 'add_arrival',
        center_id: c.centerId,
        student_id: s.studentId,
        arrival_time: at(c, old, '10:00').toISOString(),
        departure_time: at(c, old, '11:00').toISOString(),
        reason_code: 'forgot_sheet',
      };
      const staff = await correct(c.staff!, req);
      expect(staff.statusCode, staff.body).toBe(403);
      const lead = await correct(c.lead, req);
      expect(lead.statusCode, lead.body).toBe(201);
      const p = lead.json<Correction>();
      expect(p).toMatchObject({
        approval_status: 'pending',
        approval_reason: 'older_than_previous_month',
        approver_roles: ['hq_admin'],
        self_approval_allowed: false,
      });
      const approve = await hq.request({
        method: 'POST',
        url: `/api/v1/corrections/${p.correction_id}/approval`,
        payload: {},
      });
      expect(approve.statusCode, approve.body).toBe(200);
      const [session] = await sessionsOf(s.studentId);
      expect(session).toMatchObject({ state: 'closed' });
    });

    it('TC-NFR-021 TC-OFF-004 FR-101 SEC-006 stations, read-only roles and other centers cannot correct (404 outside scope)', async () => {
      const c = await newCenter();
      const other = await newCenter();
      const s = await newStudent(c);
      await scan(c, s.value, minutesAgo(50));
      const [open] = await sessionsOf(s.studentId);
      const req = {
        type: 'add_departure',
        session_id: open!.session_id,
        departure_time: minutesAgo(5).toISOString(),
        version: open!.version,
        reason_code: 'missed_scan',
      };
      const station = await ctx.app.inject({
        method: 'POST',
        url: '/api/v1/corrections',
        headers: { authorization: `Bearer ${c.token}` },
        payload: req,
      });
      expect(station.statusCode, station.body).toBe(403);
      expect((await correct(auditor, req)).statusCode).toBe(403);
      expect((await correct(other.lead, req)).statusCode).toBe(404);
      expect(
        (
          await correct(other.lead, {
            type: 'add_arrival',
            center_id: c.centerId,
            student_id: s.studentId,
            arrival_time: minutesAgo(5).toISOString(),
            reason_code: 'missed_scan',
          })
        ).statusCode,
      ).toBe(404);
      const own = await correct(c.staff!, req);
      const id = own.json<Correction>().correction_id;
      const foreign = await other.lead.request({ method: 'GET', url: `/api/v1/corrections/${id}` });
      expect(foreign.statusCode, foreign.body).toBe(404);
      const list = await other.lead.request({ method: 'GET', url: '/api/v1/corrections' });
      expect(list.json<{ items: Correction[] }>().items).toHaveLength(0);
      const filtered = await other.lead.request({
        method: 'GET',
        url: `/api/v1/corrections?center_id=${c.centerId}`,
      });
      expect(filtered.statusCode, filtered.body).toBe(404);
      const audit = await auditor.request({ method: 'GET', url: `/api/v1/corrections/${id}` });
      expect(audit.statusCode, audit.body).toBe(200);
    });
  });

  // -------------------------------------------------------------------------------------------
  describe('reporting periods (FR-051, FR-090, BR-ATT-027, BR-ATT-028)', () => {
    it('TC-COR-006 TC-BR-002 a locked month needs approval, is flagged changed-after-reporting and listed; reopening is HQ-only', async () => {
      const c = await newCenter();
      const s = await newStudent(c);
      const month = previousMonth(today(c).slice(0, 7));
      const day = `${month}-10`;
      // Recorded before the lock: a lead adds a whole visit directly.
      const before = await correct(c.lead, {
        type: 'add_arrival',
        center_id: c.centerId,
        student_id: s.studentId,
        arrival_time: at(c, day, '09:00').toISOString(),
        departure_time: at(c, day, '10:00').toISOString(),
        reason_code: 'forgot_sheet',
      });
      expect(before.json<Correction>().approval_status).toBe('not_required');

      const current = await c.lead.request({
        method: 'POST',
        url: `/api/v1/centers/${c.centerId}/reporting-periods/${today(c).slice(0, 7)}/lock`,
        payload: { version: 1 },
      });
      expect(current.statusCode, current.body).toBe(422);
      const lock = await c.lead.request({
        method: 'POST',
        url: `/api/v1/centers/${c.centerId}/reporting-periods/${month}/lock`,
        payload: { version: 1, note: 'AB Report sent' },
      });
      expect(lock.statusCode, lock.body).toBe(200);
      expect(lock.json<ReportingPeriod>()).toMatchObject({ month, state: 'locked' });
      const relock = await c.lead.request({
        method: 'POST',
        url: `/api/v1/centers/${c.centerId}/reporting-periods/${month}/lock`,
        payload: { version: lock.json<ReportingPeriod>().version },
      });
      expect(relock.statusCode, relock.body).toBe(409);

      const [session] = await sessionsOf(s.studentId);
      const p = await correct(c.lead, {
        type: 'replace_time',
        session_id: session!.session_id,
        departure_time: at(c, day, '10:30').toISOString(),
        version: session!.version,
        reason_code: 'staff_error',
      });
      expect(p.json<Correction>()).toMatchObject({
        approval_status: 'pending',
        approval_reason: 'period_locked',
        period_state: 'locked',
      });
      const approved = await hq.request({
        method: 'POST',
        url: `/api/v1/corrections/${p.json<Correction>().correction_id}/approval`,
        payload: {},
      });
      expect(approved.statusCode, approved.body).toBe(200);
      expect(approved.json<Correction>().changed_after_reporting).toBe(true);
      const [after] = await sessionsOf(s.studentId);
      expect(after!.flags).toContain('changed_after_reporting');
      // BR-ATT-028: the superseded departure is preserved, not deleted.
      const departures = await ctx.ownerDb.query<{ status: string }>(
        `SELECT status FROM attendance_event WHERE student_id = $1 AND type = 'departure' ORDER BY recorded_at`,
        [s.studentId],
      );
      expect(departures.rows.map((d) => d.status)).toEqual(['superseded', 'effective']);

      const changes = await c.lead.request({
        method: 'GET',
        url: `/api/v1/reporting-periods/changes?center_id=${c.centerId}&month=${month}`,
      });
      expect(changes.json<{ items: Correction[] }>().items).toHaveLength(1);
      const periods = await c.staff!.request({
        method: 'GET',
        url: `/api/v1/reporting-periods?center_id=${c.centerId}&from=${month}&to=${month}`,
      });
      expect(periods.json<{ items: ReportingPeriod[] }>().items[0]).toMatchObject({
        state: 'locked',
        changed_after_reporting: 1,
        lock_due: false,
      });

      const leadUnlock = await c.lead.request({
        method: 'POST',
        url: `/api/v1/centers/${c.centerId}/reporting-periods/${month}/unlock`,
        payload: { version: lock.json<ReportingPeriod>().version, note: 'Late paper sheets found' },
      });
      expect(leadUnlock.statusCode, leadUnlock.body).toBe(403);
      const unlock = await hq.request({
        method: 'POST',
        url: `/api/v1/centers/${c.centerId}/reporting-periods/${month}/unlock`,
        payload: { version: lock.json<ReportingPeriod>().version, note: 'Late paper sheets found' },
      });
      expect(unlock.statusCode, unlock.body).toBe(200);
      expect(unlock.json<ReportingPeriod>().state).toBe('open');
      const audit = await ctx.ownerDb.query<{ action: string }>(
        `SELECT action FROM audit_event WHERE object_type = 'reporting_period' AND center_id = $1 ORDER BY seq`,
        [c.centerId],
      );
      expect(audit.rows.map((x) => x.action)).toEqual(['period.locked', 'period.unlocked']);
    });

    it('BR-ATT-026 a single-staff center self-approves with a note; it is listed for HQ', async () => {
      const c = await newCenter({ staff: false });
      const s = await newStudent(c);
      const month = previousMonth(today(c).slice(0, 7));
      await c.lead.request({
        method: 'POST',
        url: `/api/v1/centers/${c.centerId}/reporting-periods/${month}/lock`,
        payload: { version: 1 },
      });
      const p = await correct(c.lead, {
        type: 'add_arrival',
        center_id: c.centerId,
        student_id: s.studentId,
        arrival_time: at(c, `${month}-12`, '09:00').toISOString(),
        departure_time: at(c, `${month}-12`, '10:00').toISOString(),
        reason_code: 'paper_fallback',
        note: 'Found sheet in the drawer',
      });
      const pending = p.json<Correction>();
      expect(pending).toMatchObject({ approval_status: 'pending', self_approval_allowed: true });
      const noNote = await c.lead.request({
        method: 'POST',
        url: `/api/v1/corrections/${pending.correction_id}/approval`,
        payload: {},
      });
      expect(noNote.statusCode, noNote.body).toBe(422);
      const self = await c.lead.request({
        method: 'POST',
        url: `/api/v1/corrections/${pending.correction_id}/approval`,
        payload: { note: 'Only staff member at this center' },
      });
      expect(self.statusCode, self.body).toBe(200);
      expect(self.json<Correction>().approval).toMatchObject({ self_approval: true });
      const hqList = await hq.request({
        method: 'GET',
        url: '/api/v1/corrections?self_approved=true',
      });
      expect(hqList.json<{ items: Correction[] }>().items.map((x) => x.correction_id)).toContain(
        pending.correction_id,
      );
    });
  });

  // -------------------------------------------------------------------------------------------
  describe('paper fallback back-entry (FR-105, OPS-016)', () => {
    it('TC-FR-013 TC-OPS-013 FR-105 sheet rows are entered once; existing records are kept or corrected, never duplicated', async () => {
      const c = await newCenter();
      const fresh = await newStudent(c);
      const scanned = await newStudent(c);
      const kept = await newStudent(c);
      await scan(c, scanned.value, minutesAgo(150));
      await scan(c, kept.value, minutesAgo(140));
      const create = await c.staff!.request({
        method: 'POST',
        url: `/api/v1/centers/${c.centerId}/paper-incidents`,
        payload: { incident_ref: 'INC-2026-001', business_date: today(c) },
      });
      expect(create.statusCode, create.body).toBe(201);
      const incident = create.json<PaperIncident>();
      const dup = await c.staff!.request({
        method: 'POST',
        url: `/api/v1/centers/${c.centerId}/paper-incidents`,
        payload: { incident_ref: 'INC-2026-001', business_date: today(c) },
      });
      expect(dup.statusCode, dup.body).toBe(409);
      const rows = [
        {
          row_ref: '1',
          student_id: fresh.studentId,
          arrival_time: minutesAgo(130).toISOString(),
          departure_time: minutesAgo(70).toISOString(),
        },
        {
          row_ref: '2',
          student_id: scanned.studentId,
          arrival_time: minutesAgo(150).toISOString(),
          departure_time: minutesAgo(60).toISOString(),
        },
        {
          row_ref: '3',
          student_id: kept.studentId,
          arrival_time: minutesAgo(141).toISOString(),
        },
      ];
      const entries = (body: Record<string, unknown>, who: TestSession = c.staff!) =>
        who.request({
          method: 'POST',
          url: `/api/v1/paper-incidents/${incident.incident_id}/entries`,
          payload: body,
        });
      const dry = await entries({ rows, dry_run: true });
      expect(dry.statusCode, dry.body).toBe(200);
      expect(dry.json<PaperEntriesResult>().results.map((r) => r.outcome)).toEqual([
        'would_create',
        'needs_decision',
        'needs_decision',
      ]);
      expect(await sessionsOf(fresh.studentId)).toHaveLength(0);

      const first = await entries({ rows });
      expect(first.json<PaperEntriesResult>().results.map((r) => r.outcome)).toEqual([
        'created',
        'needs_decision',
        'needs_decision',
      ]);
      const [paperSession] = await sessionsOf(fresh.studentId);
      expect(paperSession).toMatchObject({ state: 'closed' });
      const paperEvents = await ctx.ownerDb.query<{ source: string; source_ref: string }>(
        'SELECT source, source_ref FROM attendance_event WHERE student_id = $1',
        [fresh.studentId],
      );
      expect(
        paperEvents.rows.every((e) => e.source === 'paper' && e.source_ref === 'INC-2026-001'),
      ).toBe(true);

      const [scannedSession] = await sessionsOf(scanned.studentId);
      const [keptSession] = await sessionsOf(kept.studentId);
      const second = await entries(
        {
          rows: [
            rows[0],
            { ...rows[1], decision: 'correct', version: scannedSession!.version },
            { ...rows[2], decision: 'keep' },
          ],
        },
        c.lead,
      );
      expect(second.json<PaperEntriesResult>().results.map((r) => r.outcome)).toEqual([
        'already_entered',
        'corrected',
        'kept',
      ]);
      expect(await sessionsOf(fresh.studentId)).toHaveLength(1);
      const [scannedAfter] = await sessionsOf(scanned.studentId);
      expect(scannedAfter).toMatchObject({ state: 'closed' });
      expect(scannedAfter!.departure_time!.toISOString()).toBe(rows[1]!.departure_time);
      expect(await sessionsOf(kept.studentId)).toEqual([keptSession]);

      const read = await c.lead.request({
        method: 'GET',
        url: `/api/v1/paper-incidents/${incident.incident_id}`,
      });
      expect(read.json<PaperIncident>()).toMatchObject({ entered_rows: 2, kept_rows: 1 });
      const close = await c.staff!.request({
        method: 'POST',
        url: `/api/v1/paper-incidents/${incident.incident_id}/closure`,
        payload: { version: read.json<PaperIncident>().version },
      });
      expect(close.statusCode, close.body).toBe(200);
      expect(close.json<PaperIncident>().status).toBe('closed');
      const late = await entries({ rows: [rows[0]] });
      expect(late.statusCode, late.body).toBe(409);
      const other = await newCenter();
      const hidden = await other.lead.request({
        method: 'GET',
        url: `/api/v1/paper-incidents/${incident.incident_id}`,
      });
      expect(hidden.statusCode, hidden.body).toBe(404);
    });
  });

  // -------------------------------------------------------------------------------------------
  describe('review fixes: races, approval age and history window', () => {
    it('TC-COR-006 BR-ATT-027 a month locked while a correction is in flight: the correction waits and then needs approval', async () => {
      const c = await newCenter();
      const s = await newStudent(c);
      const month = previousMonth(today(c).slice(0, 7));
      const day = addDays(`${month}-01`, 9);
      const client = await ctx.ownerDb.connect();
      let settled = false;
      try {
        await client.query('BEGIN');
        // A lock of the month is in progress (it holds the month's exclusive lock).
        await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 43))', [
          `period:${c.centerId}:${month}`,
        ]);
        const pending = correct(c.lead, {
          type: 'add_arrival',
          center_id: c.centerId,
          student_id: s.studentId,
          arrival_time: at(c, day, '10:00').toISOString(),
          departure_time: at(c, day, '11:00').toISOString(),
          reason_code: 'forgot_sheet',
        }).then((r) => {
          settled = true;
          return r;
        });
        await new Promise((r) => setTimeout(r, 400));
        expect(settled).toBe(false);
        await client.query(
          `INSERT INTO reporting_period (center_id, month, state, locked_by, locked_at)
           VALUES ($1, $2, 'locked', $3, now())`,
          [c.centerId, month, c.leadUser.userId],
        );
        await client.query('COMMIT');
        const r = await pending;
        expect(r.statusCode, r.body).toBe(201);
        expect(r.json<Correction>()).toMatchObject({
          approval_status: 'pending',
          approval_reason: 'period_locked',
          period_state: 'locked',
          application: null,
        });
        expect(await sessionsOf(s.studentId)).toHaveLength(0);
      } finally {
        if (!settled) await client.query('ROLLBACK').catch(() => undefined);
        client.release();
      }
    });

    it('TC-COR-005 BR-ATT-026 a proposal that became older than the previous month needs HQ approval, not the lead', async () => {
      const c = await newCenter();
      const s = await newStudent(c);
      const staffUser = await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'center_staff', centerId: c.centerId }],
      });
      const old = addDays(`${previousMonth(previousMonth(today(c).slice(0, 7)))}-01`, 9);
      const request = {
        type: 'add_arrival',
        center_id: c.centerId,
        student_id: s.studentId,
        arrival_time: at(c, old, '10:00').toISOString(),
        departure_time: at(c, old, '11:00').toISOString(),
        reason_code: 'forgot_sheet',
      };
      // A staff proposal made while the day was still in the previous month, never decided since.
      const { rows } = await ctx.ownerDb.query<{ correction_id: string }>(
        `INSERT INTO correction (center_id, type, target_ids, student_id, business_date, before_value,
                after_value, reason_code, source, actor_id, approval_status, period_state, period_month,
                approval_reason, approver_roles, created_at)
         VALUES ($1, 'add_arrival', '{}', $2, $3, '{}', $4, 'forgot_sheet', 'staff', $5, 'pending',
                 'open', $6, 'propose_only', '{center_lead}', $7)
         RETURNING correction_id`,
        [
          c.centerId,
          s.studentId,
          old,
          JSON.stringify({ request }),
          staffUser.userId,
          old.slice(0, 7),
          at(c, old, '12:00'),
        ],
      );
      const id = rows[0]!.correction_id;
      const byLead = await c.lead.request({
        method: 'POST',
        url: `/api/v1/corrections/${id}/approval`,
        payload: {},
      });
      expect(byLead.statusCode, byLead.body).toBe(403);
      expect(byLead.json<{ code: string }>().code).toBe('approver_role_not_allowed');
      expect(await sessionsOf(s.studentId)).toHaveLength(0);
      const byHq = await hq.request({
        method: 'POST',
        url: `/api/v1/corrections/${id}/approval`,
        payload: {},
      });
      expect(byHq.statusCode, byHq.body).toBe(200);
      expect(byHq.json<Correction>().approval).toMatchObject({ decision: 'approved' });
      expect(await sessionsOf(s.studentId)).toHaveLength(1);
    });

    it('FR-104 DOC-017 §9 Center Staff see corrections of their history window only', async () => {
      const c = await newCenter();
      const s = await newStudent(c);
      const oldDay = addDays(today(c), -45);
      const old = await correct(c.lead, {
        type: 'add_arrival',
        center_id: c.centerId,
        student_id: s.studentId,
        arrival_time: at(c, oldDay, '10:00').toISOString(),
        departure_time: at(c, oldDay, '11:00').toISOString(),
        reason_code: 'forgot_sheet',
      });
      expect(old.statusCode, old.body).toBe(201);
      const recent = await correct(c.lead, {
        type: 'add_arrival',
        center_id: c.centerId,
        student_id: s.studentId,
        arrival_time: minutesAgo(90).toISOString(),
        departure_time: minutesAgo(80).toISOString(),
        reason_code: 'forgot_sheet',
      });
      expect(recent.statusCode, recent.body).toBe(201);
      const oldId = old.json<Correction>().correction_id;
      const recentId = recent.json<Correction>().correction_id;
      const ids = async (who: TestSession, query = '') =>
        (await who.request({ method: 'GET', url: `/api/v1/corrections${query}` }))
          .json<{ items: Correction[] }>()
          .items.map((x) => x.correction_id);
      expect(await ids(c.lead, `?center_id=${c.centerId}`)).toEqual([oldId, recentId]);
      expect(await ids(c.staff!, `?center_id=${c.centerId}`)).toEqual([recentId]);
      expect(await ids(c.staff!)).toEqual([recentId]);
      const one = await c.staff!.request({ method: 'GET', url: `/api/v1/corrections/${oldId}` });
      expect(one.statusCode, one.body).toBe(403);
      expect(one.json<{ code: string }>().code).toBe('history_limit');
      const mine = await c.staff!.request({
        method: 'GET',
        url: `/api/v1/corrections/${recentId}`,
      });
      expect(mine.statusCode, mine.body).toBe(200);
    });

    it('TC-FR-013 FR-105 the same sheet row sent twice at once becomes one record', async () => {
      const c = await newCenter();
      const s = await newStudent(c);
      const create = await c.lead.request({
        method: 'POST',
        url: `/api/v1/centers/${c.centerId}/paper-incidents`,
        payload: { incident_ref: 'INC-RACE-1', business_date: today(c) },
      });
      const incident = create.json<PaperIncident>();
      const body = {
        reason_code: 'forgot_sheet',
        rows: [
          {
            row_ref: '7',
            student_id: s.studentId,
            arrival_time: minutesAgo(100).toISOString(),
            departure_time: minutesAgo(40).toISOString(),
          },
        ],
      };
      const send = (who: TestSession) =>
        who.request({
          method: 'POST',
          url: `/api/v1/paper-incidents/${incident.incident_id}/entries`,
          payload: body,
        });
      const [a, b] = await Promise.all([send(c.lead), send(c.staff!)]);
      expect(a.statusCode, a.body).toBe(200);
      expect(b.statusCode, b.body).toBe(200);
      const outcomes = [a, b].map((r) => r.json<PaperEntriesResult>().results[0]!.outcome).sort();
      expect(outcomes).toEqual(['already_entered', 'created']);
      expect(await sessionsOf(s.studentId)).toHaveLength(1);
      const n = await ctx.ownerDb.query(
        `SELECT 1 FROM correction WHERE center_id = $1 AND source = 'paper'`,
        [c.centerId],
      );
      expect(n.rows).toHaveLength(1);
    });
  });

  // -------------------------------------------------------------------------------------------
  describe('transactional audit (FR-102, DATA-009)', () => {
    it('TC-INT-005 a correction is not saved when its audit entry fails', async () => {
      const c = await newCenter();
      const s = await newStudent(c);
      await scan(c, s.value, minutesAgo(60));
      const [open] = await sessionsOf(s.studentId);
      await ctx.ownerDb.query(`
        CREATE OR REPLACE FUNCTION test_fail_correction_audit() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
          IF NEW.action = 'correction.created' THEN RAISE EXCEPTION 'injected audit failure'; END IF;
          RETURN NEW;
        END $$;
        CREATE TRIGGER test_fail_correction_audit BEFORE INSERT ON audit_event
          FOR EACH ROW EXECUTE FUNCTION test_fail_correction_audit();`);
      try {
        const r = await correct(c.staff!, {
          type: 'add_departure',
          session_id: open!.session_id,
          departure_time: minutesAgo(5).toISOString(),
          version: open!.version,
          reason_code: 'missed_scan',
        });
        expect(r.statusCode, r.body).toBe(500);
      } finally {
        await ctx.ownerDb.query(
          'DROP TRIGGER test_fail_correction_audit ON audit_event; DROP FUNCTION test_fail_correction_audit()',
        );
      }
      const [still] = await sessionsOf(s.studentId);
      expect(still).toMatchObject({ state: 'open', version: open!.version });
      const corrections = await ctx.ownerDb.query('SELECT 1 FROM correction WHERE center_id = $1', [
        c.centerId,
      ]);
      expect(corrections.rows).toHaveLength(0);
      const departures = await ctx.ownerDb.query(
        `SELECT 1 FROM attendance_event WHERE student_id = $1 AND type = 'departure'`,
        [s.studentId],
      );
      expect(departures.rows).toHaveLength(0);
    });
  });
});
