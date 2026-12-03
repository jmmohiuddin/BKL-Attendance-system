import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, devices } from '@playwright/test';
import { REPO_ROOT } from '../fixtures/env.ts';
import { journeyEnv, JRN_DIR, jrnApiUrl, jrnWebUrl } from './support/env.ts';

/**
 * End-to-end journeys (WP-G2; DOC-021 TC-E2E-001..010 where automatable without hardware) against
 * the REAL system: API process + PostgreSQL scratch database seeded with synthetic data, the web app
 * (station PWA and staff app) on the Vite dev server, Chromium. Nothing is mocked. Run from the
 * repository root:
 *
 *   npx playwright test -c e2e/journeys/playwright.config.ts
 *
 * - Own ports and own scratch database (support/env.ts) so other suites can run at the same time.
 * - Two workers at most: journeys use disjoint children (support/fixtures.ts `codes`) and claim TOTP
 *   time steps across workers, so they can share one database.
 * - Traces, videos and screenshots are off (synthetic data only, but no secrets in artefacts);
 *   JSON report for tools/rtm and docs/qa/e2e-report.md.
 */

const env = journeyEnv();
const reuse = process.env.JRN_REUSE === '1';
const listOnly = process.argv.includes('--list');
const systemChrome = '/usr/bin/google-chrome';
const useSystemChrome = !process.env.PLAYWRIGHT_BROWSERS_PATH && existsSync(systemChrome);
const apiEnv = {
  JRN_DATABASE_URL: env.JRN_DATABASE_URL,
  JRN_API_PORT: env.JRN_API_PORT,
  JRN_WEB_PORT: env.JRN_WEB_PORT,
  JRN_SESSION_SECRET: env.JRN_SESSION_SECRET,
  JRN_CREDENTIAL_PEPPER: env.JRN_CREDENTIAL_PEPPER,
  JRN_DATA_ENCRYPTION_KEY: env.JRN_DATA_ENCRYPTION_KEY,
  ...(process.env.JRN_API_LOG_LEVEL ? { JRN_API_LOG_LEVEL: process.env.JRN_API_LOG_LEVEL } : {}),
  ...(process.env.JRN_DIR ? { JRN_DIR: process.env.JRN_DIR } : {}),
};

export default defineConfig({
  testDir: '.',
  testMatch: /.*\.spec\.ts$/,
  outputDir: join(JRN_DIR, 'artifacts'),
  fullyParallel: false,
  workers: Math.min(2, Number(process.env.JRN_WORKERS ?? '2')),
  forbidOnly: !!process.env.CI,
  retries: 0,
  timeout: 180_000,
  expect: { timeout: 15_000 },
  // `--list` runs no test but the JSON reporter would still overwrite results.json with every test
  // "skipped", erasing the evidence tools/rtm reads; listing therefore writes no JSON report.
  reporter: listOnly
    ? [['list']]
    : [['list'], ['json', { outputFile: join(JRN_DIR, 'results.json') }]],
  use: {
    baseURL: jrnWebUrl(),
    trace: 'off',
    video: 'off',
    screenshot: 'off',
    locale: 'en-GB',
    timezoneId: 'Asia/Dhaka',
    acceptDownloads: true,
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1366, height: 768 },
        ...(useSystemChrome ? { launchOptions: { executablePath: systemChrome } } : {}),
      },
    },
  ],
  webServer: [
    {
      name: 'api',
      command: 'node e2e/journeys/support/start-stack.ts',
      cwd: REPO_ROOT,
      url: `${jrnApiUrl()}/ready`,
      reuseExistingServer: reuse,
      timeout: 300_000,
      stdout: 'pipe',
      stderr: 'pipe',
      env: apiEnv,
    },
    {
      name: 'web',
      // --bypass-lock: Vite 8 refuses a second dev server of the same project; this suite runs its
      // own server on its own port beside the other suites (journeys, a11y), so the lock is skipped.
      command: `pnpm --filter @bkl/web exec vite --config ../../e2e/journeys/support/vite.journeys.config.ts --port ${env.JRN_WEB_PORT} --strictPort --bypass-lock`,
      cwd: REPO_ROOT,
      url: jrnWebUrl(),
      reuseExistingServer: reuse,
      timeout: 120_000,
      stdout: 'ignore',
      stderr: 'pipe',
      env: { JRN_API_URL: jrnApiUrl() },
    },
  ],
});
