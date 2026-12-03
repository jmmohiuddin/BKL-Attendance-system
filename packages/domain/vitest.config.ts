import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    environment: 'node',
    // The rules are time-zone sensitive: run with a non-Dhaka process zone so tests prove that
    // nothing depends on the host clock zone.
    env: { TZ: 'America/New_York' },
  },
});
