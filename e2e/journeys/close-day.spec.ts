import {
  apiStation,
  codesFor,
  dhakaDate,
  dhakaDisplayDate,
  dhakaTime,
  en,
  expect,
  signInUi,
  studentName,
  test,
} from './support/fixtures.ts';

/**
 * Close the day and resolve an unresolved visit (DOC-021 TC-E2E-004 "Missed check-out and next
 * day"; supporting TC-STF-005, TC-DAY-001; FR-054, FR-055, FR-056, BR-ATT-015, BIZ-005).
 *
 * Yesterday a child arrived and never checked out (the station synced that scan late). Today the
 * same child scans again: the system starts today's visit and leaves yesterday's open visit for
 * review - never inventing a departure. Before leaving, the Center Lead opens "Close the day":
 *   - resolves yesterday's visit as "left, time not known" (FR-056),
 *   - adds a known check-out for one child and marks another "departure unknown" (FR-055),
 *   - leaves everyone else (children of other journeys) for review, until the page says
 *     everyone is checked out.
 */

test('TC-E2E-004 TC-STF-005 FR-054 FR-055 FR-056 BIZ-005 lead resolves an unresolved visit and closes the day', async ({
  page,
  hq,
}) => {
  test.setTimeout(240_000);
  const { center, codes } = await codesFor('close_day');
  const [late, known, unknown] = codes;
  const now = Date.now();

  // Decide before writing anything: a skipped run must leave no half-made visits behind.
  const arrival = new Date(now - 40 * 60_000);
  test.skip(
    dhakaDate(arrival) !== dhakaDate(new Date(now)),
    'too close to the start of the attendance day for a check-out 40 minutes back',
  );
  const station = await apiStation(hq, center.centerId, 'Close-day desk');
  // --- Yesterday: arrival without departure (late sync of an offline scan) ---------------------
  const yesterday = new Date(now - 24 * 3600_000);
  expect(await station.scan(late!.value, yesterday)).toEqual(['arrival']);
  // --- Today: the same child comes back; two more children are in the center ------------------
  expect(await station.scan(late!.value, arrival)).toEqual(['arrival']);
  expect(await station.scan(known!.value, arrival)).toEqual(['arrival']);
  expect(await station.scan(unknown!.value, arrival)).toEqual(['arrival']);

  const lateName = await studentName(hq, late!.studentId);
  const knownName = await studentName(hq, known!.studentId);
  const unknownName = await studentName(hq, unknown!.studentId);

  // Yesterday's visit is waiting for review, without an invented departure (BR-ATT-015).
  const review = await hq.get<{
    items: Array<{
      session_id: string;
      student_id: string;
      business_date: string;
      departure: unknown;
    }>;
  }>(`/api/v1/centers/${center.centerId}/unresolved-visits?limit=200`);
  expect(review.status).toBe(200);
  const stale = review.body.items.find(
    (v) => v.student_id === late!.studentId && v.business_date === dhakaDate(yesterday),
  );
  expect(stale, "yesterday's open visit is unresolved").toBeTruthy();

  // --- Close the day (W23) -------------------------------------------------------------------
  await signInUi(page, 'center_lead', center.code);
  await page.goto('/staff/corrections/close-day');
  await expect(page.getByRole('link', { name: en['cor.nav.close_day'] })).toBeVisible();
  const reviewTable = page.getByRole('table', { name: /^Unresolved visits: \d+$/ });
  const hereTable = page.getByRole('table', { name: en['cday.still_here'] });
  await expect(hereTable.getByRole('rowheader', { name: knownName })).toBeVisible();

  // 1. Yesterday's visit: the child left, time not known (FR-056).
  const staleRow = reviewTable
    .getByRole('row')
    .filter({ hasText: lateName })
    .filter({ hasText: dhakaDisplayDate(yesterday) });
  await staleRow.getByRole('button', { name: /^Resolve / }).click();
  const resolve = page.getByRole('dialog', { name: `Resolve the visit of ${lateName}` });
  await resolve.getByRole('radio', { name: en['cday.choice.departure_unknown'] }).check();
  await resolve.getByLabel(new RegExp(`^${en['cor.field.reason']}`)).selectOption('missed_scan');
  await resolve.getByRole('button', { name: en['common.save'] }).click();
  await expect(resolve).toBeHidden();
  await expect(page.getByText(`Visit of ${lateName} resolved`)).toBeVisible();
  await expect(staleRow).toHaveCount(0);

  // 2. A known check-out time, seen by staff (FR-055).
  const knownRow = hereTable.getByRole('row').filter({ hasText: knownName });
  await knownRow.getByRole('button', { name: /^Add check-out for / }).click();
  const add = page.getByRole('dialog', { name: `Resolve the visit of ${knownName}` });
  await expect(add.getByRole('radio', { name: en['cday.choice.departure_known'] })).toBeChecked();
  await add
    .getByLabel(new RegExp(`^${en['cor.field.departure_time']}`))
    .fill(dhakaTime(new Date(now - 5 * 60_000)));
  await add.getByLabel(new RegExp(`^${en['cor.field.reason']}`)).selectOption('missed_scan');
  await add.getByRole('button', { name: en['common.save'] }).click();
  await expect(add).toBeHidden();
  await expect(hereTable.getByRole('rowheader', { name: knownName })).toHaveCount(0);

  // 3. Left, time not known.
  const unknownRow = hereTable.getByRole('row').filter({ hasText: unknownName });
  await unknownRow.getByRole('button', { name: en['cday.mark_unknown'] }).click();
  const mark = page.getByRole('dialog', { name: `Resolve the visit of ${unknownName}` });
  await expect(
    mark.getByRole('radio', { name: en['cday.choice.departure_unknown'] }),
  ).toBeChecked();
  await mark.getByLabel(new RegExp(`^${en['cor.field.reason']}`)).selectOption('missed_scan');
  await mark.getByRole('button', { name: en['common.save'] }).click();
  await expect(mark).toBeHidden();
  await expect(hereTable.getByRole('rowheader', { name: unknownName })).toHaveCount(0);

  // 4. Everyone else (other journeys' children) is left for review; the count is always shown.
  const allDone = page.getByText(en['cday.all_done']);
  for (let i = 0; i < 60 && !(await allDone.isVisible()); i++) {
    const leave = hereTable.getByRole('button', { name: en['cday.leave'] }).first();
    if (await leave.isVisible()) await leave.click();
  }
  await expect(allDone).toBeVisible();

  // --- The server agrees: no invented times, the resolutions are recorded ----------------------
  const sessions = await hq.get<{
    items: Array<{ student_id: string; state: string; departure: { time: string } | null }>;
  }>(`/api/v1/centers/${center.centerId}/sessions?date=${dhakaDate()}&limit=200`);
  const byStudent = (id: string) => sessions.body.items.filter((s) => s.student_id === id);
  expect(byStudent(known!.studentId)[0]?.departure).not.toBeNull();
  expect(byStudent(unknown!.studentId)[0]?.state).not.toBe('open');
  expect(byStudent(unknown!.studentId)[0]?.departure ?? null).toBeNull();
  expect(byStudent(late!.studentId)[0]?.state).toBe('open');
});
