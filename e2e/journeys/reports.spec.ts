import { readFile } from 'node:fs/promises';
import { type Page } from '@playwright/test';
import {
  apiStation,
  codesFor,
  dhakaDate,
  en,
  expect,
  signInUi,
  studentName,
  test,
} from './support/fixtures.ts';

/**
 * Reports and exports (DOC-021 TC-E2E-008 "Month end and summary export"; supporting TC-RPT-001,
 * TC-RPT-003, TC-RPT-004; FR-084, FR-088, FR-089, BIZ-009).
 *
 * Visits recorded by a station appear in the Daily register (visit and stay) and in the Monthly
 * student summary; both export as CSV files that open in Excel with Bangla intact (UTF-8 with a
 * byte-order mark) and are listed in "Files you exported".
 */

async function exportCsv(page: Page, reportLabel: string): Promise<{ name: string; text: string }> {
  await page.getByRole('button', { name: 'Export' }).click();
  const dialog = page.getByRole('dialog', { name: `Export: ${reportLabel}` });
  await dialog.getByRole('button', { name: 'Make the file' }).click();
  const link = dialog.getByRole('link', { name: /^Download / });
  await expect(link).toBeVisible({ timeout: 30_000 });
  const [download] = await Promise.all([page.waitForEvent('download'), link.click()]);
  const bytes = await readFile(await download.path());
  // UTF-8 byte-order mark so Excel opens Bangla correctly (FR-115).
  expect([...bytes.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
  await dialog.getByRole('button', { name: 'Close' }).first().click();
  return { name: download.suggestedFilename(), text: bytes.subarray(3).toString('utf8') };
}

test('TC-E2E-008 TC-RPT-001 TC-RPT-003 TC-RPT-004 FR-084 FR-088 FR-089 BIZ-009 daily register and monthly summary from real scans, exported as CSV with BOM', async ({
  page,
  hq,
}) => {
  test.setTimeout(180_000);
  const { center, codes } = await codesFor('reports');
  const [complete, open] = codes;
  const now = Date.now();
  const arrival = new Date(now - 40 * 60_000);
  test.skip(
    dhakaDate(arrival) !== dhakaDate(new Date(now)),
    'too close to the start of the attendance day',
  );
  const station = await apiStation(hq, center.centerId, 'Reports desk');
  expect(await station.scan(complete!.value, arrival)).toEqual(['arrival']);
  expect(await station.scan(complete!.value, new Date(arrival.getTime() + 30 * 60_000))).toEqual([
    'departure',
  ]);
  expect(await station.scan(open!.value, arrival)).toEqual(['arrival']);
  const completeName = await studentName(hq, complete!.studentId);
  const openName = await studentName(hq, open!.studentId);
  const date = dhakaDate();
  const month = date.slice(0, 7);

  await signInUi(page, 'center_lead', center.code);

  // --- Daily register (FR-084) -----------------------------------------------------------------
  await page.goto(`/staff/reports?report=daily_register&date=${date}`);
  await expect(page.getByRole('heading', { level: 1, name: 'Reports' })).toBeVisible();
  const table = page.getByRole('table', { name: new RegExp(en['rpt.kind.daily_register']) });
  const row = table.getByRole('row').filter({ hasText: completeName });
  await expect(row).toBeVisible();
  await expect(row.getByText('30 min')).toBeVisible();
  await expect(table.getByRole('row').filter({ hasText: openName })).toBeVisible();

  const daily = await exportCsv(page, en['rpt.kind.daily_register']);
  expect(daily.name).toMatch(
    new RegExp(`^${center.code}_daily-register_${date}(_provisional)?\\.csv$`),
  );
  expect(daily.text).toContain(completeName);
  expect(daily.text).toContain(openName);

  // --- Monthly student summary (TC-RPT-003, FR-088) ---------------------------------------------
  await page.goto(`/staff/reports?report=monthly_summary&month=${month}`);
  const summary = page.getByRole('table', { name: new RegExp(en['rpt.kind.monthly_summary']) });
  await expect(summary.getByRole('row').filter({ hasText: completeName })).toBeVisible();
  const monthly = await exportCsv(page, en['rpt.kind.monthly_summary']);
  expect(monthly.name).toMatch(new RegExp(`^${center.code}_.*${month}.*\\.csv$`));
  expect(monthly.text).toContain(completeName);

  // --- The exports are logged for the user (FR-089) ---------------------------------------------
  await page.goto('/staff/reports/exports');
  const log = page.getByRole('table', { name: 'Files you exported' });
  await expect(log.getByText(daily.name, { exact: true })).toBeVisible();
  await expect(log.getByText(monthly.name, { exact: true })).toBeVisible();
});
