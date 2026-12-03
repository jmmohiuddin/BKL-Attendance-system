/**
 * TC-E2E-010 smoke test of the staff administration screens against the REAL API and PostgreSQL
 * (WP-D6 / WP-D8): sign in with two-step sign-in (TOTP computed here), add a student, link a code,
 * and dry-run an import. Nothing is mocked.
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

// --- First sign-in through the API: enrol MFA, change password, choose English ------------------

async function json(res: Awaited<ReturnType<APIRequestContext['post']>>) {
  const text = await res.text();
  const body = (text ? JSON.parse(text) : {}) as Record<string, unknown>;
  if (!res.ok()) throw new Error(`${res.url()} ${res.status()} ${JSON.stringify(body)}`);
  return body;
}

async function prepareAdmin(
  request: APIRequestContext,
  login: string,
  password: string,
  newPassword: string,
  used: Set<number>,
): Promise<string> {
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
  csrf =
    ((confirmed['user'] as Record<string, unknown> | undefined)?.['csrf_token'] as string) ?? csrf;
  const changed = await json(
    await request.post('/api/v1/auth/password', {
      data: { current_password: password, new_password: newPassword },
      headers: { 'x-csrf-token': csrf },
    }),
  );
  csrf = (changed['user'] as Record<string, unknown>)['csrf_token'] as string;
  await json(
    await request.patch('/api/v1/users/me', {
      data: { locale: 'en' },
      headers: { 'x-csrf-token': csrf },
    }),
  );
  // A center to work in (programs are seeded by migration 0006).
  await json(
    await request.post('/api/v1/centers', {
      data: { center_code: 'E2E-01', name: 'Smoke Test Center', time_zone: 'Asia/Dhaka' },
      headers: { 'x-csrf-token': csrf },
    }),
  );
  await json(
    await request.post('/api/v1/auth/sign-out', { data: {}, headers: { 'x-csrf-token': csrf } }),
  );
  return secret;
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

test('TC-E2E-010 admin signs in with MFA, adds a student, links a code and dry-runs an import', async ({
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

  const secret = await prepareAdmin(request, login, firstPassword, newPassword, used);
  await uiSignIn(page, login, newPassword, secret, used);

  // --- Add a student (W17) and link a code (W13) -------------------------------------------------
  await page.goto('/staff/students');
  await expect(page.getByRole('heading', { level: 1, name: 'Students' })).toBeVisible();
  await page.getByRole('button', { name: 'Add student' }).click();
  const panel = page.getByRole('dialog', { name: 'Add a student' });
  await panel.getByRole('textbox', { name: /^Full name/ }).fill('Smoke Test Child');
  await panel.getByRole('textbox', { name: /^Short name/ }).fill('Smoke');
  await panel.getByRole('checkbox', { name: 'Kumon Mathematics' }).check();
  await page.getByRole('button', { name: 'Save and link a code' }).click();

  await expect(page.getByRole('heading', { level: 1, name: 'Smoke Test Child' })).toBeVisible();
  const link = page.getByRole('dialog', { name: 'Link a code' });
  await expect(link).toBeVisible();
  await link.getByRole('textbox', { name: /^Code/ }).fill('E2E-SMOKE-0001');
  await link.getByRole('button', { name: 'Link code' }).click();
  await expect(link).toBeHidden();
  await expect(page.getByText(/•+001$/).first()).toBeVisible();
  await expect(page.getByText('Ready to scan')).toBeVisible();

  // --- Import dry run (W18) ----------------------------------------------------------------------
  await page.goto('/staff/imports');
  await expect(page.getByRole('heading', { level: 1, name: 'Import students' })).toBeVisible();
  const csv = [
    'center_code,bkl_student_number,name_bangla,name_english,display_name,program_math_start,program_english_start,status,consent_reference,code_value',
    'E2E-01,,,Import Child One,Import One,2026-11-01,,active,,',
    'E2E-01,,,Import Child Two,Import Two,2099-01-01,,active,,',
  ].join('\r\n');
  await page.getByLabel('Choose the file').setInputFiles({
    name: 'smoke-import.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(`${csv}\r\n`, 'utf8'),
  });
  await page.getByRole('button', { name: 'Check file' }).click();
  await expect(page.getByText('smoke-import.csv checked')).toBeVisible();
  const report = page.getByRole('table', { name: 'Row report' });
  await expect(report.getByText(/Date is in the future/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Import 1 students' })).toBeEnabled();
  await expect(page.getByRole('table', { name: 'Earlier imports' })).toContainText(
    'smoke-import.csv',
  );
});
