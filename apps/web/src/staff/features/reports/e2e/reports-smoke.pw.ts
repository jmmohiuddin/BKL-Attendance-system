/**
 * TC-RPT-001 / TC-RPT-004 smoke test of the staff reports screens against the REAL API and
 * PostgreSQL (WP-D7). Nothing is mocked: an HQ administrator signs in through the API (enrols MFA,
 * changes the first password), creates a center, a student whose name starts with '=' and a code,
 * enrols a station that submits an arrival and a departure scan; then the browser opens the Daily
 * Register, checks the visit and totals, opens the print view, exports a CSV and the downloaded
 * file is checked for the UTF-8 BOM and the neutralised formula cell (FR-089, SEC-009).
 *
 * Needs a scratch database with a bootstrapped HQ administrator and:
 *   E2E_BASE_URL        web dev server (admin/e2e/vite.e2e.config.ts) proxying /api to the API
 *   E2E_ADMIN_LOGIN     bootstrap administrator login
 *   E2E_ADMIN_PASSWORD  its first password
 * Run from apps/web:
 *   PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers E2E_BASE_URL=http://localhost:5271 \
 *     npx playwright test -c src/staff/features/reports/e2e/playwright.config.ts
 */
import { readFile } from 'node:fs/promises';
import { expect, request as pwRequest, test, type APIRequestContext } from '@playwright/test';

declare const process: { env: Record<string, string | undefined> };

