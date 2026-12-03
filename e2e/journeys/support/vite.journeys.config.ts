/**
 * Vite dev server for the journey suite (WP-G2): the normal web configuration with the /api proxy
 * pointed at the journey API (JRN_API_URL) instead of :3000, so journeys never talk to an API that
 * another suite or developer runs. Started by e2e/journeys/playwright.config.ts.
 */
import base from '../../../apps/web/vite.config.ts';

const api = process.env.JRN_API_URL ?? 'http://127.0.0.1:3330';

export default {
  ...base,
  server: { ...base.server, proxy: { '/api': { target: api, changeOrigin: false, ws: false } } },
  preview: { ...base.preview, proxy: { '/api': { target: api, changeOrigin: false } } },
};
