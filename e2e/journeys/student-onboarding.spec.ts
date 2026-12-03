import {
  apiStation,
  center as seededCenter,
  dhakaDate,
  en,
  expect,
  signInUi,
  test,
} from './support/fixtures.ts';

/**
 * New student, first day (DOC-021 TC-E2E-009; supporting TC-STU-001, TC-CRD-001; FR-057, FR-064)
 * and a student import dry run (TC-IMP-001; FR-092, FR-093; W18).
 *
 * A Center Lead adds a student, links a printed code to them, and the child's first scan at a
 * station is an arrival. HQ checks an import file: the dry run reports a bad row without saving
 * anything and offers to import only the valid rows.
 */

test('TC-E2E-009 TC-STU-001 TC-CRD-001 FR-057 FR-064 new student is added, gets a code and is checked in on the first scan', async ({
  page,
  hq,
}) => {
  const c = await seededCenter(0);
  const suffix = Date.now().toString(36).slice(-5).toUpperCase();
  const fullName = `Journey Child ${suffix}`;
  const codeValue = `E2E-JRN-NEW-${suffix}`;

  await signInUi(page, 'center_lead', c.code);
  await page.goto('/staff/students');
  await expect(page.getByRole('heading', { level: 1, name: en['stf.nav.students'] })).toBeVisible();
  await page.getByRole('button', { name: 'Add student' }).click();
  const panel = page.getByRole('dialog', { name: 'Add a student' });
  await panel.getByRole('textbox', { name: /^Full name/ }).fill(fullName);
  await panel.getByRole('textbox', { name: /^Short name/ }).fill(`Journey ${suffix}`);
  await panel.getByRole('checkbox', { name: 'Kumon Mathematics' }).check();
  await page.getByRole('button', { name: 'Save and link a code' }).click();

  await expect(page.getByRole('heading', { level: 1, name: fullName })).toBeVisible();
  const link = page.getByRole('dialog', { name: 'Link a code' });
  await expect(link).toBeVisible();
  await link.getByRole('textbox', { name: /^Code/ }).fill(codeValue);
  await link.getByRole('button', { name: 'Link code' }).click();
  await expect(link).toBeHidden();
  // The code is shown masked only (SEC: credential values are never shown in full by default).
  await expect(page.getByText(new RegExp(`•+${codeValue.slice(-3)}$`)).first()).toBeVisible();
  await expect(page.getByText(codeValue, { exact: true })).toHaveCount(0);
  await expect(page.getByText('Ready to scan')).toBeVisible();
  const studentId = /\/staff\/students\/([0-9a-f-]{36})/.exec(page.url())?.[1];
  expect(studentId, 'student detail URL').toBeTruthy();

  // --- First day: the child's first scan is an arrival -----------------------------------------
  const station = await apiStation(hq, c.centerId, 'New-student desk');
  expect(await station.scan(codeValue)).toEqual(['arrival']);
  const sessions = await hq.get<{ items: Array<{ student_id: string; state: string }> }>(
    `/api/v1/centers/${c.centerId}/sessions?date=${dhakaDate()}&limit=200`,
  );
  expect(sessions.body.items.filter((s) => s.student_id === studentId)).toEqual([
    expect.objectContaining({ state: 'open' }),
  ]);
  // Track 21 E2E-09: the new student appears in the reports (today's daily register).
  const register = await hq.get<{ items: Array<{ student_id: string; state: string }> }>(
    `/api/v1/reports/daily-register?center_id=${c.centerId}&date=${dhakaDate()}&limit=200`,
  );
  expect(register.status).toBe(200);
  expect(register.body.items.filter((s) => s.student_id === studentId)).toEqual([
    expect.objectContaining({ state: 'open' }),
  ]);
});

test('TC-IMP-001 FR-092 FR-093 student import dry run reports row-level errors and saves nothing', async ({
  page,
  hq,
}) => {
  const c = await seededCenter(0);
  const suffix = Date.now().toString(36).slice(-5).toUpperCase();
  const before = await hq.get<{ items: unknown[] }>(
    `/api/v1/students?center_id=${c.centerId}&limit=200`,
  );
  expect(before.status).toBe(200);

  await signInUi(page, 'hq_admin');
  await page.goto('/staff/imports');
  await expect(page.getByRole('heading', { level: 1, name: 'Import students' })).toBeVisible();
  const csv = [
    'center_code,bkl_student_number,name_bangla,name_english,display_name,program_math_start,program_english_start,status,consent_reference,code_value',
    `${c.code},,,Import Child ${suffix} One,Import One,2026-11-01,,active,,`,
    `${c.code},,,Import Child ${suffix} Two,Import Two,2099-01-01,,active,,`,
  ].join('\r\n');
  const fileName = `journey-import-${suffix}.csv`;
  await page.getByLabel('Choose the file').setInputFiles({
    name: fileName,
    mimeType: 'text/csv',
    buffer: Buffer.from(`${csv}\r\n`, 'utf8'),
  });
  await page.getByRole('button', { name: 'Check file' }).click();
  await expect(page.getByText(`${fileName} checked`)).toBeVisible();
  const report = page.getByRole('table', { name: 'Row report' });
  await expect(report.getByText(/Date is in the future/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Import 1 students' })).toBeEnabled();
  await expect(page.getByRole('table', { name: 'Earlier imports' })).toContainText(fileName);

  // Dry run only: no student was created.
  const after = await hq.get<{ items: Array<{ display_name: string }> }>(
    `/api/v1/students?center_id=${c.centerId}&q=${encodeURIComponent(`Import Child ${suffix}`)}&limit=200`,
  );
  expect(after.status).toBe(200);
  expect(after.body.items).toHaveLength(0);
});
