import {
  codesFor,
  dhakaDate,
  en,
  enrolStation,
  expect,
  signInApi,
  signInUi,
  stationReady,
  studentName,
  test,
  wedgeScan,
  type StaffApi,
} from './support/fixtures.ts';

/**
 * Station day journeys (DOC-021 TC-E2E-001, TC-E2E-002; supporting TC-ARR-001/002, TC-DEP-001,
 * TC-DUP-001, TC-STF-001; FR-001, FR-018, FR-019, FR-020, FR-036, FR-037; BIZ-001, BIZ-002).
 *
 * A Center Lead adds a station in the staff app, the kiosk PWA is enrolled with the pairing code,
 * children scan with a keyboard-wedge scanner (characters + Enter) and the lead watches Today update
 * live (SSE, no reload). The guards are lowered to their minimum (30 s) for the run so a departure
 * can be scanned within the test; the rules themselves are unchanged.
 */

test.describe.configure({ mode: 'serial' });

async function lowerGuards(hq: StaffApi, centerId: string): Promise<void> {
  const r = await hq.patch(`/api/v1/centers/${centerId}/settings`, {
    values: { arrival_guard_s: 30, departure_guard_s: 30 },
    reason: 'E2E journey: guards at their minimum so a departure fits in the test',
  });
  expect(r.status, JSON.stringify(r.body)).toBe(200);
}

interface ScanRow {
  outcome: string;
  value_masked?: string;
  student_id?: string | null;
}

test('TC-E2E-001 TC-ARR-001 TC-ARR-002 TC-DEP-001 TC-DUP-001 FR-001 FR-018 FR-020 FR-036 FR-037 station enrolment, arrival, repeat ignored, departure; Today shows it live', async ({
  page,
  browser,
  hq,
}) => {
  test.setTimeout(240_000);
  const { center, codes } = await codesFor('station_day');
  await lowerGuards(hq, center.centerId);
  const child = codes[0]!;
  const name = await studentName(hq, child.studentId);

  // --- Center Lead adds a station (W21, FR-001/FR-078) and reads the one-time pairing code -------
  await signInUi(page, 'center_lead', center.code);
  await page.goto('/staff/devices');
  await expect(page.getByRole('heading', { level: 1, name: en['stf.nav.devices'] })).toBeVisible();
  await page.getByRole('button', { name: en['dev.enrol'] }).click();
  const panel = page.getByRole('dialog', { name: en['dev.enrol_title'] });
  const label = `Entrance ${Date.now().toString(36).slice(-5)}`;
  await panel.getByRole('textbox', { name: new RegExp(`^${en['dev.label']}`) }).fill(label);
  await panel.getByRole('button', { name: en['dev.enrol_submit'] }).click();
  const codeDialog = page.getByRole('dialog', { name: `Pairing code for ${label}` });
  const pairing = (
    await codeDialog.getByRole('status', { name: en['dev.code_label'] }).innerText()
  ).trim();
  expect(pairing).toMatch(/^[A-Za-z0-9-]{4,32}$/);

  // --- The kiosk (its own browser profile) is enrolled with the code ---------------------------
  const kiosk = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  try {
    const station = await kiosk.newPage();
    await enrolStation(station, pairing);
    await codeDialog.getByRole('button', { name: en['dev.code_done'] }).click();
    await expect(page.getByRole('heading', { name: label })).toBeVisible();

    // --- Today, live ----------------------------------------------------------------------------
    await page.goto('/staff/today');
    await expect(page.getByRole('heading', { level: 1, name: en['stf.nav.today'] })).toBeVisible();
    const present = page.getByRole('region', { name: en['tdy.zone.present'] });
    const activity = page.getByRole('region', { name: en['tdy.zone.activity'] });
    await expect(page.getByText(en['stf.fresh.live'], { exact: true }).first()).toBeVisible();
    // Display names may repeat at a center: the UI absence checks hold only for a unique name.
    const nameIsUnique = async (): Promise<boolean> => {
      const r = await hq.get<{ items: Array<{ student_id: string; display_name: string }> }>(
        `/api/v1/centers/${center.centerId}/present`,
      );
      return !r.body.items.some((p) => p.student_id !== child.studentId && p.display_name === name);
    };
    if (await nameIsUnique()) await expect(present.getByText(name)).toHaveCount(0);

    // --- First scan of the day: arrival (TC-ARR-001, FR-018) -----------------------------------
    const arrivedAt = Date.now();
    await wedgeScan(station, child.value);
    await expect(station.getByText(en['stn.s3.arrival'], { exact: true })).toBeVisible();
    // Today updates without a reload (TC-ARR-002, FR-036/FR-037).
    await expect(present.getByText(name).first()).toBeVisible();
    await expect(activity.getByText(name).first()).toBeVisible();

    // --- Repeat within the arrival guard: ignored, "You already scanned" (TC-DUP-001, FR-020) ---
    await stationReady(station);
    await wedgeScan(station, child.value);
    await expect(station.getByText(en['stn.s5.already'], { exact: true })).toBeVisible();
    await stationReady(station);

    // --- After the guard: departure (TC-DEP-001) ------------------------------------------------
    const wait = arrivedAt + 31_000 - Date.now();
    if (wait > 0) await station.waitForTimeout(wait);
    await wedgeScan(station, child.value);
    await expect(station.getByText(en['stn.s4.departure'], { exact: true })).toBeVisible();
    if (await nameIsUnique()) await expect(present.getByText(name)).toHaveCount(0);

    // --- Repeat within the departure guard: ignored (BR-ATT-010) ---------------------------------
    await stationReady(station);
    await wedgeScan(station, child.value);
    await expect(station.getByText(en['stn.s5.already'], { exact: true })).toBeVisible();

    // --- Reconcile with the server: one closed visit, four raw scans ----------------------------
    const sessions = await hq.get<{
      items: Array<{ student_id: string; state: string; departure: unknown }>;
    }>(`/api/v1/centers/${center.centerId}/sessions?date=${dhakaDate()}&limit=200`);
    expect(sessions.status).toBe(200);
    const mine = sessions.body.items.filter((s) => s.student_id === child.studentId);
    expect(mine).toHaveLength(1);
    expect(mine[0]!.state).toBe('closed');
    expect(mine[0]!.departure).not.toBeNull();
    const scans = await hq.get<{ items: ScanRow[] }>(
      `/api/v1/centers/${center.centerId}/scans?date=${dhakaDate()}&limit=200`,
    );
    expect(scans.status).toBe(200);
    const outcomes = scans.body.items
      .filter((s) => s.student_id === child.studentId)
      .map((s) => s.outcome)
      .sort();
    expect(outcomes).toEqual(['arrival', 'departure', 'ignored_repeat', 'ignored_repeat']);
  } finally {
    await kiosk.close();
  }
});

