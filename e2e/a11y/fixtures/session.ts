import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, type APIRequestContext, type Page } from '@playwright/test';
import type { RunSecrets } from '../../../tools/testdata/src/generate.ts';
import {
  TOTP_STEP_SECONDS,
  totpCode,
  totpStep,
} from '../../../apps/api/src/modules/access/totp.ts';
import { A11Y_RUN_DIR, A11Y_SECRETS_FILE, a11yApiUrl } from './stack.ts';

/**
 * Synthetic accounts and sign-in for the accessibility suite (password + TOTP through the real
 * auth flow). Values come from the run's private secrets file and are never logged or attached.
 */

export type StaffRole =
  'hq_admin' | 'hq_viewer' | 'auditor' | 'technical_admin' | 'center_lead' | 'center_staff';

let cached: RunSecrets | null = null;

export async function a11yRun(): Promise<RunSecrets> {
  cached ??= JSON.parse(await readFile(A11Y_SECRETS_FILE, 'utf8')) as RunSecrets;
  return cached;
}

/**
 * Which seeded center each spec writes attendance to, so specs never share children (the D-1
 * scenario has two centers, each with its own center lead and center staff). The record-keeping
 * specs (staff*.a11y.ts, fixtures/arrange.ts) sign in as the first center lead and use that lead's
 * center; the station kiosk spec (station.a11y.ts) enrols, scans and signs in on the OTHER center.
 * The split holds whatever the order of the specs and however many workers run them.
 */
export async function a11yCenter(
  use: 'records' | 'station',
): Promise<RunSecrets['centers'][number]> {
  const run = await a11yRun();
  const records = (await staffAccount('center_lead')).centerCode;
  const center = run.centers.find((c) =>
    use === 'records' ? c.code === records : c.code !== records,
  );
  if (!center) throw new Error(`no synthetic center for the ${use} specs`);
  return center;
}

export async function staffAccount(role: StaffRole, centerCode?: string) {
  const run = await a11yRun();
  const s = run.staff.find(
    (x) =>
      x.role === role &&
      !x.login.endsWith('-x') &&
      (centerCode === undefined || x.centerCode === centerCode),
  );
  if (!s) throw new Error(`no synthetic ${role} account`);
  return { ...s, password: run.password };
}

/**
 * A TOTP code from a time step not used yet for this account by ANY process of the run (the API
 * refuses a replayed step). A failed test restarts the worker, whose beforeAll signs in again: an
 * in-memory record would be lost, so each used step is claimed as a directory (mkdir is atomic).
 */
export async function freshTotp(login: string, secretBase32: string): Promise<string> {
  const dir = join(A11Y_RUN_DIR, 'totp');
  await mkdir(dir, { recursive: true });
  for (;;) {
    const step = totpStep();
    try {
      await mkdir(join(dir, `${login}-${step}`));
      return totpCode(secretBase32);
    } catch {
      const msToNext = (step + 1) * TOTP_STEP_SECONDS * 1000 - Date.now() + 100;
      await new Promise((r) => setTimeout(r, Math.max(msToNext, 100)));
    }
  }
}

export type UiLanguage = 'bn' | 'en';

/** Choose the UI language with the switcher on the sign-in page (labels are language names). */
export async function chooseLanguage(page: Page, lang: UiLanguage): Promise<void> {
  const name = lang === 'en' ? 'English' : 'বাংলা';
  const button = page.getByRole('button', { name, exact: true });
  if ((await button.getAttribute('aria-pressed')) !== 'true') await button.click();
  await expect(page.locator('html')).toHaveAttribute('lang', lang);
}

/** Sign in through /staff/sign-in in the chosen language (labels taken from the catalogue). */
export async function signInUi(
  page: Page,
  role: StaffRole,
  lang: UiLanguage,
  labels: { login: RegExp; password: RegExp; submit: string; code: RegExp; verify: string },
): Promise<void> {
  const a = await staffAccount(role);
  await page.goto('/staff/sign-in');
  await chooseLanguage(page, lang);
  await page.getByRole('textbox', { name: labels.login }).fill(a.login);
  await page.getByLabel(labels.password).and(page.locator('input')).fill(a.password);
  await page.getByRole('button', { name: labels.submit, exact: true }).click();
  const code = page.getByRole('textbox', { name: labels.code });
  await code.waitFor();
  await code.fill(await freshTotp(a.login, a.totpSecret));
  await page.getByRole('button', { name: labels.verify, exact: true }).click();
  await expect(page).not.toHaveURL(/\/staff\/sign-in/);
  // The language chosen at sign-in is saved to the user's profile in the background (FR-106);
  // wait for it so a following full page load does not race the save.
  await chooseLanguage(page, lang);
  await expect
    .poll(async () => {
      const me = await page.request.get('/api/v1/auth/me');
      return ((await me.json()) as { locale?: string }).locale;
    })
    .toBe(lang);
}

export interface ApiSession {
  post(path: string, data: unknown): Promise<{ status: number; body: unknown }>;
  get(path: string): Promise<{ status: number; body: unknown }>;
}

/** Signed-in API session (cookie + CSRF header) on `request`, for arranging data. */
export async function signInApi(
  request: APIRequestContext,
  role: StaffRole,
  centerCode?: string,
): Promise<ApiSession> {
  const a = await staffAccount(role, centerCode);
  const base = a11yApiUrl();
  const res = await request.post(`${base}/api/v1/auth/sign-in`, {
    data: { login: a.login, password: a.password },
  });
  if (res.status() !== 200) throw new Error(`sign-in failed for ${role}: HTTP ${res.status()}`);
  const first = (await res.json()) as { status: string; csrf_token: string };
  let csrf = first.csrf_token;
  if (first.status === 'mfa_required') {
    const verify = await request.post(`${base}/api/v1/auth/mfa/verify`, {
      headers: { 'x-csrf-token': csrf },
      data: { code: await freshTotp(a.login, a.totpSecret) },
    });
    if (verify.status() !== 200) throw new Error(`MFA failed for ${role}: HTTP ${verify.status()}`);
    const me = await request.get(`${base}/api/v1/auth/me`);
    csrf = ((await me.json()) as { csrf_token?: string }).csrf_token ?? csrf;
  }
  const parse = async (r: { status(): number; text(): Promise<string> }) => {
    const text = await r.text();
    try {
      return { status: r.status(), body: JSON.parse(text) as unknown };
    } catch {
      return { status: r.status(), body: text as unknown };
    }
  };
  return {
    post: async (path, data) =>
      parse(await request.post(`${base}${path}`, { headers: { 'x-csrf-token': csrf }, data })),
    get: async (path) => parse(await request.get(`${base}${path}`)),
  };
}
