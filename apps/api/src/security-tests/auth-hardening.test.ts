import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import type { SignInResponse } from '@bkl/contracts';
import { SESSION_COOKIE } from '../core/auth/session.ts';
import { useTestApp } from '../core/testing/app.ts';
import {
  createCenter,
  createDevice,
  createUser,
  type TestUser,
} from '../core/testing/factories.ts';
import { fillPath, registeredRoutes } from '../core/testing/security.ts';
import { sessionCookieFrom, signIn } from '../core/testing/session.ts';
import { totpCode } from '../modules/access/totp.ts';

/**
 * WP-H1 authentication hardening (ASVS V6 / V2 L2, NIST SP 800-63B-4, DOC-040 area 1, FR-073,
 * FR-076, SEC-011, SEC-014, SEC-017, API-011): generic sign-in failures (no account enumeration),
 * per-account lockout and per-address throttling, MFA cannot be skipped on any route, TOTP codes
 * cannot be replayed or brute-forced, the password policy is applied at the API, and per-user /
 * per-device / per-address rate limits answer 429 with Retry-After (TC-SEC-008, TC-SEC-015).
 */

type Problem = { type?: string; title?: string; status?: number; code?: string; detail?: string };

/** Routes a session may use before MFA / a forced password change (auth mode user_pending). */
const PENDING_ALLOWED = new Set([
  'POST /api/v1/auth/mfa/verify',
  'POST /api/v1/auth/mfa/enrol',
  'POST /api/v1/auth/mfa/enrol/confirm',
  'POST /api/v1/auth/sign-out',
  'GET /api/v1/auth/me',
  'POST /api/v1/auth/password',
  'PATCH /api/v1/users/me',
]);
/** Public routes (no principal needed) and station-only routes. */
const PUBLIC = (key: string) =>
  key === 'GET /health' ||
  key === 'GET /ready' ||
  key.startsWith('GET /api/docs') ||
  key === 'GET /api/v1/ops/version' ||
  key === 'GET /api/v1/ops/ready' ||
  key === 'GET /api/v1/ops/metrics' || // public mode: scrape token or ops.read (tested below)
  key === 'POST /api/v1/auth/sign-in' ||
  key === 'POST /api/v1/devices/enrolment/redeem';
const STATION_ONLY = new Set([
  'POST /api/v1/scans',
  'POST /api/v1/devices/:id/heartbeat',
  'GET /api/v1/devices/:id/roster',
]);

