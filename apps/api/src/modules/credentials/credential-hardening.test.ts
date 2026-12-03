import { beforeAll, describe, expect, it } from 'vitest';
import type { Credential, StudentDetail } from '@bkl/contracts';
import { DEFAULT_TIME_ZONE, localDate } from '../../core/time/index.ts';
import { useTestApp } from '../../core/testing/app.ts';
import {
  createCenter,
  createCredential,
  createStudent,
  createUser,
} from '../../core/testing/factories.ts';
import { signIn, type TestSession } from '../../core/testing/session.ts';

/**
 * Review fixes for scan credentials (WP-C6): a center that only sees the history of a code moved to
 * another center by a transfer cannot change it (API-005, FR-060), and a code cannot be reactivated
 * for a student who is being withdrawn at the same moment (FR-059 / FR-065 lock order).
 */

type Problem = { code?: string };

describe('WP-C6 credential review fixes', () => {
  const ctx = useTestApp();
  let c1: string;
  let c2: string;
  let hqUserId: string;
  let hq: TestSession;
  let lead1: TestSession;
  let lead2: TestSession;

  const state = (s: TestSession, id: string, body: Record<string, unknown>) =>
    s.request({ method: 'POST', url: `/api/v1/credentials/${id}/state`, payload: body });
  const credentialStatus = async (id: string) =>
    (
      await ctx.ownerDb.query<{ status: string }>(
        'SELECT status FROM scan_credential WHERE credential_id = $1',
        [id],
      )
    ).rows[0]!.status;

  beforeAll(async () => {
    c1 = (await createCenter(ctx.ownerDb, { code: 'CHF1' })).centerId;
    c2 = (await createCenter(ctx.ownerDb, { code: 'CHF2' })).centerId;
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
    lead2 = await signIn(
      ctx.app,
      ctx.ownerDb,
      await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'center_lead', centerId: c2 }],
        mfa: true,
      }),
    );
  });

  it('FR-060 / API-005 after a transfer the old center reads the code history but cannot suspend, revoke or replace it', async () => {
    const { studentId } = await createStudent(ctx.ownerDb, {
      centerId: c1,
      createdBy: hqUserId,
      displayName: 'Moved Code Owner',
    });
    const { credentialId } = await createCredential(ctx.ownerDb, ctx.config, {
      studentId,
      centerId: c1,
      createdBy: hqUserId,
    });
    const moved = await hq.request({
      method: 'POST',
      url: `/api/v1/students/${studentId}/transfer`,
      payload: {
        to_center_id: c2,
        effective_date: localDate(new Date(), DEFAULT_TIME_ZONE),
        reason: 'Family moved',
      },
    });
    expect(moved.statusCode, moved.body).toBe(200);

    // History stays readable at the old center (FR-060).
    const history = await lead1.request({
      method: 'GET',
      url: `/api/v1/students/${studentId}/credentials`,
    });
    expect(history.statusCode).toBe(200);
    const seen = history.json<{ items: Credential[] }>().items;
    expect(seen.map((c) => c.credential_id)).toEqual([credentialId]);
    expect(seen[0]!.assignments.every((a) => a.center_id === c1 && a.valid_to !== null)).toBe(true);

    // ...but every change is refused as not found (the code now belongs to the new center).
    const suspend = await state(lead1, credentialId, { state: 'suspended', reason: 'x' });
    expect(suspend.statusCode).toBe(404);
    const retire = await state(lead1, credentialId, { state: 'retired', reason: 'x' });
    expect(retire.statusCode).toBe(404);
    const revoke = await lead1.request({
      method: 'POST',
      url: `/api/v1/credentials/${credentialId}/revocation`,
      payload: { reason: 'lost' },
    });
    expect(revoke.statusCode).toBe(404);
    const replace = await lead1.request({
      method: 'POST',
      url: `/api/v1/credentials/${credentialId}/replacement`,
      payload: { reason: 'lost', generate: true },
    });
    expect(replace.statusCode).toBe(404);
    expect(await credentialStatus(credentialId)).toBe('active');

    // The new center can change it.
    const ok = await state(lead2, credentialId, { state: 'suspended', reason: 'Card at home' });
    expect(ok.statusCode, ok.body).toBe(200);
    expect(ok.json<Credential>()).toMatchObject({ status: 'suspended', center_id: c2 });
  });

  it('FR-059 / FR-065 a withdrawal and a concurrent reactivation of a code never leave an active code on a withdrawn student', async () => {
    for (let i = 0; i < 6; i++) {
      const { studentId } = await createStudent(ctx.ownerDb, {
        centerId: c1,
        createdBy: hqUserId,
        displayName: `Race Child ${i}`,
      });
      const { credentialId } = await createCredential(ctx.ownerDb, ctx.config, {
        studentId,
        centerId: c1,
        createdBy: hqUserId,
      });
      const suspended = await state(lead1, credentialId, { state: 'suspended', reason: 'Lent' });
      expect(suspended.statusCode, suspended.body).toBe(200);
      const v = (
        await lead1.request({ method: 'GET', url: `/api/v1/students/${studentId}` })
      ).json<StudentDetail>().version;

      const withdraw = () =>
        lead1.request({
          method: 'PATCH',
          url: `/api/v1/students/${studentId}`,
          payload: { status: 'withdrawn', version: v },
        });
      const reactivate = () => state(lead1, credentialId, { state: 'active', reason: 'Back' });
      const [w, a] =
        i % 2 === 0
          ? await Promise.all([withdraw(), reactivate()])
          : await Promise.all([reactivate(), withdraw()]).then(([x, y]) => [y, x] as const);

      expect(w.statusCode, w.body).toBe(200);
      const studentStatus = (
        await ctx.ownerDb.query<{ status: string }>(
          'SELECT status FROM student WHERE student_id = $1',
          [studentId],
        )
      ).rows[0]!.status;
      expect(studentStatus).toBe('withdrawn');
      expect(await credentialStatus(credentialId)).not.toBe('active');
      // Either the reactivation came first (and the withdrawal then suspended the code again) or it
      // saw the withdrawn student and was refused.
      if (a.statusCode !== 200) {
        expect(a.statusCode).toBe(409);
        expect(a.json<Problem>().code).toBe('student_not_eligible');
      }
    }
  });
});
