import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { test as base, expect, type APIRequestContext, type Page } from '@playwright/test';
import { bn } from '../../../packages/contracts/src/i18n/bn.ts';
import { en } from '../../../packages/contracts/src/i18n/en.ts';
import {
  TOTP_STEP_SECONDS,
  totpCode,
  totpStep,
} from '../../../apps/api/src/modules/access/totp.ts';
import type { RunSecrets } from '../../../tools/testdata/src/generate.ts';
import { postScans, uuidV7 } from '../../../tools/testdata/src/api-load.ts';
import { JRN_RESERVED_FILE, JRN_SECRETS_FILE, JRN_TOTP_DIR, jrnApiUrl } from './env.ts';

/**
 * Shared helpers of the journey suite (WP-G2). Everything goes through the real system:
 *   - staff sign in with password + TOTP (UI or API session with cookie + CSRF),
 *   - stations are enrolled with a real pairing code and scan through the real station contract,
 *   - the kiosk is driven like a keyboard-wedge scanner (characters + Enter).
 * Only synthetic data (SEC-042). Secret values are read from the run's private file and never logged.
 */

export type StaffRole =
  'hq_admin' | 'hq_viewer' | 'auditor' | 'technical_admin' | 'center_lead' | 'center_staff';

let cached: RunSecrets | null = null;
export async function runSecrets(): Promise<RunSecrets> {
  cached ??= JSON.parse(await readFile(JRN_SECRETS_FILE, 'utf8')) as RunSecrets;
  return cached;
}

export interface Account {
  login: string;
  password: string;
  totpSecret: string;
  role: string;
  centerCode: string | null;
}

export async function account(role: StaffRole, centerCode?: string): Promise<Account> {
  const run = await runSecrets();
  const s = run.staff.find(
    (x) =>
      x.role === role &&
      !x.login.endsWith('-x') &&
      (centerCode === undefined || x.centerCode === centerCode),
  );
  if (!s) throw new Error(`no synthetic ${role} account${centerCode ? ` at ${centerCode}` : ''}`);
  return { ...s, password: run.password };
}

/**
 * A TOTP code from a time step no worker has used for this account yet (the API refuses a replayed
 * step). Claims are directories (mkdir is atomic), so two workers never submit the same step.
 */
export async function freshTotp(login: string, secretBase32: string): Promise<string> {
  await mkdir(JRN_TOTP_DIR, { recursive: true });
  for (;;) {
    const step = totpStep();
    try {
      await mkdir(join(JRN_TOTP_DIR, `${login}-${step}`));
      return totpCode(secretBase32);
    } catch {
      const msToNext = (step + 1) * TOTP_STEP_SECONDS * 1000 - Date.now() + 100;
      await new Promise((r) => setTimeout(r, Math.max(msToNext, 100)));
    }
  }
}

// --- Staff API session ----------------------------------------------------------------------------

export interface ApiResult<T = unknown> {
  status: number;
  body: T;
}

export interface StaffApi {
  login: string;
  get<T = Record<string, unknown>>(path: string): Promise<ApiResult<T>>;
  post<T = Record<string, unknown>>(path: string, data: unknown): Promise<ApiResult<T>>;
  patch<T = Record<string, unknown>>(path: string, data: unknown): Promise<ApiResult<T>>;
  raw(path: string): Promise<{ status: number; headers: Record<string, string>; body: Buffer }>;
}

async function asJson<T>(res: {
  status(): number;
  text(): Promise<string>;
}): Promise<ApiResult<T>> {
  const text = await res.text();
  let body: unknown = text;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    // non-JSON body
  }
  return { status: res.status(), body: body as T };
}

