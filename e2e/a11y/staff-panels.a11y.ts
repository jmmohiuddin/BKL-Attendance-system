import { expect, test, type Page } from '@playwright/test';
import { translate, type MessageKey } from '../../packages/contracts/src/index.ts';
import { arrangePanels, type Arranged } from './fixtures/arrange.ts';
import { signInUi, type StaffRole, type UiLanguage } from './fixtures/session.ts';
import { auditScreen, settleStaff } from './lib/checks.ts';

/**
 * A11Y-06 / NFR-080 / TC-ACC-001..008 (TEST-010, NFR-085, NFR-086): the INNER panels of the
 * record-keeping screens, in Bangla and English, with real records arranged through the API
 * (fixtures/arrange.ts): visit detail and the correction side panel (with its field errors),
 * approvals and the approve confirmation, close the day, review queue, reporting periods, paper
 * incidents and the back-entry page, every report tab, the export dialog, the export log and the
 * print view (center lead); privacy requests, consent check, retention, the new-request panel and a
 * request's detail page, and every operations tab (HQ administrator). The landing screens are in
 * staff-records.a11y.ts; the same harness (lib/checks.ts) and the same pass criteria apply.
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

async function closeDialog(page: Page): Promise<void> {
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

let arranged: Arranged;

test.beforeAll(async ({ playwright }) => {
  arranged = await arrangePanels(playwright.request);
});

const REPORTS = [
  'daily_register',
  'unresolved_visits',
  'corrections_log',
  'rejected_scans',
  'monthly_summary',
  'changed_after_reporting',
] as const;

for (const lang of LANGS) {
  test.describe(`staff inner panels [${lang}]`, () => {
    test(`TC-ACC-001 TC-ACC-002 TC-ACC-003 TC-ACC-004 TC-ACC-005 TC-ACC-006 TC-ACC-007 TC-ACC-008 NFR-080 A11Y-06 visit detail and correction side panel [${lang}]`, async ({
      page,
    }, info) => {
      await signIn(page, 'center_lead', lang);
      await open(page, `/staff/history/sessions/${arranged.openSessionId}`);
      await auditScreen(page, info, { screen: 'history-session-open', lang });

      // The side panel is non-modal (aria-modal=false): the keyboard audit ends by checking that
      // Escape closes it (WCAG 2.4.11), so the error state is audited first, then the full audit.
      // Open panels and dialogs are also measured for reflow at 640 and 320 CSS px (WCAG 1.4.10):
      // on a phone or at 400% zoom the side panel must not scroll the page sideways.
      const openPanel = async () => {
        await page.getByRole('button', { name: label(lang, 'cor.action.add_departure') }).click();
        const panel = page.getByRole('dialog', { name: label(lang, 'cor.panel.add_departure') });
        await expect(panel).toBeVisible();
        return panel;
      };
      const panel = await openPanel();
      // Field errors after an empty submit (UX-028): announced, labelled, same checks.
      await panel.getByRole('button', { name: label(lang, 'cor.panel.save') }).click();
      await expect(panel.getByText(label(lang, 'cor.err.reason_required'))).toBeVisible();
      await auditScreen(page, info, {
        screen: 'correction-panel-errors',
        lang,
        reflow: false,
        keyboard: false,
      });
      await closeDialog(page);
      await openPanel();
      await auditScreen(page, info, {
        screen: 'correction-panel-add-departure',
        lang,
      });
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toHaveCount(0);

      await open(page, `/staff/history/sessions/${arranged.closedSessionId}`);
      await auditScreen(page, info, { screen: 'history-session-closed', lang });
      await page.getByRole('button', { name: label(lang, 'cor.action.replace_time') }).click();
      await expect(
        page.getByRole('dialog', { name: label(lang, 'cor.panel.replace_time') }),
      ).toBeVisible();
      await auditScreen(page, info, {
        screen: 'correction-panel-replace-time',
        lang,
      });
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toHaveCount(0);
    });

    test(`TC-ACC-001 TC-ACC-002 TC-ACC-003 TC-ACC-004 TC-ACC-005 TC-ACC-006 TC-ACC-007 TC-ACC-008 NFR-080 A11Y-06 approvals, close day, review, periods, paper [${lang}]`, async ({
      page,
    }, info) => {
      await signIn(page, 'center_lead', lang);
      await open(page, '/staff/corrections/approvals');
      await auditScreen(page, info, { screen: 'approvals', lang });
      await page
        .getByRole('button', { name: label(lang, 'apr.approve'), exact: true })
        .first()
        .click();
      await expect(page.getByRole('alertdialog')).toBeVisible();
      await auditScreen(page, info, { screen: 'approvals-confirm', lang });
      await page.keyboard.press('Escape');
      await expect(page.getByRole('alertdialog')).toHaveCount(0);

      for (const [path, screen] of [
        ['/staff/corrections/close-day', 'corrections-close-day'],
        ['/staff/corrections/review', 'corrections-review'],
        ['/staff/corrections/periods', 'corrections-periods'],
        ['/staff/corrections/paper', 'paper-incidents'],
        [`/staff/corrections/paper/${arranged.incidentId}`, 'paper-back-entry'],
      ] as const) {
        await open(page, path);
        await auditScreen(page, info, { screen, lang });
      }
    });

    test(`TC-ACC-001 TC-ACC-002 TC-ACC-003 TC-ACC-004 TC-ACC-005 TC-ACC-006 TC-ACC-007 TC-ACC-008 NFR-080 A11Y-06 report tabs, export dialog, export log, print [${lang}]`, async ({
      page,
    }, info) => {
      await signIn(page, 'center_lead', lang);
      for (const report of REPORTS) {
        await open(page, `/staff/reports?report=${report}`);
        await expect(page.getByRole('tab', { selected: true })).toBeVisible();
        await auditScreen(page, info, { screen: `report-${report}`, lang });
      }
      await open(page, '/staff/reports?report=daily_register');
      await page.getByRole('button', { name: label(lang, 'rpt.action.export') }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await settleStaff(page);
      await auditScreen(page, info, { screen: 'reports-export-dialog', lang });
      await closeDialog(page);

      await page.getByRole('link', { name: label(lang, 'rpt.action.print') }).click();
      await expect(page).toHaveURL(/\/staff\/reports\/print/);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      await settleStaff(page);
      await auditScreen(page, info, { screen: 'reports-print', lang });

      await open(page, '/staff/reports/exports');
      await auditScreen(page, info, { screen: 'reports-export-log', lang });
    });

    test(`TC-ACC-001 TC-ACC-002 TC-ACC-003 TC-ACC-004 TC-ACC-005 TC-ACC-006 TC-ACC-007 TC-ACC-008 NFR-080 A11Y-06 privacy tabs, new request, request detail; operations tabs [${lang}]`, async ({
      page,
    }, info) => {
      await signIn(page, 'hq_admin', lang);
      await open(page, '/staff/privacy');
      for (const [key, screen] of [
        ['prv.tab.consent', 'privacy-consent'],
        ['prv.tab.retention', 'privacy-retention'],
        ['prv.tab.requests', 'privacy-requests'],
      ] as const) {
        const tab = page.getByRole('tab', { name: label(lang, key), exact: true });
        // Every tab must be offered to the HQ administrator: a missing tab is a coverage gap.
        await expect(tab, `${screen} tab`).toHaveCount(1);
        await tab.click();
        await settleStaff(page);
        await auditScreen(page, info, { screen, lang });
      }
      await page.getByRole('button', { name: label(lang, 'prv.new') }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await settleStaff(page);
      await auditScreen(page, info, { screen: 'privacy-new-request', lang });
      await closeDialog(page);

      await open(page, `/staff/privacy/requests/${arranged.privacyRequestId}`);
      await auditScreen(page, info, { screen: 'privacy-request-detail', lang });

      await open(page, '/staff/ops');
      for (const [key, screen] of [
        ['ops.tab.fleet', 'ops-fleet'],
        ['ops.tab.latency', 'ops-latency'],
        ['ops.tab.availability', 'ops-availability'],
        ['ops.tab.retention', 'ops-retention'],
        ['ops.tab.status', 'ops-status'],
      ] as const) {
        const tab = page.getByRole('tab', { name: label(lang, key), exact: true });
        await expect(tab, `${screen} tab`).toHaveCount(1);
        await tab.click();
        await settleStaff(page);
        await auditScreen(page, info, { screen, lang });
      }
    });
  });
}
