import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page, type Route } from '@playwright/test';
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
}

interface MockApi {
  online: boolean;
  scans: Envelope[];
  heartbeats: Record<string, unknown>[];
  authHeaders: string[];
  cookies: string[];
}

function rosterHash(value: string): string {
  return createHmac('sha256', Buffer.from(SALT, 'base64')).update(value).digest('hex');
}

async function mockApi(page: Page): Promise<MockApi> {
  const api: MockApi = { online: true, scans: [], heartbeats: [], authHeaders: [], cookies: [] };
  const reply = (route: Route, status: number, body: unknown) =>
    route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
  await page.route('**/api/v1/**', async (route) => {
    const req = route.request();
    if (!api.online) return route.abort('internetdisconnected');
    const url = new URL(req.url());
    const headers = req.headers();
    api.authHeaders.push(headers.authorization ?? '');
    if (headers.cookie) api.cookies.push(headers.cookie);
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

  test('FR-012: staff mode needs the PIN and shows honest readiness wording', async ({ page }) => {
    await mockApi(page);
    await enrol(page);
    await scan(page, 'BKL-0042');
    await expect(page.getByText('Show your code here', { exact: true })).toBeVisible({
      timeout: 6000,
    });
    await page.keyboard.press('Control+Alt+Shift+S');
    await page.getByLabel('স্টেশনের কর্মী পিন লিখুন').fill(PIN);
    await page.getByRole('button', { name: 'খুলুন' }).click();
    await expect(page.getByText('শিক্ষার্থীদের জন্য নয়')).toBeVisible();
    await expect(page.getByText('স্ক্যান ইনপুট: গ্রহণের জন্য প্রস্তুত')).toBeVisible();
    await expect(page.getByText('স্ক্যানার সংযুক্ত', { exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: 'স্ক্যানিংয়ে ফিরে যান' }).click();
    await expect(page.getByText('Show your code here', { exact: true })).toBeVisible();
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
