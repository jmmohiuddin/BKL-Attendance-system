import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, devices } from '@playwright/test';
import { E2E_DIR, REPO_ROOT } from '../fixtures/env.ts';
import { A11Y_DIR, a11yApiUrl, a11yDatabaseUrl, a11yPorts, a11yWebUrl } from './fixtures/stack.ts';

/**
 * Accessibility suite (WP-G5 TEST-010 / WP-D9 NFR-080, NFR-085, NFR-086; DOC-042). Run from the
 * repository root:
 *
 *   npx playwright test -c e2e/a11y/playwright.config.ts
 *
 * Starts its own API (scratch database bkl_a11y_scratch, re-created and seeded with synthetic data)
 * and its own Vite dev server, then audits every committed screen in Bangla and English with
 * axe-core plus the keyboard, structure, reflow and Bangla checks in lib/checks.ts. Findings are
 * written to e2e/test-results/a11y-findings/ (never personal data: synthetic accounts only).
 */

const ports = a11yPorts();
a11yDatabaseUrl();
const secret = () => randomBytes(32).toString('base64');
process.env.A11Y_SESSION_SECRET ??= secret();
process.env.A11Y_CREDENTIAL_PEPPER ??= secret();
process.env.A11Y_DATA_ENCRYPTION_KEY ??= secret();
const reuse = process.env.A11Y_REUSE_SERVERS === '1';
const systemChrome = '/usr/bin/google-chrome';
const useSystemChrome = !process.env.PLAYWRIGHT_BROWSERS_PATH && existsSync(systemChrome);

export default defineConfig({
  testDir: A11Y_DIR,
  testMatch: /.*\.a11y\.ts$/,
  outputDir: join(E2E_DIR, 'test-results', 'a11y-artifacts'),
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  timeout: 180_000,
  expect: { timeout: 15_000 },
  reporter: [
    ['list'],
    ['json', { outputFile: join(E2E_DIR, 'test-results', 'a11y-playwright.json') }],
  ],
  use: {
    baseURL: a11yWebUrl(),
    trace: 'off',
    video: 'off',
    screenshot: 'off',
    timezoneId: 'Asia/Dhaka',
    viewport: { width: 1280, height: 800 },
    // Animations settle instantly so colour contrast is measured on the final state (UX-008).
    reducedMotion: 'reduce',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 800 },
        ...(useSystemChrome ? { launchOptions: { executablePath: systemChrome } } : {}),
      },
    },
  ],
  webServer: [
    {
      name: 'a11y-api',
      command: 'node e2e/a11y/fixtures/start-api.ts',
      cwd: REPO_ROOT,
      url: `${a11yApiUrl()}/ready`,
      reuseExistingServer: reuse,
      timeout: 240_000,
      stdout: 'pipe',
      stderr: 'pipe',
      env: { ...process.env } as Record<string, string>,
    },
    {
      name: 'a11y-web',
      // --bypass-lock: Vite 8 refuses a second dev server of the same project; this suite runs its
      // own server on its own port beside the other suites (journeys, a11y), so the lock is skipped.
      command: `pnpm --filter @bkl/web exec vite --config ../../e2e/a11y/vite.a11y.config.ts --port ${ports.web} --strictPort --bypass-lock`,
      cwd: REPO_ROOT,
      url: a11yWebUrl(),
      reuseExistingServer: reuse,
      timeout: 120_000,
      stdout: 'ignore',
      stderr: 'pipe',
      env: { ...process.env } as Record<string, string>,
    },
  ],
});
