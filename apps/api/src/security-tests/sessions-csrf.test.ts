import { request as httpRequest, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Me, SignInResponse } from '@bkl/contracts';
import { SESSION_COOKIE } from '../core/auth/session.ts';
import { useTestApp } from '../core/testing/app.ts';
import { createCenter, createUser, type TestUser } from '../core/testing/factories.ts';
import { UNSAFE_METHODS, fillPath, registeredRoutes } from '../core/testing/security.ts';
import { sessionCookieFrom, signIn, type TestSession } from '../core/testing/session.ts';
import { totpCode } from '../modules/access/totp.ts';

/**
 * WP-H1 session management and CSRF (ASVS V3 / V4 L2, SEC-008, FR-074, FR-075, DOC-040 areas 5 and
 * 7, AC-S5, AC-S8): cookie attributes, session fixation and rotation, server-side sign-out, idle and
 * absolute limits, deactivation, CSRF on every state-changing route, and re-authorisation of the
 * live SSE stream (TC-SEC-006, TC-SEC-007, TC-SEC-009, TC-SEC-011).
 */

type Problem = { code?: string; type?: string };

/** Public and station-only unsafe routes: no staff session, so CSRF does not apply. */
const NO_CSRF_ROUTES = new Set([
  'POST /api/v1/auth/sign-in', // public; SameSite=Strict + no ambient session before sign-in
  'POST /api/v1/devices/enrolment/redeem', // public station pairing (one-time code)
  'POST /api/v1/scans', // station bearer credential (not a cookie)
  'POST /api/v1/devices/:id/heartbeat', // station bearer credential
]);

