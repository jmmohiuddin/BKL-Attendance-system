import {
  apiStation,
  codesFor,
  dhakaDate,
  en,
  expect,
  firstSignInApi,
  signInUi,
  test,
} from './support/fixtures.ts';
import { jrnApiUrl } from './support/env.ts';

/**
 * Staff turnover (DOC-021 TC-E2E-010; supporting TC-SEC-007, TC-UAT-003; FR-075, SEC-013, BIZ-010).
 *
 * A staff member leaves: HQ deactivates the account in the staff app and the person's open session
 * ends within one minute; they cannot sign in again. HQ adds the replacement in the staff app; the
 * replacement completes the first sign-in (MFA enrolment, own password) and works at the center.
 * Track 21 E2E-10 reconciliation: the leaver's past corrections stay attributed to them after the
 * account is deactivated (correction record and audit log).
 */

test('TC-E2E-010 TC-SEC-007 FR-075 SEC-013 BIZ-010 deactivate a leaver (session ends within 1 minute) and add a replacement', async ({
  page,
  hq,
  playwright,
}) => {
  test.setTimeout(240_000);
  const { center: c, codes } = await codesFor('turnover');
  const child = codes[0]!;
  const now = Date.now();
  const arrivedAt = new Date(now - 10 * 60_000);
  test.skip(
    dhakaDate(arrivedAt) !== dhakaDate(new Date(now)),
    'too close to the start of the attendance day for a visit 10 minutes back',
  );
  const station = await apiStation(hq, c.centerId, 'Turnover desk');
  expect(await station.scan(child.value, arrivedAt)).toEqual(['arrival']);
  const suffix = Date.now().toString(36).slice(-6);
  // Passphrases share no word with the names or sign-in names (password policy, FR-076).
  const digits = String(Math.floor(Math.random() * 1e8)).padStart(8, '0');
  const initial = `maple river lantern ${digits}`;
  const changed = `quiet harbour morning tea ${digits}`;

  // --- The leaver: an account in use, with an open session ----------------------------------
  const leaverLogin = `jrn-leaver-${suffix}`;
  const leaverName = `Journey Leaver ${suffix}`;
  const created = await hq.post<{ user_id?: string; user?: { user_id: string } }>('/api/v1/users', {
    login: leaverLogin,
    display_name: leaverName,
    initial_password: initial,
    roles: [{ role: 'center_staff', center_id: c.centerId }],
  });
  expect(created.status, JSON.stringify(created.body)).toBe(201);
  const leaverRequest = await playwright.request.newContext();
  const newRequest = await playwright.request.newContext();
  try {
    const leaver = await firstSignInApi(leaverRequest, leaverLogin, initial, changed);
    const leaverPassword = leaver.passwordChanged ? changed : initial;
    test.info().annotations.push({
      type: 'first-sign-in',
      description: `center_staff: MFA enrolment asked=${leaver.mfaEnrolled}, password change asked=${leaver.passwordChanged}`,
    });
    const present = await leaver.get<{
      items: Array<{ session_id: string; student_id: string; version: number }>;
    }>(`/api/v1/centers/${c.centerId}/present`);
    expect(present.status).toBe(200);
    const visit = present.body.items.find((p) => p.student_id === child.studentId);
    expect(visit, 'the child is checked in').toBeTruthy();

    // The leaver does some work first: a missed check-out of today (direct for Center Staff).
    const correction = await leaver.post<{
      correction_id: string;
      actor_id: string;
      approval_status: string;
    }>('/api/v1/corrections', {
      type: 'add_departure',
      session_id: visit!.session_id,
      departure_time: new Date(now - 2 * 60_000).toISOString(),
      version: visit!.version,
      reason_code: 'missed_scan',
    });
    expect(correction.status, JSON.stringify(correction.body)).toBe(201);
    const correctionId = correction.body.correction_id;
    const leaverId = correction.body.actor_id;
    // Applied directly, no approval (BR-ATT-026 for Center Staff; see e2e-report D-1).
    expect(correction.body.approval_status).toBe('not_required');

    // --- HQ adds the replacement in the staff app (W26) ------------------------------------------
    await signInUi(page, 'hq_admin');
    await page.goto('/staff/users');
    const newLogin = `jrn-new-${suffix}`;
    const newName = `Journey Replacement ${suffix}`;
    await page.getByRole('button', { name: en['usr.add'] }).click();
    const add = page.getByRole('dialog', { name: en['usr.add'] });
    await add.getByRole('textbox', { name: new RegExp(`^${en['usr.login']}`) }).fill(newLogin);
    await add
      .getByRole('textbox', { name: new RegExp(`^${en['usr.display_name']}`) })
      .fill(newName);
    await add
      .getByRole('textbox', { name: new RegExp(`^${en['usr.initial_password']}`) })
      .fill(initial);
    await add
      .getByRole('combobox', { name: new RegExp(`^${en['usr.role']}`) })
      .selectOption('center_staff');
    await add
      .getByRole('combobox', { name: new RegExp(`^${en['usr.role_center']}`) })
      .selectOption(c.centerId);
    await add.getByRole('button', { name: en['usr.create'] }).click();
    await expect(page.getByText(`Account ${newLogin} created`)).toBeVisible();

    // --- HQ deactivates the leaver -------------------------------------------------------------
    await page.getByRole('searchbox', { name: en['usr.search'] }).fill(leaverLogin);
    await page.getByRole('button', { name: leaverName }).click();
    await page.getByRole('button', { name: en['usr.deactivate'], exact: true }).click();
    const confirm = page.getByRole('alertdialog', { name: `Deactivate ${leaverName}?` });
    await confirm.getByRole('textbox', { name: /^Reason/ }).fill('Left the center (journey test)');
    await confirm.getByRole('button', { name: en['usr.deactivate'], exact: true }).click();
    await expect(page.getByText(en['usr.deactivate_done'])).toBeVisible();
    const deactivatedAt = Date.now();

    // The leaver's session ends within one minute (SEC-013) and they cannot sign in again.
    await expect
      .poll(async () => (await leaver.get('/api/v1/auth/me')).status, { timeout: 60_000 })
      .toBe(401);
    expect(Date.now() - deactivatedAt).toBeLessThan(60_000);
    const again = await leaverRequest.post(`${jrnApiUrl()}/api/v1/auth/sign-in`, {
      data: { login: leaverLogin, password: leaverPassword },
      failOnStatusCode: false,
    });
    const againBody = (await again.json().catch(() => ({}))) as { status?: string };
    expect(again.status() === 200 && againBody.status !== undefined).toBe(false);

    // --- The leaver's past work stays attributed to them (Track 21 E2E-10) ---------------------
    const after = await hq.get<{
      items: Array<{ correction_id: string; actor_id: string; actor_name: string | null }>;
    }>(`/api/v1/corrections?session_id=${visit!.session_id}`);
    expect(after.status).toBe(200);
    const kept = after.body.items.find((x) => x.correction_id === correctionId);
    expect(kept?.actor_id).toBe(leaverId);
    expect(kept?.actor_name).toBe(leaverName);
    const audit = await hq.get<{
      items: Array<{ action: string; actor_id: string | null; actor_name: string | null }>;
    }>(`/api/v1/audit-log?object_id=${correctionId}&action=correction.created`);
    expect(audit.status).toBe(200);
    expect(audit.body.items.map((e) => [e.actor_id, e.actor_name])).toEqual([
      [leaverId, leaverName],
    ]);

    // --- The replacement signs in for the first time and works at the center -------------------
    const replacement = await firstSignInApi(newRequest, newLogin, initial, changed);
    expect((await replacement.get(`/api/v1/centers/${c.centerId}/present`)).status).toBe(200);
  } finally {
    await leaverRequest.dispose();
    await newRequest.dispose();
  }
});
