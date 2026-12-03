import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page, type Route } from '@playwright/test';
import { bn } from '@bkl/contracts';
import { createHmac } from 'node:crypto';

/**
 * Station kiosk end-to-end (WP-D1/D2/D3): enrolment, keyboard-wedge capture, child feedback,
 * offline queue and resend, restart recovery, staff mode, accessibility and the offline app shell.
 * The API is mocked with page.route; nothing here runs in production.
 */

const DEVICE_ID = '0190a7c2-0000-7000-8000-00000000a001';
const CENTER_ID = '0190a7c2-0000-7000-8000-00000000c001';
const STUDENT_ID = '0190a7c2-0000-7000-8000-00000000d001';
const SALT = Buffer.from('center-roster-salt-01').toString('base64');
const CREDENTIAL = 'e2e-device-credential-0123456789';
const PIN = '482913';

interface Envelope {
  event_id: string;
  value: string;
  sequence: number;
  offline?: boolean;
  assisted?: boolean;
}

interface MockApi {
  online: boolean;
  scans: Envelope[];
  heartbeats: Record<string, unknown>[];
  authHeaders: string[];
  cookies: string[];
  /** Extra roster codes (NFR-002 timing run). */
  extraCodes: string[];
  /** CSRF tokens presented to POST /auth/sign-out (FR-012). */
  signOuts: string[];
}

const STAFF_LOGIN = 'teacher.one';
const STAFF_PASSWORD = 'correct horse battery staple';
const STAFF_CSRF = 'e2e-staff-csrf-token';

function staffMe() {
  return {
    user_id: '0190a7c2-0000-7000-8000-00000000e001',
    login: STAFF_LOGIN,
    display_name: 'Nasrin Akter',
    locale: 'bn',
    roles: [{ role: 'center_staff', center_id: CENTER_ID }],
    centers: [
      { center_id: CENTER_ID, center_code: 'DHK-01', name: 'Mirpur', time_zone: 'Asia/Dhaka' },
    ],
    all_centers: false,
    permissions: ['today.view', 'stations.status', 'devices.read', 'devices.revoke'],
    mfa_enrolled: false,
    mfa_required: false,
    mfa_state: 'not_required',
    must_change_password: false,
    csrf_token: STAFF_CSRF,
    session_expires_at: new Date(Date.now() + 3_600_000).toISOString(),
    idle_timeout_s: 1800,
    break_glass: null,
  };
}

function rosterHash(value: string): string {
  return createHmac('sha256', Buffer.from(SALT, 'base64')).update(value).digest('hex');
}

