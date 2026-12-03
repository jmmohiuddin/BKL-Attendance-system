import base from '../../apps/web/vite.config.ts';

/**
 * Vite dev server of the accessibility suite: the normal web configuration with the /api proxy
 * pointed at the suite's own API (A11Y_API_PORT), so the suite never talks to another API on :3000.
 * Started by e2e/a11y/playwright.config.ts from apps/web (the Vite root).
 */
const api = `http://localhost:${process.env.A11Y_API_PORT ?? '3471'}`;

export default {
  ...base,
  server: {
    ...base.server,
    proxy: { '/api': { target: api, changeOrigin: false, ws: false } },
  },
};
