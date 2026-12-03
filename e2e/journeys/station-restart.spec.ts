import {
  allScans,
  bn,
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
 * Restart mid-day (DOC-021 TC-E2E-006, Track 21 E2E-06; FR-008, BIZ-008; supporting TC-RES-002).
 *
 * Twelve children arrive at the kiosk with the keyboard-wedge scanner. The station browser is then
 * closed and started again from its saved profile (cookies, local storage and IndexedDB carried
 * over, as a persistent kiosk profile does after a computer restart). Reconciliation, as Track 21
 * asks: all 12 are still present after the restart, the station comes back to Ready without being
 * enrolled again, and children who scan again are told "already scanned" - no duplicate arrivals.
 */

test('TC-E2E-006 FR-008 BIZ-008 restart mid-day with 12 present: all still present, no duplicates', async ({
  page,
  browser,
  hq,
}) => {
  test.setTimeout(300_000);
  const { center, codes } = await codesFor('restart');
  expect(codes).toHaveLength(12);
  const ids = new Set(codes.map((c) => c.studentId));
  const names = await Promise.all(codes.map((c) => studentName(hq, c.studentId)));

  let kiosk = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  try {
    let station = await kiosk.newPage();
    await enrolStation(station, await pairingCode(hq, center.centerId, 'Restart desk'));

    // --- 12 arrivals --------------------------------------------------------------------------
    for (const c of codes) {
      await wedgeScan(station, c.value);
      await expect(station.getByText(en['stn.s3.arrival'], { exact: true })).toBeVisible();
      await stationReady(station);
    }
    const presentIds = async (): Promise<string[]> => {
      const r = await hq.get<{ items: Array<{ student_id: string }> }>(
        `/api/v1/centers/${center.centerId}/present`,
      );
      expect(r.status).toBe(200);
      return r.body.items.map((p) => p.student_id).filter((id) => ids.has(id));
    };
    await expect.poll(async () => (await presentIds()).length).toBe(12);

    // --- Restart: the browser closes and starts again from the same profile ---------------------
    const profile = await kiosk.storageState({ indexedDB: true });
    await kiosk.close();
    kiosk = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      storageState: profile,
    });
    station = await kiosk.newPage();
    await station.goto('/station/');
    // Back to Ready with no enrolment screen: the station kept its identity (FR-008).
    await stationReady(station, 30_000);
    await expect(station.getByRole('heading', { name: bn['stn.enrol.title'] })).toHaveCount(0);

    // --- All 12 still present, for the server and on the staff Today screen ---------------------
    expect((await presentIds()).sort()).toEqual([...ids].sort());
    await signInUi(page, 'center_lead', center.code);
    await page.goto('/staff/today');
    const present = page.getByRole('region', { name: en['tdy.zone.present'] });
    for (const n of names) await expect(present.getByText(n).first()).toBeVisible();

    // --- Children scan again after the restart: "already scanned", no second arrival -------------
    for (const c of codes.slice(0, 3)) {
      await wedgeScan(station, c.value);
      await expect(station.getByText(en['stn.s5.already'], { exact: true })).toBeVisible();
      await stationReady(station);
    }

    // --- Reconcile: one open visit per child, 12 arrivals + 3 ignored repeats, nothing lost -------
    const sessions = await hq.get<{ items: Array<{ student_id: string; state: string }> }>(
      `/api/v1/centers/${center.centerId}/sessions?date=${dhakaDate()}&limit=200`,
    );
    expect(sessions.status).toBe(200);
    const mine = sessions.body.items.filter((s) => ids.has(s.student_id));
    expect(mine).toHaveLength(12);
    expect(new Set(mine.map((s) => s.student_id)).size).toBe(12);
    expect(mine.every((s) => s.state === 'open')).toBe(true);
    const scans = (await allScans(hq, center.centerId, dhakaDate())).filter(
      (s) => s.student_id !== null && ids.has(s.student_id),
    );
    expect(scans.filter((s) => s.outcome === 'arrival')).toHaveLength(12);
    expect(scans.filter((s) => s.outcome === 'ignored_repeat')).toHaveLength(3);
    expect(scans).toHaveLength(15);
    expect((await presentIds()).length).toBe(12);
  } finally {
    await kiosk.close();
  }
});