async function mockApi(page: Page): Promise<MockApi> {
  const api: MockApi = {
    online: true,
    scans: [],
    heartbeats: [],
    authHeaders: [],
    cookies: [],
    extraCodes: [],
    signOuts: [],
  };
  const reply = (route: Route, status: number, body: unknown) =>
    route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
  await page.route('**/api/v1/**', async (route) => {
    const req = route.request();
    if (!api.online) return route.abort('internetdisconnected');
    const url = new URL(req.url());
    const headers = req.headers();
    api.authHeaders.push(headers.authorization ?? '');
    if (headers.cookie) api.cookies.push(headers.cookie);
    // FR-012 staff sign-in (staff mode only; never carries the device credential).
    if (url.pathname.endsWith('/auth/sign-in')) {
      const body = req.postDataJSON() as { login: string; password: string };
      if (body.login !== STAFF_LOGIN || body.password !== STAFF_PASSWORD) {
        return reply(route, 401, {
          type: 'https://bkl.example/problems/unauthenticated',
          title: 'Unauthenticated',
          status: 401,
        });
      }
      return reply(route, 200, { status: 'ok', csrf_token: STAFF_CSRF, user: staffMe() });
    }
    if (url.pathname.endsWith('/auth/sign-out')) {
      api.signOuts.push(headers['x-csrf-token'] ?? '');
      return route.fulfill({ status: 204, body: '' });
    }
    if (url.pathname.endsWith('/auth/me')) {
      return reply(route, 401, {
        type: 'https://bkl.example/problems/unauthenticated',
        title: 'Unauthenticated',
        status: 401,
      });
    }
    if (url.pathname.endsWith('/devices/enrolment/redeem')) {
      const body = req.postDataJSON() as { pairing_code: string };
      if (body.pairing_code !== '1234-5678-9012') {
        return reply(route, 404, {
          type: 'https://bkl.example/problems/not-found',
          title: 'Not found',
          status: 404,
        });
      }
      return reply(route, 200, {
        device_id: DEVICE_ID,
        center_id: CENTER_ID,
        label: 'Front door',
        credential: CREDENTIAL,
        mode: 'keyboard_wedge',
      });
    }
    if (url.pathname.endsWith('/heartbeat')) {
      api.heartbeats.push(req.postDataJSON() as Record<string, unknown>);
      return reply(route, 200, {
        server_time: new Date().toISOString(),
        clock_offset_s: 0,
        config_version: 1,
        roster_version: 1,
        settings: { language_order: 'bn,en', confirmation_mode: 'generic' },
      });
    }
    if (url.pathname.endsWith('/roster')) {
      return reply(route, 200, {
        version: 1,
        center_id: CENTER_ID,
        full: true,
        hash_salt_id: 's1',
        hash_salt: SALT,
        items: [
          {
            value_hash: rosterHash('BKL-0042'),
            student_id: STUDENT_ID,
            short_display_name: 'Rafi',
            status: 'active',
          },
          ...api.extraCodes.map((code, i) => ({
            value_hash: rosterHash(code),
            student_id: `0190a7c2-0000-7000-8000-${(0xf00000000000 + i).toString(16)}`,
            short_display_name: `S${i}`,
            status: 'active',
          })),
        ],
      });
    }
    if (url.pathname.endsWith('/scans')) {
      const body = req.postDataJSON() as Envelope | { batch: Envelope[] };
      const list = 'batch' in body ? body.batch : [body];
      api.scans.push(...list);
      const results = list.map((e) => ({
        event_id: e.event_id,
        outcome: e.value === 'BKL-0042' ? 'arrival' : 'unknown',
        display: { family: e.value === 'BKL-0042' ? 'youre_in' : 'ask_teacher' },
        recorded_at: new Date().toISOString(),
      }));
      return reply(route, 200, 'batch' in body ? { results } : results[0]);
    }
    return reply(route, 404, {
      type: 'https://bkl.example/problems/not-found',
      title: 'Not found',
      status: 404,
    });
  });
  return api;
}

/** A keyboard-wedge scanner: a fast burst of characters ending with Enter. */
async function scan(page: Page, value: string) {
  await page.keyboard.type(value, { delay: 5 });
  await page.keyboard.press('Enter');
}

/** FR-012: the station sign-in dialog is open; sign in with the staff account. */
async function signInStaff(page: Page) {
  await page.getByLabel(bn['auth.login_label']).fill(STAFF_LOGIN);
  await page.getByLabel(bn['auth.password_label']).fill(STAFF_PASSWORD);
  await page.getByRole('button', { name: bn['auth.submit'] }).click();
  await expect(page.getByText(bn['stn.staff.title'], { exact: true })).toBeVisible();
}

/** Rendered sizes of every interactive control in `scope` (radio and checkbox: their label). */
async function targetSizes(page: Page, scope: string) {
  return page.locator(scope).evaluate((root) =>
    [...root.querySelectorAll<HTMLElement>('button, input, select, textarea, a[href]')]
      .filter((el) => el.offsetParent !== null || getComputedStyle(el).position === 'fixed')
      .map((el) => {
        const target =
          el instanceof HTMLInputElement && (el.type === 'radio' || el.type === 'checkbox')
            ? (el.closest('label') ?? el)
            : el;
        const r = target.getBoundingClientRect();
        return {
          what: `${el.tagName.toLowerCase()} ${el.getAttribute('type') ?? ''} ${el.textContent?.trim().slice(0, 30) ?? ''}`,
          w: Math.round(r.width),
          h: Math.round(r.height),
        };
      }),
  );
}