/** Sign a synthetic staff member in on `request` (cookies stay on that request context). */
export async function signInApi(
  request: APIRequestContext,
  role: StaffRole,
  centerCode?: string,
): Promise<StaffApi> {
  const acc = await account(role, centerCode);
  const api = jrnApiUrl();
  const signIn = await request.post(`${api}/api/v1/auth/sign-in`, {
    data: { login: acc.login, password: acc.password },
  });
  if (signIn.status() !== 200) throw new Error(`sign-in failed for ${role}: ${signIn.status()}`);
  const first = (await signIn.json()) as { status: string; csrf_token: string };
  let csrf = first.csrf_token;
  if (first.status === 'mfa_required') {
    const verify = await request.post(`${api}/api/v1/auth/mfa/verify`, {
      headers: { 'x-csrf-token': csrf },
      data: { code: await freshTotp(acc.login, acc.totpSecret) },
    });
    if (verify.status() !== 200) throw new Error(`MFA failed for ${role}: ${verify.status()}`);
    const me = await request.get(`${api}/api/v1/auth/me`);
    csrf = ((await me.json()) as { csrf_token?: string }).csrf_token ?? csrf;
  } else if (first.status !== 'ok') {
    throw new Error(`unexpected sign-in state for ${role}: ${first.status}`);
  }
  const headers = { 'x-csrf-token': csrf };
  return {
    login: acc.login,
    get: async (path) => asJson(await request.get(`${api}${path}`)),
    post: async (path, data) => asJson(await request.post(`${api}${path}`, { headers, data })),
    patch: async (path, data) => asJson(await request.patch(`${api}${path}`, { headers, data })),
    raw: async (path) => {
      const res = await request.get(`${api}${path}`);
      return { status: res.status(), headers: res.headers(), body: await res.body() };
    },
  };
}

/**
 * First sign-in of a newly created account through the real flow (FR-073, FR-076): password,
 * MFA enrolment when the role requires it, and the password change when the server requires it.
 * Returns the signed-in session.
 */
export async function firstSignInApi(
  request: APIRequestContext,
  login: string,
  initialPassword: string,
  newPassword: string,
): Promise<StaffApi & { mfaEnrolled: boolean; passwordChanged: boolean }> {
  const api = jrnApiUrl();
  const signIn = await request.post(`${api}/api/v1/auth/sign-in`, {
    data: { login, password: initialPassword },
  });
  expect(signIn.status(), 'first sign-in accepted').toBe(200);
  const first = (await signIn.json()) as { status: string; csrf_token: string };
  let csrf = first.csrf_token;
  let mfaEnrolled = false;
  // MFA is mandatory for some roles only (SEC-014): enrol when the server asks for it.
  if (first.status === 'mfa_enrolment_required') {
    const enrol = await request.post(`${api}/api/v1/auth/mfa/enrol`, {
      headers: { 'x-csrf-token': csrf },
      data: {},
    });
    expect(enrol.status(), 'MFA enrolment started').toBe(200);
    const secret = ((await enrol.json()) as { secret: string }).secret;
    const confirm = await request.post(`${api}/api/v1/auth/mfa/enrol/confirm`, {
      headers: { 'x-csrf-token': csrf },
      data: { code: await freshTotp(login, secret) },
    });
    expect(confirm.status(), 'MFA enrolment confirmed').toBe(200);
    csrf = ((await confirm.json()) as { user?: { csrf_token?: string } }).user?.csrf_token ?? csrf;
    mfaEnrolled = true;
  } else {
    expect(first.status).toBe('ok');
  }
  const me = (await (await request.get(`${api}/api/v1/auth/me`)).json()) as {
    must_change_password?: boolean;
    csrf_token?: string;
  };
  csrf = me.csrf_token ?? csrf;
  let passwordChanged = false;
  if (me.must_change_password) {
    const changed = await request.post(`${api}/api/v1/auth/password`, {
      headers: { 'x-csrf-token': csrf },
      data: { current_password: initialPassword, new_password: newPassword },
    });
    expect(changed.status(), 'password changed').toBe(200);
    csrf = ((await changed.json()) as { user: { csrf_token: string } }).user.csrf_token;
    passwordChanged = true;
  }
  const headers = { 'x-csrf-token': csrf };
  return {
    login,
    mfaEnrolled,
    passwordChanged,
    get: async (path) => asJson(await request.get(`${api}${path}`)),
    post: async (path, data) => asJson(await request.post(`${api}${path}`, { headers, data })),
    patch: async (path, data) => asJson(await request.patch(`${api}${path}`, { headers, data })),
    raw: async (path) => {
      const res = await request.get(`${api}${path}`);
      return { status: res.status(), headers: res.headers(), body: await res.body() };
    },
  };
}

// --- Staff UI -------------------------------------------------------------------------------------

