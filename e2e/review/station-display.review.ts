import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Browser, Page } from '@playwright/test';
import { JRN_DIR } from '../journeys/support/env.ts';
import {
  account,
  apiStation,
  bn,
  codesFor,
  enrolStation,
  en,
  expect,
  freshTotp,
  pairingCode,
  stationReady,
  test,
  wedgeScan,
} from '../journeys/support/fixtures.ts';

/**
 * E-23 screenshot review of every child screen state (docs/privacy/evidence-pack.md E-23; NFR-056
 * "Validation: screenshot review of all station states"; FR-032, SEC-003, UX-005, TC-CHD-002;
 * mitigation of RISK-017 "station shows too much information").
 *
 * The real station PWA, enrolled with a pairing code on the real API (synthetic data), is driven
 * through S0-S12 and each state is
 *   1. saved as a screenshot (<JRN_DIR>/station-display/<state>.png) for the human review, and
 *   2. checked automatically: the child screen shows only station catalogue words (Bangla and
 *      English) and, on arrival and departure only, the approved short name. It never shows the code,
 *      the full name, the name in the other script, the student number, the consent reference, the
 *      internal ID, a reason code, a time, a duration or a count, and it has no photo (no <img>).
 *
 * States that need a fault are produced at the browser edge, never in product code: S0 with a
 * storage open that never answers, S8 with a storage open that fails, S2 with a scan request held for
 * 2 s, S9 with a scan request answered 422, S12 with the browser clock moved past the 5-minute idle
 * time. S10 is the real FR-011 rule (the same unknown code twice within 60 s).
 */

const OUT = join(JRN_DIR, 'station-display');

interface StudentDetail {
  student_id: string;
  display_name: string;
  display_name_alt: string | null;
  short_display_name: string;
  student_number: string | null;
  consent_reference: string | null;
}

interface StateRecord {
  state: string;
  family: string | null;
  icon: string | null;
  shortNameShown: string | null;
  screenshot: string;
  extraText: string;
  forbiddenFound: string[];
  images: number;
  ok: boolean;
}

const records: StateRecord[] = [];

/** Child-facing catalogue words: the S0-S12 messages and the station indicators, both languages. */
function childVocabulary(includeStaffNotes: boolean): string[] {
  const keys = (Object.keys(en) as Array<keyof typeof en>).filter((k) =>
    includeStaffNotes
      ? /^stn\.(s\d+|indicator|staff\.storage|update)\./.test(k)
      : /^stn\.(s\d+|indicator)\./.test(k),
  );
  const words = keys.flatMap((k) => [en[k], bn[k]]);
  // Longest first, so a message is removed before any shorter message it contains.
  return [...new Set(words)].sort((a, b) => b.length - a.length);
}

/** Everything a person can read or a screen reader can announce inside the child screen. */
async function childText(page: Page): Promise<{
  text: string;
  family: string | null;
  icon: string | null;
  images: number;
}> {
  return page.evaluate(() => {
    const main = document.querySelector('main');
    const attrs = main
      ? [...main.querySelectorAll('[aria-label],[title],[alt]')].flatMap((el) =>
          ['aria-label', 'title', 'alt']
            .map((a) => el.getAttribute(a))
            .filter((v): v is string => !!v),
        )
      : [];
    return {
      text: [main?.innerText ?? '', ...attrs].join('\n'),
      family: main?.getAttribute('data-family') ?? null,
      icon: main?.querySelector('svg[data-icon]')?.getAttribute('data-icon') ?? null,
      images: document.querySelectorAll('img, picture, video, canvas').length,
    };
  });
}

