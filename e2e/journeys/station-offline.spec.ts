import {
  allScans,
  bn,
  CONFIRMED,
  codesFor,
  dhakaDate,
  en,
  enrolStation,
  expect,
  pairingCode,
  signInUi,
  stationReady,
  studentName,
  test,
  wedgeScan,
} from './support/fixtures.ts';

/**
 * Offline station journey (DOC-021 TC-E2E-007 "Offline day"; supporting TC-OFF-001,
 * TC-RES-002, TC-UAT-004; FR-008, FR-096..FR-099, BIZ-008). The restart of a station with children
 * present (TC-E2E-006) is station-restart.spec.ts; here the station restarts with scans queued.
 *
 * The kiosk loses its network (browser offline: every request fails, navigator.onLine is false),
 * five children scan with the keyboard-wedge scanner and each sees a normal confirmation with the
 * "Saved on station" mark; staff do not see them yet. The station is restarted (page reload) with
 * the queue waiting. When the network returns the queue syncs once and the staff Today view shows
 * the five children without a reload; the server marks the scans as captured offline.
 */

const SAVED = bn['stn.indicator.saved_on_station'];

test('TC-E2E-007 TC-OFF-001 TC-RES-002 FR-008 FR-096 FR-097 FR-099 BIZ-008 offline station: 5 scans saved, restart, sync on reconnect, staff view updates', async ({
  page,
  browser,
  hq,
}) => {
  test.setTimeout(240_000);
  const { center, codes } = await codesFor('offline');
  const five = codes.slice(0, 5);
  const names = await Promise.all(five.map((c) => studentName(hq, c.studentId)));

  const kiosk = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  try {
    const station = await kiosk.newPage();
    await enrolStation(station, await pairingCode(hq, center.centerId, 'Offline desk'));
    // The station downloads the student list after enrolment; wait until it is held locally
    // (offline scans are resolved against it, FR-097).
    await expect
      .poll(
        () =>
          station.evaluate(
            () =>
              new Promise<number>((resolve) => {
                const open = indexedDB.open('bkl-station');
                open.onerror = () => resolve(0);
                open.onsuccess = () => {
                  const db = open.result;
                  const names = Array.from(db.objectStoreNames);
                  const store = names.find((n) => /roster/i.test(n));
                  if (!store) {
                    db.close();
                    resolve(0);
                    return;
                  }
                  const req = db.transaction(store).objectStore(store).count();
                  req.onsuccess = () => {
                    resolve(req.result);
                    db.close();
                  };
                  req.onerror = () => {
                    resolve(0);
                    db.close();
                  };
                };
              }),
          ),
        { timeout: 30_000 },
      )
      .toBeGreaterThan(0);

    // None of the five is checked in at the server (by id: display names may repeat at a center).
    const ids = new Set(five.map((c) => c.studentId));
    const expectNotPresent = async (): Promise<void> => {
      const r = await hq.get<{ items: Array<{ student_id: string }> }>(
        `/api/v1/centers/${center.centerId}/present`,
      );
      expect(r.status).toBe(200);
      expect(r.body.items.filter((p) => ids.has(p.student_id))).toHaveLength(0);
    };

    // --- Staff watch Today (center lead of the same center) -------------------------------------
    await signInUi(page, 'center_lead', center.code);
    await page.goto('/staff/today');
    const present = page.getByRole('region', { name: en['tdy.zone.present'] });
    await expect(page.getByText(en['stf.fresh.live'], { exact: true }).first()).toBeVisible();

    // --- Network blocked at the kiosk --------------------------------------------------------
    await kiosk.setOffline(true);
    for (const c of five) {
      await wedgeScan(station, c.value);
      await expect(station.locator(CONFIRMED)).toBeVisible();
      await expect(station.getByText(en['stn.s3.arrival'], { exact: true })).toBeVisible();
      await expect(station.getByRole('img', { name: SAVED })).toBeVisible();
      await stationReady(station);
    }
    // Nothing reached the server: staff do not see the children yet.
    await expectNotPresent();

    // --- Restart mid-day with the queue waiting (TC-E2E-006, FR-008) ----------------------------
    // The kiosk reloads while the API is still unreachable (the dev server serves the app shell;
    // the production service worker is covered by e2e/resilience). Scans stay queued in IndexedDB.
    // Only API calls: the dev server also serves modules whose paths contain "/api/". The block is
    // in place before the network comes back, so the queue cannot slip out in between.
    await kiosk.route(
      (url) => url.pathname.startsWith('/api/'),
      (route) => route.abort('internetdisconnected'),
    );
    await kiosk.setOffline(false);
    await station.reload();
    await stationReady(station);
    await expect(station.getByRole('img', { name: SAVED })).toBeVisible();
    await expectNotPresent();

    // --- Network back: the queue syncs once (FR-099), staff see the children live ---------------
    await kiosk.unrouteAll({ behavior: 'ignoreErrors' });
    await station.evaluate(() => window.dispatchEvent(new Event('online')));
    await expect(station.getByRole('img', { name: SAVED })).toHaveCount(0, { timeout: 60_000 });
    for (const n of names) {
      await expect(present.getByText(n).first()).toBeVisible({ timeout: 30_000 });
    }

    const scans = await allScans(hq, center.centerId, dhakaDate());
    const mine = scans.filter((s) => s.student_id !== null && ids.has(s.student_id));
    expect(mine).toHaveLength(5);
    expect(mine.every((s) => s.outcome === 'arrival' && s.offline)).toBe(true);
  } finally {
    await kiosk.close();
  }
});