/** UI sign-in through /staff/sign-in with password and TOTP (SEC MFA). */
export async function signInUi(page: Page, role: StaffRole, centerCode?: string): Promise<Account> {
  const acc = await account(role, centerCode);
  await page.goto('/staff/sign-in');
  const english = page.getByRole('button', { name: 'English', exact: true });
  // An explicit choice at sign-in is saved to the profile (FR-106); a browser default is not.
  await english.click();
  await expect(english).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('textbox', { name: /Username/ }).fill(acc.login);
  await page.getByLabel(/^Password/).fill(acc.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  const code = page.getByRole('textbox', { name: /6-digit code/ });
  await code.waitFor();
  await code.fill(await freshTotp(acc.login, acc.totpSecret));
  await page.getByRole('button', { name: 'Verify' }).click();
  await expect(page).not.toHaveURL(/\/staff\/sign-in/);
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible();
  return acc;
}

// --- Stations -------------------------------------------------------------------------------------

/** Center of the seeded run by index (0 = first synthetic center). */
export async function center(index: number): Promise<RunSecrets['centers'][number]> {
  const c = (await runSecrets()).centers[index];
  if (!c) throw new Error(`no synthetic center #${index}`);
  return c;
}

/**
 * Children reserved for each journey, so journeys running in parallel never scan the same child.
 * Indexes into the center's scannable codes (80 per center, minus a few inactive children and the
 * owners of the seeded revoked codes, which the unknown-code journey scans).
 */
const CODE_SLICES = {
  station_day: [0, 0, 6],
  rush_hour: [0, 6, 21],
  unknown: [0, 21, 23],
  close_day: [0, 23, 27],
  correction: [0, 27, 30],
  reports: [0, 30, 33],
  isolation_a: [0, 33, 34],
  two_codes: [0, 34, 35],
  staff_departure: [0, 35, 36],
  offline: [1, 0, 8],
  restart: [1, 8, 20],
  turnover: [1, 20, 21],
  scripted_day: [1, 21, 61],
  // e2e/review/station-display.review.ts (own database; listed here so slices never overlap).
  display_review: [1, 61, 66],
} as const satisfies Record<string, readonly [number, number, number]>;
export type Journey = keyof typeof CODE_SLICES;

export async function codesFor(journey: Journey): Promise<{
  center: RunSecrets['centers'][number];
  codes: RunSecrets['centers'][number]['codes'];
}> {
  const [ci, from, to] = CODE_SLICES[journey];
  const c = await center(ci);
  const reserved = new Set(JSON.parse(await readFile(JRN_RESERVED_FILE, 'utf8')) as string[]);
  const codes = c.codes.filter((k) => !reserved.has(k.studentId)).slice(from, to);
  if (codes.length !== to - from) throw new Error(`not enough synthetic codes for ${journey}`);
  return { center: c, codes };
}

/** HQ creates a pairing code for a new station of `centerId` (FR-001; API-003). */
export async function pairingCode(hq: StaffApi, centerId: string, label: string): Promise<string> {
  // Station names are unique per center: a run suffix keeps re-runs on one database apart.
  const r = await hq.post<{ pairing_code: string }>('/api/v1/devices/enrolment', {
    center_id: centerId,
    label: `${label} ${Date.now().toString(36).slice(-5)}`,
  });
  expect(r.status, 'pairing code issued').toBe(201);
  return r.body.pairing_code;
}

/**
 * A station enrolled through the API only (no browser): used to inject scans with chosen capture
 * times through the real station contract (API-001). Each journey gets its own station so per-device
 * sequence numbers never collide between workers.
 */
export interface ApiStation {
  deviceId: string;
  scan(value: string, at?: Date): Promise<string[]>;
}

export async function apiStation(
  hq: StaffApi,
  centerId: string,
  label: string,
): Promise<ApiStation> {
  const code = await pairingCode(hq, centerId, label);
  const res = await fetch(`${jrnApiUrl()}/api/v1/devices/enrolment/redeem`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ pairing_code: code, app_version: '0.1.0', user_agent: 'bkl-e2e' }),
  });
  expect(res.status, 'pairing code redeemed').toBe(200);
  const dev = (await res.json()) as { device_id: string; credential: string };
  let sequence = 1;
  return {
    deviceId: dev.device_id,
    scan: async (value, at = new Date()) => {
      const eventId = uuidV7(at.getTime());
      const r = await postScans(
        (url, init) => fetch(url, init),
        jrnApiUrl(),
        dev.credential,
        {
          event_id: eventId,
          station_id: dev.device_id,
          occurred_at: at.toISOString(),
          sequence: sequence++,
          value,
          // A scan captured earlier is sent as a queued offline scan (late sync, FR-099).
          ...(Date.now() - at.getTime() > 5_000 ? { offline: true } : {}),
        },
        eventId,
      );
      expect(r.status, `scan accepted (${r.error ?? 'ok'})`).toBe(200);
      return r.outcomes;
    },
  };
}

