import {
  allScans,
  center as seededCenter,
  dhakaDate,
  en,
  enrolStation,
  expect,
  pairingCode,
  signInUi,
  stationReady,
  test,
  wedgeScan,
} from './support/fixtures.ts';
import { readFile } from 'node:fs/promises';
import { REPO_ROOT } from '../fixtures/env.ts';
import { jrnApiUrl } from './support/env.ts';

/**
 * Deployment smoke, automated rows (WP-G8; DOC-036 SMK-01..SMK-04, SMK-08, SMK-09; NFR-087,
 * OPS-007, FR-079, FR-010, FR-081, TC-STF-002, TC-STF-007). The full post-deploy checklist, with the
 * rows that need a real environment (backups, certificates), is docs/qa/smoke-checklist.md.
 * On the journey stack these run against the real API and web app; the same steps are the manual
 * script for staging and production.
 */

test('SMK-01 OPS-007 service is up: health, readiness, version and the sign-in page', async ({
  page,
  request,
}) => {
  const api = jrnApiUrl();
  const health = await request.get(`${api}/health`);
  expect(health.status()).toBe(200);
  expect(await health.json()).toEqual({ status: 'ok' });
  const ready = await request.get(`${api}/ready`);
  expect(ready.status()).toBe(200);
  const readyBody = (await ready.json()) as { status: string; schema_version: string | null };
  expect(readyBody.status).toBe('ready');
  const version = await request.get(`${api}/api/v1/ops/version`);
  expect(version.status()).toBe(200);
  const v = (await version.json()) as { service: string; version: string; schema_version: string };
  expect(v.service).toBe('bkl-api');
  // "Version shown matches the release" (DOC-036 SMK-01): the API package being released.
  const release = JSON.parse(await readFile(`${REPO_ROOT}/apps/api/package.json`, 'utf8')) as {
    version: string;
  };
  expect(v.version).toBe(release.version);
  // The running schema is the one the readiness probe checked (no half-migrated release).
  expect(v.schema_version).toBe(readyBody.schema_version);
  await page.goto('/staff/sign-in');
  await expect(page.getByRole('button', { name: 'English', exact: true })).toBeVisible();
});

test('SMK-02 TC-STF-007 sign-in per role lands on the home screen, MFA prompted where required', async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const c = await seededCenter(1);
  for (const [role, home] of [
    ['center_lead', /\/staff\/today$/],
    ['hq_admin', /\/staff\/[a-z-]+$/],
  ] as const) {
    const context = await browser.newContext();
    try {
      const page = await context.newPage();
      // signInUi fails unless the 6-digit code step is shown (MFA is required for these roles).
      await signInUi(page, role, role === 'center_lead' ? c.code : undefined);
      await expect(page).toHaveURL(home);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    } finally {
      await context.close();
    }
  }
});

test('SMK-03 SMK-04 SMK-08 SMK-09 FR-079 FR-010 FR-081 TC-STF-002 station connects, test card verifies, unknown code is refused, Today is Live', async ({
  page,
  browser,
  hq,
}) => {
  test.setTimeout(180_000);
  const c = await seededCenter(1);
  const kiosk = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  try {
    const station = await kiosk.newPage();
    const started = Date.now();
    await enrolStation(station, await pairingCode(hq, c.centerId, 'Smoke desk'));

    // SMK-03: heartbeat seen within 60 s, with the app version.
    let deviceId = '';
    await expect
      .poll(
        async () => {
          const r = await hq.get<{
            items: Array<{
              device_id: string;
              label: string;
              last_seen_at: string | null;
              app_version: string | null;
            }>;
          }>(`/api/v1/centers/${c.centerId}/stations`);
          const mine = r.body.items.find((d) => d.label.startsWith('Smoke desk'));
          deviceId = mine?.device_id ?? '';
          return mine?.last_seen_at && mine.app_version ? 'seen' : 'not yet';
        },
        { timeout: 60_000 },
      )
      .toBe('seen');
    expect(Date.now() - started).toBeLessThan(90_000);

    // SMK-04: the center's test card verifies the scanner; no attendance is created. Other journeys
    // scan at this center at the same time, so "no attendance" is checked on this station's own
    // scans, not on the center's present count.
    await wedgeScan(station, c.testCard);
    await expect
      .poll(
        async () => {
          const r = await hq.get<{
            items: Array<{ device_id: string; test_card_verified_at: string | null }>;
          }>(`/api/v1/centers/${c.centerId}/stations`);
          return r.body.items.find((d) => d.device_id === deviceId)?.test_card_verified_at ?? null;
        },
        { timeout: 60_000 },
      )
      .not.toBeNull();
    // The station shows a result for the card (not "not saved") and returns to Ready.
    await expect(station.locator('main[data-screen="S9"]')).toHaveCount(0);
    const ownScans = (await allScans(hq, c.centerId, dhakaDate())).filter(
      (s) => s.device_id === deviceId,
    );
    // A test card is a readiness check, never an attendance scan (FR-010): no raw scan at all.
    expect(ownScans).toHaveLength(0);
    // ... and it is in the audit log as the station's self-test.
    const selfTest = await hq.get<{ items: Array<{ action: string }> }>(
      `/api/v1/audit-log?object_id=${deviceId}&action=station.self_test`,
    );
    expect(selfTest.status).toBe(200);
    expect(selfTest.body.items).toHaveLength(1);

    // SMK-08: an unknown test code says "ask your teacher".
    await stationReady(station, 30_000);
    await wedgeScan(station, `TEST-QR-SMOKE-${Date.now().toString(36).toUpperCase()}`);
    await expect(station.getByText(en['stn.s6.ask'], { exact: true })).toBeVisible();

    // SMK-09: Today shows Live; when the staff browser loses the server it turns away from Live.
    // Blocking only the SSE stream is not enough: the 5 s polling fallback (apps/web/src/shared/
    // api/live.ts) keeps confirming the data, which correctly stays "Live". So the whole network of
    // the staff browser is cut, then restored.
    await signInUi(page, 'center_lead', c.code);
    await page.goto('/staff/today');
    const status = page.getByRole('banner').getByRole('status').first();
    await expect(status).toHaveText(en['stf.fresh.live']);
    await page.context().setOffline(true);
    await expect(status).toHaveText(
      new RegExp(
        [
          en['stf.fresh.delayed'],
          en['stf.fresh.stale'],
          en['stf.fresh.offline'],
          en['stf.fresh.never'],
        ].join('|'),
      ),
      { timeout: 60_000 },
    );
    await page.context().setOffline(false);
    await expect(status).toHaveText(en['stf.fresh.live'], { timeout: 60_000 });
  } finally {
    await kiosk.close();
  }
});
