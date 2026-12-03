import type { APIRequestContext } from '@playwright/test';
import {
  postScans,
  type ScanCallResult,
  SequenceSource,
  uuidV7,
} from '../../tools/testdata/src/api-load.ts';
import { apiUrl } from './env.ts';
import { seededRun, staffAccount, type StaffRole } from './seed.ts';
import { freshTotp } from './totp.ts';

/**
 * API seeding helpers for journeys: staff sign-in through the real auth flow (password + TOTP,
 * session cookie + CSRF token) and station scans through the real station contract (API-001).
 */

export interface StaffSession {
  login: string;
  csrf: string;
  /** Mutating call with the session cookie and CSRF header (SEC: CSRF on unsafe methods). */
  post(path: string, data: unknown): Promise<{ status: number; body: unknown }>;
  get(path: string): Promise<{ status: number; body: unknown }>;
}

async function json(res: { status(): number; text(): Promise<string> }) {
  const text = await res.text();
  let body: unknown = text;
  try {
    body = JSON.parse(text);
  } catch {
    // non-JSON body
  }
  return { status: res.status(), body };
}

/** Sign a synthetic staff member in on `request` (cookies stay on that context). */
export async function signInApi(
  request: APIRequestContext,
  role: StaffRole,
  centerCode?: string,
): Promise<StaffSession> {
  const account = await staffAccount(role, centerCode);
  const base = apiUrl();
  const signIn = await request.post(`${base}/api/v1/auth/sign-in`, {
    data: { login: account.login, password: account.password },
  });
  if (signIn.status() !== 200)
    throw new Error(`sign-in failed for ${role}: HTTP ${signIn.status()}`);
  const first = (await signIn.json()) as { status: string; csrf_token: string };
  let csrf = first.csrf_token;
  if (first.status === 'mfa_required') {
    const verify = await request.post(`${base}/api/v1/auth/mfa/verify`, {
      headers: { 'x-csrf-token': csrf },
      data: { code: await freshTotp(account.login, account.totpSecret) },
    });
    if (verify.status() !== 200) throw new Error(`MFA failed for ${role}: HTTP ${verify.status()}`);
    const me = await request.get(`${base}/api/v1/auth/me`);
    csrf = ((await me.json()) as { csrf_token?: string }).csrf_token ?? csrf;
  } else if (first.status !== 'ok') {
    throw new Error(`unexpected sign-in state for ${role}: ${first.status}`);
  }
  return {
    login: account.login,
    csrf,
    post: async (path, data) =>
      json(await request.post(`${base}${path}`, { headers: { 'x-csrf-token': csrf }, data })),
    get: async (path) => json(await request.get(`${base}${path}`)),
  };
}

const sequences = new SequenceSource();

/** One scan from a seeded station of a synthetic center (index 0 = first center). */
export async function stationScan(
  value: string,
  opts: { center?: number; occurredAt?: Date } = {},
): Promise<ScanCallResult> {
  const run = await seededRun();
  const center = run.centers[opts.center ?? 0];
  const device = center?.devices[0];
  if (!center || !device) throw new Error('seeded center/device not found');
  const at = opts.occurredAt ?? new Date();
  const eventId = uuidV7(at.getTime());
  return postScans(
    (url, init) => fetch(url, init),
    apiUrl(),
    device.token,
    {
      event_id: eventId,
      station_id: device.deviceId,
      occurred_at: at.toISOString(),
      sequence: sequences.take(device.deviceId),
      value,
    },
    eventId,
  );
}
