import { type Page } from '@playwright/test';
import {
  center as seededCenter,
  en,
  enrolStation,
  expect,
  pairingCode,
  signInUi,
  stationReady,
  test,
} from './support/fixtures.ts';

/**
 * Supported-configuration matrix, automated part (WP-G8; TC-NFR-036 for NFR-087, TC-NFR-034 for
 * NFR-079, HW-006). The rows that need real hardware (Windows 10/11 kiosk, Edge, scanner models)
 * are manual - see docs/qa/supported-configurations.md. Here, on the CI Chromium:
 *   - staff screens at the supported sizes (1366x768 laptop, 1920x1080, 10-inch tablet both ways,
 *     phone) show the page heading and navigation with no horizontal page scroll;
 *   - the station at its minimum screen (1024x768) and at 1280x800/1920x1080 shows the Ready screen
 *     without scrolling.
 * The browser version under test is recorded as an annotation for the report.
 */

const STAFF_SIZES = [
  { name: 'laptop 1366x768', width: 1366, height: 768 },
  { name: 'desktop 1920x1080', width: 1920, height: 1080 },
  { name: 'tablet 10-inch landscape 1280x800', width: 1280, height: 800 },
  { name: 'tablet 10-inch portrait 800x1280', width: 800, height: 1280 },
  { name: 'phone 390x844', width: 390, height: 844 },
] as const;

const STATION_SIZES = [
  { name: 'station minimum 1024x768', width: 1024, height: 768 },
  { name: 'station 1280x800', width: 1280, height: 800 },
  { name: 'station 1920x1080', width: 1920, height: 1080 },
] as const;

async function horizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}

/** The elements that stick out to the right of the viewport (for the failure message). */
async function overflowingElements(page: Page): Promise<string> {
  return page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    return Array.from(document.querySelectorAll('body *'))
      .filter((el) => el.getBoundingClientRect().right > width + 0.5)
      .slice(0, 5)
      .map((el) => {
        const cls = typeof el.className === 'string' ? el.className.split(' ')[0] : '';
        return `${el.tagName.toLowerCase()}${cls ? `.${cls}` : ''} right=${Math.round(el.getBoundingClientRect().right)}`;
      })
      .join(', ');
  });
}

test('TC-NFR-036 TC-NFR-034 NFR-087 NFR-079 staff screens at the supported sizes have no horizontal scroll', async ({
  page,
  browser,
}) => {
  test.info().annotations.push({ type: 'browser', description: `chromium ${browser.version()}` });
  const c = await seededCenter(0);
  await signInUi(page, 'center_lead', c.code);
  for (const size of STAFF_SIZES) {
    await page.setViewportSize({ width: size.width, height: size.height });
    for (const path of ['/staff/today', '/staff/students', '/staff/history', '/staff/reports']) {
      await page.goto(path);
      await expect(
        page.getByRole('heading', { level: 1 }).first(),
        `${size.name} ${path}`,
      ).toBeVisible();
      // Settled layout (data loaded), not a frame during loading.
      await expect
        .poll(() => horizontalOverflow(page), {
          message: `${size.name} ${path}: horizontal scroll`,
          timeout: 5_000,
        })
        .toBeLessThanOrEqual(0)
        .catch(async (err: unknown) => {
          throw new Error(
            `${size.name} ${path}: page scrolls sideways; widest: ${await overflowingElements(page)}`,
            { cause: err },
          );
        });
    }
    // Navigation is reachable at every size: the side bar, or the phone's bottom bar
    // ("Quick navigation" with a "More" button).
    const visibleNavs: string[] = [];
    for (const nav of await page.getByRole('navigation').all()) {
      if (await nav.isVisible()) visibleNavs.push((await nav.getAttribute('aria-label')) ?? '');
    }
    expect(visibleNavs.length, `${size.name}: a navigation landmark is visible`).toBeGreaterThan(0);
  }
});

test('TC-NFR-036 HW-006 station Ready screen fits the supported station screens', async ({
  browser,
  hq,
}) => {
  const c = await seededCenter(1);
  const kiosk = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  try {
    const station = await kiosk.newPage();
    await enrolStation(station, await pairingCode(hq, c.centerId, 'Matrix desk'));
    for (const size of STATION_SIZES) {
      await station.setViewportSize({ width: size.width, height: size.height });
      await stationReady(station);
      const ready = station.getByText(en['stn.s1.ready'], { exact: true });
      await expect(ready, size.name).toBeInViewport();
      expect(await horizontalOverflow(station), size.name).toBeLessThanOrEqual(0);
      const vertical = await station.evaluate(
        () => document.documentElement.scrollHeight - document.documentElement.clientHeight,
      );
      expect(vertical, `${size.name}: no vertical scroll on the child screen`).toBeLessThanOrEqual(
        0,
      );
    }
  } finally {
    await kiosk.close();
  }
});
