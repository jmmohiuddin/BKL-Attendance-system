import { beforeAll, describe, expect, it } from 'vitest';
import {
  accessExportSchema,
  type AccessExport,
  type AnonymisationResult,
  type PrivacyRequest,
  type StudentDetail,
} from '@bkl/contracts';
import { useTestApp } from '../../core/testing/app.ts';
import {
  createCenter,
  createCredential,
  createStudent,
  createUser,
} from '../../core/testing/factories.ts';
import { signIn, type TestSession } from '../../core/testing/session.ts';

/**
 * Privacy handling of the personal symbol (FR-034 symbol, migration 0141) in data-subject requests
 * (FR-113, SEC-037): the access export carries the symbol of the record and of merged duplicates
 * (TC-SEC-034, TC-FR-014); anonymisation removes it, bumps the roster of every center that listed
 * the child, audits only that a symbol existed (never its value) and stays one-way (TC-DATA-010,
 * migration 0170).
 */

type Problem = { code?: string; status?: number };

describe('FR-113 FR-034 personal symbol in privacy requests', () => {
  const ctx = useTestApp();
  let c1: string;
  let c2: string;
  let hqId: string;
  let hq: TestSession;

  const register = async (studentId: string, type: 'access' | 'erasure', ref: string) => {
    const res = await hq.request({
      method: 'POST',
      url: '/api/v1/privacy-requests',
      payload: { student_id: studentId, type, requester: 'guardian', request_reference: ref },
    });
    expect(res.statusCode, res.body).toBe(201);
    return res.json<PrivacyRequest>().request_id;
  };

  const rosterVersion = async (centerId: string) =>
    (
      await ctx.ownerDb.query<{ version: string }>(
        'SELECT version::text FROM roster_version WHERE center_id = $1',
        [centerId],
      )
    ).rows[0]!.version;

  const symbolOf = async (studentId: string) =>
    (
      await ctx.ownerDb.query<{ symbol: string | null }>(
        'SELECT symbol FROM student WHERE student_id = $1',
        [studentId],
      )
    ).rows[0]!.symbol;

  beforeAll(async () => {
    c1 = (await createCenter(ctx.ownerDb)).centerId;
    c2 = (await createCenter(ctx.ownerDb)).centerId;
    const hqUser = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'hq_admin', centerId: null }],
      mfa: true,
    });
    hqId = hqUser.userId;
    hq = await signIn(ctx.app, ctx.ownerDb, hqUser);
  });

  describe('access export (TC-SEC-034, TC-FR-014)', () => {
    let child: string;
    let duplicate: string;
    let other: string;

    beforeAll(async () => {
      child = (
        await createStudent(ctx.ownerDb, { centerId: c1, createdBy: hqId, displayName: 'Mina' })
      ).studentId;
      duplicate = (
        await createStudent(ctx.ownerDb, { centerId: c1, createdBy: hqId, displayName: 'Mina D' })
      ).studentId;
      other = (
        await createStudent(ctx.ownerDb, { centerId: c1, createdBy: hqId, displayName: 'Other' })
      ).studentId;
      await ctx.ownerDb.query(`UPDATE student SET symbol = 'mango' WHERE student_id = $1`, [child]);
      await ctx.ownerDb.query(
        `UPDATE student SET symbol = 'boat', status = 'merged', merged_into = $2 WHERE student_id = $1`,
        [duplicate, child],
      );
      await ctx.ownerDb.query(`UPDATE student SET symbol = 'kite' WHERE student_id = $1`, [other]);
    });

    it('TC-SEC-034 FR-113 FR-034 the access export carries the symbol of the record and of merged duplicates only', async () => {
      const requestId = await register(child, 'access', 'ACC-SYM-1');
      const res = await hq.request({
        method: 'POST',
        url: `/api/v1/privacy-requests/${requestId}/access-export`,
        payload: {},
      });
      expect(res.statusCode, res.body).toBe(200);
      const bundle = accessExportSchema.parse(res.json<AccessExport>());
      expect(bundle.student).toMatchObject({ student_id: child, symbol: 'mango' });
      const merged = bundle.student['merged_records'] as Record<string, unknown>[];
      expect(merged).toEqual([expect.objectContaining({ student_id: duplicate, symbol: 'boat' })]);
      // Nothing about other children: neither their id nor their symbol.
      const text = JSON.stringify(bundle);
      expect(text).not.toContain(other);
      expect(text).not.toContain('kite');
    });

    it('TC-SEC-034 FR-113 a record without a symbol is exported with symbol null', async () => {
      const plain = (
        await createStudent(ctx.ownerDb, { centerId: c1, createdBy: hqId, displayName: 'Rupa' })
      ).studentId;
      const requestId = await register(plain, 'access', 'ACC-SYM-2');
      const res = await hq.request({
        method: 'POST',
        url: `/api/v1/privacy-requests/${requestId}/access-export`,
        payload: {},
      });
      expect(res.statusCode, res.body).toBe(200);
      expect(res.json<AccessExport>().student).toMatchObject({ student_id: plain, symbol: null });
    });
  });

  describe('anonymisation (TC-DATA-010)', () => {
    let subject: string;
    let duplicate: string;
    let erasureId: string;

    beforeAll(async () => {
      subject = (
        await createStudent(ctx.ownerDb, {
          centerId: c1,
          createdBy: hqId,
          displayName: 'Shila Akter',
          shortName: 'Shila',
        })
      ).studentId;
      duplicate = (
        await createStudent(ctx.ownerDb, { centerId: c2, createdBy: hqId, displayName: 'Shila A' })
      ).studentId;
      // The child holds a code at c1; the merged duplicate's code was moved to c2 (two rosters).
      await createCredential(ctx.ownerDb, ctx.config, {
        studentId: subject,
        centerId: c1,
        createdBy: hqId,
      });
      await createCredential(ctx.ownerDb, ctx.config, {
        studentId: duplicate,
        centerId: c2,
        createdBy: hqId,
      });
      await ctx.ownerDb.query(
        `UPDATE student SET symbol = 'water_lily', status = 'withdrawn' WHERE student_id = $1`,
        [subject],
      );
      await ctx.ownerDb.query(
        `UPDATE student SET symbol = 'fish', status = 'merged', merged_into = $2 WHERE student_id = $1`,
        [duplicate, subject],
      );
      erasureId = await register(subject, 'erasure', 'ERASE-SYM-1');
    });

    it('TC-DATA-010 FR-113 FR-034 removes the symbol of the record and merged duplicates, bumps both rosters, audits without the value', async () => {
      const before = { c1: await rosterVersion(c1), c2: await rosterVersion(c2) };
      const res = await hq.request({
        method: 'POST',
        url: `/api/v1/privacy-requests/${erasureId}/anonymisation`,
        payload: { counsel_reference: 'CNSL-SYM', confirm_student_id: subject, version: 1 },
      });
      expect(res.statusCode, res.body).toBe(200);
      expect(res.json<AnonymisationResult>()).toMatchObject({
        student_id: subject,
        revoked_credentials: 2,
      });
      expect(await symbolOf(subject)).toBeNull();
      expect(await symbolOf(duplicate)).toBeNull();
      expect(BigInt(await rosterVersion(c1))).toBeGreaterThan(BigInt(before.c1));
      expect(BigInt(await rosterVersion(c2))).toBeGreaterThan(BigInt(before.c2));

      const audit = await ctx.ownerDb.query<{ before_summary: Record<string, unknown> }>(
        `SELECT before_summary FROM audit_event
          WHERE action = 'privacy.student_anonymised' AND object_id = $1`,
        [subject],
      );
      expect(audit.rows[0]!.before_summary).toMatchObject({ had_symbol: true });
      const text = JSON.stringify(audit.rows);
      expect(text).not.toContain('water_lily');
      expect(text).not.toContain('fish');
    });

    it('TC-DATA-010 the student API returns symbol null and refuses to give the anonymised record a symbol (422)', async () => {
      const get = await hq.request({ method: 'GET', url: `/api/v1/students/${subject}` });
      expect(get.statusCode, get.body).toBe(200);
      const detail = get.json<StudentDetail>();
      expect(detail.symbol).toBeNull();
      const patch = await hq.request({
        method: 'PATCH',
        url: `/api/v1/students/${subject}`,
        payload: { symbol: 'sun', version: detail.version },
      });
      expect(patch.statusCode, patch.body).toBe(422);
      // 'sun' is in HQ's set, so the refusal is the one-way guard (check_violation), not the
      // symbol_not_allowed check.
      expect(patch.json<Problem>()).toMatchObject({ status: 422, code: '23514' });
      expect(await symbolOf(subject)).toBeNull();
    });

    it('TC-DATA-010 migration 0170: the one-way guard refuses a symbol even for the owner role; clearing stays allowed', async () => {
      await expect(
        ctx.ownerDb.query(`UPDATE student SET symbol = 'sun' WHERE student_id = $1`, [subject]),
      ).rejects.toThrow(/anonymised/);
      await expect(
        ctx.ownerDb.query(`UPDATE student SET symbol = NULL WHERE student_id = $1`, [subject]),
      ).resolves.toBeDefined();
    });

    it('a record that is not anonymised can still change its symbol (guard scope)', async () => {
      const s = (await createStudent(ctx.ownerDb, { centerId: c1, createdBy: hqId })).studentId;
      await ctx.ownerDb.query(`UPDATE student SET symbol = 'sun' WHERE student_id = $1`, [s]);
      await ctx.ownerDb.query(`UPDATE student SET symbol = 'tree' WHERE student_id = $1`, [s]);
      expect(await symbolOf(s)).toBe('tree');
    });
  });
});
