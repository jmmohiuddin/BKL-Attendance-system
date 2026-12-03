import {
  codesFor,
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

/**
 * Mixed outcomes at the station (DOC-021 TC-E2E-003; supporting TC-UNK-001, TC-UNK-003, TC-UNK-004,
 * TC-SEC-004; FR-014, FR-015, FR-016, FR-019, UX-003).
 *
 * An unknown code, a revoked code and the code of an inactive student each show the calm
 * "Please ask your teacher" screen (never red, no reason or code on the child screen), create no
 * attendance, and are listed for staff: Close the day lists today's unknown codes, masked.
 */

test('TC-E2E-003 TC-UNK-001 TC-UNK-003 TC-UNK-004 TC-SEC-004 FR-014 FR-015 FR-016 unknown, revoked and inactive codes say "ask your teacher" and create no attendance', async ({
  page,
  browser,
  hq,
}) => {
  test.setTimeout(180_000);
  const { center, codes } = await codesFor('unknown');
  const revoked = center.rejectCodes.find((r) => r.expect === 'revoked');
  const inactive = center.rejectCodes.find((r) => r.expect === 'inactive');
  expect(revoked && inactive, 'seeded reject codes').toBeTruthy();
  const unknownValue = `TEST-QR-JRN-UNK${Date.now().toString(36).slice(-5).toUpperCase()}`;

  const kiosk = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  try {
    const station = await kiosk.newPage();
    await enrolStation(station, await pairingCode(hq, center.centerId, 'Mixed desk'));

    for (const value of [unknownValue, revoked!.value, inactive!.value]) {
      await wedgeScan(station, value);
      await expect(station.getByText(en['stn.s6.ask'], { exact: true })).toBeVisible();
      // The child screen never shows the code or a reason (UX-005, UX-009).
      await expect(station.getByText(value)).toHaveCount(0);
      // Several failures in a row hold the screen as "Assistance required" (FR-011, up to 30 s).
      await stationReady(station, 40_000);
    }
    // A known child scanning in between is unaffected (mixed outcomes).
    await wedgeScan(station, codes[0]!.value);
    await expect(station.getByText(en['stn.s3.arrival'], { exact: true })).toBeVisible();
  } finally {
    await kiosk.close();
  }

  // --- Server: rejected scans are logged with their outcome, no attendance created --------------
  const scans = await hq.get<{
    items: Array<{ outcome: string; value_masked: string; student_id: string | null }>;
  }>(`/api/v1/centers/${center.centerId}/scans?date=${dhakaDate()}&limit=200`);
  expect(scans.status).toBe(200);
  const outcomes = scans.body.items.map((s) => s.outcome);
  expect(outcomes).toContain('unknown');
  expect(outcomes).toContain('revoked');
  expect(outcomes).toContain('inactive');
  // Masked in the API too (SEC: no full credential value outside the credential owner's view).
  expect(scans.body.items.some((s) => s.value_masked === unknownValue)).toBe(false);
  const present = await hq.get<{ items: Array<{ student_id: string }> }>(
    `/api/v1/centers/${center.centerId}/present`,
  );
  const rejectedStudentScans = scans.body.items.filter(
    (s) => ['revoked', 'inactive'].includes(s.outcome) && s.student_id,
  );
  for (const s of rejectedStudentScans) {
    expect(present.body.items.some((p) => p.student_id === s.student_id)).toBe(false);
  }

  // --- Staff: Close the day lists today's unknown codes (masked) --------------------------------
  await signInUi(page, 'center_lead', center.code);
  await page.goto('/staff/corrections/close-day');
  const unknownTable = page.getByRole('table', { name: en['cday.unknown_codes'] });
  await expect(unknownTable).toBeVisible();
  await expect(unknownTable.getByText(new RegExp(`${unknownValue.slice(-3)}$`))).toBeVisible();
  await expect(page.getByText(unknownValue, { exact: true })).toHaveCount(0);
});