describe('WP-H1 authentication hardening', () => {
  const ctx = useTestApp();
  let center: string;

  beforeAll(async () => {
    center = (await createCenter(ctx.ownerDb)).centerId;
  });

  const signInRaw = (login: string, password: string, ip = '10.1.0.1') =>
    ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/sign-in',
      payload: { login, password },
      remoteAddress: ip,
    });

  const comparable = (body: Problem & Record<string, unknown>) => {
    const { request_id: _r, instance: _i, ...rest } = body;
    return rest;
  };

  it('TC-SEC-008 ASVS V6.3 unknown login and wrong password give the same 401 problem', async () => {
    const user = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'center_staff', centerId: center }],
    });
    const wrong = await signInRaw(user.login, 'Not the right password 1', '10.1.1.1');
    const unknown = await signInRaw(
      `nobody.${randomUUID().slice(0, 8)}`,
      'Whatever pass 99',
      '10.1.1.2',
    );
    expect(wrong.statusCode).toBe(401);
    expect(unknown.statusCode).toBe(401);
    expect(comparable(wrong.json())).toEqual(comparable(unknown.json()));
    expect(wrong.headers['set-cookie']).toBeUndefined();
    // The submitted password is never echoed.
    expect(wrong.body).not.toContain('Not the right password');
  });

  it('TC-SEC-008 FR-076 lockout after 5 failures in the window: 429 + Retry-After, even with the right password', async () => {
    const user = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'center_staff', centerId: center }],
    });
    for (let i = 0; i < 5; i++) {
      expect(
        (await signInRaw(user.login, `Wrong password number ${i}`, `10.2.0.${i}`)).statusCode,
      ).toBe(401);
    }
    const locked = await signInRaw(user.login, user.password, '10.2.0.99');
    expect(locked.statusCode).toBe(429);
    expect(Number(locked.headers['retry-after'])).toBeGreaterThan(0);
    expect(locked.json<Problem>().code).toBe('account_locked');
    const audit = await ctx.ownerDb.query(
      `SELECT 1 FROM audit_event WHERE action = 'auth.account_locked' AND object_id = $1`,
      [user.userId],
    );
    expect(audit.rowCount).toBe(1);
  });

  it('TC-SEC-008 an unknown login locks the same way (no enumeration through the lockout)', async () => {
    const login = `ghost.${randomUUID().slice(0, 8)}`;
    for (let i = 0; i < 5; i++) await signInRaw(login, `Wrong password number ${i}`, `10.3.0.${i}`);
    const r = await signInRaw(login, 'Wrong password again', '10.3.0.99');
    expect(r.statusCode).toBe(429);
    expect(r.json<Problem>().code).toBe('account_locked');
  });

  it('TC-SEC-015 T-16 one address is throttled after 30 failures across many logins', async () => {
    const ip = '10.4.4.4';
    let last = 0;
    for (let i = 0; i < 31; i++) {
      last = (await signInRaw(`spray.${i}.${randomUUID().slice(0, 6)}`, 'Spray password 2026', ip))
        .statusCode;
    }
    expect(last).toBe(429);
    const r = await signInRaw('someone.else', 'Spray password 2026', ip);
    expect(r.json<Problem>().code).toBe('throttled');
  });

  describe('MFA cannot be bypassed (FR-073, SEC-011)', () => {
    let pending: { cookie: string; csrf: string };
    let hq: TestUser;

    beforeAll(async () => {
      hq = await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'hq_admin', centerId: null }],
        mfa: true,
      });
      const r = await signInRaw(hq.login, hq.password, '10.5.0.1');
      const body = r.json<SignInResponse>();
      expect(body.status).toBe('mfa_required');
      expect(body.user).toBeUndefined();
      pending = { cookie: sessionCookieFrom(r)!, csrf: body.csrf_token };
    });

    it('a password-only session is refused on every staff route (401 mfa-required)', async () => {
      const failures: string[] = [];
      for (const r of registeredRoutes(ctx.app)) {
        const key = `${r.method} ${r.path}`;
        if (PENDING_ALLOWED.has(key) || PUBLIC(key) || STATION_ONLY.has(key)) continue;
        const res = await ctx.app.inject({
          method: r.method as 'GET',
          url: fillPath(r.path),
          headers: {
            cookie: `${SESSION_COOKIE}=${pending.cookie}`,
            ...(r.method === 'GET' ? {} : { 'x-csrf-token': pending.csrf }),
          },
          ...(r.method === 'GET' ? {} : { payload: {} }),
        });
        const code = res.statusCode === 401 ? res.json<Problem>().code : '';
        if (res.statusCode !== 401 || code !== 'mfa_verification_required') {
          failures.push(`${key}: ${res.statusCode} ${code}`);
        }
      }
      expect(failures).toEqual([]);
    });

    it('a password-only session gives no principal on public routes either (metrics)', async () => {
      const r = await ctx.app.inject({
        method: 'GET',
        url: '/api/v1/ops/metrics',
        headers: { cookie: `${SESSION_COOKIE}=${pending.cookie}` },
      });
      expect(r.statusCode).toBe(401);
    });

    it('a station route is refused for the pending session too', async () => {
      const r = await ctx.app.inject({
        method: 'GET',
        url: `/api/v1/devices/${randomUUID()}/roster`,
        headers: { cookie: `${SESSION_COOKIE}=${pending.cookie}` },
      });
      expect([401, 403]).toContain(r.statusCode);
    });

    it('TOTP: a wrong code fails, the right code works once, the same code cannot be replayed', async () => {
      const bad = await ctx.app.inject({
        method: 'POST',
        url: '/api/v1/auth/mfa/verify',
        headers: { cookie: `${SESSION_COOKIE}=${pending.cookie}`, 'x-csrf-token': pending.csrf },
        payload: { code: '000000' === totpCode(hq.totpSecret!) ? '111111' : '000000' },
      });
      expect(bad.statusCode).toBe(422);
      await ctx.ownerDb.query(
        'UPDATE staff_user SET mfa_last_used_step = NULL WHERE user_id = $1',
        [hq.userId],
      );
      const code = totpCode(hq.totpSecret!);
      const ok = await ctx.app.inject({
        method: 'POST',
        url: '/api/v1/auth/mfa/verify',
        headers: { cookie: `${SESSION_COOKIE}=${pending.cookie}`, 'x-csrf-token': pending.csrf },
        payload: { code },
      });
      expect(ok.statusCode).toBe(200);
      // A second session that presents the same (still current) code is refused: replay guard.
      const again = await signInRaw(hq.login, hq.password, '10.5.0.2');
      const b = again.json<SignInResponse>();
      const replay = await ctx.app.inject({
        method: 'POST',
        url: '/api/v1/auth/mfa/verify',
        headers: {
          cookie: `${SESSION_COOKIE}=${sessionCookieFrom(again)!}`,
          'x-csrf-token': b.csrf_token,
        },
        payload: { code },
      });
      expect(replay.statusCode).toBe(422);
    });

    it('TOTP brute force: wrong codes count towards the account lockout', async () => {
      const user = await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'hq_admin', centerId: null }],
        mfa: true,
      });
      const r = await signInRaw(user.login, user.password, '10.6.0.1');
      const body = r.json<SignInResponse>();
      const headers = {
        cookie: `${SESSION_COOKIE}=${sessionCookieFrom(r)!}`,
        'x-csrf-token': body.csrf_token,
      };
      const statuses: number[] = [];
      for (let i = 0; i < 6; i++) {
        const c = String((Number(totpCode(user.totpSecret!)) + 500_000 + i) % 1_000_000).padStart(
          6,
          '0',
        );
        statuses.push(
          (
            await ctx.app.inject({
              method: 'POST',
              url: '/api/v1/auth/mfa/verify',
              headers,
              payload: { code: c },
              remoteAddress: `10.6.1.${i}`,
            })
          ).statusCode,
        );
      }
      // The 5th wrong code locks the account and ends the pending session.
      expect(statuses.slice(0, 5)).toEqual([422, 422, 422, 422, 429]);
      expect(statuses[5]).toBe(401);
      // Locked: a new sign-in with the right password is refused too.
      const again = await signInRaw(user.login, user.password, '10.6.2.1');
      expect(again.statusCode).toBe(429);
      expect(again.json<Problem>().code).toBe('account_locked');
    });

    it('a user whose role requires MFA but who has not enrolled must enrol before anything else', async () => {
      const user = await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'technical_admin', centerId: null }],
      });
      const r = await signInRaw(user.login, user.password, '10.7.0.1');
      const body = r.json<SignInResponse>();
      expect(body.status).toBe('mfa_enrolment_required');
      const res = await ctx.app.inject({
        method: 'GET',
        url: '/api/v1/ops/status',
        headers: { cookie: `${SESSION_COOKIE}=${sessionCookieFrom(r)!}` },
      });
      expect(res.statusCode).toBe(401);
      expect(res.json<Problem>().code).toBe('mfa_enrolment_required');
    });
  });

  it('a forced password change blocks every staff route until done (403 password_change_required)', async () => {
    const user = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'center_staff', centerId: center }],
      mustChangePassword: true,
    });
    const s = await signIn(ctx.app, ctx.ownerDb, user);
    const r = await s.request({ method: 'GET', url: `/api/v1/centers/${center}/today` });
    expect(r.statusCode).toBe(403);
    expect(r.json<Problem>().code).toBe('password_change_required');
  });

  describe('FR-076 password policy at the API (NIST SP 800-63B-4)', () => {
    let user: TestUser;
    beforeAll(async () => {
      user = await createUser(ctx.ownerDb, ctx.config, {
        login: `policy.${randomUUID().slice(0, 6)}`,
        roles: [{ role: 'center_staff', centerId: center }],
      });
    });

    const change = async (newPassword: string) => {
      const s = await signIn(ctx.app, ctx.ownerDb, user);
      return s.request({
        method: 'POST',
        url: '/api/v1/auth/password',
        payload: { current_password: user.password, new_password: newPassword },
      });
    };

    it.each([
      ['too short for a password-only account', 'Short pass 1', 'too_short'],
      ['a common password', 'passwordpassword', 'common'],
      ['repetitive', 'aaaaaaaaaaaaaaaaaa', 'repetitive'],
    ])('refuses %s with 422 and never echoes the password', async (_name, pw, code) => {
      const r = await change(pw);
      expect(r.statusCode).toBe(422);
      const body = r.json<{ errors?: Array<{ code?: string }> }>();
      expect(body.errors?.map((e) => e.code)).toContain(code);
      expect(r.body).not.toContain(pw);
    });

    it('refuses a password containing the login', async () => {
      const r = await change(`My ${user.login} secret words`);
      expect(r.statusCode).toBe(422);
      expect(r.json<{ errors?: Array<{ code?: string }> }>().errors?.map((e) => e.code)).toContain(
        'contains_login',
      );
    });

    it('refuses more than 128 characters (validation) and accepts a long passphrase with spaces', async () => {
      expect((await change('x'.repeat(129))).statusCode).toBeGreaterThanOrEqual(400);
      const ok = await change('Tea garden river monsoon 2026 ✓');
      expect(ok.statusCode).toBe(200);
      user.password = 'Tea garden river monsoon 2026 ✓';
    });
  });
});

