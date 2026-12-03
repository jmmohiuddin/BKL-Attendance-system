import { beforeAll, describe, expect, it } from 'vitest';
import type { AccountAuditResponse } from '@bkl/contracts';
import { useTestApp } from '../../core/testing/app.ts';
import { createCenter, createDevice, createUser } from '../../core/testing/factories.ts';
import { signIn, type TestSession } from '../../core/testing/session.ts';
import { isGenericLogin } from './account-audit.ts';

/**
 * NFR-046 / TC-NFR-014 "Named accounts and MFA for HQ, admin and support: 100% of those accounts,
 * verified by account audit". GET /api/v1/users/account-audit lists every privileged account with
 * its roles, MFA state, last sign-in and the findings a reviewer must act on.
 */
describe('NFR-046 staff account audit', () => {
  const ctx = useTestApp();
  let hq: TestSession;
  let centerId: string;
  const ids = {} as Record<
    'admin' | 'tech' | 'noMfaAuditor' | 'viewer' | 'generic' | 'deactivated' | 'staff',
    string
  >;

  const audit = (s: TestSession, query = '') =>
    s.request({ method: 'GET', url: `/api/v1/users/account-audit${query}` });

  beforeAll(async () => {
    centerId = (await createCenter(ctx.ownerDb)).centerId;
    const admin = await createUser(ctx.ownerDb, ctx.config, {
      login: 'farhana.akter',
      roles: [{ role: 'hq_admin' }],
      mfa: true,
    });
    ids.admin = admin.userId;
    hq = await signIn(ctx.app, ctx.ownerDb, admin);
    ids.tech = (
      await createUser(ctx.ownerDb, ctx.config, {
        login: 'tanvir.support',
        roles: [{ role: 'technical_admin' }],
        mfa: true,
      })
    ).userId;
    // Privileged accounts with problems.
    ids.noMfaAuditor = (
      await createUser(ctx.ownerDb, ctx.config, {
        login: 'kamal.hossain',
        roles: [{ role: 'auditor' }],
      })
    ).userId;
    ids.viewer = (
      await createUser(ctx.ownerDb, ctx.config, {
        login: 'nadia.islam',
        roles: [{ role: 'hq_viewer', centerId: null }],
      })
    ).userId;
    ids.generic = (
      await createUser(ctx.ownerDb, ctx.config, {
        login: 'hq-admin2',
        roles: [{ role: 'hq_admin' }],
        mfa: true,
        mustChangePassword: true,
      })
    ).userId;
    ids.deactivated = (
      await createUser(ctx.ownerDb, ctx.config, {
        login: 'old.admin.rubel',
        roles: [{ role: 'hq_admin' }],
        mfa: true,
        status: 'deactivated',
      })
    ).userId;
    // Not privileged: center staff are not part of the default review.
    ids.staff = (
      await createUser(ctx.ownerDb, ctx.config, {
        login: 'shapla.staff',
        roles: [{ role: 'center_staff', centerId }],
      })
    ).userId;
    await ctx.ownerDb.query(
      `UPDATE staff_user SET last_sign_in_at = now() - interval '200 days' WHERE user_id = $1`,
      [ids.tech],
    );
    await ctx.ownerDb.query(
      `UPDATE staff_user SET last_sign_in_at = now() - interval '2 days' WHERE user_id = ANY($1::uuid[])`,
      [[ids.noMfaAuditor, ids.viewer, ids.generic]],
    );
  });

  it('TC-NFR-014 NFR-046 FR-071 FR-073 lists every HQ, admin and support account with roles, MFA state and last sign-in', async () => {
    const res = await audit(hq);
    expect(res.statusCode, res.body).toBe(200);
    const body = res.json<AccountAuditResponse>();
    expect(body.scope).toBe('privileged');
    const byId = new Map(body.items.map((i) => [i.user_id, i]));
    expect([...byId.keys()].sort()).toEqual(
      [ids.admin, ids.tech, ids.noMfaAuditor, ids.viewer, ids.generic].sort(),
    );
    expect(byId.get(ids.admin)).toMatchObject({
      login: 'farhana.akter',
      status: 'active',
      roles: [{ role: 'hq_admin', center_id: null }],
      privileged: true,
      mfa_required: true,
      mfa_enrolled: true,
      findings: [],
    });
    expect(byId.get(ids.admin)!.last_sign_in_at).not.toBeNull();
    expect(byId.get(ids.tech)!.findings).toEqual(['dormant']);
    expect(byId.get(ids.noMfaAuditor)).toMatchObject({
      mfa_required: true,
      mfa_enrolled: false,
      findings: ['mfa_missing'],
    });
    // HQ Viewer does not have to use MFA (FR-073) but the review still flags it (NFR-046).
    expect(byId.get(ids.viewer)).toMatchObject({
      mfa_required: false,
      findings: ['privileged_without_mfa'],
    });
    expect(byId.get(ids.generic)!.findings).toEqual(['password_change_pending', 'generic_login']);
    expect(body.summary).toEqual({
      accounts: 5,
      mfa_required: 4,
      mfa_enrolled: 3,
      compliant: 1,
      with_findings: 4,
    });
    // Never any secret material.
    expect(res.body).not.toMatch(/password_hash|mfa_secret|argon2|\$argon/);
  });

  it('TC-NFR-014 NFR-046 scope=all includes every account; deactivated accounts on request; dormant threshold', async () => {
    const all = (await audit(hq, '?scope=all')).json<AccountAuditResponse>();
    expect(all.items.find((i) => i.user_id === ids.staff)).toMatchObject({
      privileged: false,
      findings: ['never_signed_in'],
    });
    expect(all.items.some((i) => i.user_id === ids.deactivated)).toBe(false);
    const withOld = (await audit(hq, '?include_deactivated=true')).json<AccountAuditResponse>();
    expect(withOld.items.find((i) => i.user_id === ids.deactivated)).toMatchObject({
      status: 'deactivated',
      findings: [],
    });
    const strict = (await audit(hq, '?dormant_days=7')).json<AccountAuditResponse>();
    expect(strict.items.find((i) => i.user_id === ids.tech)!.findings).toEqual(['dormant']);
    expect(strict.dormant_days).toBe(7);
  });

  it('NFR-046 rejects invalid query parameters', async () => {
    expect((await audit(hq, '?scope=everyone')).statusCode).toBe(400);
    expect((await audit(hq, '?dormant_days=1')).statusCode).toBe(400);
    expect((await audit(hq, '?extra=1')).statusCode).toBe(400);
  });

  it('NFR-046 FR-072 only HQ administrators (users.read for all centers) may run the audit', async () => {
    const lead = await signIn(
      ctx.app,
      ctx.ownerDb,
      await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'center_lead', centerId }],
        mfa: true,
      }),
    );
    expect((await audit(lead)).statusCode).toBe(403);
    const auditor = await signIn(
      ctx.app,
      ctx.ownerDb,
      await createUser(ctx.ownerDb, ctx.config, { roles: [{ role: 'auditor' }], mfa: true }),
    );
    expect((await audit(auditor)).statusCode).toBe(403);
    const tech = await signIn(
      ctx.app,
      ctx.ownerDb,
      await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'technical_admin' }],
        mfa: true,
      }),
    );
    expect((await audit(tech)).statusCode).toBe(403);
    expect(
      (await ctx.app.inject({ method: 'GET', url: '/api/v1/users/account-audit' })).statusCode,
    ).toBe(401);
    const device = await createDevice(ctx.ownerDb, { centerId });
    expect(
      (
        await ctx.app.inject({
          method: 'GET',
          url: '/api/v1/users/account-audit',
          headers: { authorization: `Bearer ${device.token}` },
        })
      ).statusCode,
    ).toBeOneOf([401, 403]);
  });

  it('FR-071 generic or shared logins are recognised', () => {
    for (const l of [
      'admin',
      'admin2',
      'hq-admin',
      'center.staff',
      'it.support',
      'test01',
      'guest',
    ])
      expect(isGenericLogin(l), l).toBe(true);
    for (const l of ['farhana.akter', 'rahim.uddin', 'tanvir.support', 'sumaiya_k', 'kamal88'])
      expect(isGenericLogin(l), l).toBe(false);
  });
});