test('TC-E2E-002 NFR-074 BIZ-004 rush hour: 15 arrivals in a burst at one station, none lost or duplicated', async ({
  browser,
  hq,
  playwright,
}) => {
  test.setTimeout(240_000);
  const { center, codes } = await codesFor('rush_hour');
  expect(codes).toHaveLength(15);
  // Pairing code from the lead's API session (the UI enrolment is covered by TC-E2E-001).
  const request = await playwright.request.newContext();
  const kiosk = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  try {
    const lead = await signInApi(request, 'center_lead', center.code);
    const r = await lead.post<{ pairing_code: string }>('/api/v1/devices/enrolment', {
      center_id: center.centerId,
      label: `Rush ${Date.now().toString(36).slice(-5)}`,
    });
    expect(r.status).toBe(201);
    const station = await kiosk.newPage();
    await enrolStation(station, r.body.pairing_code);

    const started = Date.now();
    for (const c of codes) {
      await wedgeScan(station, c.value);
      await expect(station.getByText(en['stn.s3.arrival'], { exact: true })).toBeVisible();
      await stationReady(station);
    }
    const elapsed = Date.now() - started;
    test.info().annotations.push({ type: 'rush-hour', description: `15 scans in ${elapsed} ms` });
    expect(elapsed).toBeLessThan(5 * 60_000);

    const present = await hq.get<{ items: Array<{ student_id: string }> }>(
      `/api/v1/centers/${center.centerId}/present`,
    );
    const ids = new Set(codes.map((c) => c.studentId));
    const here = present.body.items.filter((p) => ids.has(p.student_id));
    expect(here).toHaveLength(15);
    expect(new Set(here.map((p) => p.student_id)).size).toBe(15);
  } finally {
    await kiosk.close();
    await request.dispose();
  }
});
