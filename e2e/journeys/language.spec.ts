import { type Page } from '@playwright/test';
import {
  account,
  bn,
  center as seededCenter,
  en,
  expect,
  freshTotp,
  signInApi,
  test,
  type Account,
} from './support/fixtures.ts';

/**
 * Language switch (DOC-021 TC-LOC-001; FR-106, NFR-077, LOC default Bangla). The staff app opens
 * in Bangla; a staff member switches to English in the header; the choice is saved to their
 * profile, so a fresh browser (no local preference) opens in English after they sign in. Switching
 * back to Bangla persists across a reload. Every screen in between shows one language only.
 */

/** Sign in without touching the language toggle, in whatever language the page shows. */
async function signInAsIs(page: Page, acc: Account): Promise<void> {
  await page.goto('/staff/sign-in');
  const lang = (await page.locator('html').getAttribute('lang')) === 'en' ? en : bn;
  await page
    .getByRole('textbox', { name: new RegExp(`^${lang['auth.login_label']}`) })
    .fill(acc.login);
  await page
    .getByRole('textbox', { name: new RegExp(`^${lang['auth.password_label']}`) })
    .fill(acc.password);
  await page.getByRole('button', { name: lang['auth.submit'], exact: true }).click();
  const code = page.getByRole('textbox', { name: new RegExp(lang['auth.mfa_code_label']) });
  await code.fill(await freshTotp(acc.login, acc.totpSecret));
  await page.getByRole('button', { name: lang['auth.mfa_submit'], exact: true }).click();
  await expect(page).not.toHaveURL(/\/staff\/sign-in/);
}

test('TC-LOC-001 FR-106 language switch bn/en is remembered per user', async ({
  browser,
  playwright,
}) => {
  test.setTimeout(180_000);
  const c = await seededCenter(1);
  // An account no other journey signs in with, so its saved language is this test's alone.
  const acc = await account('center_staff', c.code);
  // Start from the default language on the profile (synthetic accounts may be seeded with either).
  const request = await playwright.request.newContext();
  try {
    const api = await signInApi(request, 'center_staff', c.code);
    expect((await api.patch('/api/v1/users/me', { locale: 'bn' })).status).toBe(200);
  } finally {
    await request.dispose();
  }

  // --- Fresh browser: the app opens in Bangla (default) -----------------------------------------
  const first = await browser.newContext();
  try {
    const page = await first.newPage();
    await signInAsIs(page, acc);
    await expect(page.locator('html')).toHaveAttribute('lang', 'bn');
    const nav = page.getByRole('navigation', { name: bn['shell.nav_label'] });
    await expect(nav.getByRole('link', { name: bn['stf.nav.today'], exact: true })).toBeVisible();

    // Switch to English in the header (saved to the profile).
    const saved = page.waitForResponse(
      (r) => r.url().endsWith('/api/v1/users/me') && r.request().method() === 'PATCH',
    );
    await page.getByRole('button', { name: 'English', exact: true }).click();
    expect((await saved).status()).toBe(200);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(
      page
        .getByRole('navigation', { name: en['shell.nav_label'] })
        .getByRole('link', { name: en['stf.nav.today'], exact: true }),
    ).toBeVisible();
    await page.getByRole('button', { name: en['shell.sign_out'] }).click();
    await expect(page).toHaveURL(/\/staff\/sign-in/);
  } finally {
    await first.close();
  }

  // --- Another browser, no local preference: English comes from the profile ---------------------
  const second = await browser.newContext();
  try {
    const page = await second.newPage();
    await signInAsIs(page, acc);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(
      page
        .getByRole('navigation', { name: en['shell.nav_label'] })
        .getByRole('link', { name: en['stf.nav.today'], exact: true }),
    ).toBeVisible();

    // Back to Bangla; it survives a reload.
    const saved = page.waitForResponse(
      (r) => r.url().endsWith('/api/v1/users/me') && r.request().method() === 'PATCH',
    );
    await page.getByRole('button', { name: 'বাংলা', exact: true }).click();
    expect((await saved).status()).toBe(200);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', 'bn');
    await expect(
      page
        .getByRole('navigation', { name: bn['shell.nav_label'] })
        .getByRole('link', { name: bn['stf.nav.today'], exact: true }),
    ).toBeVisible();
    // One language at a time on staff screens: the English nav label is gone.
    await expect(page.getByRole('link', { name: en['stf.nav.today'], exact: true })).toHaveCount(0);
  } finally {
    await second.close();
  }
});
