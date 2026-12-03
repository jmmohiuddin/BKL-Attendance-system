/**
 * Playwright smoke test for the staff administration screens against a REAL API and PostgreSQL
 * (see admin-smoke.pw.ts for the required environment). Not part of `pnpm test`.
 *   PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers E2E_BASE_URL=http://localhost:5199 \
 *     npx playwright test -c src/staff/features/admin/e2e/playwright.config.ts
 */
import { defineConfig, devices } from '@playwright/test';

declare const process: { env: Record<string, string | undefined> };

export default defineConfig({
  testDir: '.',
  testMatch: /.*\.pw\.ts$/,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 180_000,
  expect: { timeout: 15_000 },
  reporter: 'list',
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:5173',
    trace: 'retain-on-failure',
    locale: 'en-GB',
    timezoneId: 'Asia/Dhaka',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
