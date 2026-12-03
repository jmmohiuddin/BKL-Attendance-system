import { beforeAll, describe, expect, it } from 'vitest';
import type { Credential, DuplicateCandidate, MergeResult, StudentDetail } from '@bkl/contracts';
import { DEFAULT_TIME_ZONE, localDate } from '../../core/time/index.ts';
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
 * Review fixes for the student register (WP-C5): versioning of transfers and merges (FR-053),
 * duplicate warnings that are scoped before they are limited and list the same center first
 * (FR-058), renamed records checked like new ones, a returning withdrawn record and its BKL number,
 * scan readiness that uses the same enrollment window as the scan pipeline (BR-ATT-003), merge into a
 * withdrawn survivor (FR-063 / FR-059) and the consent reconciliation list (FR-114, DOC-046 §9).
 */

type Problem = { code?: string; errors?: Array<{ path: string; code?: string; message: string }> };

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

describe('WP-C5 register review fixes', () => {
  const ctx = useTestApp();
  let c1: string;
  let c2: string;
  let math: string;
  let hqUserId: string;
  let hq: TestSession;
  let lead1: TestSession;
  const today = localDate(new Date(), DEFAULT_TIME_ZONE);

  const get = async (s: TestSession, id: string) =>
    (await s.request({ method: 'GET', url: `/api/v1/students/${id}` })).json<StudentDetail>();
  const patch = (s: TestSession, id: string, body: Record<string, unknown>, version: number) =>
    s.request({
      method: 'PATCH',
      url: `/api/v1/students/${id}`,
      headers: { 'if-match': `"${version}"` },
      payload: body,
    });
  const create = (s: TestSession, body: Record<string, unknown>) =>
    s.request({
      method: 'POST',
      url: '/api/v1/students',
      payload: {
        short_display_name: 'Kid',
        center_id: c1,
        programs: [{ program_id: math, start_date: addDays(today, -10) }],
        ...body,
      },
    });

  beforeAll(async () => {
    c1 = (await createCenter(ctx.ownerDb, { code: 'RHF1' })).centerId;
    c2 = (await createCenter(ctx.ownerDb, { code: 'RHF2' })).centerId;
    math = await getProgram(ctx.ownerDb, 'MATH');
    const h = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'hq_admin', centerId: null }],
      mfa: true,
    });
    hqUserId = h.userId;
    hq = await signIn(ctx.app, ctx.ownerDb, h);
    lead1 = await signIn(
      ctx.app,
      ctx.ownerDb,
      await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'center_lead', centerId: c1 }],
        mfa: true,
      }),
    );
  });

  it('FR-053 / FR-060 a transfer gives the record a new version; the old ETag is refused; codes are audited', async () => {
    const { studentId } = await createStudent(ctx.ownerDb, {
      centerId: c1,
      createdBy: hqUserId,
      displayName: 'Transfer Versioned',
    });
    const { credentialId } = await createCredential(ctx.ownerDb, ctx.config, {
      studentId,
      centerId: c1,
      createdBy: hqUserId,
    });
    const before = await get(hq, studentId);
    const res = await hq.request({
      method: 'POST',
      url: `/api/v1/students/${studentId}/transfer`,
      payload: { to_center_id: c2, effective_date: today, reason: 'Moved house' },
    });
    expect(res.statusCode, res.body).toBe(200);
    const after = res.json<StudentDetail>();
    expect(after.version).toBeGreaterThan(before.version);
    expect(after.home_center_id).toBe(c2);

    const stale = await patch(hq, studentId, { short_display_name: 'Moved' }, before.version);
    expect(stale.statusCode).toBe(409);
    expect(stale.json<Problem>().code).toBe('version_mismatch');

    const audit = await ctx.ownerDb.query<{ after_summary: { credential_ids: string[] } }>(
      `SELECT after_summary FROM audit_event WHERE object_id = $1 AND action = 'student.transferred_in'`,
      [studentId],
    );
    expect(audit.rows[0]!.after_summary.credential_ids).toEqual([credentialId]);
  });

  it('FR-058 look-alikes outside the scope cannot crowd out a same-center candidate; same center is listed first', async () => {
    // 60 look-alikes at the other center (more than any internal limit), one at the caller's center.
    for (let i = 0; i < 60; i++) {
      await createStudent(ctx.ownerDb, {
        centerId: c2,
        createdBy: hqUserId,
        displayName: 'Farzana Begum',
      });
    }
    const { studentId: local } = await createStudent(ctx.ownerDb, {
      centerId: c1,
      createdBy: hqUserId,
      displayName: 'Farzana Begum',
    });
    const url = `/api/v1/students/duplicates?name=${encodeURIComponent('Farzana Begum')}&center_id=${c1}`;

    const forLead = await lead1.request({ method: 'GET', url });
    expect(forLead.statusCode).toBe(200);
    const leadItems = forLead.json<{ items: DuplicateCandidate[] }>().items;
    expect(leadItems.map((c) => c.student_id)).toEqual([local]);

    const forHq = await hq.request({ method: 'GET', url });
    const hqItems = forHq.json<{ items: DuplicateCandidate[] }>().items;
    expect(hqItems.length).toBe(10);
    expect(hqItems[0]).toMatchObject({ student_id: local, same_center: true });
    expect(hqItems.slice(1).every((c) => !c.same_center)).toBe(true);

    // Adding the same name at the caller's center is refused until confirmed.
    const dup = await create(lead1, { display_name: 'Farzana Begum' });
    expect(dup.statusCode).toBe(409);
    expect(dup.json<Problem>().errors?.[0]).toMatchObject({
      message: `Possible duplicate of student ${local}`,
      code: 'possible_duplicate_same_center',
    });
  });

  it('FR-058 renaming a record to the name of another student warns; confirming proceeds', async () => {
    const existing = await create(hq, { display_name: 'Shirin Sultana' });
    expect(existing.statusCode, existing.body).toBe(201);
    const other = await create(hq, { display_name: 'Tahmina Khatun' });
    expect(other.statusCode, other.body).toBe(201);
    const o = other.json<StudentDetail>();

    const warned = await patch(lead1, o.student_id, { display_name: 'Shirin Sultana' }, o.version);
    expect(warned.statusCode).toBe(409);
    expect(warned.json<Problem>().code).toBe('possible_duplicate');
    expect((await get(hq, o.student_id)).display_name).toBe('Tahmina Khatun');

    // Editing other fields of a record does not compare it with itself.
    const own = await patch(lead1, o.student_id, { short_display_name: 'Tahmina' }, o.version);
    expect(own.statusCode, own.body).toBe(200);

    const confirmed = await patch(
      lead1,
      o.student_id,
      { display_name: 'Shirin Sultana', confirm_not_duplicate: true },
      own.json<StudentDetail>().version,
    );
    expect(confirmed.statusCode, confirmed.body).toBe(200);
    expect(confirmed.json<StudentDetail>().display_name).toBe('Shirin Sultana');
  });

  it('FR-059 a withdrawn record returning with a BKL number that is now in use gets 409 student_number_in_use', async () => {
    const a = (
      await create(hq, { display_name: 'Returning Child', student_number: 'BKL-RET-1' })
    ).json<StudentDetail>();
    const withdrawn = await patch(hq, a.student_id, { status: 'withdrawn' }, a.version);
    expect(withdrawn.statusCode, withdrawn.body).toBe(200);
    // The number is free while the record is withdrawn.
    const b = await create(hq, {
      display_name: 'Different Child',
      student_number: 'BKL-RET-1',
      confirm_not_duplicate: true,
    });
    expect(b.statusCode, b.body).toBe(201);
    const enrol = await hq.request({
      method: 'POST',
      url: `/api/v1/students/${a.student_id}/enrollments`,
      payload: { program_id: math, start_date: today },
    });
    expect(enrol.statusCode, enrol.body).toBe(201);

    const back = await patch(
      hq,
      a.student_id,
      { status: 'active' },
      withdrawn.json<StudentDetail>().version,
    );
    expect(back.statusCode).toBe(409);
    expect(back.json<Problem>().code).toBe('student_number_in_use');

    // Returning without the number works.
    const cleared = await patch(
      hq,
      a.student_id,
      { status: 'active', student_number: null },
      withdrawn.json<StudentDetail>().version,
    );
    expect(cleared.statusCode, cleared.body).toBe(200);
    expect(cleared.json<StudentDetail>().status).toBe('active');
  });

  it('BR-ATT-003 scan readiness counts only enrollments in force today, like the scan pipeline', async () => {
    const start = addDays(today, 30);
    const res = await create(hq, {
      display_name: 'Starts Next Month',
      programs: [{ program_id: math, start_date: start }],
    });
    expect(res.statusCode, res.body).toBe(201);
    const s = res.json<StudentDetail>();
    expect(s.status).toBe('active');
    const linked = await hq.request({
      method: 'POST',
      url: `/api/v1/students/${s.student_id}/credentials`,
      payload: { value: 'RHF-FUTURE-1' },
    });
    expect(linked.statusCode, linked.body).toBe(201);

    const detail = await get(hq, s.student_id);
    expect(detail.scan_readiness).toEqual({ ready: false, issues: ['no_active_enrollment'] });
    const facts = await ctx.ownerDb.query<{ enrollment_ids: string[] }>(
      'SELECT enrollment_ids FROM bkl_scan_student_facts($1, $2, $3::date)',
      [s.student_id, c1, today],
    );
    expect(facts.rows[0]!.enrollment_ids).toEqual([]);
  });

  it('FR-063 / FR-059 merging into a withdrawn survivor suspends the moved codes and does not continue programs', async () => {
    const survivor = (
      await create(hq, { display_name: 'Withdrawn Survivor' })
    ).json<StudentDetail>();
    const w = await patch(hq, survivor.student_id, { status: 'withdrawn' }, survivor.version);
    expect(w.statusCode, w.body).toBe(200);
    const dup = (
      await create(hq, { display_name: 'Withdrawn Survivr', confirm_not_duplicate: true })
    ).json<StudentDetail>();
    const code = await hq.request({
      method: 'POST',
      url: `/api/v1/students/${dup.student_id}/credentials`,
      payload: { value: 'RHF-MERGE-1' },
    });
    expect(code.statusCode, code.body).toBe(201);

    const res = await hq.request({
      method: 'POST',
      url: `/api/v1/students/${survivor.student_id}/merge`,
      payload: { merged_student_id: dup.student_id, reason: 'Same child' },
    });
    expect(res.statusCode, res.body).toBe(200);
    const m = res.json<MergeResult>();
    expect(m.survivor.status).toBe('withdrawn');
    expect(m).toMatchObject({ moved_credentials: 1, moved_enrollments: 0, ended_enrollments: 1 });
    expect(m.survivor.enrollments.every((e) => e.status === 'ended')).toBe(true);

    const creds = (
      await hq.request({
        method: 'GET',
        url: `/api/v1/students/${survivor.student_id}/credentials`,
      })
    ).json<{ items: Credential[] }>().items;
    expect(creds.map((c) => [c.student_id, c.status])).toEqual([
      [survivor.student_id, 'suspended'],
    ]);
  });

  it('FR-114 / DOC-046 §9 consent_missing lists the students without a consent reference', async () => {
    const without = (
      await create(hq, { display_name: 'No Consent Yet', confirm_not_duplicate: true })
    ).json<StudentDetail>();
    const withRef = (
      await create(hq, {
        display_name: 'Consent On File',
        consent_reference: 'FORM-17',
        confirm_not_duplicate: true,
      })
    ).json<StudentDetail>();
    const res = await lead1.request({
      method: 'GET',
      url: `/api/v1/students?center_id=${c1}&consent_missing=true&limit=200`,
    });
    expect(res.statusCode).toBe(200);
    const ids = res.json<{ items: StudentDetail[] }>().items.map((s) => s.student_id);
    expect(ids).toContain(without.student_id);
    expect(ids).not.toContain(withRef.student_id);
    const bad = await lead1.request({ method: 'GET', url: '/api/v1/students?consent_missing=yes' });
    expect(bad.statusCode).toBe(400);
  });
});