function env(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is required for the smoke test`);
  return v;
}

// --- RFC 6238 TOTP (SHA-1, 30 s, 6 digits) -------------------------------------------------------

function base32Decode(input: string): Uint8Array<ArrayBuffer> {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const out: number[] = [];
  let bits = 0;
  let value = 0;
  for (const ch of input.replace(/=+$/, '').replace(/\s+/g, '').toUpperCase()) {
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
  while (used.has(currentStep())) await new Promise((r) => setTimeout(r, 1000));
  const step = currentStep();
  used.add(step);
  return totp(secret, step);
}

/** UUIDv7 (RFC 9562): 48-bit ms timestamp, version 7, variant 10, random rest. */
function uuidv7(ms: number): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  let t = ms;
  for (let i = 5; i >= 0; i--) {
    b[i] = t & 0xff;
    t = Math.floor(t / 256);
  }
  b[6] = (b[6]! & 0x0f) | 0x70;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** Attendance day of an instant in Asia/Dhaka ('YYYY-MM-DD'). */
function dhakaDate(ms: number): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(new Date(ms));
}

async function json(res: Awaited<ReturnType<APIRequestContext['post']>>) {
  const text = await res.text();
  const body = (text ? JSON.parse(text) : {}) as Record<string, unknown>;
  if (!res.ok()) throw new Error(`${res.url()} ${res.status()} ${JSON.stringify(body)}`);
  return body;
}

// --- Data set up through the API ------------------------------------------------------------------

interface Setup {
  secret: string;
  password: string;
  businessDate: string;
}

async function setUp(
  request: APIRequestContext,
  baseURL: string,
  login: string,
  firstPassword: string,
  used: Set<number>,
): Promise<Setup> {
  const password = `${firstPassword}-changed-at-first-sign-in`;
  const h = (csrf: string) => ({ 'x-csrf-token': csrf });

  // First sign-in: enrol MFA, change the password, English UI.
  const signIn = await json(
    await request.post('/api/v1/auth/sign-in', { data: { login, password: firstPassword } }),
  );
  let csrf = signIn['csrf_token'] as string;
  expect(signIn['status']).toBe('mfa_enrolment_required');
  const enrol = await json(
    await request.post('/api/v1/auth/mfa/enrol', { data: {}, headers: h(csrf) }),
  );
  const secret = enrol['secret'] as string;
  const confirmed = await json(
    await request.post('/api/v1/auth/mfa/enrol/confirm', {
      data: { code: await freshCode(secret, used) },
      headers: h(csrf),
    }),
  );
  csrf =
    ((confirmed['user'] as Record<string, unknown> | undefined)?.['csrf_token'] as string) ?? csrf;
  const changed = await json(
    await request.post('/api/v1/auth/password', {
      data: { current_password: firstPassword, new_password: password },
      headers: h(csrf),
    }),
  );
  csrf = (changed['user'] as Record<string, unknown>)['csrf_token'] as string;
  await json(await request.patch('/api/v1/users/me', { data: { locale: 'en' }, headers: h(csrf) }));

  // Center, student (name starting with '=' to prove formula neutralisation), code, station.
  const center = await json(
    await request.post('/api/v1/centers', {
      data: { center_code: 'RPT-01', name: 'Reports Smoke Center', time_zone: 'Asia/Dhaka' },
      headers: h(csrf),
    }),
  );
  const centerId = center['center_id'] as string;
  const programs = await json(await request.get('/api/v1/programs'));
  const program = (programs['items'] as { program_id: string }[])[0]!;
  const student = await json(
    await request.post('/api/v1/students', {
      data: {
        display_name: '=1+1 Smoke Child',
        short_display_name: 'Smoke',
        center_id: centerId,
        assigned_from: '2026-01-01',
        programs: [{ program_id: program.program_id, start_date: '2026-01-01' }],
      },
      headers: h(csrf),
    }),
  );
  await json(
    await request.post(`/api/v1/students/${student['student_id'] as string}/credentials`, {
      data: { value: 'RPT-SMOKE-0001', input: 'typed' },
      headers: h(csrf),
    }),
  );
  const enrolment = await json(
    await request.post('/api/v1/devices/enrolment', {
      data: { center_id: centerId, label: 'Smoke station' },
      headers: h(csrf),
    }),
  );

  // The station has no staff cookie: a separate request context with the device bearer.
  const station = await pwRequest.newContext({ baseURL });
  try {
    const redeemed = await json(
      await station.post('/api/v1/devices/enrolment/redeem', {
        data: { pairing_code: enrolment['pairing_code'] as string, app_version: 'smoke-1' },
      }),
    );
    const deviceId = redeemed['device_id'] as string;
    const bearer = redeemed['credential'] as string;
    const arrivalAt = Date.now() - 40 * 60_000;
    const departureAt = Date.now() - 10 * 60_000;
    let sequence = 1;
    for (const at of [arrivalAt, departureAt]) {
      const eventId = uuidv7(at);
      const res = await json(
        await station.post('/api/v1/scans', {
          data: {
            event_id: eventId,
            station_id: deviceId,
            occurred_at: new Date(at).toISOString(),
            sequence: sequence++,
            value: 'RPT-SMOKE-0001',
          },
          headers: { authorization: `Bearer ${bearer}`, 'idempotency-key': eventId },
        }),
      );
      expect(res['outcome']).toBe(at === arrivalAt ? 'arrival' : 'departure');
    }
    await json(await request.post('/api/v1/auth/sign-out', { data: {}, headers: h(csrf) }));
    return { secret, password, businessDate: dhakaDate(arrivalAt) };
  } finally {
    await station.dispose();
  }
}

test('TC-RPT-001 TC-RPT-004 daily register from real scans, print view and a safe CSV export', async ({
  page,
  request,
  baseURL,
}) => {
  const login = env('E2E_ADMIN_LOGIN');
  const used = new Set<number>();
  await page.addInitScript(() => {
    try {
      localStorage.setItem('bkl.locale', 'en');
    } catch {
      // storage may be unavailable; the test then fails visibly on Bangla text
    }
  });
  const s = await setUp(
    request,
    baseURL ?? env('E2E_BASE_URL'),
    login,
    env('E2E_ADMIN_PASSWORD'),
    used,
  );

  // --- Sign in through the UI (two-step) -----------------------------------------------------------
  await page.goto('/staff');
  await page.getByLabel('Username').fill(login);
  await page.getByRole('textbox', { name: /^Password/ }).fill(s.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByRole('textbox', { name: /^6-digit code/ }).fill(await freshCode(s.secret, used));
  await page.getByRole('button', { name: 'Verify' }).click();
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible();

  // --- Daily Register (FR-084) ---------------------------------------------------------------------
  await page.goto(`/staff/reports?report=daily_register&date=${s.businessDate}`);
  await expect(page.getByRole('heading', { level: 1, name: 'Reports' })).toBeVisible();
  const table = page.getByRole('table', { name: /Daily register/ });
  await expect(table.getByRole('rowheader', { name: /=1\+1 Smoke Child/ })).toBeVisible();
  await expect(table.getByText('Complete')).toBeVisible();
  await expect(table.getByText('Scanned')).toBeVisible();
  await expect(table.getByText('30 min')).toBeVisible();
  const totals = page.getByRole('region', { name: 'Totals' });
  await expect(totals.getByText('Unique students')).toBeVisible();
  await expect(totals).toContainText('1 of 1');
  // Scans dated 40 and 10 minutes back are outside the clock tolerance, so the server marks the visit
  // for review: the day is provisional and the export name says so (DOC-019 §9).
  await expect(table.getByText('Station clock was wrong')).toBeVisible();
  await expect(
    page.getByText(/Provisional: some visits of this day still need review \(1\)/),
  ).toBeVisible();

  // --- Print view (FR-088) -------------------------------------------------------------------------
  await page.getByRole('link', { name: 'Print view' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Daily register' })).toBeVisible();
  await expect(
    page.locator('#main').getByText('Center: Reports Smoke Center (RPT-01)'),
  ).toBeVisible();
  await expect(page.getByRole('table', { name: /Daily register/ })).toContainText(
    '=1+1 Smoke Child',
  );
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeHidden();
  await expect(page.getByRole('button', { name: 'Print' })).toBeHidden();
  await page.emulateMedia({ media: 'screen' });
  await page.getByRole('link', { name: 'Back to the report' }).click();

  // --- CSV export (FR-089): logged, expiring, BOM, neutralised formula cell -------------------------
  await page.getByRole('button', { name: 'Export' }).click();
  const dialog = page.getByRole('dialog', { name: 'Export: Daily register' });
  await expect(
    dialog.getByText(`RPT-01_daily-register_${s.businessDate}_provisional.csv`, { exact: true }),
  ).toBeVisible();
  await dialog.getByRole('button', { name: 'Make the file' }).click();
  const link = dialog.getByRole('link', { name: /^Download RPT-01_daily-register_/ });
  await expect(link).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent('download'), link.click()]);
  expect(download.suggestedFilename()).toBe(
    `RPT-01_daily-register_${s.businessDate}_provisional.csv`,
  );
  const bytes = await readFile(await download.path());
  expect([...bytes.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
  const text = bytes.subarray(3).toString('utf8');
  expect(text).toContain("'=1+1 Smoke Child");
  expect(text).not.toMatch(/(^|,)=1\+1 Smoke Child/m);
  await dialog.getByRole('button', { name: 'Close' }).first().click();

  // --- My exports (FR-089) -------------------------------------------------------------------------
  await page.goto('/staff/reports/exports');
  const log = page.getByRole('table', { name: 'Files you exported' });
  await expect(
    log.getByText(`RPT-01_daily-register_${s.businessDate}_provisional.csv`, { exact: true }),
  ).toBeVisible();
  await expect(log.getByRole('link', { name: /^Download RPT-01_daily-register_/ })).toBeVisible();
});