/** Screenshot and check one state. `name` is the short name allowed on this state, if any. */
async function review(
  page: Page,
  state: string,
  opts: { name?: string | null; forbidden: string[]; staffNotes?: boolean },
): Promise<void> {
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const file = join(OUT, `${state}.png`);
  await page.screenshot({ path: file });
  const seen = await childText(page);
  let rest = seen.text;
  for (const w of childVocabulary(opts.staffNotes === true)) rest = rest.split(w).join(' ');
  const shown = opts.name && rest.includes(opts.name) ? opts.name : null;
  if (opts.name) rest = rest.split(opts.name).join(' ');
  const extra = rest.replace(/[\s.,!?·-]+/g, ' ').trim();
  const forbiddenFound = opts.forbidden.filter((f) => f.length > 0 && seen.text.includes(f));
  // Times, durations and counts are digits (Latin or Bangla); the catalogue words have none.
  if (/[0-9০-৯]/.test(rest)) forbiddenFound.push('digits');
  const ok = extra === '' && forbiddenFound.length === 0 && seen.images === 0;
  records.push({
    state,
    family: seen.family,
    icon: seen.icon,
    shortNameShown: shown,
    screenshot: `station-display/${state}.png`,
    extraText: extra,
    forbiddenFound,
    images: seen.images,
    ok,
  });
  expect(extra, `${state}: text other than catalogue words and the short name`).toBe('');
  expect(forbiddenFound, `${state}: forbidden content on the child screen`).toEqual([]);
  expect(seen.images, `${state}: photos or images on the child screen`).toBe(0);
}

async function screen(page: Page, id: string, timeout = 15_000): Promise<void> {
  await expect(page.locator(`main[data-screen="${id}"]`)).toBeVisible({ timeout });
}

/** A station page whose storage is replaced before any app code runs (S0 / S8 only). */
async function faultyStoragePage(browser: Browser, mode: 'hang' | 'fail'): Promise<Page> {
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    serviceWorkers: 'block',
  });
  await ctx.addInitScript((m: string) => {
    const factory = window.indexedDB;
    const open = factory.open.bind(factory);
    Object.defineProperty(factory, 'open', {
      configurable: true,
      value: (name: string, version?: number) => {
        if (m === 'fail') throw new DOMException('storage blocked for the review', 'SecurityError');
        // A real open request whose events never reach the app: the station stays in S0.
        const request = open(`${name}-review-hang`, version);
        for (const type of ['success', 'error', 'upgradeneeded', 'blocked']) {
          request.addEventListener(type, (e) => e.stopImmediatePropagation());
        }
        return request;
      },
    });
  }, mode);
  const page = await ctx.newPage();
  await page.goto('/station/');
  return page;
}

/**
 * Capture time for an arrival earlier the same Dhaka business day (behind S4): two hours ago, but
 * not before 00:01 Dhaka and at least 6 minutes back (past the 5-minute arrival guard).
 */
function earlierArrivalToday(now: Date = new Date()): Date | null {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Dhaka',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const part = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  const sinceMidnightMs = ((part('hour') * 60 + part('minute')) * 60 + part('second')) * 1000;
  const at = Math.max(now.getTime() - 2 * 3_600_000, now.getTime() - sinceMidnightMs + 60_000);
  return now.getTime() - at >= 6 * 60_000 ? new Date(at) : null;
}

test.afterAll(async () => {
  await mkdir(OUT, { recursive: true });
  await writeFile(
    join(OUT, 'review.json'),
    `${JSON.stringify({ reviewedAt: new Date().toISOString(), states: records }, null, 2)}\n`,
  );
});

