import { beforeAll, describe, expect, it } from 'vitest';
import {
  ROLES,
  ROLE_PERMISSIONS,
  type Correction,
  type Permission,
  type Role,
  type ScanResult,
} from '@bkl/contracts';
import { SESSION_COOKIE } from '../core/auth/session.ts';
import { addDays, localDate, previousMonth, zonedLocalToInstant } from '../core/time/index.ts';
import { useTestApp } from '../core/testing/app.ts';
import {
  createCenter,
  createCredential,
  createDevice,
  createStudent,
  createUser,
  type TestUser,
} from '../core/testing/factories.ts';
import { sessionCookieFrom, signIn, type TestSession } from '../core/testing/session.ts';
import { newId } from '../modules/attendance/repo.ts';

/**
 * TC-SEC-005 (SEC-011; DOC-040 §9 "Corrections"): a correction without permission is refused; a
 * reason is required; no self-approval where two-person approval applies; a correction decision
 * fails when its audit write fails. Also the SEC-011 second factor on the approval permission: a
 * session without verified MFA can neither start nor approve corrections (step-up). Every request
 * and response is checked against the database afterwards (nothing written on refusal).
 */

/** Permissions that let a person start a correction (apps/api/src/modules/corrections/routes.ts). */
const CORRECT_PERMS: readonly Permission[] = [
  'corrections.create',
  'corrections.propose',
  'attendance.manual_entry',
];
/** Roles assigned per center; every other role is assigned for all centers. */
const CENTER_ROLES: readonly Role[] = ['center_staff', 'center_lead'];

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
}

