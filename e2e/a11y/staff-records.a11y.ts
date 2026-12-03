import { expect, test, type Page } from '@playwright/test';
import { translate, type MessageKey } from '../../packages/contracts/src/index.ts';
import { signInUi, type StaffRole, type UiLanguage } from './fixtures/session.ts';
import { auditScreen, settleStaff } from './lib/checks.ts';

/**
 * TC-ACC-001..008 (TEST-010, NFR-080, NFR-086) for the record-keeping screens: History,
 * Corrections, Reports, Audit (center lead) and Privacy, Operations (HQ administrator), in Bangla
 * and English. Review addition: NFR-080 covers every staff screen, and these were left out of the
 * first suite. The features are owned elsewhere; a defect found here that this work package cannot
 * fix is listed in KNOWN_DEFECTS (lib/checks.ts) with the owning file, never silently skipped.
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
  test.describe(`staff record screens [${lang}]`, () => {
    test(`TC-ACC-001 TC-ACC-002 TC-ACC-003 TC-ACC-004 TC-ACC-005 TC-ACC-006 TC-ACC-007 TC-ACC-008 NFR-080 center lead history, corrections, reports, audit [${lang}]`, async ({
      page,
    }, info) => {
      await signIn(page, 'center_lead', lang);
      for (const [path, screen] of [
        ['/staff/history', 'history'],
        ['/staff/corrections', 'corrections'],
        ['/staff/reports', 'reports'],
        ['/staff/audit', 'audit'],
      ] as const) {
        await open(page, path);
        await auditScreen(page, info, { screen, lang });
      }
    });

    test(`TC-ACC-001 TC-ACC-002 TC-ACC-003 TC-ACC-004 TC-ACC-005 TC-ACC-006 TC-ACC-007 TC-ACC-008 NFR-080 HQ administrator privacy and operations [${lang}]`, async ({
      page,
    }, info) => {
      await signIn(page, 'hq_admin', lang);
      for (const [path, screen] of [
        ['/staff/privacy', 'privacy'],
        ['/staff/ops', 'ops'],
      ] as const) {
        await open(page, path);
        await auditScreen(page, info, { screen, lang });
      }
    });
  });
}
