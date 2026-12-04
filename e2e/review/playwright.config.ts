// Order matters: env-default.ts sets this suite's directory, ports and database before the journey
// helpers below read them.
import './env-default.ts';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, devices } from '@playwright/test';
import { REPO_ROOT } from '../fixtures/env.ts';
import { journeyEnv, JRN_DIR, jrnApiUrl, jrnWebUrl } from '../journeys/support/env.ts';

/**
 * Review suite (e2e/review): evidence runs that need the real stack but are not user journeys.
 *
 *   - station-display.review.ts  E-23 screenshot review of every child screen state S0-S12
 *     (NFR-056, FR-032, SEC-003, TC-CHD-002, RISK-017): screenshots plus an automatic check that only
 *     catalogue text and the approved short name are shown.
 *   - staff-inp.review.ts        NFR-007 Interaction to Next Paint on key staff interactions with CPU
 *     throttling (TC-NFR-003, TC-PERF-003).
 *
 * Same stack as the journeys (API process on a scratch database seeded with synthetic data, Vite dev
 * server, Chromium), started from the journey helpers but with this suite's own ports, database and
 * directory (env-default.ts). Run from the repository root:
 *
 *   npx playwright test -c e2e/review/playwright.config.ts
 *
 * For INP use the production build of the web app:
 *
 *   REVIEW_WEB=build npx playwright test -c e2e/review/playwright.config.ts staff-inp
 *
 * Results: <JRN_DIR>/results.json, screenshots in <JRN_DIR>/station-display/, INP measurements in
 * <JRN_DIR>/inp.json. Synthetic data only (SEC-042).
 */

const env = journeyEnv();
// REVIEW_WEB=build serves a production build of the web app (vite build + vite preview, same /api
// proxy) instead of the dev server: use it for the INP measurement, which must not include React
// development-mode overhead.
const production = process.env.REVIEW_WEB === 'build';
const viteConfig = '../../e2e/journeys/support/vite.journeys.config.ts';
const webDist = join(JRN_DIR, 'web-dist');
const webCommand = production
  ? `pnpm --filter @bkl/web exec vite build --config ${viteConfig} --outDir ${webDist} --emptyOutDir --logLevel warn && pnpm --filter @bkl/web exec vite preview --config ${viteConfig} --outDir ${webDist} --port ${env.JRN_WEB_PORT} --strictPort`
  : `pnpm --filter @bkl/web exec vite --config ${viteConfig} --port ${env.JRN_WEB_PORT} --strictPort --bypass-lock`;
const reuse = process.env.JRN_REUSE === '1';
const systemChrome = '/usr/bin/google-chrome';
const useSystemChrome = !process.env.PLAYWRIGHT_BROWSERS_PATH && existsSync(systemChrome);

export default defineConfig({
  testDir: '.',
  testMatch: /.*\.review\.ts$/,
  outputDir: join(JRN_DIR, 'artifacts'),
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  timeout: 600_000,
  expect: { timeout: 15_000 },
  reporter: [['list'], ['json', { outputFile: join(JRN_DIR, 'results.json') }]],
  use: {
    baseURL: jrnWebUrl(),
    trace: 'off',
    video: 'off',
    // Screenshots are taken explicitly by the station display review only.
    screenshot: 'off',
    locale: 'en-GB',
    timezoneId: 'Asia/Dhaka',
    // Screens settle at once, so each screenshot shows the final state, not a fade-in frame.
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
      name: 'api',
      command: 'node e2e/journeys/support/start-stack.ts',
      cwd: REPO_ROOT,
      url: `${jrnApiUrl()}/ready`,
      reuseExistingServer: reuse,
      timeout: 300_000,
      stdout: 'pipe',
      stderr: 'pipe',
      env: {
        JRN_DATABASE_URL: env.JRN_DATABASE_URL,
        JRN_API_PORT: env.JRN_API_PORT,
        JRN_WEB_PORT: env.JRN_WEB_PORT,
        JRN_SESSION_SECRET: env.JRN_SESSION_SECRET,
        JRN_CREDENTIAL_PEPPER: env.JRN_CREDENTIAL_PEPPER,
        JRN_DATA_ENCRYPTION_KEY: env.JRN_DATA_ENCRYPTION_KEY,
        JRN_DIR,
      },
    },
    {
      name: 'web',
      // Own port beside the other suites; --bypass-lock as in the journeys config.
      command: webCommand,
      cwd: REPO_ROOT,
      url: jrnWebUrl(),
      reuseExistingServer: reuse,
      timeout: production ? 600_000 : 120_000,
      stdout: 'ignore',
      stderr: 'pipe',
      env: { JRN_API_URL: jrnApiUrl() },
    },
  ],
});
