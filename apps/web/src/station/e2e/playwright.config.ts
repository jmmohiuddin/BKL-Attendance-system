import { defineConfig, devices } from '@playwright/test';

/**
 * Station browser tests (WP-D1/D2/D3) against the production build served by `vite preview`.
 * The API is mocked per test with page.route (mocks exist only in tests). Run:
 *   PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers npx playwright test -c apps/web/src/station/e2e/playwright.config.ts
 */
const PORT = 4179;

export default defineConfig({
  testDir: '.',
  testMatch: /.*\.pw\.ts$/,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  reporter: [['list']],
  outputDir: '../../../../../test-results/station',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    ...devices['Desktop Chrome'],
    viewport: { width: 1280, height: 800 },
    trace: 'off',
  },
  webServer: {
    command: `npx vite build --logLevel warn && npx vite preview --host 127.0.0.1 --port ${PORT} --strictPort`,
    cwd: '../../..',
    url: `http://127.0.0.1:${PORT}/station/`,
    timeout: 240_000,
    reuseExistingServer: false,
  },
});
