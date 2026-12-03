import { expect, test, type Page } from '@playwright/test';
import { translate, type MessageKey } from '../../packages/contracts/src/index.ts';
import { chooseLanguage, signInUi, type StaffRole, type UiLanguage } from './fixtures/session.ts';
import { auditScreen, settleStaff } from './lib/checks.ts';

/**
 * TC-ACC-001..008 (TEST-010, NFR-080, NFR-085, NFR-086, UX-026, UX-027): every committed staff
 * screen, in Bangla and in English, against the real API with synthetic data. Each audit runs
 * axe-core (WCAG 2.2 A/AA), keyboard traversal, structure, reflow at 1280/640/320 CSS px and the
 * Bangla checks (lib/checks.ts). The landing screens of History, Corrections, Reports, Audit,
 * Privacy and Operations are audited in staff-records.a11y.ts.
 */

const LANGS: readonly UiLanguage[] = ['bn', 'en'];

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const label = (lang: UiLanguage, key: MessageKey) => translate(lang, key);
const labelRe = (lang: UiLanguage, key: MessageKey) => new RegExp(escape(label(lang, key)));

async function signIn(page: Page, role: StaffRole, lang: UiLanguage): Promise<void> {
  await signInUi(page, role, lang, {
    login: labelRe(lang, 'auth.login_label'),
    password: new RegExp(`^${escape(label(lang, 'auth.password_label'))}`),
    submit: label(lang, 'auth.submit'),
    code: labelRe(lang, 'auth.mfa_code_label'),
    verify: label(lang, 'auth.mfa_submit'),
  });
}

async function open(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
  await settleStaff(page);
}

for (const lang of LANGS) {
  test.describe(`staff screens [${lang}]`, () => {
    test(`TC-ACC-001 TC-ACC-008 FR-106 sign-in and verification steps [${lang}]`, async ({
      page,
    }, info) => {
      await page.goto('/staff/sign-in');
      await chooseLanguage(page, lang);
      await auditScreen(page, info, { screen: 'sign-in', lang });
      // UX-028: the error banner after an empty submit is announced and passes the same checks.
      await page.getByRole('button', { name: label(lang, 'auth.submit'), exact: true }).click();
      await expect(page.getByText(label(lang, 'auth.error_required'))).toBeVisible();
      await auditScreen(page, info, { screen: 'sign-in-error', lang, keyboard: false });
    });

    test(`TC-ACC-001 TC-ACC-002 TC-ACC-003 TC-ACC-004 TC-ACC-005 TC-ACC-006 TC-ACC-007 TC-ACC-008 center lead daily screens [${lang}]`, async ({
      page,
    }, info) => {
      await signIn(page, 'center_lead', lang);

      await open(page, '/staff/today');
      await auditScreen(page, info, { screen: 'today', lang });

      await open(page, '/staff/today/close-day');
      await auditScreen(page, info, { screen: 'today-close-day', lang });

      await open(page, '/staff/students');
      await auditScreen(page, info, { screen: 'students-list', lang });

      await page.getByRole('button', { name: label(lang, 'stu.add.action') }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await auditScreen(page, info, { screen: 'students-add-panel', lang, reflow: false });
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toHaveCount(0);

      await page.locator('main a[href^="/staff/students/"]').first().click();
      await expect(page).toHaveURL(/\/staff\/students\/[0-9a-f-]{36}/);
      await settleStaff(page);
      await auditScreen(page, info, { screen: 'student-detail', lang });

      await open(page, '/staff/devices');
      await auditScreen(page, info, { screen: 'devices-list', lang });

      await page
        .getByRole('button', { name: label(lang, 'dev.enrol') })
        .first()
        .click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await auditScreen(page, info, { screen: 'devices-enrol-panel', lang, reflow: false });
      await page.keyboard.press('Escape');

      await open(page, '/staff/devices');
      await page.locator('main a[href^="/staff/devices/"]').first().click();
      await expect(page).toHaveURL(/\/staff\/devices\/[0-9a-f-]{36}/);
      await settleStaff(page);
      await auditScreen(page, info, { screen: 'device-detail', lang });

      await open(page, '/staff/settings');
      await auditScreen(page, info, { screen: 'settings-center', lang });

      await open(page, '/staff/help');
      await auditScreen(page, info, { screen: 'help', lang });

      await open(page, '/staff/no-such-page');
      await auditScreen(page, info, { screen: 'not-found', lang, reflow: false });
    });

    test(`TC-ACC-001 TC-ACC-002 TC-ACC-003 TC-ACC-004 TC-ACC-005 TC-ACC-006 TC-ACC-007 TC-ACC-008 HQ administrator screens [${lang}]`, async ({
      page,
    }, info) => {
      await signIn(page, 'hq_admin', lang);

      await open(page, '/staff/users');
      await auditScreen(page, info, { screen: 'users-list', lang });

      await page.getByRole('button', { name: label(lang, 'usr.add') }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await auditScreen(page, info, { screen: 'users-create-panel', lang, reflow: false });
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toHaveCount(0);

      await page.locator('main table .adm-link-button').first().click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await settleStaff(page);
      await auditScreen(page, info, { screen: 'users-user-panel', lang, reflow: false });
      await page.keyboard.press('Escape');

      await page
        .getByRole('tab', { name: label(lang, 'usr.tab.break_glass'), exact: true })
        .click();
      await settleStaff(page);
      await auditScreen(page, info, { screen: 'users-break-glass', lang });

      await open(page, '/staff/settings');
      await page.getByRole('tab', { name: label(lang, 'set.tab.global'), exact: true }).click();
      await settleStaff(page);
      await auditScreen(page, info, { screen: 'settings-global', lang });
      await page.getByRole('tab', { name: label(lang, 'set.tab.centers'), exact: true }).click();
      await settleStaff(page);
      await auditScreen(page, info, { screen: 'settings-centers', lang });

      await open(page, '/staff/imports');
      await auditScreen(page, info, { screen: 'imports', lang });
    });

    test(`TC-ACC-001 technical administrator station status [${lang}]`, async ({ page }, info) => {
      await signIn(page, 'technical_admin', lang);
      await open(page, '/staff/today');
      await auditScreen(page, info, { screen: 'today-stations-status', lang });
    });
  });
}

test(`TC-UX-005 UX-020 phone width: Today and Students at 390x844 [bn]`, async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, 'center_staff', 'bn');
  await open(page, '/staff/today');
  await auditScreen(page, info, {
    screen: 'phone-today',
    lang: 'bn',
    reflow: false,
  });
  await open(page, '/staff/students');
  await auditScreen(page, info, { screen: 'phone-students', lang: 'bn', reflow: false });
});