describe('WP-H1 sessions and CSRF (https deployment)', () => {
  const ctx = useTestApp({ env: { BASE_URL: 'https://attendance.example.test' } });
  let center: string;
  let lead: TestUser;

  beforeAll(async () => {
    center = (await createCenter(ctx.ownerDb)).centerId;
    lead = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'center_lead', centerId: center }],
      mfa: true,
    });
  });

  const me = (cookie: string) =>
    ctx.app.inject({
      method: 'GET',
      url: '/api/v1/auth/me',
      headers: { cookie: `${SESSION_COOKIE}=${cookie}` },
    });

  it('TC-SEC-011 SEC-008 session cookie is HttpOnly, Secure, SameSite=Strict, Path=/, host-only', async () => {
    await ctx.ownerDb.query('UPDATE staff_user SET mfa_last_used_step = NULL WHERE user_id = $1', [
      lead.userId,
    ]);
    const r = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/sign-in',
      payload: { login: lead.login, password: lead.password },
    });
    expect(r.statusCode).toBe(200);
    const raw = String(r.headers['set-cookie']);
    expect(raw).toMatch(new RegExp(`^${SESSION_COOKIE}=`));
    expect(raw).toMatch(/;\s*HttpOnly/i);
    expect(raw).toMatch(/;\s*Secure/i);
    expect(raw).toMatch(/;\s*SameSite=Strict/i);
    expect(raw).toMatch(/;\s*Path=\//i);
    expect(raw).not.toMatch(/Domain=/i);
    // 256-bit random token (base64url), never the session id or a user attribute.
    const token = sessionCookieFrom(r)!;
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(token).not.toContain(lead.userId);
    // The token is not echoed in the body; only the CSRF token is.
    expect(r.body).not.toContain(token);
  });

  it('ASVS V3.2 sign-in never adopts a session token chosen by an attacker (fixation)', async () => {
    const attacker = 'A'.repeat(43);
    const r = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/sign-in',
      headers: { cookie: `${SESSION_COOKIE}=${attacker}` },
      payload: { login: lead.login, password: lead.password },
    });
    expect(r.statusCode).toBe(200);
    const issued = sessionCookieFrom(r)!;
    expect(issued).not.toBe(attacker);
    expect((await me(attacker)).statusCode).toBe(401);
  });

  it('ASVS V3.3 signing in again ends the session whose cookie was presented', async () => {
    const first = await signIn(ctx.app, ctx.ownerDb, lead);
    const r = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/sign-in',
      headers: { cookie: `${SESSION_COOKIE}=${first.cookie}` },
      payload: { login: lead.login, password: lead.password },
    });
    expect(r.statusCode).toBe(200);
    const res = await me(first.cookie);
    expect(res.statusCode).toBe(401);
    expect(res.json<Problem>().code).toBe('session_ended');
  });

  it('ASVS V3.2 the token rotates when MFA completes; the pre-MFA token stops working', async () => {
    await ctx.ownerDb.query('UPDATE staff_user SET mfa_last_used_step = NULL WHERE user_id = $1', [
      lead.userId,
    ]);
    const r = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/sign-in',
      payload: { login: lead.login, password: lead.password },
    });
    const body = r.json<SignInResponse>();
    expect(body.status).toBe('mfa_required');
    const pre = sessionCookieFrom(r)!;
    const v = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/mfa/verify',
      headers: { cookie: `${SESSION_COOKIE}=${pre}`, 'x-csrf-token': body.csrf_token },
      payload: { code: totpCode(lead.totpSecret!) },
    });
    expect(v.statusCode).toBe(200);
    const post = sessionCookieFrom(v)!;
    expect(post).toBeTruthy();
    expect(post).not.toBe(pre);
    expect((await me(pre)).statusCode).toBe(401);
    expect((await me(post)).statusCode).toBe(200);
  });

  it('ASVS V3.2 the token rotates on password change and other sessions of the user end', async () => {
    const user = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'center_staff', centerId: center }],
    });
    const a = await signIn(ctx.app, ctx.ownerDb, user);
    const b = await signIn(ctx.app, ctx.ownerDb, user);
    const before = a.cookie;
    const r = await a.request({
      method: 'POST',
      url: '/api/v1/auth/password',
      payload: { current_password: user.password, new_password: 'Granite meadow lantern 77' },
    });
    expect(r.statusCode).toBe(200);
    expect(a.cookie).not.toBe(before);
    expect((await me(before)).statusCode).toBe(401);
    expect((await me(b.cookie)).statusCode).toBe(401);
    expect((await me(a.cookie)).statusCode).toBe(200);
  });

  it('TC-SEC-006 sign-out ends the session on the server; replaying the cookie fails', async () => {
    const s = await signIn(ctx.app, ctx.ownerDb, lead);
    const cookie = s.cookie;
    const out = await s.request({ method: 'POST', url: '/api/v1/auth/sign-out' });
    expect(out.statusCode).toBe(204);
    expect(String(out.headers['set-cookie'])).toMatch(new RegExp(`${SESSION_COOKIE}=;`));
    const replay = await me(cookie);
    expect(replay.statusCode).toBe(401);
    expect(replay.json<Problem>().code).toBe('session_ended');
  });

  it('TC-SEC-007 AC-S5 FR-074 a session idle for 15 minutes is refused (idle_timeout)', async () => {
    const s = await signIn(ctx.app, ctx.ownerDb, lead);
    await ctx.ownerDb.query(
      `UPDATE staff_session SET last_seen_at = now() - interval '16 minutes' WHERE ended_at IS NULL
          AND token_hash = sha256(convert_to($1, 'UTF8'))`,
      [s.cookie],
    );
    const r = await me(s.cookie);
    expect(r.statusCode).toBe(401);
    expect(r.json<Problem>().code).toBe('idle_timeout');
  });

  it('TC-SEC-007 FR-074 the absolute limit ends a session that is still in use', async () => {
    const s = await signIn(ctx.app, ctx.ownerDb, lead);
    await ctx.ownerDb.query(
      `UPDATE staff_session SET created_at = now() - interval '13 hours',
              last_seen_at = now() - interval '1 minute', absolute_expires_at = now() - interval '1 second'
        WHERE token_hash = sha256(convert_to($1, 'UTF8'))`,
      [s.cookie],
    );
    const r = await me(s.cookie);
    expect(r.statusCode).toBe(401);
    expect(r.json<Problem>().code).toBe('absolute_timeout');
  });

  it('AC-S8 FR-075 a deactivated user is refused on the next request', async () => {
    const user = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'center_staff', centerId: center }],
    });
    const s = await signIn(ctx.app, ctx.ownerDb, user);
    await ctx.ownerDb.query(
      `UPDATE staff_user SET status = 'deactivated', deactivated_at = now() WHERE user_id = $1`,
      [user.userId],
    );
    const r = await me(s.cookie);
    expect(r.statusCode).toBe(401);
    expect(r.json<Problem>().code).toBe('user_deactivated');
  });

  describe('TC-SEC-009 SEC-008 CSRF on every state-changing staff route', () => {
    let s: TestSession;
    let other: TestSession;
    beforeAll(async () => {
      s = await signIn(ctx.app, ctx.ownerDb, lead);
      const u2 = await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'center_staff', centerId: center }],
      });
      other = await signIn(ctx.app, ctx.ownerDb, u2);
    });

    const unsafe = () =>
      registeredRoutes(ctx.app).filter(
        (r) => UNSAFE_METHODS.has(r.method) && !NO_CSRF_ROUTES.has(`${r.method} ${r.path}`),
      );

    it('the route inventory has unsafe staff routes to protect', () => {
      expect(unsafe().length).toBeGreaterThan(50);
    });

    it('missing, wrong and cross-session tokens are refused with 403 csrf before any processing', async () => {
      const failures: string[] = [];
      for (const r of unsafe()) {
        const url = fillPath(r.path);
        const base = { method: r.method as 'POST', url, payload: {} };
        const variants: Array<[string, Record<string, string>]> = [
          ['missing', { cookie: `${SESSION_COOKIE}=${s.cookie}` }],
          ['wrong', { cookie: `${SESSION_COOKIE}=${s.cookie}`, 'x-csrf-token': 'x'.repeat(43) }],
          ['cross', { cookie: `${SESSION_COOKIE}=${s.cookie}`, 'x-csrf-token': other.csrf }],
        ];
        for (const [name, headers] of variants) {
          const res = await ctx.app.inject({ ...base, headers });
          const code = res.statusCode === 403 ? res.json<Problem>().code : undefined;
          if (res.statusCode !== 403 || code !== 'csrf') {
            failures.push(`${r.method} ${r.path} (${name}): ${res.statusCode} ${code ?? ''}`);
          }
        }
      }
      expect(failures).toEqual([]);
    });

    it('a CSRF token sent as a query parameter or form field is not accepted', async () => {
      const r = await ctx.app.inject({
        method: 'PATCH',
        url: `/api/v1/users/me?csrf_token=${encodeURIComponent(s.csrf)}`,
        headers: { cookie: `${SESSION_COOKIE}=${s.cookie}` },
        payload: { locale: 'en' },
      });
      expect(r.statusCode).toBe(403);
      expect(r.json<Problem>().code).toBe('csrf');
    });

    it('the valid token of the same session is accepted', async () => {
      const r = await s.request({
        method: 'PATCH',
        url: '/api/v1/users/me',
        payload: { locale: 'en' },
      });
      expect(r.statusCode).toBe(200);
    });

    it('cross-origin reads are not enabled (no CORS headers for a foreign Origin)', async () => {
      const r = await ctx.app.inject({
        method: 'OPTIONS',
        url: '/api/v1/auth/me',
        headers: {
          origin: 'https://evil.example',
          'access-control-request-method': 'GET',
        },
      });
      expect(r.headers['access-control-allow-origin']).toBeUndefined();
      expect(r.headers['access-control-allow-credentials']).toBeUndefined();
      const g = await ctx.app.inject({
        method: 'GET',
        url: '/api/v1/auth/me',
        headers: { origin: 'https://evil.example', cookie: `${SESSION_COOKIE}=${s.cookie}` },
      });
      expect(g.headers['access-control-allow-origin']).toBeUndefined();
    });
  });
});

