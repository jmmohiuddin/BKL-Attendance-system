import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, devices } from '@playwright/test';
import { E2E_DIR } from '../fixtures/env.ts';

/**
 * Resilience suite (WP-G4, DOC-044). Each spec starts its own stack (scratch database, API process,
 * PostgreSQL TCP link, edge serving the web build) and breaks it on purpose; see stack.ts.
 *
 *   pnpm --filter @bkl/api build && npx playwright test -c e2e/resilience/playwright.config.ts
 *
 * One worker: specs kill and restart shared processes and ports.
 */
const systemChrome = '/usr/bin/google-chrome';
const useSystemChrome = !process.env.PLAYWRIGHT_BROWSERS_PATH && existsSync(systemChrome);

export default defineConfig({
  testDir: '.',
  testMatch: /.*\.spec\.ts$/,
  outputDir: join(E2E_DIR, 'test-results', 'resilience', 'artifacts'),
  globalSetup: './global-setup.ts',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 120_000,
  expect: { timeout: 10_000 },
  reporter: [
    ['list'],
    ['json', { outputFile: join(E2E_DIR, 'test-results', 'resilience', 'results.json') }],
  ],
  use: {
    trace: 'off',
    video: 'off',
    screenshot: 'off',
    locale: 'en-GB',
    timezoneId: 'Asia/Dhaka',
    ...devices['Desktop Chrome'],
    ...(useSystemChrome ? { launchOptions: { executablePath: systemChrome } } : {}),
  },
});
