import { test as base, expect, type Page } from '@playwright/test';
import { signInApi, stationScan, type StaffSession } from './api.ts';
import { seededRun, staffAccount, type StaffRole } from './seed.ts';
import { freshTotp } from './totp.ts';

/**
 * Shared fixtures for journeys (WP-G1). Journeys import `test`/`expect` from here:
 *
 *   signIn(role, centerCode?)   UI sign-in through /staff/sign-in with password + TOTP (SEC MFA)
 *   staffApi(role, centerCode?) signed-in API session on the test's own request context
 *   scan(value, opts?)          one station scan through the real station contract
 *   seed                        the synthetic data set of this run (codes, devices, test cards)
 *
 * Name tests with their TC/requirement IDs (TEST-001); mark tests of rules BKL has not confirmed
 * with "Blocked - BKL decision pending" in the title (TEST-002).
 */

export async function signInUi(page: Page, role: StaffRole, centerCode?: string): Promise<void> {
  const account = await staffAccount(role, centerCode);
  await page.goto('/staff/sign-in');
  // The app opens in Bangla (LOC default); the fixtures drive the English labels.
  const english = page.getByRole('button', { name: 'English', exact: true });
  if ((await english.getAttribute('aria-pressed')) !== 'true') await english.click();
  await page.getByRole('textbox', { name: /Username/ }).fill(account.login);
  await page.getByLabel(/^Password/).fill(account.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  const code = page.getByRole('textbox', { name: /6-digit code/ });
  await code.waitFor();
  await code.fill(await freshTotp(account.login, account.totpSecret));
  await page.getByRole('button', { name: 'Verify' }).click();
  await expect(page).not.toHaveURL(/\/staff\/sign-in/);
}

interface Fixtures {
  signIn: (role: StaffRole, centerCode?: string) => Promise<void>;
  staffApi: (role: StaffRole, centerCode?: string) => Promise<StaffSession>;
  scan: typeof stationScan;
  seed: Awaited<ReturnType<typeof seededRun>>;
}

export const test = base.extend<Fixtures>({
  signIn: async ({ page }, use) => {
    await use((role, centerCode) => signInUi(page, role, centerCode));
  },
  staffApi: async ({ request }, use) => {
    await use((role, centerCode) => signInApi(request, role, centerCode));
  },
  scan: async ({}, use) => {
    await use(stationScan);
  },
  seed: async ({}, use) => {
    await use(await seededRun());
  },
});

export { expect };
