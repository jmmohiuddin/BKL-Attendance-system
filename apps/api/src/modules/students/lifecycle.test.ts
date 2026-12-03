import { beforeAll, describe, expect, it } from 'vitest';
import type { MergeResult, StudentDetail } from '@bkl/contracts';
import { credentialValueHash } from '../../core/crypto/index.ts';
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
 * Transfer (FR-060, TC-STU-003) and logical merge (FR-063, TC-STU-004): effective-dated center
 * assignments, history kept at the old center, codes follow the student, both histories kept on
 * merge with merged_into, roster bumps, HQ-only permissions and audit.
 */

type Problem = { code?: string };

describe('FR-060 / FR-063 transfer and merge', () => {
  const ctx = useTestApp();
  let c1: string;
  let c2: string;
  let userId: string;
  let hq: TestSession;
  let lead1: TestSession;
  let lead2: TestSession;

  const rosterVersion = async (centerId: string) =>
    Number(
      (
        await ctx.ownerDb.query<{ version: number }>(
          'SELECT version FROM roster_version WHERE center_id = $1',
          [centerId],
        )
      ).rows[0]!.version,
    );
  const version = async (s: TestSession, id: string) =>
    (await s.request({ method: 'GET', url: `/api/v1/students/${id}` })).json<StudentDetail>()
      .version;

  beforeAll(async () => {
    c1 = (await createCenter(ctx.ownerDb, { code: 'LC1' })).centerId;
    c2 = (await createCenter(ctx.ownerDb, { code: 'LC2' })).centerId;
    const h = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'hq_admin', centerId: null }],
      mfa: true,
    });
    userId = h.userId;
    const l1 = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'center_lead', centerId: c1 }],
      mfa: true,
    });
    const l2 = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'center_lead', centerId: c2 }],
      mfa: true,
    });
    hq = await signIn(ctx.app, ctx.ownerDb, h);
    lead1 = await signIn(ctx.app, ctx.ownerDb, l1);
    lead2 = await signIn(ctx.app, ctx.ownerDb, l2);
  });

  describe('TC-STU-003 / FR-060 transfer', () => {
    let id: string;
    let code: string;

    beforeAll(async () => {
      id = (
        await createStudent(ctx.ownerDb, {
          centerId: c1,
          createdBy: userId,
          displayName: 'Transfer Kid',
        })
      ).studentId;
      code = (
        await createCredential(ctx.ownerDb, ctx.config, {
          studentId: id,
          centerId: c1,
          createdBy: userId,
        })
      ).value;
    });

    it('FR-060 a Center Lead cannot transfer (HQ action)', async () => {
      const res = await lead1.request({
        method: 'POST',
        url: `/api/v1/students/${id}/transfer`,
        payload: { to_center_id: c2, effective_date: '2026-12-01', reason: 'Moved' },
      });
      expect(res.statusCode).toBe(403);
    });

    it('FR-060 a future effective date and the same center are refused', async () => {
      const future = await hq.request({
        method: 'POST',
        url: `/api/v1/students/${id}/transfer`,
        payload: { to_center_id: c2, effective_date: '2099-01-01', reason: 'Moved' },
      });
      expect(future.statusCode).toBe(422);
      const same = await hq.request({
        method: 'POST',
        url: `/api/v1/students/${id}/transfer`,
        payload: { to_center_id: c1, effective_date: '2026-12-01', reason: 'Moved' },
      });
      expect(same.statusCode).toBe(422);
    });

    it('TC-STU-003 transfer dates the assignment, moves enrollments and codes, and bumps both rosters', async () => {
      const [r1, r2] = [await rosterVersion(c1), await rosterVersion(c2)];
      const res = await hq.request({
        method: 'POST',
        url: `/api/v1/students/${id}/transfer`,
        headers: { 'if-match': String(await version(hq, id)) },
        payload: { to_center_id: c2, effective_date: '2026-12-01', reason: 'Family moved' },
      });
      expect(res.statusCode, res.body).toBe(200);
      const s = res.json<StudentDetail>();
      expect(s.home_center_id).toBe(c2);
      expect(s.assignments).toEqual([
        expect.objectContaining({ center_id: c1, valid_to: '2026-12-01' }),
        expect.objectContaining({
          center_id: c2,
          valid_from: '2026-12-01',
          valid_to: null,
          reason: 'Family moved',
        }),
      ]);
      expect(s.enrollments).toEqual([
        expect.objectContaining({ center_id: c1, status: 'ended', end_date: '2026-12-01' }),
        expect.objectContaining({ center_id: c2, status: 'active', start_date: '2026-12-01' }),
      ]);
      expect(await rosterVersion(c1)).toBeGreaterThan(r1);
      expect(await rosterVersion(c2)).toBeGreaterThan(r2);
      // The same code now resolves to the student at the new center (scan facts).
      const facts = await ctx.ownerDb.query<{ student_id: string }>(
        'SELECT student_id FROM bkl_scan_credential_facts($1, now())',
        [credentialValueHash(ctx.config.secrets.credentialPepper, code)],
      );
      expect(facts.rows[0]!.student_id).toBe(id);
      const assigned = await ctx.ownerDb.query<{ center_id: string; reason: string }>(
        'SELECT center_id, reason FROM credential_assignment WHERE student_id = $1 AND valid_to IS NULL',
        [id],
      );
      expect(assigned.rows).toEqual([{ center_id: c2, reason: 'transferred' }]);
      const st = await ctx.ownerDb.query<{ assigned_to_center: boolean }>(
        'SELECT assigned_to_center FROM bkl_scan_student_facts($1, $2, current_date)',
        [id, c1],
      );
      expect(st.rows[0]!.assigned_to_center).toBe(false);
      const audit = await ctx.ownerDb.query<{ action: string; center_id: string }>(
        `SELECT action, center_id FROM audit_event WHERE object_id = $1 ORDER BY seq`,
        [id],
      );
      expect(audit.rows).toEqual([
        { action: 'student.transferred_out', center_id: c1 },
        { action: 'student.transferred_in', center_id: c2 },
      ]);
    });

    it('FR-060 history stays readable at the old center; changes are made at the new one', async () => {
      const read = await lead1.request({ method: 'GET', url: `/api/v1/students/${id}` });
      expect(read.statusCode).toBe(200);
      const write = await lead1.request({
        method: 'PATCH',
        url: `/api/v1/students/${id}`,
        payload: { version: read.json<StudentDetail>().version, short_display_name: 'Old' },
      });
      expect(write.statusCode).toBe(403);
      const current = await lead1.request({
        method: 'GET',
        url: `/api/v1/students?center_id=${c1}`,
      });
      expect(
        current.json<{ items: Array<{ student_id: string }> }>().items.map((i) => i.student_id),
      ).not.toContain(id);
      const former = await lead1.request({
        method: 'GET',
        url: `/api/v1/students?center_id=${c1}&include_former=true`,
      });
      expect(
        former.json<{ items: Array<{ student_id: string }> }>().items.map((i) => i.student_id),
      ).toContain(id);
      const newLead = await lead2.request({
        method: 'PATCH',
        url: `/api/v1/students/${id}`,
        payload: { version: read.json<StudentDetail>().version, short_display_name: 'New' },
      });
      expect(newLead.statusCode, newLead.body).toBe(200);
    });

    it('FR-060 a transfer before the current assignment start is refused', async () => {
      const res = await hq.request({
        method: 'POST',
        url: `/api/v1/students/${id}/transfer`,
        payload: { to_center_id: c1, effective_date: '2026-11-01', reason: 'Back' },
      });
      expect(res.statusCode).toBe(422);
    });
  });

  describe('TC-STU-004 / FR-063 logical merge', () => {
    let survivor: string;
    let duplicate: string;
    let dupCode: string;
    let english: string;

    beforeAll(async () => {
      english = await getProgram(ctx.ownerDb, 'ENGLISH');
      survivor = (
        await createStudent(ctx.ownerDb, {
          centerId: c1,
          createdBy: userId,
          displayName: 'Merge Survivor',
        })
      ).studentId;
      duplicate = (
        await createStudent(ctx.ownerDb, {
          centerId: c1,
          createdBy: userId,
          displayName: 'Merge Duplicate',
          programCode: 'ENGLISH',
        })
      ).studentId;
      await ctx.ownerDb.query(
        `UPDATE student SET student_number = 'BKL-77' WHERE student_id = $1`,
        [duplicate],
      );
      await createCredential(ctx.ownerDb, ctx.config, {
        studentId: survivor,
        centerId: c1,
        createdBy: userId,
      });
      dupCode = (
        await createCredential(ctx.ownerDb, ctx.config, {
          studentId: duplicate,
          centerId: c1,
          createdBy: userId,
        })
      ).value;
    });

    it('FR-063 merge is HQ only (Center Lead 403) and needs a reason', async () => {
      const res = await lead1.request({
        method: 'POST',
        url: `/api/v1/students/${survivor}/merge`,
        payload: { merged_student_id: duplicate, reason: 'Same child' },
      });
      expect(res.statusCode).toBe(403);
      const noReason = await hq.request({
        method: 'POST',
        url: `/api/v1/students/${survivor}/merge`,
        payload: { merged_student_id: duplicate },
      });
      expect(noReason.statusCode).toBe(400);
    });

    it('FR-063 a record cannot be merged into itself; stale versions are refused', async () => {
      const self = await hq.request({
        method: 'POST',
        url: `/api/v1/students/${survivor}/merge`,
        payload: { merged_student_id: survivor, reason: 'x' },
      });
      expect(self.statusCode).toBe(422);
      const stale = await hq.request({
        method: 'POST',
        url: `/api/v1/students/${survivor}/merge`,
        payload: { merged_student_id: duplicate, merged_version: 99, reason: 'x' },
      });
      expect(stale.statusCode).toBe(409);
    });

    it('TC-STU-004 the survivor keeps both histories; the other is Merged, linked and read-only', async () => {
      const r1 = await rosterVersion(c1);
      const res = await hq.request({
        method: 'POST',
        url: `/api/v1/students/${survivor}/merge`,
        payload: {
          merged_student_id: duplicate,
          take_from_merged: ['student_number'],
          reason: 'Same child, two records',
        },
      });
      expect(res.statusCode, res.body).toBe(200);
      const m = res.json<MergeResult>();
      expect(m).toMatchObject({
        merged_student_id: duplicate,
        moved_credentials: 1,
        moved_enrollments: 1,
        ended_enrollments: 1,
      });
      expect(m.survivor.student_number).toBe('BKL-77');
      expect(m.survivor.merged_from).toEqual([duplicate]);
      expect(
        m.survivor.enrollments.filter((e) => e.status === 'active').map((e) => e.program_id),
      ).toContain(english);
      expect(await rosterVersion(c1)).toBeGreaterThan(r1);

      const dup = await hq.request({ method: 'GET', url: `/api/v1/students/${duplicate}` });
      expect(dup.json<StudentDetail>()).toMatchObject({
        status: 'merged',
        merged_into: survivor,
        student_number: 'BKL-77',
      });
      // Both histories kept: the duplicate's enrollment and assignment rows still exist, ended.
      expect(dup.json<StudentDetail>().enrollments).toEqual([
        expect.objectContaining({ status: 'ended' }),
      ]);
      expect(dup.json<StudentDetail>().assignments[0]!.valid_to).not.toBeNull();

      // The duplicate's code now resolves to the survivor; its assignment history shows both.
      const facts = await ctx.ownerDb.query<{ student_id: string }>(
        'SELECT student_id FROM bkl_scan_credential_facts($1, now())',
        [credentialValueHash(ctx.config.secrets.credentialPepper, dupCode)],
      );
      expect(facts.rows[0]!.student_id).toBe(survivor);

      // Read-only afterwards.
      const edit = await hq.request({
        method: 'PATCH',
        url: `/api/v1/students/${duplicate}`,
        payload: { version: dup.json<StudentDetail>().version, short_display_name: 'X' },
      });
      expect(edit.statusCode).toBe(409);
      expect(edit.json<Problem>().code).toBe('student_merged');
      const again = await hq.request({
        method: 'POST',
        url: `/api/v1/students/${survivor}/merge`,
        payload: { merged_student_id: duplicate, reason: 'again' },
      });
      expect(again.statusCode).toBe(409);
      // Merged records are not listed by default but can be filtered.
      const list = await hq.request({
        method: 'GET',
        url: `/api/v1/students?center_id=${c1}&include_former=true`,
      });
      expect(
        list.json<{ items: Array<{ student_id: string }> }>().items.map((i) => i.student_id),
      ).not.toContain(duplicate);
      const merged = await hq.request({ method: 'GET', url: `/api/v1/students?status=merged` });
      expect(
        merged.json<{ items: Array<{ student_id: string }> }>().items.map((i) => i.student_id),
      ).toContain(duplicate);

      const audit = await ctx.ownerDb.query<{ action: string; object_id: string }>(
        `SELECT action, object_id FROM audit_event WHERE action LIKE 'student.merged%' ORDER BY seq`,
      );
      expect(audit.rows).toEqual([
        { action: 'student.merged', object_id: survivor },
        { action: 'student.merged_into', object_id: duplicate },
      ]);
    });

    it('FR-063 concurrent merges of the same pair: one succeeds, the other is refused', async () => {
      const a = (
        await createStudent(ctx.ownerDb, { centerId: c1, createdBy: userId, displayName: 'Pair A' })
      ).studentId;
      const b = (
        await createStudent(ctx.ownerDb, { centerId: c1, createdBy: userId, displayName: 'Pair B' })
      ).studentId;
      const results = await Promise.all([
        hq.request({
          method: 'POST',
          url: `/api/v1/students/${a}/merge`,
          payload: { merged_student_id: b, reason: 'r' },
        }),
        hq.request({
          method: 'POST',
          url: `/api/v1/students/${b}/merge`,
          payload: { merged_student_id: a, reason: 'r' },
        }),
      ]);
      expect(results.map((r) => r.statusCode).sort()).toEqual([200, 409]);
    });

    it('FR-063 a draft record can be merged into a complete one', async () => {
      const a = (
        await createStudent(ctx.ownerDb, {
          centerId: c1,
          createdBy: userId,
          displayName: 'Complete',
        })
      ).studentId;
      const d = (
        await createStudent(ctx.ownerDb, {
          centerId: c1,
          createdBy: userId,
          displayName: 'Draft dup',
        })
      ).studentId;
      await ctx.ownerDb.query(
        `UPDATE student SET status = 'inactive', record_state = 'draft' WHERE student_id = $1`,
        [d],
      );
      const res = await hq.request({
        method: 'POST',
        url: `/api/v1/students/${a}/merge`,
        payload: { merged_student_id: d, reason: 'draft duplicate' },
      });
      expect(res.statusCode, res.body).toBe(200);
    });
  });
});
