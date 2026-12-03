import { describe, expect, it } from 'vitest';
import type { Me } from '@bkl/contracts';
import { useTestApp } from '../../core/testing/app.ts';
import {
  STRONG_PASSWORD,
  createCenter,
  createDevice,
  createUser,
} from '../../core/testing/factories.ts';
import { sessionCookieFrom, signIn } from '../../core/testing/session.ts';
import { totpCode } from './totp.ts';

/** Staff authentication (FR-071..FR-076, SEC-007..SEC-013, T-16). */
describe('auth', () => {
  const ctx = useTestApp();

  const post = (url: string, payload: unknown, headers: Record<string, string> = {}) =>
    ctx.app.inject({ method: 'POST', url, payload: payload as Record<string, unknown>, headers });

  describe('sign-in', () => {
    it('signs in a user without MFA and sets a hardened session cookie', async () => {
      const { centerId } = await createCenter(ctx.ownerDb);
      const u = await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'center_staff', centerId }],
      });
      const res = await post('/api/v1/auth/sign-in', { login: u.login, password: u.password });
      expect(res.statusCode).toBe(200);
      const body = res.json<{ status: string; csrf_token: string; user: Me }>();
      expect(body.status).toBe('ok');
      expect(body.user.login).toBe(u.login);
      expect(body.user.roles).toEqual([{ role: 'center_staff', center_id: centerId }]);
      expect(body.user.centers.map((c) => c.center_id)).toEqual([centerId]);
      expect(body.user.permissions).toContain('attendance.read');
      expect(body.user.mfa_state).toBe('not_required');
      const setCookie = String(res.headers['set-cookie']);
      expect(setCookie).toMatch(/bkl_sid=/);
      expect(setCookie).toMatch(/HttpOnly/i);
      expect(setCookie).toMatch(/SameSite=Strict/i);
      expect(setCookie).toMatch(/Path=\//);

      const me = await ctx.app.inject({
        method: 'GET',
        url: '/api/v1/auth/me',
        headers: { cookie: `bkl_sid=${sessionCookieFrom(res)}` },
      });
      expect(me.statusCode).toBe(200);
      expect(me.json<Me>().csrf_token).toBe(body.csrf_token);
    });

    it('returns the same generic failure for a wrong password and an unknown login', async () => {
      const u = await createUser(ctx.ownerDb, ctx.config);
      const wrong = await post('/api/v1/auth/sign-in', {
        login: u.login,
        password: 'not-the-password-123',
      });
      const unknown = await post('/api/v1/auth/sign-in', {
        login: 'nobody.here',
        password: 'not-the-password-123',
      });
      expect(wrong.statusCode).toBe(401);
      expect(unknown.statusCode).toBe(401);
      expect(wrong.headers['content-type']).toMatch(/application\/problem\+json/);
      const a = wrong.json<{ detail: string; code: string }>();
      const b = unknown.json<{ detail: string; code: string }>();
      expect(a.detail).toBe(b.detail);
      expect(a.code).toBe('invalid_credentials');
      expect(b.code).toBe('invalid_credentials');
    });

    it('locks the account after repeated failures (and unknown logins behave the same)', async () => {
      const u = await createUser(ctx.ownerDb, ctx.config);
      for (let i = 0; i < 5; i++) {
        const r = await post('/api/v1/auth/sign-in', {
          login: u.login,
          password: `wrong-password-${i}`,
        });
        expect(r.statusCode).toBe(401);
      }
      const locked = await post('/api/v1/auth/sign-in', { login: u.login, password: u.password });
      expect(locked.statusCode).toBe(429);
      expect(locked.json<{ code: string }>().code).toBe('account_locked');
      expect(Number(locked.headers['retry-after'])).toBeGreaterThan(0);

      for (let i = 0; i < 5; i++) {
        const r = await post('/api/v1/auth/sign-in', {
          login: 'ghost.user',
          password: `wrong-password-${i}`,
        });
        expect(r.statusCode).toBe(401);
      }
      const ghost = await post('/api/v1/auth/sign-in', {
        login: 'ghost.user',
        password: 'anything-at-all-1',
      });
      expect(ghost.statusCode).toBe(429);
      expect(ghost.json<{ code: string }>().code).toBe('account_locked');

      const { rows } = await ctx.ownerDb.query<{ action: string }>(
        `SELECT action FROM audit_event WHERE object_id = $1 ORDER BY seq`,
        [u.userId],
      );
      expect(rows.map((r) => r.action)).toContain('auth.account_locked');

      // An administrator unlock restores access.
      await ctx.ownerDb.query('UPDATE staff_user SET locked_until = NULL WHERE user_id = $1', [
        u.userId,
      ]);
      const ok = await post('/api/v1/auth/sign-in', { login: u.login, password: u.password });
      expect(ok.statusCode).toBe(200);
    });

    it('rejects deactivated users with the generic failure', async () => {
      const u = await createUser(ctx.ownerDb, ctx.config, { status: 'deactivated' });
      const r = await post('/api/v1/auth/sign-in', { login: u.login, password: u.password });
      expect(r.statusCode).toBe(401);
      expect(r.json<{ code: string }>().code).toBe('invalid_credentials');
    });
  });

  describe('MFA', () => {
    it('requires TOTP verification before privileged access and rejects replayed codes', async () => {
      const u = await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'hq_admin' }],
        mfa: true,
      });
      const res = await post('/api/v1/auth/sign-in', { login: u.login, password: u.password });
      expect(res.statusCode).toBe(200);
      const body = res.json<{ status: string; csrf_token: string; user?: Me }>();
      expect(body.status).toBe('mfa_required');
      expect(body.user).toBeUndefined();
      const cookie = `bkl_sid=${sessionCookieFrom(res)}`;

      const me = await ctx.app.inject({
        method: 'GET',
        url: '/api/v1/auth/me',
        headers: { cookie },
      });
      expect(me.statusCode).toBe(200);
      expect(me.json<Me>().mfa_state).toBe('pending_verification');

      const blocked = await ctx.app.inject({
        method: 'GET',
        url: '/api/v1/users',
        headers: { cookie },
      });
      expect(blocked.statusCode).toBe(401);
      expect(blocked.json<{ type: string; code: string }>()).toMatchObject({
        code: 'mfa_verification_required',
      });

      const bad = await post(
        '/api/v1/auth/mfa/verify',
        { code: '000000' },
        { cookie, 'x-csrf-token': body.csrf_token },
      );
      expect(bad.statusCode).toBe(422);

      const code = totpCode(u.totpSecret!);
      const good = await post(
        '/api/v1/auth/mfa/verify',
        { code },
        { cookie, 'x-csrf-token': body.csrf_token },
      );
      expect(good.statusCode).toBe(200);
      const rotated = sessionCookieFrom(good);
      expect(rotated).toBeTruthy();
      expect(`bkl_sid=${rotated}`).not.toBe(cookie);
      expect(good.json<{ user: Me }>().user.mfa_state).toBe('verified');

      // The pre-MFA token no longer works (rotation), the new one does.
      const old = await ctx.app.inject({
        method: 'GET',
        url: '/api/v1/auth/me',
        headers: { cookie },
      });
      expect(old.statusCode).toBe(401);
      const users = await ctx.app.inject({
        method: 'GET',
        url: '/api/v1/users',
        headers: { cookie: `bkl_sid=${rotated}` },
      });
      expect(users.statusCode).toBe(200);

      // Same code in a second session is a replay.
      const second = await post('/api/v1/auth/sign-in', { login: u.login, password: u.password });
      const c2 = `bkl_sid=${sessionCookieFrom(second)}`;
      const replay = await post(
        '/api/v1/auth/mfa/verify',
        { code },
        { cookie: c2, 'x-csrf-token': second.json<{ csrf_token: string }>().csrf_token },
      );
      expect(replay.statusCode).toBe(422);
    });

    it('forces enrolment for roles that require MFA and completes it with a first code', async () => {
      const { centerId } = await createCenter(ctx.ownerDb);
      const u = await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'center_lead', centerId }],
      });
      const s = await signIn(ctx.app, ctx.ownerDb, u);
      expect(s.status).toBe('mfa_enrolment_required');
      expect(s.enrolledSecret).toMatch(/^[A-Z2-7]{32}$/);
      expect(s.me?.mfa_state).toBe('verified');
      expect(s.me?.mfa_enrolled).toBe(true);
      const centers = await s.request({ method: 'GET', url: '/api/v1/centers' });
      expect(centers.statusCode).toBe(200);
      const { rows } = await ctx.ownerDb.query<{
        mfa_secret_enc: Buffer | null;
        mfa_pending_secret_enc: Buffer | null;
      }>('SELECT mfa_secret_enc, mfa_pending_secret_enc FROM staff_user WHERE user_id = $1', [
        u.userId,
      ]);
      expect(rows[0]!.mfa_secret_enc).not.toBeNull();
      expect(rows[0]!.mfa_pending_secret_enc).toBeNull();
      // The secret is stored encrypted, never in clear.
      expect(rows[0]!.mfa_secret_enc!.toString('utf8')).not.toContain(s.enrolledSecret!);
    });

    it('blocks a pending-enrolment session from other endpoints', async () => {
      const u = await createUser(ctx.ownerDb, ctx.config, { roles: [{ role: 'auditor' }] });
      const s = await signIn(ctx.app, ctx.ownerDb, u, { enrolMfa: false });
      expect(s.status).toBe('mfa_enrolment_required');
      const r = await s.request({ method: 'GET', url: '/api/v1/centers' });
      expect(r.statusCode).toBe(401);
      expect(r.json<{ code: string }>().code).toBe('mfa_enrolment_required');
    });
  });

  describe('CSRF', () => {
    it('rejects state-changing requests without a valid CSRF token', async () => {
      const u = await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'hq_admin' }],
        mfa: true,
      });
      const s = await signIn(ctx.app, ctx.ownerDb, u);
      const cookie = `bkl_sid=${s.cookie}`;
      const missing = await ctx.app.inject({
        method: 'POST',
        url: '/api/v1/centers',
        headers: { cookie },
        payload: { center_code: 'CSRF1', name: 'x' },
      });
      expect(missing.statusCode).toBe(403);
      expect(missing.json<{ code: string }>().code).toBe('csrf');
      const wrong = await ctx.app.inject({
        method: 'POST',
        url: '/api/v1/centers',
        headers: { cookie, 'x-csrf-token': 'forged' },
        payload: { center_code: 'CSRF1', name: 'x' },
      });
      expect(wrong.statusCode).toBe(403);
      const ok = await s.request({
        method: 'POST',
        url: '/api/v1/centers',
        payload: { center_code: 'CSRF1', name: 'Csrf' },
      });
      expect(ok.statusCode).toBe(201);
    });
  });

  describe('session lifetime', () => {
    it('ends a session after the idle timeout and records it', async () => {
      const u = await createUser(ctx.ownerDb, ctx.config);
      const s = await signIn(ctx.app, ctx.ownerDb, u);
      await ctx.ownerDb.query(
        `UPDATE staff_session SET last_seen_at = now() - interval '16 minutes' WHERE user_id = $1 AND ended_at IS NULL`,
        [u.userId],
      );
      const r = await s.request({ method: 'GET', url: '/api/v1/auth/me' });
      expect(r.statusCode).toBe(401);
      expect(r.json<{ code: string }>().code).toBe('idle_timeout');
      const again = await s.request({ method: 'GET', url: '/api/v1/auth/me' });
      expect(again.json<{ code: string }>().code).toBe('idle_timeout');
      const { rows } = await ctx.ownerDb.query<{ end_reason: string }>(
        'SELECT end_reason FROM staff_session WHERE user_id = $1',
        [u.userId],
      );
      expect(rows.map((x) => x.end_reason)).toEqual(['idle_timeout']);
      const audit = await ctx.ownerDb.query(
        `SELECT 1 FROM audit_event WHERE action = 'auth.session_ended' AND after_summary->>'user_id' = $1`,
        [u.userId],
      );
      expect(audit.rowCount).toBe(1);
    });

    it('ends a session at the absolute limit even when active', async () => {
      const u = await createUser(ctx.ownerDb, ctx.config);
      const s = await signIn(ctx.app, ctx.ownerDb, u);
      await ctx.ownerDb.query(
        `UPDATE staff_session SET created_at = now() - interval '13 hours', absolute_expires_at = now() - interval '1 minute'
          WHERE user_id = $1 AND ended_at IS NULL`,
        [u.userId],
      );
      const r = await s.request({ method: 'GET', url: '/api/v1/auth/me' });
      expect(r.statusCode).toBe(401);
      expect(r.json<{ code: string }>().code).toBe('absolute_timeout');
    });

    it('sets the absolute expiry from the configured limit', async () => {
      const u = await createUser(ctx.ownerDb, ctx.config);
      const s = await signIn(ctx.app, ctx.ownerDb, u);
      const hours = (new Date(s.me!.session_expires_at).getTime() - Date.now()) / 3_600_000;
      expect(hours).toBeGreaterThan(11.9);
      expect(hours).toBeLessThanOrEqual(12);
      expect(s.me!.idle_timeout_s).toBe(15 * 60);
    });

    it('signs out', async () => {
      const u = await createUser(ctx.ownerDb, ctx.config);
      const s = await signIn(ctx.app, ctx.ownerDb, u);
      const out = await s.request({ method: 'POST', url: '/api/v1/auth/sign-out' });
      expect(out.statusCode).toBe(204);
      const me = await s.request({ method: 'GET', url: '/api/v1/auth/me' });
      expect(me.statusCode).toBe(401);
      expect(me.json<{ code: string }>().code).toBe('session_ended');
    });
  });

  describe('deactivation', () => {
    it('ends the sessions of a deactivated user immediately', async () => {
      const admin = await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'hq_admin' }],
        mfa: true,
      });
      const { centerId } = await createCenter(ctx.ownerDb);
      const target = await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'center_staff', centerId }],
      });
      const a = await signIn(ctx.app, ctx.ownerDb, admin);
      const t = await signIn(ctx.app, ctx.ownerDb, target);
      expect((await t.request({ method: 'GET', url: '/api/v1/auth/me' })).statusCode).toBe(200);

      const r = await a.request({
        method: 'PATCH',
        url: `/api/v1/users/${target.userId}`,
        payload: { status: 'deactivated', reason: 'left the organisation' },
      });
      expect(r.statusCode).toBe(200);
      expect(r.json<{ status: string }>().status).toBe('deactivated');

      const after = await t.request({ method: 'GET', url: '/api/v1/auth/me' });
      expect(after.statusCode).toBe(401);
      const signInAgain = await post('/api/v1/auth/sign-in', {
        login: target.login,
        password: target.password,
      });
      expect(signInAgain.statusCode).toBe(401);
    });

    it('rejects an existing session when the account is deactivated by any path', async () => {
      const u = await createUser(ctx.ownerDb, ctx.config);
      const s = await signIn(ctx.app, ctx.ownerDb, u);
      await ctx.ownerDb.query(
        `UPDATE staff_user SET status = 'deactivated', deactivated_at = now() WHERE user_id = $1`,
        [u.userId],
      );
      const r = await s.request({ method: 'GET', url: '/api/v1/auth/me' });
      expect(r.statusCode).toBe(401);
      expect(r.json<{ code: string }>().code).toBe('user_deactivated');
    });
  });

  describe('password change', () => {
    it('forces a change after an administrator-set password and applies the policy', async () => {
      const { centerId } = await createCenter(ctx.ownerDb);
      const u = await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'center_staff', centerId }],
        mustChangePassword: true,
      });
      const s = await signIn(ctx.app, ctx.ownerDb, u);
      const other = await signIn(ctx.app, ctx.ownerDb, u);
      expect(s.me!.must_change_password).toBe(true);
      const blocked = await s.request({ method: 'GET', url: '/api/v1/centers' });
      expect(blocked.statusCode).toBe(403);
      expect(blocked.json<{ code: string }>().code).toBe('password_change_required');

      const common = await s.request({
        method: 'POST',
        url: '/api/v1/auth/password',
        payload: { current_password: u.password, new_password: 'Password123456789!' },
      });
      expect(common.statusCode).toBe(422);
      expect(
        common.json<{ errors: Array<{ code: string }> }>().errors.map((e) => e.code),
      ).toContain('common');

      const short = await s.request({
        method: 'POST',
        url: '/api/v1/auth/password',
        payload: { current_password: u.password, new_password: 'Short-9x' },
      });
      expect(short.statusCode).toBe(422);
      expect(short.json<{ errors: Array<{ code: string }> }>().errors.map((e) => e.code)).toContain(
        'too_short',
      );

      const wrongCurrent = await s.request({
        method: 'POST',
        url: '/api/v1/auth/password',
        payload: {
          current_password: 'not-my-password-at-all',
          new_password: 'Granite lantern meadow 7',
        },
      });
      expect(wrongCurrent.statusCode).toBe(422);
      expect(wrongCurrent.json<{ code: string }>().code).toBe('current_password_invalid');

      const ok = await s.request({
        method: 'POST',
        url: '/api/v1/auth/password',
        payload: { current_password: u.password, new_password: 'Granite lantern meadow 7' },
      });
      expect(ok.statusCode).toBe(200);
      expect(ok.json<{ user: Me }>().user.must_change_password).toBe(false);
      expect((await s.request({ method: 'GET', url: '/api/v1/centers' })).statusCode).toBe(200);
      // Other sessions of the user were ended.
      const otherMe = await other.request({ method: 'GET', url: '/api/v1/auth/me' });
      expect(otherMe.statusCode).toBe(401);
      // The new password works; the old one does not.
      expect(
        (
          await post('/api/v1/auth/sign-in', {
            login: u.login,
            password: 'Granite lantern meadow 7',
          })
        ).statusCode,
      ).toBe(200);
      expect(
        (await post('/api/v1/auth/sign-in', { login: u.login, password: STRONG_PASSWORD }))
          .statusCode,
      ).toBe(401);
    });
  });

  describe('station credentials', () => {
    it('cannot call staff endpoints', async () => {
      const { centerId } = await createCenter(ctx.ownerDb);
      const d = await createDevice(ctx.ownerDb, { centerId });
      const r = await ctx.app.inject({
        method: 'GET',
        url: '/api/v1/centers',
        headers: { authorization: `Bearer ${d.token}` },
      });
      expect(r.statusCode).toBe(403);
      expect(r.json<{ code: string }>().code).toBe('device_not_allowed');
      const revoked = await createDevice(ctx.ownerDb, { centerId, status: 'revoked' });
      const r2 = await ctx.app.inject({
        method: 'GET',
        url: '/api/v1/centers',
        headers: { authorization: `Bearer ${revoked.token}` },
      });
      expect(r2.statusCode).toBe(401);
    });
  });

  it('requires a session for staff endpoints', async () => {
    const r = await ctx.app.inject({ method: 'GET', url: '/api/v1/centers' });
    expect(r.statusCode).toBe(401);
    expect(r.headers['content-type']).toMatch(/application\/problem\+json/);
    expect(r.json<{ type: string; status: number; request_id: string }>()).toMatchObject({
      status: 401,
    });
  });
});
