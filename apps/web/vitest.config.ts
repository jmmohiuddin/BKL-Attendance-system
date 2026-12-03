import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    restoreMocks: true,
    // Screens are lazily loaded; under a loaded machine (parallel workers) the first render of a route
    // can take several seconds, so tests get headroom above the 5 s async-query timeout (setup.ts).
    testTimeout: 20000,
    // Formatting tests must not depend on the machine's zone: all display uses Asia/Dhaka explicitly.
    env: { TZ: 'UTC' },
  },
});