describe('TC-SEC-005 SEC-011 corrections without permission are refused', () => {
  const ctx = useTestApp();
  let admin: TestUser;
  let hq: TestSession;

  async function newCenter(): Promise<Center> {
    const zone = noonZone();
    const { centerId } = await createCenter(ctx.ownerDb, { timeZone: zone });
    const d = await createDevice(ctx.ownerDb, { centerId });
    await ctx.ownerDb.query(
      `INSERT INTO configuration (center_id, key, value, changed_by) VALUES ($1, 'clock_tolerance_s', '3600', $2)`,
      [centerId, admin.userId],
    );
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

  async function openSessionOf(studentId: string) {
    const { rows } = await ctx.ownerDb.query<{
      session_id: string;
      version: number;
      state: string;
    }>(
      `SELECT session_id, version, state FROM attendance_session WHERE student_id = $1 ORDER BY arrival_time`,
      [studentId],
    );
    return rows[0]!;
  }

  /** What a correction may change: corrections, approvals, manual events and the session version. */
  async function footprint(centerId: string, studentId: string) {
    const { rows } = await ctx.ownerDb.query(
      `SELECT (SELECT count(*) FROM correction WHERE center_id = $1)::int AS corrections,
              (SELECT count(*) FROM correction_approval WHERE center_id = $1)::int AS approvals,
              (SELECT count(*) FROM attendance_event WHERE student_id = $2 AND source <> 'scan')::int AS manual_events,
              (SELECT coalesce(sum(version), 0) FROM attendance_session WHERE student_id = $2)::int AS versions,
              (SELECT count(*) FROM audit_event WHERE center_id = $1 AND action LIKE 'correction.%')::int AS audits`,
      [centerId, studentId],
    );
    return rows[0];
  }

  const correct = (who: TestSession, payload: Record<string, unknown>) =>
    who.request({ method: 'POST', url: '/api/v1/corrections', payload });

  const departureFor = (session: { session_id: string; version: number }) => ({
    type: 'add_departure',
    session_id: session.session_id,
    departure_time: minutesAgo(5).toISOString(),
    version: session.version,
    reason_code: 'missed_scan',
  });

  async function userWith(role: Role, centerId: string, opts: { mfa?: boolean } = {}) {
    return createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role, centerId: CENTER_ROLES.includes(role) ? centerId : null }],
      mfa: opts.mfa ?? true,
    });
  }

  beforeAll(async () => {
    admin = await createUser(ctx.ownerDb, ctx.config, { roles: [{ role: 'hq_admin' }], mfa: true });
    hq = await signIn(ctx.app, ctx.ownerDb, admin);
  });

  it('TC-SEC-005 SEC-011 SEC-006 every role without a correction permission is refused (403) and nothing is written', async () => {
    const c = await newCenter();
    const s = await newStudent(c);
    await scan(c, s.value, minutesAgo(60));
    const session = await openSessionOf(s.studentId);
    const before = await footprint(c.centerId, s.studentId);

    const withoutPermission = ROLES.filter(
      (r) => !ROLE_PERMISSIONS[r].some((p) => CORRECT_PERMS.includes(p)),
    );
    // Pin the matrix: only the two center roles may start a correction (DOC-017 §9).
    expect([...ROLES].filter((r) => !withoutPermission.includes(r)).sort()).toEqual([
      'center_lead',
      'center_staff',
    ]);
    for (const role of withoutPermission) {
      const who = await signIn(ctx.app, ctx.ownerDb, await userWith(role, c.centerId));
      for (const payload of [
        departureFor(session),
        {
          type: 'add_arrival',
          center_id: c.centerId,
          student_id: s.studentId,
          arrival_time: minutesAgo(30).toISOString(),
          reason_code: 'missed_scan',
        },
      ]) {
        const r = await correct(who, payload);
        expect(r.statusCode, `${role}: ${r.body}`).toBe(403);
      }
    }
    expect(await footprint(c.centerId, s.studentId)).toEqual(before);
  });

  it('TC-SEC-005 FR-101 API-001 stations and anonymous callers cannot correct; a lead of another center gets 404', async () => {
    const c = await newCenter();
    const other = await newCenter();
    const s = await newStudent(c);
    await scan(c, s.value, minutesAgo(60));
    const session = await openSessionOf(s.studentId);
    const before = await footprint(c.centerId, s.studentId);

    const station = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/corrections',
      headers: { authorization: `Bearer ${c.token}` },
      payload: departureFor(session),
    });
    expect(station.statusCode, station.body).toBe(403);
    const anonymous = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/corrections',
      payload: departureFor(session),
    });
    expect(anonymous.statusCode, anonymous.body).toBe(401);
    const foreignLead = await signIn(
      ctx.app,
      ctx.ownerDb,
      await userWith('center_lead', other.centerId),
    );
    const foreign = await correct(foreignLead, departureFor(session));
    expect(foreign.statusCode, foreign.body).toBe(404);
    expect(await footprint(c.centerId, s.studentId)).toEqual(before);
  });

  it('TC-SEC-005 SEC-016 a correction without the CSRF token is refused', async () => {
    const c = await newCenter();
    const s = await newStudent(c);
    await scan(c, s.value, minutesAgo(60));
    const session = await openSessionOf(s.studentId);
    const lead = await signIn(ctx.app, ctx.ownerDb, await userWith('center_lead', c.centerId));
    const before = await footprint(c.centerId, s.studentId);
    for (const csrf of [undefined, 'forged-token', hq.csrf]) {
      const r = await ctx.app.inject({
        method: 'POST',
        url: '/api/v1/corrections',
        headers: {
          cookie: `${SESSION_COOKIE}=${lead.cookie}`,
          ...(csrf ? { 'x-csrf-token': csrf } : {}),
        },
        payload: departureFor(session),
      });
      expect(r.statusCode, r.body).toBe(403);
      expect(r.json<{ code?: string }>().code).toBe('csrf');
    }
    expect(await footprint(c.centerId, s.studentId)).toEqual(before);
  });

  it('TC-SEC-005 BR-ATT-021 FR-045 a correction without a reason is refused for every correction type', async () => {
    const c = await newCenter();
    const s = await newStudent(c);
    await scan(c, s.value, minutesAgo(90));
    const session = await openSessionOf(s.studentId);
    const lead = await signIn(ctx.app, ctx.ownerDb, await userWith('center_lead', c.centerId));
    const before = await footprint(c.centerId, s.studentId);
    const requests: Array<Record<string, unknown>> = [
      {
        type: 'add_arrival',
        center_id: c.centerId,
        student_id: s.studentId,
        arrival_time: minutesAgo(300).toISOString(),
        departure_time: minutesAgo(280).toISOString(),
      },
      {
        type: 'add_departure',
        session_id: session.session_id,
        departure_time: minutesAgo(5).toISOString(),
        version: session.version,
      },
      {
        type: 'replace_time',
        session_id: session.session_id,
        arrival_time: minutesAgo(85).toISOString(),
        version: session.version,
      },
      { type: 'void', session_id: session.session_id, version: session.version, confirmed: true },
    ];
    for (const req of requests) {
      const none = await correct(lead, req);
      expect(none.statusCode, `${String(req.type)}: ${none.body}`).toBe(400);
      const blank = await correct(lead, { ...req, reason_code: '' });
      expect(blank.statusCode, `${String(req.type)}: ${blank.body}`).toBe(400);
      // "Other" needs a written note.
      const otherNoNote = await correct(lead, { ...req, reason_code: 'other' });
      expect(otherNoNote.statusCode, `${String(req.type)}: ${otherNoNote.body}`).toBe(400);
    }
    expect(await footprint(c.centerId, s.studentId)).toEqual(before);
  });

  it('TC-SEC-005 BR-ATT-026 FR-050 no self-approval where two-person approval applies (proposer holding the approver role)', async () => {
    const c = await newCenter();
    const s = await newStudent(c);
    // One person who is both the center's lead and an HQ administrator.
    const both = await createUser(ctx.ownerDb, ctx.config, {
      roles: [
        { role: 'center_lead', centerId: c.centerId },
        { role: 'hq_admin', centerId: null },
      ],
      mfa: true,
    });
    const self = await signIn(ctx.app, ctx.ownerDb, both);
    const today = localDate(new Date(), c.zone);
    const old = addDays(`${previousMonth(previousMonth(today.slice(0, 7)))}-01`, 9);
    const proposed = await correct(self, {
      type: 'add_arrival',
      center_id: c.centerId,
      student_id: s.studentId,
      arrival_time: zonedLocalToInstant(old, '10:00', c.zone).toISOString(),
      departure_time: zonedLocalToInstant(old, '11:00', c.zone).toISOString(),
      reason_code: 'forgot_sheet',
    });
    expect(proposed.statusCode, proposed.body).toBe(201);
    const p = proposed.json<Correction>();
    expect(p).toMatchObject({
      approval_status: 'pending',
      approver_roles: ['hq_admin'],
      self_approval_allowed: false,
    });

    for (const [path, payload] of [
      ['approval', { note: 'I approve my own change' }],
      ['rejection', { note: 'I reject my own change' }],
    ] as const) {
      const r = await self.request({
        method: 'POST',
        url: `/api/v1/corrections/${p.correction_id}/${path}`,
        payload,
      });
      expect(r.statusCode, `${path}: ${r.body}`).toBe(403);
      expect(r.json<{ code?: string }>().code).toBe('approver_is_actor');
    }
    const still = await ctx.ownerDb.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM correction_approval WHERE correction_id = $1`,
      [p.correction_id],
    );
    expect(still.rows[0]!.n).toBe(0);
    const sessions = await ctx.ownerDb.query(
      `SELECT 1 FROM attendance_session WHERE student_id = $1`,
      [s.studentId],
    );
    expect(sessions.rows).toHaveLength(0);

    // A different HQ administrator may approve it.
    const approved = await hq.request({
      method: 'POST',
      url: `/api/v1/corrections/${p.correction_id}/approval`,
      payload: {},
    });
    expect(approved.statusCode, approved.body).toBe(200);
    expect(approved.json<Correction>()).toMatchObject({
      approval_status: 'approved',
      approval: { decision: 'approved', self_approval: false },
    });
  });

  it('TC-SEC-005 SEC-011 FR-073 a session without a verified second factor cannot correct; an approval right gained mid-session needs MFA step-up', async () => {
    const c = await newCenter();
    const s = await newStudent(c);
    await scan(c, s.value, minutesAgo(80));
    const session = await openSessionOf(s.studentId);

    // (1) Password only: an MFA-enrolled lead who has not entered the code yet.
    const leadUser = await userWith('center_lead', c.centerId);
    const pw = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/sign-in',
      payload: { login: leadUser.login, password: leadUser.password },
    });
    expect(pw.json<{ status: string }>().status).toBe('mfa_required');
    const before = await footprint(c.centerId, s.studentId);
    const passwordOnly = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/corrections',
      headers: {
        cookie: `${SESSION_COOKIE}=${sessionCookieFrom(pw)!}`,
        'x-csrf-token': pw.json<{ csrf_token: string }>().csrf_token,
      },
      payload: departureFor(session),
    });
    expect(passwordOnly.statusCode, passwordOnly.body).toBe(401);
    expect(passwordOnly.json<{ code?: string }>().code).toBe('mfa_verification_required');
    expect(await footprint(c.centerId, s.studentId)).toEqual(before);

    // (2) A Center Staff member (no MFA needed at sign-in) proposes; a second staff member signed in
    // without MFA is promoted to Center Lead during the session. Approving needs the second factor.
    const proposer = await signIn(
      ctx.app,
      ctx.ownerDb,
      await userWith('center_staff', c.centerId, { mfa: false }),
    );
    const proposal = await correct(proposer, {
      type: 'void',
      session_id: session.session_id,
      version: session.version,
      confirmed: true,
      reason_code: 'staff_error',
    });
    expect(proposal.statusCode, proposal.body).toBe(201);
    const p = proposal.json<Correction>();
    expect(p.approval_status).toBe('pending');

    const promotedUser = await userWith('center_staff', c.centerId, { mfa: false });
    const promoted = await signIn(ctx.app, ctx.ownerDb, promotedUser);
    expect(promoted.status).toBe('ok');
    await ctx.ownerDb.query(
      `INSERT INTO role_assignment (user_id, role, center_id) VALUES ($1, 'center_lead', $2)`,
      [promotedUser.userId, c.centerId],
    );
    const approve = await promoted.request({
      method: 'POST',
      url: `/api/v1/corrections/${p.correction_id}/approval`,
      payload: {},
    });
    expect(approve.statusCode, approve.body).toBe(401);
    expect(approve.json<{ code?: string }>().code).toBe('mfa_step_up_required');
    const pending = await ctx.ownerDb.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM correction_approval WHERE correction_id = $1`,
      [p.correction_id],
    );
    expect(pending.rows[0]!.n).toBe(0);
    expect((await openSessionOf(s.studentId)).state).toBe('open');
  });

  it('TC-SEC-005 TC-INT-005 FR-102 DATA-009 an approval is not applied when its audit entry fails', async () => {
    const c = await newCenter();
    const s = await newStudent(c);
    await scan(c, s.value, minutesAgo(80));
    const session = await openSessionOf(s.studentId);
    const staff = await signIn(
      ctx.app,
      ctx.ownerDb,
      await userWith('center_staff', c.centerId, { mfa: false }),
    );
    const lead = await signIn(ctx.app, ctx.ownerDb, await userWith('center_lead', c.centerId));
    const proposal = await correct(staff, {
      type: 'void',
      session_id: session.session_id,
      version: session.version,
      confirmed: true,
      reason_code: 'staff_error',
    });
    expect(proposal.statusCode, proposal.body).toBe(201);
    const id = proposal.json<Correction>().correction_id;
    const before = await footprint(c.centerId, s.studentId);

    await ctx.ownerDb.query(`
      CREATE OR REPLACE FUNCTION test_fail_approval_audit() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        IF NEW.action = 'correction.approved' THEN RAISE EXCEPTION 'injected audit failure'; END IF;
        RETURN NEW;
      END $$;
      CREATE TRIGGER test_fail_approval_audit BEFORE INSERT ON audit_event
        FOR EACH ROW EXECUTE FUNCTION test_fail_approval_audit();`);
    try {
      const r = await lead.request({
        method: 'POST',
        url: `/api/v1/corrections/${id}/approval`,
        payload: {},
      });
      expect(r.statusCode, r.body).toBe(500);
      // The database error text never reaches the client (SEC-016, NFR-047).
      expect(r.body).not.toMatch(/injected|audit_event|trigger|plpgsql/i);
    } finally {
      await ctx.ownerDb.query(
        'DROP TRIGGER test_fail_approval_audit ON audit_event; DROP FUNCTION test_fail_approval_audit()',
      );
    }
    expect(await footprint(c.centerId, s.studentId)).toEqual(before);
    expect((await openSessionOf(s.studentId)).state).toBe('open');
    const dto = await lead.request({ method: 'GET', url: `/api/v1/corrections/${id}` });
    expect(dto.json<Correction>().approval_status).toBe('pending');

    // With the audit working again the same approval goes through once.
    const ok = await lead.request({
      method: 'POST',
      url: `/api/v1/corrections/${id}/approval`,
      payload: {},
    });
    expect(ok.statusCode, ok.body).toBe(200);
    expect((await openSessionOf(s.studentId)).state).toBe('voided');
  });
});