describe('WP-H1 TC-SEC-015 SEC-017 API-011 rate limits per user, device and address', () => {
  const ctx = useTestApp({
    rateLimits: {
      userPerMinute: 5,
      devicePerMinute: 5,
      anonymousPerMinute: 5,
      signInPerMinute: 100,
    },
  });
  let center: string;

  beforeAll(async () => {
    center = (await createCenter(ctx.ownerDb)).centerId;
  });

  it('per user: the 6th request in a minute is 429 problem+json with Retry-After; another user is unaffected', async () => {
    const mk = async () =>
      signIn(
        ctx.app,
        ctx.ownerDb,
        await createUser(ctx.ownerDb, ctx.config, {
          roles: [{ role: 'center_staff', centerId: center }],
        }),
      );
    const a = await mk();
    const b = await mk();
    const codes: number[] = [];
    let last = null as Awaited<ReturnType<typeof a.request>> | null;
    for (let i = 0; i < 6; i++) {
      last = await a.request({ method: 'GET', url: `/api/v1/centers/${center}/today` });
      codes.push(last.statusCode);
    }
    expect(codes.slice(0, 5).every((c) => c === 200)).toBe(true);
    expect(codes[5]).toBe(429);
    expect(Number(last!.headers['retry-after'])).toBeGreaterThan(0);
    expect(last!.headers['content-type']).toMatch(/application\/problem\+json/);
    const other = await b.request({ method: 'GET', url: `/api/v1/centers/${center}/today` });
    expect(other.statusCode).toBe(200);
  });

  it('per device: a station is limited by its own credential, not by its address', async () => {
    const d1 = await createDevice(ctx.ownerDb, { centerId: center, label: 'Rate one' });
    const d2 = await createDevice(ctx.ownerDb, { centerId: center, label: 'Rate two' });
    const roster = (d: { deviceId: string; token: string | null }) =>
      ctx.app.inject({
        method: 'GET',
        url: `/api/v1/devices/${d.deviceId}/roster`,
        headers: { authorization: `Bearer ${d.token!}` },
        remoteAddress: '10.9.9.9',
      });
    const codes: number[] = [];
    for (let i = 0; i < 6; i++) codes.push((await roster(d1)).statusCode);
    expect(codes[5]).toBe(429);
    expect((await roster(d2)).statusCode).toBe(200);
  });

  it('per address: anonymous requests to public routes are limited by client address', async () => {
    const codes: number[] = [];
    for (let i = 0; i < 6; i++) {
      codes.push(
        (
          await ctx.app.inject({
            method: 'GET',
            url: '/api/v1/ops/version',
            remoteAddress: '10.8.8.8',
          })
        ).statusCode,
      );
    }
    expect(codes.slice(0, 5)).toEqual([200, 200, 200, 200, 200]);
    expect(codes[5]).toBe(429);
    const elsewhere = await ctx.app.inject({
      method: 'GET',
      url: '/api/v1/ops/version',
      remoteAddress: '10.8.8.9',
    });
    expect(elsewhere.statusCode).toBe(200);
  });
});
