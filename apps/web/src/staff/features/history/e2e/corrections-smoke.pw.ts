/**
 * Smoke test of the corrections workflow (WP-D5; TC-COR-001, TC-COR-009, TC-COR-006, TC-STF-004)
 * against the REAL API and PostgreSQL on a scratch database seeded with synthetic data (see
 * playwright.config.ts). Nothing is mocked: a Center Lead signs in with password and TOTP, a seeded
 * station scans a seeded code through the real station contract, the lead adds the missed check-out
 * in the corrections side panel, undoes it from the 10-second toast, and locks an ended reporting
 * month. Cleanup: the test visit is voided and HQ reopens the month; the scratch database is dropped
 * after the run.
 */
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

declare const process: { env: Record<string, string | undefined> };

const TZ = 'Asia/Dhaka';
const API = process.env.E2E_API_URL ?? 'http://localhost:3418';

// --- The synthetic data set written by e2e/fixtures/start-api.ts (private, never logged) ----------

interface RunSecrets {
  password: string;
  staff: Array<{ login: string; role: string; centerCode: string | null; totpSecret: string }>;
  centers: Array<{
    code: string;
    centerId: string;
    devices: Array<{ deviceId: string; token: string }>;
    codes: Array<{ studentId: string; value: string }>;
  }>;
}

async function readSecrets(): Promise<RunSecrets> {
  // Node's fs in the Playwright worker; the specifier is a variable so the web type check (DOM
  // libraries only) does not try to resolve Node's types.
  const fsModule = 'node:fs/promises';
  const fs = (await import(/* @vite-ignore */ fsModule)) as {
    readFile(path: string, encoding: 'utf8'): Promise<string>;
  };
  const root = process.env.E2E_REPO_ROOT ?? '';
  return JSON.parse(
    await fs.readFile(`${root}e2e/test-results/run/secrets-E2E.json`, 'utf8'),
  ) as RunSecrets;
}

function account(run: RunSecrets, role: string, centerCode?: string) {
  const s = run.staff.find(
    (x) =>
      x.role === role &&
      !x.login.endsWith('-x') &&
      (centerCode === undefined || x.centerCode === centerCode),
  );
  if (!s) throw new Error(`no synthetic ${role} account`);
  return { ...s, password: run.password };
}

// --- RFC 6238 TOTP (SHA-1, 30 s, 6 digits); the server refuses a replayed time step --------------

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

