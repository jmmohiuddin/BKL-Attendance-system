import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

/**
 * Tests of the QA tooling (synthetic data generator, RTM automation). Database tests reuse the API
 * harness: one migrated template per run, one cloned database per test file. Always run with a test
 * namespace so concurrent runs never drop each other's databases:
 *   BKL_TEST_NS=qa npx vitest run --config tools/vitest.config.ts
 */
const root = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  root,
  test: {
    include: ['**/*.test.ts'],
    exclude: ['**/node_modules/**'],
    environment: 'node',
    globalSetup: [
      fileURLToPath(new URL('../apps/api/src/core/testing/global-setup.ts', import.meta.url)),
    ],
    testTimeout: 120_000,
    hookTimeout: 120_000,
    pool: 'forks',
    env: { NODE_ENV: 'test', TZ: 'UTC' },
  },
});
