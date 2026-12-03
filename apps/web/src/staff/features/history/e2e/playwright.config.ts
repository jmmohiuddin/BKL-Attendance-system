/**
 * Playwright smoke test of the history and corrections screens (WP-D5) against the REAL API and
 * PostgreSQL (corrections-smoke.pw.ts). It reuses the shared e2e start script (e2e/fixtures/
 * start-api.ts: drops, re-creates, migrates and seeds a SCRATCH database with synthetic data, then
 * runs the real API) on its OWN scratch database and ports, so it never drops a database another run
 * is using. Not part of `pnpm test`. Run from the repository root:
 *
 *   PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers \
 *     npx playwright test -c apps/web/src/staff/features/history/e2e/playwright.config.ts
 *
 * Cleanup afterwards (the test itself voids its visit and reopens the month it locked):
 *   psql -h /tmp -U postgres -c 'DROP DATABASE IF EXISTS bkl_cui_e2e_scratch WITH (FORCE)'
 */
import { defineConfig, devices } from '@playwright/test';

declare const process: { env: Record<string, string | undefined> };

const REPO_ROOT = decodeURIComponent(new URL('../../../../../../../', import.meta.url).pathname);

/** A fresh 32-byte secret (base64) for this run; inherited by the servers and the test worker. */
function secret(): string {
  return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))));
}

const env = process.env;
env.E2E_DATABASE_URL ??= 'postgres://postgres@localhost:5432/bkl_cui_e2e_scratch';
env.E2E_API_PORT ??= '3418';
env.E2E_WEB_PORT ??= '5218';
env.E2E_SCENARIO ??= 'd1';
env.E2E_SESSION_SECRET ??= secret();
env.E2E_CREDENTIAL_PEPPER ??= secret();
env.E2E_DATA_ENCRYPTION_KEY ??= secret();
env.E2E_API_URL ??= `http://localhost:${env.E2E_API_PORT}`;
env.E2E_REPO_ROOT ??= REPO_ROOT;
const webUrl = `http://localhost:${env.E2E_WEB_PORT}`;

export default defineConfig({
  testDir: '.',
  testMatch: /.*\.pw\.ts$/,
  outputDir: `${REPO_ROOT}e2e/test-results/artifacts-cui`,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 180_000,
  expect: { timeout: 15_000 },
  reporter: 'list',
  use: {
    baseURL: webUrl,
    trace: 'off',
    video: 'off',
    screenshot: 'off',
    locale: 'en-GB',
    timezoneId: 'Asia/Dhaka',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      name: 'api',
      command: 'node e2e/fixtures/start-api.ts',
      cwd: REPO_ROOT,
      url: `${env.E2E_API_URL}/ready`,
      reuseExistingServer: false,
      timeout: 300_000,
      stdout: 'pipe',
      stderr: 'pipe',
      env: {
        E2E_DATABASE_URL: env.E2E_DATABASE_URL,
        E2E_API_PORT: env.E2E_API_PORT,
        E2E_WEB_PORT: env.E2E_WEB_PORT,
        E2E_SCENARIO: env.E2E_SCENARIO,
        E2E_SESSION_SECRET: env.E2E_SESSION_SECRET,
        E2E_CREDENTIAL_PEPPER: env.E2E_CREDENTIAL_PEPPER,
        E2E_DATA_ENCRYPTION_KEY: env.E2E_DATA_ENCRYPTION_KEY,
      },
    },
    {
      name: 'web',
      command: `pnpm --filter @bkl/web exec vite --config src/staff/features/history/e2e/vite.e2e.config.ts --port ${env.E2E_WEB_PORT} --strictPort`,
      cwd: REPO_ROOT,
      url: webUrl,
      reuseExistingServer: false,
      timeout: 120_000,
      stdout: 'ignore',
      stderr: 'pipe',
      env: { E2E_API_URL: env.E2E_API_URL },
    },
  ],
});