const lastStep = new Map<string, number>();
async function freshCode(login: string, secret: string): Promise<string> {
  for (;;) {
    const step = Math.floor(Date.now() / 30_000);
    if ((lastStep.get(login) ?? -1) < step) {
      lastStep.set(login, step);
      return totp(secret, step);
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
}

// --- Staff API session (cookie + CSRF) and station scans -----------------------------------------

interface StaffApi {
  get(path: string): Promise<{ status: number; body: unknown }>;
  post(path: string, data: unknown): Promise<{ status: number; body: unknown }>;
}

async function staffApi(
  request: APIRequestContext,
  acc: { login: string; password: string; totpSecret: string },
): Promise<StaffApi> {
  const signIn = await request.post(`${API}/api/v1/auth/sign-in`, {
    data: { login: acc.login, password: acc.password },
  });
  expect(signIn.status()).toBe(200);
  const first = (await signIn.json()) as { status: string; csrf_token: string };
  let csrf = first.csrf_token;
  if (first.status === 'mfa_required') {
    const verify = await request.post(`${API}/api/v1/auth/mfa/verify`, {
      headers: { 'x-csrf-token': csrf },
      data: { code: await freshCode(acc.login, acc.totpSecret) },
    });
    expect(verify.status()).toBe(200);
    const me = await request.get(`${API}/api/v1/auth/me`);
    csrf = ((await me.json()) as { csrf_token?: string }).csrf_token ?? csrf;
  }
  const body = async (res: { status(): number; text(): Promise<string> }) => {
    const text = await res.text();
    return { status: res.status(), body: text ? (JSON.parse(text) as unknown) : null };
  };
  return {
    get: async (path) => body(await request.get(`${API}${path}`)),
    post: async (path, data) =>
      body(await request.post(`${API}${path}`, { headers: { 'x-csrf-token': csrf }, data })),
  };
}

function uuidV7(ms: number): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  for (let i = 0; i < 6; i++) b[i] = Math.floor(ms / 256 ** (5 - i)) & 0xff;
  b[6] = (b[6]! & 0x0f) | 0x70;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

let sequence = Math.floor(Date.now() / 1000) * 1000;
async function stationScan(
  request: APIRequestContext,
  device: { deviceId: string; token: string },
  value: string,
  at: Date,
): Promise<string> {
  const eventId = uuidV7(at.getTime());
  const res = await request.post(`${API}/api/v1/scans`, {
    headers: { authorization: `Bearer ${device.token}`, 'idempotency-key': eventId },
    data: {
      event_id: eventId,
      station_id: device.deviceId,
      occurred_at: at.toISOString(),
      sequence: sequence++,
      value,
    },
  });
  expect(res.status()).toBe(200);
  const json = (await res.json()) as { outcome?: string; results?: Array<{ outcome: string }> };
  return json.results?.[0]?.outcome ?? json.outcome ?? '?';
}

async function signInUi(
  page: Page,
  acc: { login: string; password: string; totpSecret: string },
): Promise<void> {
  await page.goto('/staff/sign-in');
  const english = page.getByRole('button', { name: 'English', exact: true });
  if ((await english.getAttribute('aria-pressed')) !== 'true') await english.click();
  await page.getByRole('textbox', { name: /Username/ }).fill(acc.login);
  await page.getByLabel(/^Password/).fill(acc.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  const code = page.getByRole('textbox', { name: /6-digit code/ });
  await code.waitFor();
  await code.fill(await freshCode(acc.login, acc.totpSecret));
  await page.getByRole('button', { name: 'Verify' }).click();
  await expect(page).not.toHaveURL(/\/staff\/sign-in/);
}

/** HH:MM at the center for an instant. */
function localTime(at: Date): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(at);
}

interface Period {
  month: string;
  state: 'open' | 'locked';
  version: number;
  locked_at: string | null;
}

test('TC-COR-001 TC-COR-009 TC-COR-006 lead adds a check-out, undoes it and locks a past month', async ({
  page,
  request,
}) => {
  const run = await readSecrets();
  const center = run.centers[0]!;
  const device = center.devices[0]!;
  const lead = account(run, 'center_lead', center.code);
  const now = Date.now();
  // Arrival 40 minutes ago, check-out entered for 10 minutes ago (whole minutes, both in the past).
  const arrivalAt = new Date(now - 40 * 60_000);
  const departureAt = new Date(now - 10 * 60_000);
  test.skip(
    localTime(arrivalAt) > localTime(departureAt),
    'too close to the start of the attendance day',
  );

  // --- A visit created by a real station scan ---------------------------------------------------
  let studentId: string | null = null;
  for (const code of center.codes) {
    if ((await stationScan(request, device, code.value, arrivalAt)) === 'arrival') {
      studentId = code.studentId;
      break;
    }
  }
  expect(studentId, 'a seeded code that is not checked in yet').not.toBeNull();

  const api = await staffApi(request, lead);
  const present = (await api.get(`/api/v1/centers/${center.centerId}/present`)).body as {
    items: Array<{ session_id: string; student_id: string }>;
  };
  const visit = present.items.find((p) => p.student_id === studentId);
  expect(visit).toBeTruthy();
  const sessionId = visit!.session_id;

  // --- Sign in through the UI with password and TOTP --------------------------------------------
  await signInUi(page, lead);

  // --- Add the missed check-out in the side panel (TC-COR-001, TC-STF-004 evidence) -------------
  await page.goto(`/staff/history/sessions/${sessionId}`);
  const english = page.getByRole('button', { name: 'English', exact: true });
  if ((await english.getAttribute('aria-pressed')) !== 'true') await english.click();
  await expect(page.getByRole('heading', { level: 1, name: 'Visit details' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Original scans' })).toBeVisible();
  await page.getByRole('button', { name: 'Add check-out' }).click();
  const panel = page.getByRole('dialog', { name: 'Add check-out' });
  await expect(panel.getByText('Recorded now')).toBeVisible();
  await panel.getByLabel(/^Reason/).selectOption('missed_scan');
  await panel.getByLabel(/^Check-out time/).fill(localTime(departureAt));
  await panel.getByRole('button', { name: 'Save correction' }).click();
  await expect(panel).toBeHidden();
  await expect(page.getByText('Correction saved')).toBeVisible();
  await expect(page.getByText('Check-out added').first()).toBeVisible();
  const closed = (await api.get(`/api/v1/history/sessions/${sessionId}`)).body as {
    session: { departure: unknown };
  };
  expect(closed.session.departure).not.toBeNull();

  // --- Undo from the toast within the 10-second window (TC-COR-009, FR-052) ---------------------
  await page.getByRole('button', { name: /^Undo \(\d+ s\)$/ }).click();
  await expect(page.getByText('Change undone')).toBeVisible();
  await expect
    .poll(async () => {
      const ev = (await api.get(`/api/v1/history/sessions/${sessionId}`)).body as {
        session: { departure: unknown };
      };
      return ev.session.departure;
    })
    .toBeNull();

  // --- Lock an ended month (TC-COR-006, FR-051) --------------------------------------------------
  await page.goto('/staff/corrections/periods');
  await expect(page.getByRole('table', { name: 'Reporting months' })).toBeVisible();
  const lock = page.getByRole('button', { name: /^Lock / }).first();
  await expect(lock).toBeVisible();
  await lock.click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Lock month' }).click();
  await expect(page.getByText(/ locked$/)).toBeVisible();
  const periods = (
    (await api.get(`/api/v1/reporting-periods?center_id=${center.centerId}`)).body as {
      items: Period[];
    }
  ).items;
  const locked = periods.find(
    (p) => p.state === 'locked' && p.locked_at && Date.parse(p.locked_at) >= now - 60_000,
  );
  expect(locked, 'the month locked in this run').toBeTruthy();

  // --- Cleanup: the test visit is voided, then HQ reopens the month ------------------------------
  // (HQ signs in on the same request context, which replaces the lead's session cookie.)
  const ev = (await api.get(`/api/v1/history/sessions/${sessionId}`)).body as {
    session: { version: number };
  };
  const voided = await api.post('/api/v1/corrections', {
    type: 'void',
    session_id: sessionId,
    version: ev.session.version,
    confirmed: true,
    reason_code: 'other',
    note: 'Smoke test cleanup: remove the test visit',
  });
  expect([200, 201]).toContain(voided.status);
  const hq = await staffApi(request, account(run, 'hq_admin'));
  const unlock = await hq.post(
    `/api/v1/centers/${center.centerId}/reporting-periods/${locked!.month}/unlock`,
    { version: locked!.version, note: 'Smoke test cleanup: reopen the month' },
  );
  expect(unlock.status).toBe(200);
});
