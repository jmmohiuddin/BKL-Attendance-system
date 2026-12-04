import { beforeAll, describe, expect, it } from 'vitest';
import {
  BREAK_GLASS_PERMISSIONS,
  ROLES,
  roleHasPermission,
  type Me,
  type Permission,
  type Role,
} from '@bkl/contracts';
import { useTestApp } from '../../core/testing/app.ts';
import { createCenter, createUser, type TestUser } from '../../core/testing/factories.ts';
import { signIn, type TestSession } from '../../core/testing/session.ts';

/**
 * Authorization matrix for the access and centers modules (FR-072, API-005, DOC-017 §9): every
 * role x endpoint, deny by default, out-of-scope center -> 404, missing permission -> 403.
 */

interface Actor {
  user: TestUser;
  session: TestSession;
}

describe('authorization matrix (access + centers)', () => {
  const ctx = useTestApp();
  let centerA: string;
  let centerB: string;
  const actors = {} as Record<Role, Actor>;

  const homeCenter = (role: Role) =>
    role === 'center_staff' || role === 'center_lead' ? centerA : null;

  beforeAll(async () => {
    centerA = (await createCenter(ctx.ownerDb, { code: 'AUTHA' })).centerId;
    centerB = (await createCenter(ctx.ownerDb, { code: 'AUTHB' })).centerId;
    for (const role of ROLES) {
      const user = await createUser(ctx.ownerDb, ctx.config, {
        login: `matrix.${role}`,
        roles: [{ role, centerId: homeCenter(role) }],
        mfa: role !== 'center_staff' && role !== 'hq_viewer',
      });
      actors[role] = { user, session: await signIn(ctx.app, ctx.ownerDb, user) };
    }
  });

  const can = (role: Role, perm: Permission) => roleHasPermission(role, perm);

  it.each(ROLES)('%s: GET /centers lists exactly the centers in scope', async (role) => {
    const r = await actors[role].session.request({
      method: 'GET',
      url: '/api/v1/centers?limit=200',
    });
    expect(r.statusCode).toBe(200);
    const ids = r.json<{ items: Array<{ center_id: string }> }>().items.map((c) => c.center_id);
    if (homeCenter(role)) expect(ids).toEqual([centerA]);
    else expect(ids).toEqual(expect.arrayContaining([centerA, centerB]));
  });

  it.each(ROLES)('%s: GET /centers/{other center} is 404 when out of scope', async (role) => {
    const r = await actors[role].session.request({
      method: 'GET',
      url: `/api/v1/centers/${centerB}`,
    });
    expect(r.statusCode).toBe(homeCenter(role) ? 404 : 200);
  });

  it.each(ROLES)('%s: GET /programs', async (role) => {
    const r = await actors[role].session.request({ method: 'GET', url: '/api/v1/programs' });
    expect(r.statusCode).toBe(200);
    expect(r.json<{ items: unknown[] }>().items).toHaveLength(2);
  });

  it.each(ROLES)('%s: POST /centers requires centers.manage', async (role) => {
    const code = `NEW${ROLES.indexOf(role)}`;
    const r = await actors[role].session.request({
      method: 'POST',
      url: '/api/v1/centers',
      payload: { center_code: code, name: `New ${role}`, time_zone: 'Asia/Dhaka' },
    });
    expect(r.statusCode).toBe(can(role, 'centers.manage') ? 201 : 403);
  });

  it.each(ROLES)('%s: PATCH /centers/{id} requires centers.manage', async (role) => {
    const r = await actors[role].session.request({
      method: 'PATCH',
      url: `/api/v1/centers/${centerA}`,
      payload: { name: `Renamed by ${role}` },
    });
    expect(r.statusCode).toBe(can(role, 'centers.manage') ? 200 : 403);
  });

  it.each(ROLES)('%s: GET /centers/{id}/settings requires settings.read', async (role) => {
    const r = await actors[role].session.request({
      method: 'GET',
      url: `/api/v1/centers/${centerA}/settings`,
    });
    expect(r.statusCode).toBe(can(role, 'settings.read') ? 200 : 403);
  });

  it.each(ROLES)('%s: GET /users requires users.read', async (role) => {
    const r = await actors[role].session.request({ method: 'GET', url: '/api/v1/users' });
    expect(r.statusCode).toBe(can(role, 'users.read') ? 200 : 403);
  });

  it.each(ROLES)('%s: POST /users requires users.manage', async (role) => {
    const r = await actors[role].session.request({
      method: 'POST',
      url: '/api/v1/users',
      payload: {
        login: `created.by.${role}`,
        display_name: 'Created User',
        initial_password: 'Copper kettle horizon 51',
        roles: [{ role: 'center_staff', center_id: centerA }],
      },
    });
    expect(r.statusCode).toBe(can(role, 'users.manage') ? 201 : 403);
  });

  it.each(ROLES)('%s: POST /break-glass requires break_glass.activate', async (role) => {
    const r = await actors[role].session.request({
      method: 'POST',
      url: '/api/v1/break-glass',
      payload: {
        reason: 'Investigating a station sync issue',
        center_id: centerA,
        duration_min: 30,
      },
    });
    expect(r.statusCode).toBe(can(role, 'break_glass.activate') ? 201 : 403);
  });

  it.each(ROLES)('%s: GET /break-glass requires review or activate', async (role) => {
    const r = await actors[role].session.request({ method: 'GET', url: '/api/v1/break-glass' });
    const allowed = can(role, 'break_glass.review') || can(role, 'break_glass.activate');
    expect(r.statusCode).toBe(allowed ? 200 : 403);
  });

  it('Me reports the permissions of the role', async () => {
    for (const role of ROLES) {
      const me = (
        await actors[role].session.request({ method: 'GET', url: '/api/v1/auth/me' })
      ).json<Me>();
      expect(me.permissions.length).toBeGreaterThan(0);
      for (const p of me.permissions) {
        // The technical administrator may hold an active break-glass grant from the matrix above.
        const viaBreakGlass =
          role === 'technical_admin' && BREAK_GLASS_PERMISSIONS.includes(p as Permission);
        expect(can(role, p as Permission) || viaBreakGlass, `${role}: ${p}`).toBe(true);
      }
    }
  });

  describe('center settings', () => {
    it('lets a center lead change lead-editable keys within HQ limits only', async () => {
      const lead = actors.center_lead.session;
      const admin = actors.hq_admin.session;
      const limits = await admin.request({
        method: 'PATCH',
        url: '/api/v1/settings/global',
        payload: { values: { volume_max: 50 }, reason: 'Quiet centers policy' },
      });
      expect(limits.statusCode, limits.body).toBe(200);

      const before = (
        await lead.request({ method: 'GET', url: `/api/v1/centers/${centerA}/settings` })
      ).json<{
        config_version: number;
        settings: Array<{ key: string; editable: boolean; value: unknown; origin: string }>;
      }>();
      expect(before.settings.find((s) => s.key === 'volume')!.editable).toBe(true);
      expect(before.settings.find((s) => s.key === 'arrival_guard_s')!.editable).toBe(false);

      const ok = await lead.request({
        method: 'PATCH',
        url: `/api/v1/centers/${centerA}/settings`,
        payload: {
          values: { volume: 40 },
          reason: 'Exam week',
          expected_config_version: before.config_version,
        },
      });
      expect(ok.statusCode).toBe(200);
      const after = ok.json<{
        config_version: number;
        settings: Array<{ key: string; value: unknown; origin: string }>;
      }>();
      expect(after.settings.find((s) => s.key === 'volume')).toMatchObject({
        value: 40,
        origin: 'center',
      });
      expect(after.config_version).toBeGreaterThan(before.config_version);

      const stale = await lead.request({
        method: 'PATCH',
        url: `/api/v1/centers/${centerA}/settings`,
        payload: {
          values: { volume: 30 },
          reason: 'Stale write',
          expected_config_version: before.config_version,
        },
      });
      expect(stale.statusCode).toBe(409);

      const tooLoud = await lead.request({
        method: 'PATCH',
        url: `/api/v1/centers/${centerA}/settings`,
        payload: { values: { volume: 80 }, reason: 'Louder' },
      });
      expect(tooLoud.statusCode).toBe(422);
      expect(tooLoud.json<{ errors: Array<{ code: string }> }>().errors[0]!.code).toBe(
        'outside_hq_limits',
      );

      const notEditable = await lead.request({
        method: 'PATCH',
        url: `/api/v1/centers/${centerA}/settings`,
        payload: { values: { arrival_guard_s: 120 }, reason: 'Shorter guard' },
      });
      expect(notEditable.statusCode).toBe(403);
      expect(notEditable.json<{ code: string }>().code).toBe('setting_not_editable');

      const otherCenter = await lead.request({
        method: 'PATCH',
        url: `/api/v1/centers/${centerB}/settings`,
        payload: { values: { volume: 10 }, reason: 'Not mine' },
      });
      expect(otherCenter.statusCode).toBe(404);

      const outOfRange = await admin.request({
        method: 'PATCH',
        url: `/api/v1/centers/${centerA}/settings`,
        payload: { values: { arrival_guard_s: 5 }, reason: 'Too short' },
      });
      expect(outOfRange.statusCode).toBe(422);

      const adminOk = await admin.request({
        method: 'PATCH',
        url: `/api/v1/centers/${centerA}/settings`,
        payload: { values: { arrival_guard_s: 120 }, reason: 'Pilot' },
      });
      expect(adminOk.statusCode).toBe(200);

      const reset = await lead.request({
        method: 'PATCH',
        url: `/api/v1/centers/${centerA}/settings`,
        payload: { reset: ['volume'], reason: 'Back to default' },
      });
      expect(reset.statusCode).toBe(200);
      expect(
        reset
          .json<{ settings: Array<{ key: string; value: unknown; origin: string }> }>()
          .settings.find((s) => s.key === 'volume'),
      ).toMatchObject({ value: 60, origin: 'global' });

      const audit = await ctx.ownerDb.query(
        `SELECT count(*)::int AS n FROM audit_event WHERE action = 'settings.changed'`,
      );
      expect(audit.rows[0]!.n).toBeGreaterThanOrEqual(4);
    });

    it('lets a technical administrator change system keys only', async () => {
      const tech = actors.technical_admin.session;
      const sys = await tech.request({
        method: 'PATCH',
        url: `/api/v1/centers/${centerA}/settings`,
        payload: { values: { scanner_frame_timeout_ms: 150 }, reason: 'Slow scanner model' },
      });
      expect(sys.statusCode, sys.body).toBe(200);
      const rule = await tech.request({
        method: 'PATCH',
        url: `/api/v1/centers/${centerA}/settings`,
        payload: { values: { arrival_guard_s: 600 }, reason: 'Not allowed' },
      });
      expect(rule.statusCode).toBe(403);
      const global = await tech.request({
        method: 'PATCH',
        url: '/api/v1/settings/global',
        payload: { values: { heartbeat_interval_s: 45 }, reason: 'Fewer heartbeats' },
      });
      expect(global.statusCode, global.body).toBe(200);
      const globalRule = await tech.request({
        method: 'PATCH',
        url: '/api/v1/settings/global',
        payload: { values: { volume_max: 70 }, reason: 'Not a system key' },
      });
      expect(globalRule.statusCode).toBe(403);
    });

    it('validates center time zones', async () => {
      const r = await actors.hq_admin.session.request({
        method: 'POST',
        url: '/api/v1/centers',
        payload: { center_code: 'BADTZ', name: 'Bad zone', time_zone: 'Mars/Olympus' },
      });
      expect(r.statusCode).toBe(422);
    });
  });

  describe('users and roles', () => {
    it('FR-071 account creation requires a named person: generic logins are 422, a named login is 201', async () => {
      const admin = actors.hq_admin.session;
      for (const login of ['admin', 'center1', 'hq-staff', 'it.support', 'Reception_2']) {
        const r = await admin.request({
          method: 'POST',
          url: '/api/v1/users',
          payload: {
            login,
            display_name: 'Shared desk',
            initial_password: 'Monsoon ferry lantern 88',
            roles: [{ role: 'center_staff', center_id: centerA }],
          },
        });
        expect(r.statusCode, login).toBe(422);
        const body = r.json<{ code: string; errors: Array<{ path: string; code?: string }> }>();
        expect(body.code).toBe('generic_login');
        expect(body.errors).toEqual([
          expect.objectContaining({ path: 'login', code: 'generic_login' }),
        ]);
      }
      const none = await ctx.ownerDb.query(
        `SELECT 1 FROM staff_user WHERE login = ANY($1::text[])`,
        [['admin', 'center1', 'hq-staff', 'it.support', 'Reception_2']],
      );
      expect(none.rows).toHaveLength(0);
      const named = await admin.request({
        method: 'POST',
        url: '/api/v1/users',
        payload: {
          login: 'tanvir.support',
          display_name: 'Tanvir Hasan',
          initial_password: 'Monsoon ferry lantern 88',
          roles: [{ role: 'center_staff', center_id: centerA }],
        },
      });
      expect(named.statusCode, named.body).toBe(201);
    });

    it('creates, edits, grants and end-dates roles with audit and session effects', async () => {
      const admin = actors.hq_admin.session;
      const created = await admin.request({
        method: 'POST',
        url: '/api/v1/users',
        payload: {
          login: 'rina.akter',
          display_name: 'Rina Akter',
          initial_password: 'Monsoon ferry lantern 88',
          roles: [{ role: 'center_staff', center_id: centerA }],
        },
      });
      expect(created.statusCode).toBe(201);
      const user = created.json<{
        user_id: string;
        version: number;
        must_change_password: boolean;
        roles: Array<{ role_assignment_id: string }>;
      }>();
      expect(user.must_change_password).toBe(true);

      const dup = await admin.request({
        method: 'POST',
        url: '/api/v1/users',
        payload: {
          login: 'rina.akter',
          display_name: 'Dup',
          initial_password: 'Monsoon ferry lantern 88',
        },
      });
      expect(dup.statusCode).toBe(409);

      const weak = await admin.request({
        method: 'POST',
        url: '/api/v1/users',
        payload: { login: 'weak.one', display_name: 'Weak', initial_password: 'qwertyuiop12345' },
      });
      expect(weak.statusCode).toBe(422);

      const badScope = await admin.request({
        method: 'POST',
        url: `/api/v1/users/${user.user_id}/roles`,
        payload: { roles: [{ role: 'center_lead', center_id: null }] },
      });
      expect(badScope.statusCode).toBe(422);

      const granted = await admin.request({
        method: 'POST',
        url: `/api/v1/users/${user.user_id}/roles`,
        payload: {
          roles: [{ role: 'center_staff', center_id: centerB }],
          reason: 'Covers center B',
        },
      });
      expect(granted.statusCode).toBe(200);
      const roles = granted.json<{
        roles: Array<{ role_assignment_id: string; center_id: string }>;
      }>().roles;
      expect(roles.map((r) => r.center_id).sort()).toEqual([centerA, centerB].sort());

      const overlap = await admin.request({
        method: 'POST',
        url: `/api/v1/users/${user.user_id}/roles`,
        payload: { roles: [{ role: 'center_staff', center_id: centerB }] },
      });
      expect(overlap.statusCode).toBe(409);

      const stale = await admin.request({
        method: 'PATCH',
        url: `/api/v1/users/${user.user_id}`,
        payload: { version: user.version + 5, display_name: 'Rina A.' },
      });
      expect(stale.statusCode).toBe(409);

      const edited = await admin.request({
        method: 'PATCH',
        url: `/api/v1/users/${user.user_id}`,
        payload: { version: user.version, display_name: 'Rina A.', locale: 'bn' },
      });
      expect(edited.statusCode).toBe(200);

      // The new user signs in (changes password first) and loses access when the role ends.
      const s = await signIn(ctx.app, ctx.ownerDb, {
        userId: user.user_id,
        login: 'rina.akter',
        password: 'Monsoon ferry lantern 88',
        totpSecret: null,
      });
      const changed = await s.request({
        method: 'POST',
        url: '/api/v1/auth/password',
        payload: {
          current_password: 'Monsoon ferry lantern 88',
          new_password: 'Harbor violet tram 2049',
        },
      });
      expect(changed.statusCode).toBe(200);
      expect(
        (await s.request({ method: 'GET', url: `/api/v1/centers/${centerB}` })).statusCode,
      ).toBe(200);

      const bRole = roles.find((r) => r.center_id === centerB)!;
      const ended = await admin.request({
        method: 'DELETE',
        url: `/api/v1/users/${user.user_id}/roles/${bRole.role_assignment_id}`,
      });
      expect(ended.statusCode, ended.body).toBe(200);
      expect(ended.json<{ active: boolean; valid_to: string | null }>()).toMatchObject({
        active: false,
      });
      expect((await s.request({ method: 'GET', url: '/api/v1/auth/me' })).statusCode).toBe(401);

      const again = await admin.request({
        method: 'DELETE',
        url: `/api/v1/users/${user.user_id}/roles/${bRole.role_assignment_id}`,
      });
      expect(again.statusCode).toBe(409);

      const s2 = await signIn(ctx.app, ctx.ownerDb, {
        userId: user.user_id,
        login: 'rina.akter',
        password: 'Harbor violet tram 2049',
        totpSecret: null,
      });
      expect(
        (await s2.request({ method: 'GET', url: `/api/v1/centers/${centerB}` })).statusCode,
      ).toBe(404);

      const { rows } = await ctx.ownerDb.query<{ action: string }>(
        `SELECT action FROM audit_event WHERE object_id = $1::uuid OR after_summary->>'user_id' = $2 ORDER BY seq`,
        [user.user_id, user.user_id],
      );
      const actions = rows.map((r) => r.action);
      for (const a of [
        'user.created',
        'user.role_granted',
        'user.updated',
        'user.role_ended',
        'auth.password_changed',
      ]) {
        expect(actions, a).toContain(a);
      }
    });

    it('prevents an administrator from deactivating themselves', async () => {
      const r = await actors.hq_admin.session.request({
        method: 'PATCH',
        url: `/api/v1/users/${actors.hq_admin.user.userId}`,
        payload: { status: 'deactivated' },
      });
      expect(r.statusCode).toBe(409);
    });

    it('resets MFA and unlocks accounts', async () => {
      const admin = actors.hq_admin.session;
      const target = await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'auditor' }],
        mfa: true,
      });
      await ctx.ownerDb.query(
        `UPDATE staff_user SET locked_until = now() + interval '10 minutes' WHERE user_id = $1`,
        [target.userId],
      );
      const r = await admin.request({
        method: 'PATCH',
        url: `/api/v1/users/${target.userId}`,
        payload: { reset_mfa: true, unlock: true, reason: 'Lost phone' },
      });
      expect(r.statusCode).toBe(200);
      expect(r.json<{ mfa_enrolled: boolean; locked_until: string | null }>()).toMatchObject({
        mfa_enrolled: false,
        locked_until: null,
      });
      const s = await signIn(
        ctx.app,
        ctx.ownerDb,
        { ...target, totpSecret: null },
        { enrolMfa: false },
      );
      expect(s.status).toBe('mfa_enrolment_required');
    });
  });

  describe('break-glass', () => {
    it('grants time-limited read access in scope, visible to HQ and revocable', async () => {
      const tech = actors.technical_admin;
      // Revoke the grant created by the matrix test above, if any.
      const own = (
        await tech.session.request({ method: 'GET', url: '/api/v1/break-glass?active=true' })
      ).json<{
        items: Array<{ grant_id: string }>;
      }>();
      for (const g of own.items) {
        await tech.session.request({
          method: 'POST',
          url: `/api/v1/break-glass/${g.grant_id}/revocation`,
          payload: {},
        });
      }

      const tooLong = await tech.session.request({
        method: 'POST',
        url: '/api/v1/break-glass',
        payload: {
          reason: 'Investigating a station sync issue',
          center_id: centerB,
          duration_min: 200,
        },
      });
      expect(tooLong.statusCode).toBe(422);

      const shortReason = await tech.session.request({
        method: 'POST',
        url: '/api/v1/break-glass',
        payload: { reason: 'short', center_id: centerB },
      });
      expect(shortReason.statusCode).toBe(400);

      const meBefore = (
        await tech.session.request({ method: 'GET', url: '/api/v1/auth/me' })
      ).json<Me>();
      expect(meBefore.permissions).not.toContain('students.read');

      const g = await tech.session.request({
        method: 'POST',
        url: '/api/v1/break-glass',
        payload: {
          reason: 'Ticket 42: wrong student shown at station',
          ticket_ref: 'NIM-42',
          center_id: centerB,
          duration_min: 30,
        },
      });
      expect(g.statusCode).toBe(201);
      const grant = g.json<{ grant_id: string; active: boolean }>();
      expect(grant.active).toBe(true);

      const me = (await tech.session.request({ method: 'GET', url: '/api/v1/auth/me' })).json<Me>();
      expect(me.permissions).toContain('students.read');
      expect(me.break_glass).toMatchObject({ grant_id: grant.grant_id, center_id: centerB });

      const second = await tech.session.request({
        method: 'POST',
        url: '/api/v1/break-glass',
        payload: { reason: 'Another activation while active', center_id: centerA },
      });
      expect(second.statusCode).toBe(409);

      const review = await actors.hq_admin.session.request({
        method: 'GET',
        url: '/api/v1/break-glass?active=true',
      });
      expect(
        review.json<{ items: Array<{ grant_id: string }> }>().items.map((x) => x.grant_id),
      ).toContain(grant.grant_id);

      const revoked = await tech.session.request({
        method: 'POST',
        url: `/api/v1/break-glass/${grant.grant_id}/revocation`,
        payload: { reason: 'Done' },
      });
      expect(revoked.statusCode).toBe(200);
      expect(revoked.json<{ active: boolean }>().active).toBe(false);
      const meAfter = (
        await tech.session.request({ method: 'GET', url: '/api/v1/auth/me' })
      ).json<Me>();
      expect(meAfter.break_glass).toBeNull();
      expect(meAfter.permissions).not.toContain('students.read');

      const audit = await ctx.ownerDb.query<{ action: string }>(
        `SELECT action FROM audit_event WHERE object_id = $1 ORDER BY seq`,
        [grant.grant_id],
      );
      expect(audit.rows.map((r) => r.action)).toEqual([
        'break_glass.activated',
        'break_glass.revoked',
      ]);
    });
  });
});
