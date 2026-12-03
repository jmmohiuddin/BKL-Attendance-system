import { beforeAll, describe, expect, it } from 'vitest';
import type { StudentDetail } from '@bkl/contracts';
import { useTestApp } from '../../core/testing/app.ts';
import {
  createCenter,
  createCredential,
  createStudent,
  createUser,
  getProgram,
} from '../../core/testing/factories.ts';
import { signIn, type TestSession } from '../../core/testing/session.ts';

/**
 * Student register (WP-C5): FR-057 minimum data set (DATA-003), FR-058 duplicate warning, FR-059
 * status lifecycle, FR-061 enrollments, FR-062 drafts, FR-114 / DATA-022 consent reference and gate,
 * list/search with cursor pagination, optimistic locking, RBAC and center isolation (API-005).
 */

type Problem = { code?: string; errors?: Array<{ path: string; code?: string; message: string }> };

describe('WP-C5 student register', () => {
  const ctx = useTestApp();
  let c1: string;
  let c2: string;
  let math: string;
  let english: string;
  let lead1: TestSession;
  let lead2: TestSession;
  let staff1: TestSession;
  let hq: TestSession;
  let tech: TestSession;
  let leadUserId: string;

  const create = (s: TestSession, body: Record<string, unknown>) =>
    s.request({ method: 'POST', url: '/api/v1/students', payload: body });

  const baseBody = (overrides: Record<string, unknown> = {}) => ({
    display_name: 'রিনা আক্তার',
    display_name_alt: 'Rina Akter',
    short_display_name: 'Rina',
    center_id: c1,
    programs: [{ program_id: math, start_date: '2026-11-01' }],
    ...overrides,
  });

  const auditRows = async (objectId: string) =>
    (
      await ctx.ownerDb.query<{ action: string; after_json: unknown; center_id: string | null }>(
        `SELECT action, after_summary AS after_json, center_id FROM audit_event WHERE object_id = $1 ORDER BY seq`,
        [objectId],
      )
    ).rows;

  beforeAll(async () => {
    c1 = (await createCenter(ctx.ownerDb, { code: 'STU1' })).centerId;
    c2 = (await createCenter(ctx.ownerDb, { code: 'STU2' })).centerId;
    math = await getProgram(ctx.ownerDb, 'MATH');
    english = await getProgram(ctx.ownerDb, 'ENGLISH');
    const l1 = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'center_lead', centerId: c1 }],
      mfa: true,
    });
    leadUserId = l1.userId;
    const l2 = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'center_lead', centerId: c2 }],
      mfa: true,
    });
    const s1 = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'center_staff', centerId: c1 }],
    });
    const h = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'hq_admin', centerId: null }],
      mfa: true,
    });
    const t = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'technical_admin', centerId: null }],
      mfa: true,
    });
    lead1 = await signIn(ctx.app, ctx.ownerDb, l1);
    lead2 = await signIn(ctx.app, ctx.ownerDb, l2);
    staff1 = await signIn(ctx.app, ctx.ownerDb, s1);
    hq = await signIn(ctx.app, ctx.ownerDb, h);
    tech = await signIn(ctx.app, ctx.ownerDb, t);
  });

  describe('TC-STU-001 / FR-057 / DATA-003 minimum data set', () => {
    it('TC-STU-001 creates a student with the minimum fields only, home center and enrollment', async () => {
      const res = await create(lead1, baseBody({ confirm_not_duplicate: true }));
      expect(res.statusCode, res.body).toBe(201);
      const s = res.json<StudentDetail>();
      expect(s).toMatchObject({
        display_name: 'রিনা আক্তার',
        display_name_alt: 'Rina Akter',
        short_display_name: 'Rina',
        status: 'active',
        home_center_id: c1,
        source: 'manual',
        version: 1,
      });
      expect(s.enrollments).toHaveLength(1);
      expect(s.enrollments[0]).toMatchObject({
        program_id: math,
        program_code: 'MATH',
        status: 'active',
      });
      expect(s.assignments).toEqual([expect.objectContaining({ center_id: c1, valid_to: null })]);
      expect(res.headers.etag).toBe('"1"');
      // Step 2: no restricted fields exist in phase one (DATA-003, SEC-039).
      for (const k of [
        'photo',
        'date_of_birth',
        'dob',
        'address',
        'guardian_phone',
        'national_id',
      ]) {
        expect(Object.keys(s)).not.toContain(k);
      }
      const cols = await ctx.ownerDb.query<{ column_name: string }>(
        `SELECT column_name FROM information_schema.columns WHERE table_name = 'student'`,
      );
      const names = cols.rows.map((r) => r.column_name);
      for (const k of [
        'photo',
        'date_of_birth',
        'address',
        'guardian_phone',
        'religion',
        'national_id',
      ]) {
        expect(names).not.toContain(k);
      }
      // Audit in the same transaction, without the name (API-017).
      const audit = await auditRows(s.student_id);
      expect(audit.map((a) => a.action)).toEqual(['student.created']);
      expect(audit[0]!.center_id).toBe(c1);
      expect(JSON.stringify(audit[0]!.after_json)).not.toContain('Rina');
    });

    it('DATA-003 unknown fields (date of birth, guardian phone) are rejected', async () => {
      const res = await create(lead1, baseBody({ date_of_birth: '2015-01-01' }));
      expect(res.statusCode).toBe(400);
    });

    it('FR-057 an active student without a program is refused unless saved as a draft', async () => {
      const res = await create(lead1, baseBody({ programs: [], confirm_not_duplicate: true }));
      expect(res.statusCode, res.body).toBe(422);
      expect(res.json<Problem>().code).toBe('incomplete_record');
      expect(res.json<Problem>().errors).toEqual([expect.objectContaining({ path: 'programs' })]);
    });

    it('FR-057 short display name longer than 20 characters is refused', async () => {
      const res = await create(lead1, baseBody({ short_display_name: 'x'.repeat(21) }));
      expect(res.statusCode).toBe(400);
    });

    it('FR-057 an unknown program is refused with 422', async () => {
      const res = await create(
        lead1,
        baseBody({
          display_name: 'Unknown Program Child',
          display_name_alt: undefined,
          programs: [
            { program_id: '01900000-0000-7000-8000-000000000000', start_date: '2026-11-01' },
          ],
          confirm_not_duplicate: true,
        }),
      );
      expect(res.statusCode, res.body).toBe(422);
    });

    it('FR-057 the BKL number is stored and unique while the record is in use', async () => {
      const a = await create(
        lead1,
        baseBody({
          display_name: 'Number One',
          display_name_alt: undefined,
          student_number: 'IMS-1001',
          confirm_not_duplicate: true,
        }),
      );
      expect(a.statusCode, a.body).toBe(201);
      expect(a.json<StudentDetail>().student_number).toBe('IMS-1001');
      const b = await create(
        lead1,
        baseBody({
          display_name: 'Number Two',
          display_name_alt: undefined,
          student_number: 'IMS-1001',
          confirm_not_duplicate: true,
        }),
      );
      expect(b.statusCode).toBe(409);
      expect(b.json<Problem>().code).toBe('student_number_in_use');
    });
  });

  describe('RBAC and center isolation (API-005, SEC-006)', () => {
    it('Center Staff may read but not create students', async () => {
      const res = await create(
        staff1,
        baseBody({ display_name: 'Staff Try', confirm_not_duplicate: true }),
      );
      expect(res.statusCode).toBe(403);
      const list = await staff1.request({ method: 'GET', url: '/api/v1/students' });
      expect(list.statusCode).toBe(200);
    });

    it('a Center Lead cannot create a student at another center (404)', async () => {
      const res = await create(
        lead2,
        baseBody({ display_name: 'Elsewhere', confirm_not_duplicate: true }),
      );
      expect(res.statusCode).toBe(404);
    });

    it('Technical Admin has no student access', async () => {
      const res = await tech.request({ method: 'GET', url: '/api/v1/students' });
      expect(res.statusCode).toBe(403);
    });

    it('a student of another center is reported as not found (404), read and write', async () => {
      const { studentId } = await createStudent(ctx.ownerDb, {
        centerId: c1,
        createdBy: leadUserId,
      });
      const get = await lead2.request({ method: 'GET', url: `/api/v1/students/${studentId}` });
      expect(get.statusCode).toBe(404);
      const patch = await lead2.request({
        method: 'PATCH',
        url: `/api/v1/students/${studentId}`,
        headers: { 'if-match': '1' },
        payload: { short_display_name: 'X' },
      });
      expect(patch.statusCode).toBe(404);
      const list = await lead2.request({ method: 'GET', url: `/api/v1/students?center_id=${c1}` });
      expect(list.statusCode).toBe(404);
    });

    it('a write without the CSRF token is refused', async () => {
      const res = await ctx.app.inject({
        method: 'POST',
        url: '/api/v1/students',
        headers: { cookie: `bkl_sid=${lead1.cookie}` },
        payload: baseBody(),
      });
      expect([401, 403]).toContain(res.statusCode);
    });
  });

  describe('TC-STU-002 / FR-058 duplicate warning', () => {
    it('TC-STU-002 an existing Rina Akter is flagged and the user must confirm "different student"', async () => {
      const first = await create(
        lead1,
        baseBody({
          display_name: 'Rina Akter',
          display_name_alt: undefined,
          confirm_not_duplicate: true,
        }),
      );
      expect(first.statusCode, first.body).toBe(201);
      const check = await lead1.request({
        method: 'GET',
        url: `/api/v1/students/duplicates?name=${encodeURIComponent('Rina Akter')}&center_id=${c1}`,
      });
      expect(check.statusCode, check.body).toBe(200);
      const items = check.json<{
        items: Array<{ student_id: string; same_center: boolean; matched_on: string[] }>;
      }>().items;
      expect(items.map((i) => i.student_id)).toContain(first.json<StudentDetail>().student_id);
      expect(items[0]!.same_center).toBe(true);
      expect(items[0]!.matched_on).toContain('name');

      const again = await create(
        lead1,
        baseBody({ display_name: 'Rina Akter', display_name_alt: undefined }),
      );
      expect(again.statusCode).toBe(409);
      expect(again.json<Problem>().code).toBe('possible_duplicate');
      // Never auto-merged: confirming creates a separate record.
      const confirmed = await create(
        lead1,
        baseBody({
          display_name: 'Rina Akter',
          display_name_alt: undefined,
          confirm_not_duplicate: true,
        }),
      );
      expect(confirmed.statusCode).toBe(201);
      expect(confirmed.json<StudentDetail>().student_id).not.toBe(
        first.json<StudentDetail>().student_id,
      );
      const audit = await auditRows(confirmed.json<StudentDetail>().student_id);
      expect(audit[0]!.after_json).toMatchObject({ duplicate_warning_confirmed: true });
    });

    it('FR-058 a Bangla spelling variant is flagged as a possible duplicate', async () => {
      const res = await create(
        lead1,
        baseBody({ display_name: 'রিনা আকতার', display_name_alt: undefined }),
      );
      expect(res.statusCode).toBe(409);
      expect(res.json<Problem>().code).toBe('possible_duplicate');
    });

    it("FR-058 a student at a center outside the caller's scope is not revealed", async () => {
      const res = await lead2.request({
        method: 'GET',
        url: `/api/v1/students/duplicates?name=${encodeURIComponent('Rina Akter')}&center_id=${c2}`,
      });
      expect(res.statusCode).toBe(200);
      expect(res.json<{ items: unknown[] }>().items).toEqual([]);
    });

    it('FR-058 HQ sees cross-center candidates marked as other center', async () => {
      const res = await hq.request({
        method: 'GET',
        url: `/api/v1/students/duplicates?name=${encodeURIComponent('Rina Akter')}&center_id=${c2}`,
      });
      const items = res.json<{ items: Array<{ same_center: boolean }> }>().items;
      expect(items.length).toBeGreaterThan(0);
      expect(items.every((i) => !i.same_center)).toBe(true);
    });
  });

  describe('FR-062 drafts (incomplete records)', () => {
    let draftId: string;

    it('FR-062 a draft can be saved without a program and is reported as status draft', async () => {
      const res = await create(
        lead1,
        baseBody({
          display_name: 'Draft Child',
          display_name_alt: undefined,
          short_display_name: 'Draft',
          programs: [],
          draft: true,
          confirm_not_duplicate: true,
        }),
      );
      expect(res.statusCode, res.body).toBe(201);
      const s = res.json<StudentDetail>();
      draftId = s.student_id;
      expect(s.status).toBe('draft');
      expect(s.scan_readiness.ready).toBe(false);
      expect(s.scan_readiness.issues).toEqual(
        expect.arrayContaining(['not_active', 'no_active_enrollment']),
      );
      // Stored as inactive so the scan rules reject it (TC-STU-004 step 2).
      const raw = await ctx.ownerDb.query(
        'SELECT status, record_state FROM student WHERE student_id = $1',
        [draftId],
      );
      expect(raw.rows[0]).toEqual({ status: 'inactive', record_state: 'draft' });
      const facts = await ctx.ownerDb.query<{ student_status: string }>(
        'SELECT student_status FROM bkl_scan_student_facts($1, $2, current_date)',
        [draftId, c1],
      );
      expect(facts.rows[0]!.student_status).not.toBe('active');
    });

    it('FR-062 drafts are counted as incomplete records and listed with status=draft', async () => {
      const counts = await lead1.request({
        method: 'GET',
        url: `/api/v1/students/counts?center_id=${c1}`,
      });
      expect(counts.statusCode, counts.body).toBe(200);
      expect(counts.json<{ draft: number }>().draft).toBeGreaterThanOrEqual(1);
      const list = await lead1.request({
        method: 'GET',
        url: `/api/v1/students?status=draft&center_id=${c1}`,
      });
      expect(
        list.json<{ items: Array<{ student_id: string }> }>().items.map((i) => i.student_id),
      ).toContain(draftId);
    });

    it('FR-062 a draft cannot be activated until it has an enrollment', async () => {
      const res = await lead1.request({
        method: 'PATCH',
        url: `/api/v1/students/${draftId}`,
        payload: { version: 1, status: 'active' },
      });
      expect(res.statusCode, res.body).toBe(422);
      expect(res.json<Problem>().code).toBe('incomplete_record');
    });

    it('FR-061 / FR-062 after enrolling, the draft becomes active', async () => {
      const e = await lead1.request({
        method: 'POST',
        url: `/api/v1/students/${draftId}/enrollments`,
        payload: { program_id: english, start_date: '2026-11-15' },
      });
      expect(e.statusCode, e.body).toBe(201);
      const cur = await lead1.request({ method: 'GET', url: `/api/v1/students/${draftId}` });
      const res = await lead1.request({
        method: 'PATCH',
        url: `/api/v1/students/${draftId}`,
        headers: { 'if-match': `"${cur.json<StudentDetail>().version}"` },
        payload: { status: 'active' },
      });
      expect(res.statusCode, res.body).toBe(200);
      expect(res.json<StudentDetail>().status).toBe('active');
    });
  });

  describe('FR-059 status lifecycle and optimistic locking (TC-STU-003 step 1)', () => {
    let id: string;
    let version: number;

    beforeAll(async () => {
      const res = await create(
        lead1,
        baseBody({
          display_name: 'Lifecycle Kid',
          display_name_alt: undefined,
          short_display_name: 'Life',
          confirm_not_duplicate: true,
        }),
      );
      id = res.json<StudentDetail>().student_id;
      version = res.json<StudentDetail>().version;
      await createCredential(ctx.ownerDb, ctx.config, {
        studentId: id,
        centerId: c1,
        createdBy: leadUserId,
      });
    });

    it('FR-053 a PATCH without a version is refused (400 version_required)', async () => {
      const res = await lead1.request({
        method: 'PATCH',
        url: `/api/v1/students/${id}`,
        payload: { short_display_name: 'L' },
      });
      expect(res.statusCode).toBe(400);
      expect(res.json<Problem>().code).toBe('version_required');
    });

    it('FR-053 a stale If-Match is refused with 409 version_mismatch', async () => {
      const res = await lead1.request({
        method: 'PATCH',
        url: `/api/v1/students/${id}`,
        headers: { 'if-match': String(version + 5) },
        payload: { short_display_name: 'L' },
      });
      expect(res.statusCode).toBe(409);
      expect(res.json<Problem>().code).toBe('version_mismatch');
    });

    it('FR-059 setting Inactive requires a reason', async () => {
      const res = await lead1.request({
        method: 'PATCH',
        url: `/api/v1/students/${id}`,
        payload: { version, status: 'inactive' },
      });
      expect(res.statusCode).toBe(422);
    });

    it('TC-STU-003 setting Inactive with a reason keeps history and bumps the roster', async () => {
      const before = await ctx.ownerDb.query<{ version: number }>(
        'SELECT version FROM roster_version WHERE center_id = $1',
        [c1],
      );
      const res = await lead1.request({
        method: 'PATCH',
        url: `/api/v1/students/${id}`,
        payload: { version, status: 'inactive', inactive_reason: 'Long holiday' },
      });
      expect(res.statusCode, res.body).toBe(200);
      const s = res.json<StudentDetail>();
      expect(s).toMatchObject({ status: 'inactive', inactive_reason: 'Long holiday' });
      expect(s.enrollments).toHaveLength(1);
      version = s.version;
      const after = await ctx.ownerDb.query<{ version: number }>(
        'SELECT version FROM roster_version WHERE center_id = $1',
        [c1],
      );
      expect(Number(after.rows[0]!.version)).toBeGreaterThan(Number(before.rows[0]!.version));
      const audit = await auditRows(id);
      expect(audit.at(-1)).toMatchObject({
        action: 'student.status_changed',
        after_json: expect.objectContaining({ status: 'inactive' }),
      });
    });

    it('FR-059 concurrent edits with the same version: exactly one wins', async () => {
      const results = await Promise.all(
        ['A', 'B'].map((n) =>
          lead1.request({
            method: 'PATCH',
            url: `/api/v1/students/${id}`,
            payload: { version, short_display_name: `Life ${n}` },
          }),
        ),
      );
      expect(results.map((r) => r.statusCode).sort()).toEqual([200, 409]);
      version = (
        await lead1.request({ method: 'GET', url: `/api/v1/students/${id}` })
      ).json<StudentDetail>().version;
    });

    it('FR-059 withdrawal ends enrollments and suspends codes; the record and history remain', async () => {
      await lead1.request({
        method: 'PATCH',
        url: `/api/v1/students/${id}`,
        payload: { version, status: 'active' },
      });
      version = (
        await lead1.request({ method: 'GET', url: `/api/v1/students/${id}` })
      ).json<StudentDetail>().version;
      const res = await lead1.request({
        method: 'PATCH',
        url: `/api/v1/students/${id}`,
        payload: { version, status: 'withdrawn', reason: 'Family moved' },
      });
      expect(res.statusCode, res.body).toBe(200);
      const s = res.json<StudentDetail>();
      expect(s.status).toBe('withdrawn');
      expect(s.enrollments.every((e) => e.status === 'ended')).toBe(true);
      const creds = await ctx.ownerDb.query<{ status: string }>(
        `SELECT c.status FROM scan_credential c JOIN credential_assignment ca USING (credential_id) WHERE ca.student_id = $1`,
        [id],
      );
      expect(creds.rows.every((c) => c.status === 'suspended')).toBe(true);
      version = s.version;
    });

    it('FR-059 merged cannot be set by staff; invalid transitions are refused', async () => {
      const merged = await lead1.request({
        method: 'PATCH',
        url: `/api/v1/students/${id}`,
        payload: { version, status: 'merged' },
      });
      expect(merged.statusCode).toBe(400);
      const inactive = await lead1.request({
        method: 'PATCH',
        url: `/api/v1/students/${id}`,
        payload: { version, status: 'inactive', inactive_reason: 'x' },
      });
      expect(inactive.statusCode).toBe(409);
      expect(inactive.json<Problem>().code).toBe('invalid_status_transition');
    });

    it('FR-059 no status change deletes history: rows are still there', async () => {
      const n = await ctx.ownerDb.query<{ n: number }>(
        `SELECT (SELECT count(*) FROM program_enrollment WHERE student_id = $1)::int
              + (SELECT count(*) FROM student_center_assignment WHERE student_id = $1)::int AS n`,
        [id],
      );
      expect(n.rows[0]!.n).toBeGreaterThanOrEqual(2);
    });
  });

  describe('TC-STU-004 / FR-061 enrollments are separate per program', () => {
    let id: string;

    beforeAll(async () => {
      const res = await create(
        lead1,
        baseBody({
          display_name: 'Two Programs',
          display_name_alt: undefined,
          short_display_name: 'Two',
          programs: [
            { program_id: math, start_date: '2026-10-01' },
            { program_id: english, start_date: '2026-11-01' },
          ],
          confirm_not_duplicate: true,
        }),
      );
      id = res.json<StudentDetail>().student_id;
    });

    it('FR-061 each program has its own enrollment and end date', async () => {
      const list = await lead1.request({
        method: 'GET',
        url: `/api/v1/students/${id}/enrollments`,
      });
      const items = list.json<{
        items: Array<{ enrollment_id: string; program_code: string; version: number }>;
      }>().items;
      expect(items.map((i) => i.program_code).sort()).toEqual(['ENGLISH', 'MATH']);
      const eng = items.find((i) => i.program_code === 'ENGLISH')!;
      const ended = await lead1.request({
        method: 'PATCH',
        url: `/api/v1/students/${id}/enrollments/${eng.enrollment_id}`,
        payload: { version: eng.version, end_date: '2026-11-30' },
      });
      expect(ended.statusCode, ended.body).toBe(200);
      expect(ended.json()).toMatchObject({ status: 'ended', end_date: '2026-11-30' });
      const again = await lead1.request({
        method: 'PATCH',
        url: `/api/v1/students/${id}/enrollments/${eng.enrollment_id}`,
        payload: { end_date: '2026-11-30' },
      });
      expect(again.statusCode).toBe(409);
    });

    it('FR-061 a second active enrollment in the same program is refused', async () => {
      const res = await lead1.request({
        method: 'POST',
        url: `/api/v1/students/${id}/enrollments`,
        payload: { program_id: math, start_date: '2026-11-01' },
      });
      expect(res.statusCode).toBe(409);
      expect(res.json<Problem>().code).toBe('enrollment_exists');
    });

    it('FR-061 an end date before the start is refused', async () => {
      const list = await lead1.request({
        method: 'GET',
        url: `/api/v1/students/${id}/enrollments`,
      });
      const m = list
        .json<{ items: Array<{ enrollment_id: string; program_code: string }> }>()
        .items.find((i) => i.program_code === 'MATH')!;
      const res = await lead1.request({
        method: 'PATCH',
        url: `/api/v1/students/${id}/enrollments/${m.enrollment_id}`,
        payload: { end_date: '2026-01-01' },
      });
      expect(res.statusCode).toBe(422);
    });
  });

  describe('Search and list (UX-013, INTEGRATION_CONTRACTS cursor pagination)', () => {
    it('finds by name in either script, by BKL number and by code; paginates with a cursor', async () => {
      const byBangla = await lead1.request({
        method: 'GET',
        url: `/api/v1/students?q=${encodeURIComponent('রিনা')}`,
      });
      expect(byBangla.json<{ items: unknown[] }>().items.length).toBeGreaterThan(0);
      const byNumber = await lead1.request({ method: 'GET', url: '/api/v1/students?q=IMS-1001' });
      expect(byNumber.json<{ items: Array<{ student_number: string }> }>().items).toEqual([
        expect.objectContaining({ student_number: 'IMS-1001' }),
      ]);
      const { studentId } = await createStudent(ctx.ownerDb, {
        centerId: c1,
        createdBy: leadUserId,
        displayName: 'Code Search',
      });
      const { value } = await createCredential(ctx.ownerDb, ctx.config, {
        studentId,
        centerId: c1,
        createdBy: leadUserId,
      });
      const byCode = await lead1.request({
        method: 'GET',
        url: `/api/v1/students?q=${value}&center_id=${c1}`,
      });
      expect(
        byCode.json<{ items: Array<{ student_id: string }> }>().items.map((i) => i.student_id),
      ).toEqual([studentId]);

      const seen = new Set<string>();
      let cursor: string | null = null;
      let pages = 0;
      do {
        const url: string = `/api/v1/students?limit=2${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`;
        const res = await lead1.request({ method: 'GET', url });
        expect(res.statusCode, res.body).toBe(200);
        const body = res.json<{
          items: Array<{ student_id: string }>;
          next_cursor: string | null;
        }>();
        for (const i of body.items) {
          expect(seen.has(i.student_id)).toBe(false);
          seen.add(i.student_id);
        }
        cursor = body.next_cursor;
        pages++;
      } while (cursor && pages < 50);
      expect(pages).toBeGreaterThan(1);
      const all = await lead1.request({ method: 'GET', url: '/api/v1/students?limit=200' });
      expect(seen.size).toBe(all.json<{ items: unknown[] }>().items.length);
    });

    it('LIKE wildcards in the search term are taken literally', async () => {
      const res = await lead1.request({
        method: 'GET',
        url: `/api/v1/students?q=${encodeURIComponent('%')}`,
      });
      expect(res.json<{ items: unknown[] }>().items).toEqual([]);
    });

    it('a Center Lead lists only students of the own center', async () => {
      const res = await lead2.request({ method: 'GET', url: '/api/v1/students?limit=200' });
      expect(res.json<{ items: unknown[] }>().items).toEqual([]);
    });
  });

  describe('TC-DATA-012 / TC-FR-015 / FR-114 / DATA-022 consent reference and gate', () => {
    it('DATA-022 the consent reference is stored as a reference only, and the gate is OFF by default', async () => {
      const res = await create(
        lead1,
        baseBody({
          display_name: 'No Consent',
          display_name_alt: undefined,
          short_display_name: 'NoC',
          confirm_not_duplicate: true,
        }),
      );
      expect(res.statusCode, res.body).toBe(201);
      expect(res.json<StudentDetail>().scan_readiness.issues).not.toContain('consent_missing');
      const withRef = await create(
        lead1,
        baseBody({
          display_name: 'With Consent',
          display_name_alt: undefined,
          short_display_name: 'WC',
          consent_reference: 'Form 2026/114',
          confirm_not_duplicate: true,
        }),
      );
      expect(withRef.json<StudentDetail>().consent_reference).toBe('Form 2026/114');
      const audit = await auditRows(withRef.json<StudentDetail>().student_id);
      expect(JSON.stringify(audit[0]!.after_json)).not.toContain('Form 2026/114');
    });

    it('TC-FR-015 with the consent gate on, a student without a reference cannot be active', async () => {
      const on = await hq.request({
        method: 'PATCH',
        url: '/api/v1/settings/global',
        payload: { values: { consent_gate: true }, reason: 'Consent gate test' },
      });
      expect(on.statusCode, on.body).toBe(200);
      try {
        const res = await create(
          lead1,
          baseBody({
            display_name: 'Gate Child',
            display_name_alt: undefined,
            short_display_name: 'Gate',
            confirm_not_duplicate: true,
          }),
        );
        expect(res.statusCode).toBe(422);
        expect(res.json<Problem>().errors).toEqual([
          expect.objectContaining({ code: 'consent_missing' }),
        ]);
        const ok = await create(
          lead1,
          baseBody({
            display_name: 'Gate Child',
            display_name_alt: undefined,
            short_display_name: 'Gate',
            consent_reference: 'F-9',
            confirm_not_duplicate: true,
          }),
        );
        expect(ok.statusCode).toBe(201);
        const list = await lead1.request({
          method: 'GET',
          url: `/api/v1/students?q=${encodeURIComponent('No Consent')}`,
        });
        const id = list.json<{ items: Array<{ student_id: string }> }>().items[0]!.student_id;
        const detail = await lead1.request({ method: 'GET', url: `/api/v1/students/${id}` });
        expect(detail.json<StudentDetail>().scan_readiness.issues).toContain('consent_missing');
        // Removing the reference of an active student is refused while the gate is on.
        const cur = await lead1.request({
          method: 'GET',
          url: `/api/v1/students/${ok.json<StudentDetail>().student_id}`,
        });
        const clear = await lead1.request({
          method: 'PATCH',
          url: `/api/v1/students/${ok.json<StudentDetail>().student_id}`,
          payload: { version: cur.json<StudentDetail>().version, consent_reference: null },
        });
        expect(clear.statusCode).toBe(422);
      } finally {
        await hq.request({
          method: 'PATCH',
          url: '/api/v1/settings/global',
          payload: { values: { consent_gate: false }, reason: 'Consent gate test done' },
        });
      }
    });
  });
});