export const STATION_PIN = '482913';

/** Station screens that confirm a recorded scan to the child (arrival, departure, already). */
export const CONFIRMED = 'main[data-screen="S3"], main[data-screen="S4"], main[data-screen="S5"]';

/** Enrol the kiosk PWA at /station/ with a pairing code (FR-001, W1 enrolment screen). */
export async function enrolStation(page: Page, code: string): Promise<void> {
  await page.goto('/station/');
  // The station's staff screens are in the station language (Bangla first, FR-107).
  await expect(page.getByRole('heading', { name: bn['stn.enrol.title'] })).toBeVisible();
  await page.getByLabel(bn['stn.enrol.code']).fill(code);
  await page.getByLabel(bn['stn.enrol.pin'], { exact: true }).fill(STATION_PIN);
  await page.getByLabel(bn['stn.enrol.pin_again'], { exact: true }).fill(STATION_PIN);
  await page.getByRole('button', { name: bn['stn.enrol.submit'] }).click();
  await stationReady(page);
}

/** The station is waiting for the next scan (S1 Ready or S12 idle). */
export async function stationReady(page: Page, timeout = 20_000): Promise<void> {
  // The Ready child screen itself (S1), not a leftover of the previous screen's text.
  await expect(page.locator('main[data-screen="S1"]')).toBeVisible({ timeout });
  await expect(page.getByText(en['stn.s1.ready']).first()).toBeVisible({ timeout });
}

/** Keyboard-wedge scanner emulation: a fast burst of characters ending with Enter. */
export async function wedgeScan(page: Page, value: string): Promise<void> {
  await page.keyboard.type(value, { delay: 3 });
  await page.keyboard.press('Enter');
}

export interface ScanRow {
  scan_id: string;
  device_id: string;
  occurred_at: string;
  outcome: string;
  value_masked: string;
  student_id: string | null;
  offline: boolean;
}

/** Every raw scan of a center on a day, all pages (the list is capped at 200 per page). */
export async function allScans(api: StaffApi, centerId: string, date: string): Promise<ScanRow[]> {
  const rows: ScanRow[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < 50; page++) {
    const q: string = cursor ? `&cursor=${encodeURIComponent(cursor)}` : '';
    const r = await api.get<{ items: ScanRow[]; next_cursor: string | null }>(
      `/api/v1/centers/${centerId}/scans?date=${date}&limit=200${q}`,
    );
    expect(r.status, 'scan log readable').toBe(200);
    rows.push(...r.body.items);
    cursor = r.body.next_cursor ?? null;
    if (!cursor) return rows;
  }
  throw new Error('scan log did not end after 50 pages');
}

/** User id of a staff account, looked up in the HQ user list. */
export async function userIdOf(api: StaffApi, login: string): Promise<string> {
  const r = await api.get<{ items: Array<{ user_id: string; login: string }> }>(
    `/api/v1/users?q=${encodeURIComponent(login)}&limit=50`,
  );
  expect(r.status, 'user list readable').toBe(200);
  const u = r.body.items.find((x) => x.login === login);
  if (!u) throw new Error(`no user ${login}`);
  return u.user_id;
}

/** Student display name as staff see it (synthetic data). */
export async function studentName(api: StaffApi, studentId: string): Promise<string> {
  const r = await api.get<{ display_name?: string; student?: { display_name: string } }>(
    `/api/v1/students/${studentId}`,
  );
  expect(r.status).toBe(200);
  const name = r.body.display_name ?? r.body.student?.display_name;
  if (!name) throw new Error('student has no display name');
  return name;
}

/** Today's business date at the center (Asia/Dhaka). */
export function dhakaDate(at: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(at);
}

/** Date as the staff app shows it in English (e.g. "2 Dec 2026"). */
export function dhakaDisplayDate(at: Date): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Dhaka',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(at);
}

/** HH:MM at the center for an instant. */
export function dhakaTime(at: Date): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Dhaka',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(at);
}

interface Fixtures {
  hq: StaffApi;
}

export const test = base.extend<Fixtures>({
  hq: async ({ playwright }, use) => {
    const request = await playwright.request.newContext();
    try {
      await use(await signInApi(request, 'hq_admin'));
    } finally {
      await request.dispose();
    }
  },
});

export { bn, expect, en };
