import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
    // Builds (once) a migrated template database; every test file clones it (src/core/testing).
    globalSetup: ['./src/core/testing/global-setup.ts'],
    testTimeout: 30_000,
    hookTimeout: 60_000,
    // Each test file owns an isolated database, so files can run in parallel processes.
    pool: 'forks',
    env: {
      NODE_ENV: 'test',
      TZ: 'UTC',
    },
  },
});