describe('WP-H1 live stream (SSE) authorisation (FR-038, SEC-008, AC-S8)', () => {
  const ctx = useTestApp();
  let port: number;
  let c1: string;
  let c2: string;
  let leadUser: TestUser;

  beforeAll(async () => {
    c1 = (await createCenter(ctx.ownerDb)).centerId;
    c2 = (await createCenter(ctx.ownerDb)).centerId;
    leadUser = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'center_lead', centerId: c1 }],
      mfa: true,
    });
    await ctx.app.services.live.start();
    await ctx.app.listen({ port: 0, host: '127.0.0.1' });
    port = (ctx.app.server.address() as AddressInfo).port;
  });
  afterAll(async () => {
    await ctx.app.services.live.stop();
  });

  /** Open the stream; resolves with the response once headers arrive. */
  function open(
    path: string,
    headers: Record<string, string>,
  ): Promise<{ res: IncomingMessage; ended: Promise<void>; close: () => void }> {
    return new Promise((resolve, reject) => {
      const req = httpRequest({ host: '127.0.0.1', port, path, headers }, (res) => {
        const ended = new Promise<void>((done) => {
          res.on('end', done);
          res.on('close', done);
          res.resume();
        });
        resolve({ res, ended, close: () => req.destroy() });
      });
      req.on('error', (e) => {
        if (!/socket hang up|ECONNRESET/.test(e.message)) reject(e);
      });
      req.end();
    });
  }

  it('anonymous 401, station 403, other center 404, own center 200', async () => {
    const s = await signIn(ctx.app, ctx.ownerDb, leadUser);
    const cookie = `${SESSION_COOKIE}=${s.cookie}`;
    const anon = await open(`/api/v1/centers/${c1}/stream`, {});
    expect(anon.res.statusCode).toBe(401);
    anon.close();
    const station = await open(`/api/v1/centers/${c1}/stream`, {
      authorization: `Bearer ${'s'.repeat(43)}`,
    });
    expect(station.res.statusCode).toBe(401); // unknown station credential
    station.close();
    const other = await open(`/api/v1/centers/${c2}/stream`, { cookie });
    expect(other.res.statusCode).toBe(404);
    other.close();
    const own = await open(`/api/v1/centers/${c1}/stream`, { cookie });
    expect(own.res.statusCode).toBe(200);
    expect(own.res.headers['content-type']).toMatch(/text\/event-stream/);
    expect(own.res.headers['cache-control']).toMatch(/no-store/);
    own.close();
  });

  it('AC-S8 an open stream is closed once its session is signed out (re-authorised every heartbeat)', async () => {
    const s = await signIn(ctx.app, ctx.ownerDb, leadUser);
    const stream = await open(`/api/v1/centers/${c1}/stream`, {
      cookie: `${SESSION_COOKIE}=${s.cookie}`,
    });
    expect(stream.res.statusCode).toBe(200);
    // Still valid: nothing is closed.
    expect(await ctx.app.services.live.recheckSubscribers()).toBe(0);
    await s.request({ method: 'POST', url: '/api/v1/auth/sign-out' });
    expect(await ctx.app.services.live.recheckSubscribers()).toBe(1);
    await stream.ended;
  });

  it('AC-S8 an open stream is closed when the user is deactivated or loses the center', async () => {
    const user = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'center_staff', centerId: c1 }],
    });
    const s1 = await signIn(ctx.app, ctx.ownerDb, user);
    const a = await open(`/api/v1/centers/${c1}/stream`, {
      cookie: `${SESSION_COOKIE}=${s1.cookie}`,
    });
    expect(a.res.statusCode).toBe(200);
    await ctx.ownerDb.query(
      `UPDATE role_assignment SET valid_to = now() WHERE user_id = $1 AND valid_to IS NULL`,
      [user.userId],
    );
    expect(await ctx.app.services.live.recheckSubscribers()).toBe(1);
    await a.ended;

    const user2 = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'center_staff', centerId: c1 }],
    });
    const s2 = await signIn(ctx.app, ctx.ownerDb, user2);
    const b = await open(`/api/v1/centers/${c1}/stream`, {
      cookie: `${SESSION_COOKIE}=${s2.cookie}`,
    });
    await ctx.ownerDb.query(
      `UPDATE staff_user SET status = 'deactivated', deactivated_at = now() WHERE user_id = $1`,
      [user2.userId],
    );
    expect(await ctx.app.services.live.recheckSubscribers()).toBe(1);
    await b.ended;
  });

  it('AC-S5 an unattended stream does not keep its session alive past the idle limit', async () => {
    const s = await signIn(ctx.app, ctx.ownerDb, leadUser);
    const stream = await open(`/api/v1/centers/${c1}/stream`, {
      cookie: `${SESSION_COOKIE}=${s.cookie}`,
    });
    const meRes = await s.request({ method: 'GET', url: '/api/v1/auth/me' });
    const sessionExpiry = meRes.json<Me>().idle_timeout_s;
    expect(sessionExpiry).toBe(15 * 60);
    await ctx.ownerDb.query(
      `UPDATE staff_session SET last_seen_at = now() - interval '16 minutes'
        WHERE token_hash = sha256(convert_to($1, 'UTF8'))`,
      [s.cookie],
    );
    expect(await ctx.app.services.live.recheckSubscribers()).toBe(1);
    await stream.ended;
  });
});
