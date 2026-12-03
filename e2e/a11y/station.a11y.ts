import { expect, test, type Page } from '@playwright/test';
import { translate, type MessageKey } from '../../packages/contracts/src/index.ts';
import { postScans, SequenceSource, uuidV7 } from '../../tools/testdata/src/api-load.ts';
import { a11yCenter, freshTotp, signInApi, staffAccount } from './fixtures/session.ts';
import { a11yApiUrl } from './fixtures/stack.ts';
import { auditScreen, auditTransient } from './lib/checks.ts';

/**
 * Station kiosk accessibility (TC-ACC-001, TC-CHD-008, NFR-083, NFR-086, DOC-042 §5 ACC-C02/C03/C09)
 * against the REAL API: the station is enrolled with a one-time pairing code issued through the
 * staff API, then real scans drive the child states S1 Ready, S3 You're in, S4 Goodbye,
 * S5 Already done, S6 Ask your teacher, S3 offline (saved on station), and the staff sign-in dialog
 * and staff panel. Child screens have no headings and no focus stops by design (closed kiosk,
 * EN 301 549 5.1): they are checked with axe, structure and reflow at 1280, 640 (200%) and 320 px.
 */

const PIN = '739214';
const bn = (k: MessageKey) => translate('bn', k);
const en = (k: MessageKey) => translate('en', k);
const sequences = new SequenceSource();

async function scan(page: Page, value: string): Promise<void> {
  await page.keyboard.type(value, { delay: 5 });
  await page.keyboard.press('Enter');
}

async function family(page: Page, name: string): Promise<void> {
  await expect(page.locator(`main[data-family="${name}"]`)).toBeVisible({ timeout: 10_000 });
}

/**
 * Capture time for the earlier arrival behind S4 Goodbye: two hours ago, but never before the
 * current Dhaka business day (a scan from yesterday would make today's scan a new arrival), and at
 * least 6 minutes back so the 5-minute arrival guard has passed.
 */
function earlierArrivalToday(now: Date = new Date()): Date | null {
  const dhaka = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Dhaka',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const part = (t: string) => Number(dhaka.find((p) => p.type === t)?.value ?? 0);
  const sinceMidnightMs = ((part('hour') * 60 + part('minute')) * 60 + part('second')) * 1000;
  const startOfDayPlusMinute = now.getTime() - sinceMidnightMs + 60_000;
  const at = Math.max(now.getTime() - 2 * 60 * 60_000, startOfDayPlusMinute);
  return now.getTime() - at >= 6 * 60_000 ? new Date(at) : null;
}

async function ready(page: Page): Promise<void> {
  await expect(page.getByText(en('stn.s1.ready'), { exact: true })).toBeVisible({
    timeout: 15_000,
  });
}

