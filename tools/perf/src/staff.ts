import {
  TOTP_STEP_SECONDS,
  totpCode,
  totpStep,
} from '../../../apps/api/src/modules/access/totp.ts';

/**
 * Staff sessions for the harness through the real auth flow (password + TOTP MFA, session cookie,
 * CSRF header on unsafe methods; INTEGRATION_CONTRACTS §3). Sign-in is rate limited per address
 * (20/min), so a 429 waits for Retry-After and tries again. TOTP codes are never reused within a step
 * by the same account (the API refuses replays).
 */

const usedStep = new Map<string, number>();

async function freshTotp(login: string, secret: string): Promise<string> {
  for (;;) {
    const step = totpStep();
    if ((usedStep.get(login) ?? -1) < step) {
      usedStep.set(login, step);
      return totpCode(secret);
    }
    await sleep((step + 1) * TOTP_STEP_SECONDS * 1000 - Date.now() + 50);
  }
}

export function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, Math.max(0, ms)));
}

export interface StaffClient {
  login: string;
  cookie: string;
  csrf: string;
  get(path: string): Promise<{ status: number; body: unknown; ms: number }>;
  post(path: string, body: unknown): Promise<{ status: number; body: unknown; ms: number }>;
}

function cookieOf(res: Response): string | null {
  const all = res.headers.getSetCookie();
  for (const c of all) {
    const m = /^(bkl_sid=[^;]*)/.exec(c);
    if (m) return m[1]!;
  }
  return null;
}

async function call(
  base: string,
  method: string,
  path: string,
  cookie: string,
  csrf: string,
  body?: unknown,
): Promise<{ status: number; body: unknown; ms: number; res: Response }> {
  const t0 = performance.now();
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      ...(cookie ? { cookie } : {}),
      ...(method !== 'GET' ? { 'x-csrf-token': csrf, 'content-type': 'application/json' } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  const ms = performance.now() - t0;
  let parsed: unknown = text;
  try {
    parsed = JSON.parse(text);
  } catch {
    // non-JSON body
  }
  return { status: res.status, body: parsed, ms, res };
}

export async function signIn(
  base: string,
  account: { login: string; password: string; totpSecret: string },
): Promise<StaffClient> {
  for (let attempt = 0; ; attempt++) {
    const r = await call(base, 'POST', '/api/v1/auth/sign-in', '', '', {
      login: account.login,
      password: account.password,
    });
    if (r.status === 429 && attempt < 10) {
      const wait = Number(r.res.headers.get('retry-after') ?? '5');
      await sleep(wait * 1000 + 200);
      continue;
    }
    if (r.status !== 200) throw new Error(`sign-in failed: HTTP ${r.status}`);
    let cookie = cookieOf(r.res) ?? '';
    const first = r.body as { status: string; csrf_token: string };
    let csrf = first.csrf_token;
    if (first.status === 'mfa_required') {
      let v = await call(base, 'POST', '/api/v1/auth/mfa/verify', cookie, csrf, {
        code: await freshTotp(account.login, account.totpSecret),
      });
      if (v.status === 422) {
        // The code's time step was already used by an earlier process (replay protection): the next
        // step gives a fresh code.
        usedStep.set(account.login, totpStep());
        v = await call(base, 'POST', '/api/v1/auth/mfa/verify', cookie, csrf, {
          code: await freshTotp(account.login, account.totpSecret),
        });
      }
      if (v.status !== 200) throw new Error(`MFA failed: HTTP ${v.status}`);
      cookie = cookieOf(v.res) ?? cookie;
      const me = await call(base, 'GET', '/api/v1/auth/me', cookie, csrf);
      csrf = (me.body as { csrf_token?: string }).csrf_token ?? csrf;
    } else if (first.status !== 'ok') {
      throw new Error(`unexpected sign-in state ${first.status}`);
    }
    const client: StaffClient = {
      login: account.login,
      cookie,
      csrf,
      get: async (path) => {
        const x = await call(base, 'GET', path, client.cookie, client.csrf);
        return { status: x.status, body: x.body, ms: x.ms };
      },
      post: async (path, body) => {
        const x = await call(base, 'POST', path, client.cookie, client.csrf, body);
        return { status: x.status, body: x.body, ms: x.ms };
      },
    };
    return client;
  }
}
