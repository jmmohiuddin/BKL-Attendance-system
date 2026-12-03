import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, devices } from '@playwright/test';
import { apiUrl, E2E_DIR, e2eEnv, REPO_ROOT, webUrl } from './fixtures/env.ts';

/**
 * Playwright base configuration (WP-G1, TEST-001..004). Run from the repository root:
 *
 *   npx playwright test -c e2e/playwright.config.ts
 *
 * - Two web servers: the API (fixtures/start-api.ts re-creates, migrates and seeds the scratch
 *   database, then runs apps/api/src/server.ts) and the Vite dev server (proxies /api to the API).
 * - Only synthetic data (SEC-042): the scratch database URL must carry an environment marker.
 * - Preinstalled Chromium (PLAYWRIGHT_BROWSERS_PATH), no downloads; traces/videos off (no personal
 *   data or secrets in artefacts); JSON report for tools/rtm (project-memory/RTM_EVIDENCE.md).
 * - One worker: journeys share one database and the per-account TOTP replay window.
 */

const env = e2eEnv();
const reuse = process.env.E2E_REUSE_SERVERS === '1';
const systemChrome = '/usr/bin/google-chrome';
const browsersPath = process.env.PLAYWRIGHT_BROWSERS_PATH;
const useSystemChrome = !browsersPath && existsSync(systemChrome);

export default defineConfig({
  testDir: join(E2E_DIR, 'tests'),
  outputDir: join(E2E_DIR, 'test-results', 'artifacts'),
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['json', { outputFile: join(E2E_DIR, 'test-results', 'playwright.json') }]],
  use: {
    baseURL: webUrl(),
    trace: 'off',
    video: 'off',
    screenshot: 'off',
    locale: 'en-GB',
    timezoneId: 'Asia/Dhaka',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        ...(useSystemChrome ? { launchOptions: { executablePath: systemChrome } } : {}),
      },
    },
  ],
  webServer: [
    {
      name: 'api',
      command: 'node e2e/fixtures/start-api.ts',
      cwd: REPO_ROOT,
      url: `${apiUrl()}/ready`,
      reuseExistingServer: reuse,
      timeout: 180_000,
      stdout: 'pipe',
      stderr: 'pipe',
      env: { ...env } as unknown as Record<string, string>,
    },
    {
      name: 'web',
      command: `pnpm --filter @bkl/web exec vite --port ${env.E2E_WEB_PORT} --strictPort`,
      cwd: REPO_ROOT,
      url: webUrl(),
      reuseExistingServer: reuse,
      timeout: 120_000,
      stdout: 'ignore',
      stderr: 'pipe',
    },
  ],
});
