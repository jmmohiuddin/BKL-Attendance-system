import type { FastifyInstance, InjectOptions, LightMyRequestResponse } from 'fastify';
import type { Me, SignInResponse } from '@bkl/contracts';
import type { Db } from '../db/pool.ts';
import { SESSION_COOKIE } from '../auth/session.ts';
import { totpCode } from '../../modules/access/totp.ts';
import type { TestUser } from './factories.ts';

/** Signed-in test client: cookie + CSRF header applied to every request. */
export interface TestSession {
  cookie: string;
  csrf: string;
  me: Me | null;
  request(opts: InjectOptions): Promise<LightMyRequestResponse>;
}

export function sessionCookieFrom(res: LightMyRequestResponse): string | null {
  const c = res.cookies.find((x) => x.name === SESSION_COOKIE);
  return c ? c.value : null;
}

function client(app: FastifyInstance, state: { cookie: string; csrf: string }) {
  return async (opts: InjectOptions) => {
    const res = await app.inject({
      ...opts,
      headers: {
        ...(opts.headers ?? {}),
        cookie: `${SESSION_COOKIE}=${state.cookie}`,
        ...(opts.method && opts.method !== 'GET' ? { 'x-csrf-token': state.csrf } : {}),
      },
    });
    const rotated = sessionCookieFrom(res);
    if (rotated) state.cookie = rotated;
    return res;
  };
}

/**
 * Sign in through the API, completing MFA verification or enrolment when required. For enrolled
 * users the TOTP replay guard is reset first with the owner connection so that one user can sign in
 * repeatedly within one 30-second step (test-only shortcut).
 */
export async function signIn(
  app: FastifyInstance,
  ownerDb: Db,
  user: Pick<TestUser, 'userId' | 'login' | 'password' | 'totpSecret'>,
  opts: { enrolMfa?: boolean } = {},
): Promise<TestSession & { status: SignInResponse['status']; enrolledSecret: string | null }> {
  const res = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/sign-in',
    payload: { login: user.login, password: user.password },
  });
  if (res.statusCode !== 200) throw new Error(`sign-in failed: ${res.statusCode} ${res.body}`);
  const body = res.json<SignInResponse>();
  const state = { cookie: sessionCookieFrom(res)!, csrf: body.csrf_token };
  const request = client(app, state);
  let me: Me | null = body.user ?? null;
  let enrolledSecret: string | null = null;

  if (body.status === 'mfa_required') {
    if (!user.totpSecret) throw new Error('MFA required but the test user has no TOTP secret');
    await ownerDb.query('UPDATE staff_user SET mfa_last_used_step = NULL WHERE user_id = $1', [
      user.userId,
    ]);
    const v = await request({
      method: 'POST',
      url: '/api/v1/auth/mfa/verify',
      payload: { code: totpCode(user.totpSecret) },
    });
    if (v.statusCode !== 200) throw new Error(`mfa verify failed: ${v.statusCode} ${v.body}`);
    me = v.json<{ user: Me }>().user;
  } else if (body.status === 'mfa_enrolment_required' && opts.enrolMfa !== false) {
    const e = await request({ method: 'POST', url: '/api/v1/auth/mfa/enrol', payload: {} });
    if (e.statusCode !== 200) throw new Error(`mfa enrol failed: ${e.statusCode} ${e.body}`);
    enrolledSecret = e.json<{ secret: string }>().secret;
    const c = await request({
      method: 'POST',
      url: '/api/v1/auth/mfa/enrol/confirm',
      payload: { code: totpCode(enrolledSecret) },
    });
    if (c.statusCode !== 200) throw new Error(`mfa confirm failed: ${c.statusCode} ${c.body}`);
    me = c.json<{ user: Me }>().user;
  }

  return {
    get cookie() {
      return state.cookie;
    },
    get csrf() {
      return state.csrf;
    },
    me,
    request,
    status: body.status,
    enrolledSecret,
  };
}