test('E-23 NFR-056 FR-032 SEC-003 TC-CHD-002 RISK-017 every child screen state S0-S12 shows only catalogue words and the approved short name', async ({
  browser,
  hq,
}) => {
  test.setTimeout(600_000);
  const arrivalAt = earlierArrivalToday();
  test.skip(
    arrivalAt === null,
    'less than 7 minutes after midnight in Dhaka: S4 needs an earlier arrival',
  );
  await mkdir(OUT, { recursive: true });

  const { center, codes } = await codesFor('display_review');
  const students = await Promise.all(
    codes.map(async (c) => {
      const r = await hq.get<StudentDetail>(`/api/v1/students/${c.studentId}`);
      expect(r.status).toBe(200);
      return { ...r.body, code: c.value };
    }),
  );
  // Everything about the children that must never reach the child screen.
  const forbiddenFor = (allowedShortName: string | null) =>
    students.flatMap((s) => [
      s.code,
      s.student_id,
      ...(s.display_name !== allowedShortName ? [s.display_name] : []),
      ...(s.display_name_alt && s.display_name_alt !== allowedShortName
        ? [s.display_name_alt]
        : []),
      ...(s.student_number ? [s.student_number] : []),
      ...(s.consent_reference ? [s.consent_reference] : []),
      ...['unknown', 'revoked', 'inactive', 'other_center', 'checked_out_today', 'invalid_input'],
    ]);
  const plain = forbiddenFor(null);

  // --- S0 starting (storage open never answers) and S8 resting (storage cannot be opened) --------
  const s0 = await faultyStoragePage(browser, 'hang');
  await screen(s0, 'S0');
  await review(s0, 'S0-starting', { forbidden: plain, staffNotes: true });
  await s0.context().close();
  const s8 = await faultyStoragePage(browser, 'fail');
  await screen(s8, 'S8');
  await review(s8, 'S8-resting', { forbidden: plain, staffNotes: true });
  await s8.context().close();

  // --- The enrolled kiosk ------------------------------------------------------------------------
  const kiosk = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  try {
    const page = await kiosk.newPage();
    await enrolStation(page, await pairingCode(hq, center.centerId, 'Display review'));
    await stationReady(page);
    await review(page, 'S1-ready', { forbidden: plain });

    const [a, b, c, d, e] = students;
    if (!a || !b || !c || !d || !e) throw new Error('five synthetic children expected');

    // S2 processing (the answer is held 2 s, the indicator shows after 1 s), then S3 arrival.
    let hold = true;
    await page.route('**/api/v1/scans', async (route) => {
      if (hold && !(route.request().postData() ?? '').includes('"batch"')) {
        await new Promise((r) => setTimeout(r, 2_000));
      }
      await route.continue();
    });
    await wedgeScan(page, a.code);
    await screen(page, 'S2');
    await review(page, 'S2-processing', { forbidden: plain });
    await screen(page, 'S3');
    await review(page, 'S3-arrival', {
      name: a.short_display_name,
      forbidden: forbiddenFor(a.short_display_name),
    });
    hold = false;
    await page.unroute('**/api/v1/scans');
    await stationReady(page);

    // S5 already done: the same child again within the repeat window.
    await wedgeScan(page, a.code);
    await screen(page, 'S5');
    await review(page, 'S5-already-done', { forbidden: plain });
    await stationReady(page);

    // S6 ask your teacher: an unknown code.
    const unknownOnce = `REVIEW-UNKNOWN-${Date.now().toString(36).toUpperCase()}`;
    await wedgeScan(page, unknownOnce);
    await screen(page, 'S6');
    await review(page, 'S6-ask-teacher', { forbidden: [...plain, unknownOnce] });
    await stationReady(page, 20_000);

    // S4 departure: the child arrived earlier today at another station of the center.
    const other = await apiStation(hq, center.centerId, 'Display review API');
    expect(await other.scan(b.code, arrivalAt!)).toEqual(['arrival']);
    await wedgeScan(page, b.code);
    await screen(page, 'S4');
    await review(page, 'S4-departure', {
      name: b.short_display_name,
      forbidden: forbiddenFor(b.short_display_name),
    });
    await stationReady(page);

    // S7 invalid identifier: shorter than the center's code pattern allows (FR-003, min 4).
    const invalid = 'RQ';
    await wedgeScan(page, invalid);
    await screen(page, 'S7');
    await review(page, 'S7-invalid', { forbidden: [...plain, invalid] });
    await stationReady(page, 20_000);

    // A success between failures keeps the FR-011 consecutive-failure rule out of the way.
    await wedgeScan(page, c.code);
    await screen(page, 'S3');
    await stationReady(page);

    // S9 not saved: the server refuses the scan for good (422) - nothing is stored.
    await page.route('**/api/v1/scans', async (route) => {
      if ((route.request().postData() ?? '').includes('"batch"')) return route.continue();
      await route.fulfill({
        status: 422,
        contentType: 'application/problem+json',
        body: JSON.stringify({
          type: 'about:blank',
          title: 'Refused for the display review',
          status: 422,
          code: 'validation-failed',
        }),
      });
    });
    await wedgeScan(page, d.code);
    await screen(page, 'S9');
    await review(page, 'S9-not-saved', { forbidden: plain });
    await page.unroute('**/api/v1/scans');
    await stationReady(page, 20_000);

    // S10 assistance required: the same unknown code twice within 60 s (FR-011).
    const unknownTwice = `REVIEW-TWICE-${Date.now().toString(36).toUpperCase()}`;
    await wedgeScan(page, unknownTwice);
    await screen(page, 'S6');
    await stationReady(page, 20_000);
    await wedgeScan(page, unknownTwice);
    await screen(page, 'S10');
    await review(page, 'S10-assistance', { forbidden: [...plain, unknownTwice] });
    await stationReady(page, 45_000);

    // S3 while offline: confirmed from the station queue, with the "saved on station" corner mark.
    await kiosk.setOffline(true);
    await wedgeScan(page, e.code);
    await screen(page, 'S3');
    await expect(page.locator('.stn-saved-mark')).toBeVisible();
    await review(page, 'S3-offline-saved-on-station', {
      name: e.short_display_name,
      forbidden: forbiddenFor(e.short_display_name),
    });
    await stationReady(page);
    await kiosk.setOffline(false);
    await page.evaluate(() => window.dispatchEvent(new Event('online')));

    // S11 staff mode: a real staff sign-in (password, then the authenticator code).
    const lead = await account('center_lead', center.code);
    await page.keyboard.press('Control+Alt+Shift+S');
    await page.getByLabel(bn['auth.login_label']).fill(lead.login);
    await page.getByLabel(bn['auth.password_label']).fill(lead.password);
    await page.getByRole('button', { name: bn['auth.submit'] }).click();
    await page
      .getByLabel(bn['auth.mfa_code_label'])
      .fill(await freshTotp(lead.login, lead.totpSecret));
    await page.getByRole('button', { name: bn['auth.mfa_submit'] }).click();
    await expect(page.getByText(bn['stn.s11.staff']).first()).toBeVisible();
    await page.screenshot({ path: join(OUT, 'S11-staff-mode.png') });
    // The staff panel is for staff; it still never shows a child's code, name or number.
    const panel = await page.evaluate(() => document.body.innerText);
    const leaks = plain.filter((f) => f.length > 3 && !/^[a-z_]+$/.test(f) && panel.includes(f));
    records.push({
      state: 'S11-staff-mode',
      family: 'staff',
      icon: null,
      shortNameShown: null,
      screenshot: 'station-display/S11-staff-mode.png',
      extraText: '(staff panel: staff words allowed)',
      forbiddenFound: leaks,
      images: 0,
      ok: leaks.length === 0,
    });
    expect(leaks, 'S11: child data on the staff panel').toEqual([]);
    await page.getByRole('button', { name: bn['stn.staff.exit'] }).click();
    await stationReady(page, 20_000);

    // S12 idle dimmed: the browser clock moves past the 5-minute idle time.
    await page.clock.install();
    const unknownLast = `REVIEW-IDLE-${Date.now().toString(36).toUpperCase()}`;
    await wedgeScan(page, unknownLast);
    await screen(page, 'S6');
    await page.clock.runFor(10_000);
    await stationReady(page);
    await page.clock.runFor(5 * 60_000 + 1_000);
    await screen(page, 'S12');
    await expect(page.locator('main[data-dimmed="true"]')).toBeVisible();
    await review(page, 'S12-idle-dimmed', { forbidden: [...plain, unknownLast] });
  } finally {
    await kiosk.close();
  }

  // Every state was reviewed.
  const states = records.map((r) => r.state.split('-')[0]);
  for (const id of [
    'S0',
    'S1',
    'S2',
    'S3',
    'S4',
    'S5',
    'S6',
    'S7',
    'S8',
    'S9',
    'S10',
    'S11',
    'S12',
  ]) {
    expect(states, `state ${id} reviewed`).toContain(id);
  }
});
