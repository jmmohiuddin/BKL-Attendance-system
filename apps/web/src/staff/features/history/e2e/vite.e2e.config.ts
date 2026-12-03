/**
 * Vite dev server for the corrections smoke test (corrections-smoke.pw.mts): the normal web config
 * with the /api proxy pointed at the API under test (E2E_API_URL), so the smoke test never talks to
 * an API another developer runs on :3000.
 */
import { defineConfig, mergeConfig } from 'vite';
import base from '../../../../../vite.config.ts';

declare const process: { env: Record<string, string | undefined> };

const api = process.env.E2E_API_URL ?? 'http://localhost:3000';

export default mergeConfig(
  base,
  defineConfig({
    server: { proxy: { '/api': { target: api, changeOrigin: false, ws: false } } },
    preview: { proxy: { '/api': { target: api, changeOrigin: false } } },
  }),
);
