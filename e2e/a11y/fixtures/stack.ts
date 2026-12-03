import { join } from 'node:path';
import { E2E_DIR } from '../../fixtures/env.ts';

/**
 * Stack of the accessibility suite (WP-G5 / WP-D9, TEST-010). The suite runs the REAL API and web
 * app on its own ports and its own scratch database, so it never collides with the journey suite
 * (e2e/playwright.config.ts on :3000/:5173, bkl_e2e_scratch) or a developer's servers:
 *
 *   A11Y_DATABASE_URL  owner URL of the scratch database (default .../bkl_a11y_scratch; DROPPED)
 *   A11Y_API_PORT      API port (default 3471)
 *   A11Y_WEB_PORT      Vite dev server port (default 5471; proxies /api to the API port)
 *   A11Y_RUN_DIR       directory of the run's secrets file (default e2e/test-results/a11y-run)
 *
 * Only synthetic data is used (SEC-042). Per-run secrets are generated in the main Playwright
 * process and inherited by the servers and workers through the environment.
 */

export const A11Y_DIR = join(E2E_DIR, 'a11y');
/**
 * Per-run private files (secrets, manifest). A11Y_RUN_DIR moves them so two runs on one machine
 * (another worktree user, another agent) never overwrite each other's synthetic-account secrets.
 */
export const A11Y_RUN_DIR = process.env.A11Y_RUN_DIR ?? join(E2E_DIR, 'test-results', 'a11y-run');
export const A11Y_SECRETS_FILE = join(A11Y_RUN_DIR, 'secrets-A11Y.json');
/** Machine-readable findings of the run (read when writing docs/qa/accessibility-report.md). */
export const A11Y_FINDINGS_DIR = join(E2E_DIR, 'test-results', 'a11y-findings');

export function a11yPorts(env: NodeJS.ProcessEnv = process.env): { api: string; web: string } {
  env.A11Y_API_PORT ??= '3471';
  env.A11Y_WEB_PORT ??= '5471';
  return { api: env.A11Y_API_PORT, web: env.A11Y_WEB_PORT };
}

export function a11yDatabaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  env.A11Y_DATABASE_URL ??= 'postgres://postgres@localhost:5432/bkl_a11y_scratch';
  return env.A11Y_DATABASE_URL;
}

export const a11yApiUrl = (env: NodeJS.ProcessEnv = process.env) =>
  `http://localhost:${a11yPorts(env).api}`;
export const a11yWebUrl = (env: NodeJS.ProcessEnv = process.env) =>
  `http://localhost:${a11yPorts(env).web}`;
