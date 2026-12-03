/**
 * Vite dev server for the administration smoke test (admin-smoke.pw.ts): the normal web config with
 * the /api proxy pointed at the API under test (E2E_API_URL), so the smoke test never collides
 * with an API another developer runs on :3000. Run from apps/web:
 *   E2E_API_URL=http://localhost:3417 npx vite --config src/staff/features/admin/e2e/vite.e2e.config.ts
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