async function enrol(page: Page) {
  await page.goto('/station/');
  await expect(page.getByRole('heading', { name: 'এই স্টেশন চালু করুন' })).toBeVisible();
  await page.getByLabel('পেয়ারিং কোড').fill('1234-5678-9012');
  await page.getByLabel('স্টেশনের কর্মী পিন (৬-১২ অঙ্ক)').fill(PIN);
  await page.getByLabel('পিনটি আবার লিখুন').fill(PIN);
  await page.getByRole('button', { name: 'স্টেশন চালু করুন' }).click();
  await expect(page.getByText('Show your code here', { exact: true })).toBeVisible();
}

test.describe('Station kiosk', () => {
  test.use({ serviceWorkers: 'block' });

  test('FR-078 / TC-CHD-001 / TC-CHD-004: enrol once, scan, see You are in, back to Ready', async ({
    page,
  }) => {
    const api = await mockApi(page);
    await enrol(page);
    await scan(page, 'BKL-0042');
    await expect(page.getByText("Welcome! You're checked in", { exact: true })).toBeVisible();
    await expect(page.locator('main[data-family="youre_in"]')).toBeVisible();
    await expect(page.getByText('Show your code here', { exact: true })).toBeVisible({
      timeout: 6000,
    });
    expect(api.scans).toHaveLength(1);
    expect(api.scans[0]).toMatchObject({ value: 'BKL-0042', sequence: 1 });
    // TC-CHD-010: device bearer only, never cookies; credential never in localStorage.
    expect(api.cookies).toEqual([]);
    expect(api.authHeaders.filter((h) => h !== '').every((h) => h === `Bearer ${CREDENTIAL}`)).toBe(
      true,
    );
    const local = await page.evaluate(() => JSON.stringify({ ...localStorage }));
    expect(local).not.toContain(CREDENTIAL);
  });

  test('TC-OFF-001 / FR-099 / TC-CHD-011: offline scan is queued, survives a restart and is sent later', async ({
    page,
  }) => {
    const api = await mockApi(page);
    await enrol(page);
    await page.waitForTimeout(500); // roster cached
    api.online = false;
    await scan(page, 'BKL-0042');
    await expect(page.getByText("Welcome! You're checked in", { exact: true })).toBeVisible();
    await expect(page.getByRole('img', { name: 'স্টেশনে সংরক্ষিত' })).toBeVisible();
    expect(api.scans).toHaveLength(0);
    // Restart while offline: the station comes back enrolled with the scan still queued.
    await page.reload();
    await expect(page.getByText('Show your code here', { exact: true })).toBeVisible();
    await expect(page.getByRole('img', { name: 'স্টেশনে সংরক্ষিত' })).toBeVisible();
    api.online = true;
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await expect.poll(() => api.scans.length, { timeout: 10_000 }).toBe(1);
    expect(api.scans[0]).toMatchObject({ value: 'BKL-0042', offline: true });
    await expect(page.getByRole('img', { name: 'স্টেশনে সংরক্ষিত' })).toHaveCount(0);
  });

  test('FR-012 / TC-CHD-010: staff mode needs a staff sign-in, shows honest readiness wording and signs out on exit', async ({
    page,
  }) => {
    const api = await mockApi(page);
    await enrol(page);
    await scan(page, 'BKL-0042');
    await expect(page.getByText('Show your code here', { exact: true })).toBeVisible({
      timeout: 6000,
    });
    await page.keyboard.press('Control+Alt+Shift+S');
    await page.getByLabel(bn['auth.login_label']).fill(STAFF_LOGIN);
    await page.getByLabel(bn['auth.password_label']).fill('wrong password');
    await page.getByRole('button', { name: bn['auth.submit'] }).click();
    await expect(page.getByText(bn['auth.error_invalid'])).toBeVisible();
    await signInStaff(page);
    await expect(page.getByText('শিক্ষার্থীদের জন্য নয়')).toBeVisible();
    await expect(page.getByText('স্ক্যান ইনপুট: গ্রহণের জন্য প্রস্তুত')).toBeVisible();
    await expect(page.getByText('স্ক্যানার সংযুক্ত', { exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: 'স্ক্যানিংয়ে ফিরে যান' }).click();
    await expect(page.getByText('Show your code here', { exact: true })).toBeVisible();
    await expect.poll(() => api.signOuts).toEqual([STAFF_CSRF]);
    // The scans never carried a cookie or the staff session.
    expect(api.scans.length).toBeGreaterThan(0);
    expect(api.cookies).toEqual([]);
  });

  test('UX-024 / TC-UX-007: a scan helped by staff is sent as a normal scan marked assisted', async ({
    page,
  }) => {
    const api = await mockApi(page);
    await enrol(page);
    await page.keyboard.press('Control+Alt+Shift+S');
    await signInStaff(page);
    await page.getByRole('button', { name: bn['stn.assist.start'] }).first().click();
    await expect(page.getByText(bn['stn.assist.active'])).toBeVisible();
    await scan(page, 'BKL-0042');
    await expect(page.getByText("Welcome! You're checked in", { exact: true })).toBeVisible();
    await expect.poll(() => api.scans.length).toBe(1);
    expect(api.scans[0]).toMatchObject({ value: 'BKL-0042', assisted: true });
    await page.getByRole('button', { name: bn['stn.assist.stop'] }).click();
    await expect(page.getByText('শিক্ষার্থীদের জন্য নয়')).toBeVisible();
  });

  test('NFR-082 / TC-NFR-035: every station staff control is at least 44 x 44 px', async ({
    page,
  }) => {
    await mockApi(page);
    await enrol(page);
    await page.keyboard.press('Control+Alt+Shift+S');
    const dialogControls = await targetSizes(page, '[role="dialog"]');
    expect(dialogControls.length).toBeGreaterThanOrEqual(4);
    await signInStaff(page);
    await expect(page.getByText('শিক্ষার্থীদের জন্য নয়')).toBeVisible();
    for (const viewport of [
      { width: 1280, height: 800 },
      { width: 800, height: 1280 },
    ]) {
      await page.setViewportSize(viewport);
      const controls = await targetSizes(page, 'main.stn-staff');
      expect(controls.length).toBeGreaterThanOrEqual(8);
      const small = [...dialogControls, ...controls].filter((c) => c.w < 44 || c.h < 44);
      expect(small).toEqual([]);
    }
    await page.getByRole('button', { name: bn['stn.assist.start'] }).first().click();
    const bar = await targetSizes(page, '.stn-assist-bar');
    expect(bar).toHaveLength(1);
    expect(bar.filter((c) => c.w < 44 || c.h < 44)).toEqual([]);
  });

  test('UX-007: with reduced motion the result screen and spinner do not animate', async ({
    page,
  }) => {
    await mockApi(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await enrol(page);
    await scan(page, 'BKL-0042');
    await expect(page.locator('main[data-family="youre_in"]')).toBeVisible();
    const reduced = await page
      .locator('.stn-card')
      .evaluate((el) => getComputedStyle(el).animationName);
    expect(reduced).toBe('none');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.waitForTimeout(1100);
    await scan(page, 'BKL-0042');
    await expect(page.locator('.stn-card')).toBeVisible();
    const normal = await page
      .locator('.stn-card')
      .evaluate((el) => [
        getComputedStyle(el).animationName,
        getComputedStyle(el).animationIterationCount,
      ]);
    expect(normal).toEqual(['stn-appear', '1']);
  });

  test('NFR-002 / TC-NFR-001: offline confirmation from the station queue, p95 <= 300 ms and p99 <= 500 ms over 120 scans', async ({
    page,
    context,
  }, testInfo) => {
    test.setTimeout(420_000);
    const api = await mockApi(page);
    const codes = Array.from({ length: 120 }, (_, i) => `BKL-${String(5000 + i)}`);
    api.extraCodes = codes;
    await enrol(page);
    // The full roster is cached before the network goes away (FR-097).
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            new Promise<number>((resolve) => {
              const open = indexedDB.open('bkl-station');
              open.onsuccess = () => {
                const db = open.result;
                const name = [...db.objectStoreNames].find((n) => n.includes('roster'));
                if (!name) return resolve(0);
                const req = db.transaction(name).objectStore(name).count();
                req.onsuccess = () => resolve(req.result);
                req.onerror = () => resolve(0);
              };
              open.onerror = () => resolve(0);
            }),
        ),
      )
      .toBeGreaterThanOrEqual(121);
    await context.setOffline(true);
    api.online = false;
    await page.evaluate(() => performance.clearMeasures('bkl-station-confirm'));
    for (let i = 0; i < codes.length; i++) {
      await scan(page, codes[i]!);
      await expect
        .poll(() => page.evaluate(() => performance.getEntriesByName('bkl-station-confirm').length))
        .toBe(i + 1);
      // FR-007: the next code is taken 1 s after a result appeared; wait it out so that each
      // measure is the station's own confirmation time, not the deliberate queueing pause.
      await page.waitForTimeout(1050);
    }
    const measures = await page.evaluate(() =>
      performance.getEntriesByName('bkl-station-confirm').map((e) => ({
        ms: e.duration,
        saved: ((e as PerformanceMeasure).detail as { saved?: string } | null)?.saved ?? '',
      })),
    );
    await context.setOffline(false);
    expect(measures).toHaveLength(codes.length);
    expect(measures.every((m) => m.saved === 'station')).toBe(true);
    const sorted = measures.map((m) => m.ms).sort((a, b) => a - b);
    const pct = (p: number) =>
      sorted[Math.min(sorted.length, Math.ceil((p / 100) * sorted.length)) - 1]!;
    const report = {
      requirement: 'NFR-002',
      test_case: 'TC-NFR-001',
      scans: sorted.length,
      p50_ms: Math.round(pct(50) * 10) / 10,
      p95_ms: Math.round(pct(95) * 10) / 10,
      p99_ms: Math.round(pct(99) * 10) / 10,
      max_ms: Math.round(sorted.at(-1)! * 10) / 10,
      target: 'p95 <= 300 ms, p99 <= 500 ms (headless Chromium, network off)',
    };
    process.stdout.write(`NFR-002 station timing: ${JSON.stringify(report)}\n`);
    await testInfo.attach('nfr-002-station-timing.json', {
      body: JSON.stringify({ ...report, samples_ms: sorted }, null, 2),
      contentType: 'application/json',
    });
    expect(report.p95_ms).toBeLessThanOrEqual(300);
    expect(report.p99_ms).toBeLessThanOrEqual(500);
  });

  test('WCAG 2.2 AA: no axe violations on enrolment and Ready; Bangla reflows at 200% zoom', async ({
    page,
  }) => {
    await mockApi(page);
    // UX-008: reduced motion is honoured (no entrance animation), so contrast is checked at rest.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/station/');
    await expect(page.getByRole('heading', { name: 'এই স্টেশন চালু করুন' })).toBeVisible();
    const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
    expect((await new AxeBuilder({ page }).withTags(tags).analyze()).violations).toEqual([]);
    await enrol(page);
    expect((await new AxeBuilder({ page }).withTags(tags).analyze()).violations).toEqual([]);
    // 200% zoom on a 1280 px screen = 640 CSS px: no horizontal scrolling, both lines visible.
    await page.setViewportSize({ width: 640, height: 400 });
    await expect(page.getByText('কোড এখানে দেখাও', { exact: true })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});

test('IMP-014: the service worker serves the station app shell offline', async ({
  page,
  context,
}) => {
  await page.goto('/station/');
  await expect(page.getByRole('heading', { name: 'এই স্টেশন চালু করুন' })).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload(); // controlled by the service worker from now on
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'এই স্টেশন চালু করুন' })).toBeVisible();
  await context.setOffline(false);
});
