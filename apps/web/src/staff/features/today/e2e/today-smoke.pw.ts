/**
 * TC-E2E-011 smoke test of the staff Today and Stations screens against the REAL API and
 * PostgreSQL (WP-D4 / WP-D8 devices): an HQ administrator signs in with two-step sign-in (TOTP
 * computed here), a station is enrolled through the API and paired with its one-time code, a
 * scan is posted with the station's own credential, and the arrival appears on Today through the
 * live stream (SSE) without a reload. Nothing is mocked.
 *
 * Needs a scratch database with a bootstrapped HQ administrator (must enrol MFA and change the
 * password at first sign-in) and these variables:
 *   E2E_BASE_URL        web dev server (vite.e2e.config.ts) proxying /api to the API under test
 *   E2E_ADMIN_LOGIN     bootstrap administrator login
 *   E2E_ADMIN_PASSWORD  its first password
 */
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

declare const process: { env: Record<string, string | undefined> };

function env(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is required for the smoke test`);
  return v;
}

// --- RFC 6238 TOTP (SHA-1, 30 s, 6 digits) -------------------------------------------------------

function base32Decode(input: string): Uint8Array<ArrayBuffer> {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const clean = input.replace(/=+$/, '').replace(/\s+/g, '').toUpperCase();
  const out: number[] = [];
  let bits = 0;
  let value = 0;
  for (const ch of clean) {
    const idx = alphabet.indexOf(ch);
    if (idx < 0) throw new Error('bad base32');
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return new Uint8Array(new ArrayBuffer(out.length)).map((_, i) => out[i]!);
}

async function totp(secret: string, step: number): Promise<string> {
  const counter = new Uint8Array(8);
  let c = step;
  for (let i = 7; i >= 0; i--) {
    counter[i] = c & 0xff;
    c = Math.floor(c / 256);
  }
  const key = await crypto.subtle.importKey(
    'raw',
    base32Decode(secret),
    { name: 'HMAC', hash: 'SHA-1' },
    false,
    ['sign'],
  );
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, counter));
  const offset = mac[mac.length - 1]! & 0x0f;
  const bin =
    ((mac[offset]! & 0x7f) << 24) |
    (mac[offset + 1]! << 16) |
    (mac[offset + 2]! << 8) |
    mac[offset + 3]!;
  return String(bin % 1_000_000).padStart(6, '0');
}

const currentStep = () => Math.floor(Date.now() / 30_000);

/** A code from a time step not used before (the server refuses a replayed step). */
async function freshCode(secret: string, used: Set<number>): Promise<string> {
  while (used.has(currentStep())) {
    await new Promise((r) => setTimeout(r, 1000));
  }
  const step = currentStep();
  used.add(step);
  return totp(secret, step);
}

type Json = Record<string, unknown>;

async function json(res: Awaited<ReturnType<APIRequestContext['post']>>): Promise<Json> {
  const text = await res.text();
  const body = (text ? JSON.parse(text) : {}) as Json;
  if (!res.ok()) throw new Error(`${res.url()} ${res.status()} ${JSON.stringify(body)}`);
  return body;
}

interface Fixture {
  secret: string;
  centerId: string;
  deviceId: string;
  stationToken: string;
  scanValue: string;
}

/**
 * First sign-in through the API (enrol MFA, change password, English), then the data the smoke
 * test needs: a center, a student with a linked code, and a station enrolled and paired. The
 * station credential is held only in this test's memory.
 */
async function prepare(
  request: APIRequestContext,
  login: string,
  password: string,
  newPassword: string,
  used: Set<number>,
): Promise<Fixture> {
  const signIn = await json(
    await request.post('/api/v1/auth/sign-in', { data: { login, password } }),
  );
  let csrf = signIn['csrf_token'] as string;
  expect(signIn['status']).toBe('mfa_enrolment_required');
  const enrol = await json(
    await request.post('/api/v1/auth/mfa/enrol', { data: {}, headers: { 'x-csrf-token': csrf } }),
  );
  const secret = enrol['secret'] as string;
  const confirmed = await json(
    await request.post('/api/v1/auth/mfa/enrol/confirm', {
      data: { code: await freshCode(secret, used) },
      headers: { 'x-csrf-token': csrf },
    }),
  );
  csrf = ((confirmed['user'] as Json | undefined)?.['csrf_token'] as string) ?? csrf;
  const changed = await json(
    await request.post('/api/v1/auth/password', {
      data: { current_password: password, new_password: newPassword },
      headers: { 'x-csrf-token': csrf },
    }),
  );
  csrf = (changed['user'] as Json)['csrf_token'] as string;
  const h = { 'x-csrf-token': csrf };
  await json(await request.patch('/api/v1/users/me', { data: { locale: 'en' }, headers: h }));

  const center = await json(
    await request.post('/api/v1/centers', {
      data: { center_code: 'E2E-TUI', name: 'Today Smoke Center', time_zone: 'Asia/Dhaka' },
      headers: h,
    }),
  );
  const centerId = center['center_id'] as string;

  // A student with a linked code (programs are seeded by migration 0006).
  const programs = await json(await request.get('/api/v1/programs'));
  const program = (programs['items'] as Json[])[0]!;
  const todayDhaka = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(
    new Date(),
  );
  const student = await json(
    await request.post('/api/v1/students', {
      data: {
        display_name: 'Smoke Scan Child',
        short_display_name: 'Smoke',
        center_id: centerId,
        programs: [{ program_id: program['program_id'], start_date: todayDhaka }],
        confirm_not_duplicate: true,
      },
      headers: h,
    }),
  );
  const scanValue = 'E2E-SMOKE-0042';
  await json(
    await request.post(`/api/v1/students/${student['student_id'] as string}/credentials`, {
      data: { value: scanValue, input: 'typed' },
      headers: h,
    }),
  );

  // Enrol a station (one-time pairing code) and pair it as the station would.
  const enrolled = await json(
    await request.post('/api/v1/devices/enrolment', {
      data: { center_id: centerId, label: 'Smoke desk', mode: 'keyboard_wedge' },
      headers: h,
    }),
  );
  expect(enrolled['pairing_code']).toMatch(/^[0-9A-Za-z-]{4,32}$/);
  const redeemed = await json(
    await request.post('/api/v1/devices/enrolment/redeem', {
      data: { pairing_code: enrolled['pairing_code'], app_version: 'e2e-smoke' },
    }),
  );
  // A pairing code works once.
  const again = await request.post('/api/v1/devices/enrolment/redeem', {
    data: { pairing_code: enrolled['pairing_code'], app_version: 'e2e-smoke' },
  });
  expect(again.ok()).toBe(false);

  await json(await request.post('/api/v1/auth/sign-out', { data: {}, headers: h }));
  return {
    secret,
    centerId,
    deviceId: redeemed['device_id'] as string,
    stationToken: redeemed['credential'] as string,
    scanValue,
  };
}

async function uiSignIn(
  page: Page,
  login: string,
  password: string,
  secret: string,
  used: Set<number>,
) {
  await page.goto('/staff');
  await page.getByLabel('Username').fill(login);
  await page.getByRole('textbox', { name: /^Password/ }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Enter your verification code' })).toBeVisible();
  await page.getByRole('textbox', { name: /^6-digit code/ }).fill(await freshCode(secret, used));
  await page.getByRole('button', { name: 'Verify' }).click();
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible();
}

test('TC-E2E-011 TC-ARR-002 a scan posted by an enrolled station appears on Today through SSE', async ({
  page,
  request,
}) => {
  const login = env('E2E_ADMIN_LOGIN');
  const firstPassword = env('E2E_ADMIN_PASSWORD');
  const newPassword = `${firstPassword}-changed-at-first-sign-in`;
  const used = new Set<number>();
  await page.addInitScript(() => {
    try {
      localStorage.setItem('bkl.locale', 'en');
    } catch {
      // storage may be unavailable; the test then fails visibly on Bangla text
    }
  });

  const fx = await prepare(request, login, firstPassword, newPassword, used);
  await uiSignIn(page, login, newPassword, fx.secret, used);

  // --- Stations (W21): the paired station is listed --------------------------------------------
  await page.goto('/staff/devices');
  await expect(page.getByRole('heading', { level: 1, name: 'Stations' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Smoke desk' })).toBeVisible();

  // --- Today (W10): four zones, then a live arrival -----------------------------------------------
  const stream = page.waitForRequest((r) => r.url().includes(`/centers/${fx.centerId}/stream`));
  await page.goto('/staff/today');
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Needs attention' })).toBeVisible();
  const presentZone = page.getByRole('region', { name: 'In the center now' });
  await expect(presentZone.getByText('No students in the center right now.')).toBeVisible();
  await stream;
  await expect(page.getByText('Live', { exact: true }).first()).toBeVisible();

  const eventId = crypto.randomUUID();
  const scan = await json(
    await request.post('/api/v1/scans', {
      headers: { authorization: `Bearer ${fx.stationToken}`, 'idempotency-key': eventId },
      data: {
        event_id: eventId,
        station_id: fx.deviceId,
        occurred_at: new Date().toISOString(),
        sequence: 1,
        value: fx.scanValue,
      },
    }),
  );
  expect(scan['outcome']).toBe('arrival');

  // No reload: the live event refreshes the zones in place.
  await expect(presentZone.getByText('Smoke Scan Child')).toBeVisible();
  const feed = page.getByRole('region', { name: 'Recent activity' });
  await expect(feed.getByText('Smoke Scan Child')).toBeVisible();
  await expect(feed.getByText('Scanned')).toBeVisible();
  await expect(page.getByText('1 in the center').first()).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