test.describe('station kiosk', () => {
  test.use({ serviceWorkers: 'block' });

  test('TC-ACC-001 TC-CHD-008 FR-107 enrolment, child states, staff sign-in and panel', async ({
    page,
    request,
  }, info) => {
    test.setTimeout(300_000);
    // S4 needs an arrival earlier the same Dhaka day: decided before anything is written.
    test.skip(
      earlierArrivalToday() === null,
      'less than 7 minutes after midnight in Dhaka: no same-day arrival can be placed before S4',
    );
    // The station center: the record-keeping specs (fixtures/arrange.ts) use the other center.
    const center = await a11yCenter('station');
    const lead = await staffAccount('center_lead', center.code);
    const staff = await signInApi(request, 'center_lead', center.code);
    const enrol = await staff.post('/api/v1/devices/enrolment', {
      center_id: center.centerId,
      label: 'A11y station',
    });
    expect(enrol.status).toBe(201);
    const pairing = (enrol.body as { pairing_code: string }).pairing_code;

    // Enrolment screen (staff-facing, Bangla first).
    await page.goto('/station/');
    await expect(page.getByRole('heading', { name: bn('stn.enrol.title') })).toBeVisible();
    await auditScreen(page, info, {
      screen: 'station-enrolment',
      lang: 'bn',
      settle: async () => {
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
      },
    });
    await page.getByLabel(bn('stn.enrol.code')).fill(pairing);
    await page.getByLabel(bn('stn.enrol.pin'), { exact: true }).fill(PIN);
    await page.getByLabel(bn('stn.enrol.pin_again')).fill(PIN);
    await page.getByRole('button', { name: bn('stn.enrol.submit') }).click();
    await ready(page);
    await page.waitForTimeout(1500); // roster cached for the offline check

    // Children without a visit today only: a re-run on the same database (a retry, reused
    // servers) never scans a child whose earlier arrival would turn S3 into S5 or S4.
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(new Date());
    const visited = await staff.get(
      `/api/v1/centers/${center.centerId}/sessions?date=${today}&limit=200`,
    );
    expect(visited.status).toBe(200);
    const seen = new Set(
      (visited.body as { items: Array<{ student_id: string }> }).items.map((s) => s.student_id),
    );
    const codes = center.codes.filter((c) => !seen.has(c.studentId)).map((c) => c.value);
    let next = 0;
    const freshCode = () => {
      const v = codes[next++];
      if (!v) throw new Error('not enough synthetic codes');
      return v;
    };

    for (const vp of [
      { width: 1280, height: 800 },
      { width: 640, height: 400 },
      { width: 320, height: 640 },
    ]) {
      await page.setViewportSize(vp);
      const tag = `${vp.width}`;
      const withAxe = vp.width === 1280 || vp.width === 320;
      await ready(page);
      await auditTransient(page, info, { screen: `station-S1-ready-${tag}`, lang: 'bn' });

      // S3 You're in, then S5 Already done for the same child (BR-ATT repeat window).
      const arrival = freshCode();
      await scan(page, arrival);
      await family(page, 'youre_in');
      await auditTransient(page, info, {
        screen: `station-S3-arrival-${tag}`,
        lang: 'bn',
        axe: withAxe,
      });
      await ready(page);
      await scan(page, arrival);
      await family(page, 'already_done');
      await auditTransient(page, info, {
        screen: `station-S5-already-${tag}`,
        lang: 'bn',
        axe: withAxe,
      });
      await ready(page);

      // S4 Goodbye: the child arrived two hours ago at another station of the center.
      const leaving = freshCode();
      const device = center.devices[0]!;
      const at = earlierArrivalToday()!;
      const id = uuidV7(at.getTime());
      const first = await postScans(
        (url, init) => fetch(url, init),
        a11yApiUrl(),
        device.token,
        {
          event_id: id,
          station_id: device.deviceId,
          occurred_at: at.toISOString(),
          sequence: sequences.take(device.deviceId),
          value: leaving,
        },
        id,
      );
      expect(first.outcomes).toEqual(['arrival']);
      await scan(page, leaving);
      await family(page, 'goodbye');
      await auditTransient(page, info, {
        screen: `station-S4-departure-${tag}`,
        lang: 'bn',
        axe: withAxe,
      });
      await ready(page);

      // S6 Ask your teacher (unknown code).
      await scan(page, `XQ-UNKNOWN-${tag}-0001`);
      await family(page, 'ask_teacher');
      await auditTransient(page, info, {
        screen: `station-S6-ask-teacher-${tag}`,
        lang: 'bn',
        axe: withAxe,
      });
      await ready(page);
    }

    // Offline: the scan is kept on the station (corner mark has a text alternative, NFR-083).
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.context().setOffline(true);
    await scan(page, freshCode());
    await family(page, 'youre_in');
    await expect(
      page.getByRole('img', { name: bn('stn.indicator.saved_on_station') }),
    ).toBeVisible();
    await auditTransient(page, info, { screen: 'station-S3-offline-1280', lang: 'bn' });
    await ready(page);
    await page.context().setOffline(false);
    await page.evaluate(() => window.dispatchEvent(new Event('online')));

    // Staff sign-in dialog and staff panel (keyboard operable, FR-012). Station staff mode is a
    // real staff sign-in (password, then the authenticator code for roles that need MFA).
    await page.keyboard.press('Control+Alt+Shift+S');
    await expect(page.getByLabel(bn('auth.login_label'))).toBeVisible();
    await auditScreen(page, info, {
      screen: 'station-staff-sign-in-dialog',
      lang: 'bn',
      requireH1: false,
      reflow: false,
      settle: async () => undefined,
    });
    await page.getByLabel(bn('auth.login_label')).fill(lead.login);
    await page.getByLabel(bn('auth.password_label')).fill(lead.password);
    await page.getByRole('button', { name: bn('auth.submit') }).click();
    await expect(page.getByLabel(bn('auth.mfa_code_label'))).toBeVisible();
    await auditScreen(page, info, {
      screen: 'station-staff-mfa-step',
      lang: 'bn',
      requireH1: false,
      reflow: false,
      settle: async () => undefined,
    });
    await page
      .getByLabel(bn('auth.mfa_code_label'))
      .fill(await freshTotp(lead.login, lead.totpSecret));
    await page.getByRole('button', { name: bn('auth.mfa_submit') }).click();
    await expect(page.getByText(bn('stn.s11.staff'))).toBeVisible();
    await auditScreen(page, info, {
      screen: 'station-staff-panel',
      lang: 'bn',
      settle: async () => {
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
      },
    });
  });
});
