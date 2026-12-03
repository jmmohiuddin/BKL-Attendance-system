import { randomBytes } from 'node:crypto';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * End-to-end environment (WP-G1, DOC-035 §4 QA environment). Everything runs against a SCRATCH
 * database that the API start script drops, migrates and seeds with synthetic data (SEC-042): the URL
 * must carry a test|staging|local|scratch marker (tools/testdata/src/safety.ts).
 *
 *   E2E_DATABASE_URL   owner URL of the scratch database (default postgres://postgres@localhost:5432/bkl_e2e_scratch)
 *   E2E_API_PORT       API port (default 3000: the Vite dev server proxies /api there)
 *   E2E_WEB_PORT       web dev server port (default 5173)
 *   E2E_SCENARIO       synthetic scenario to seed (default d1: two centers, every role)
 *   E2E_REUSE_SERVERS  "1" to reuse already running servers (local debugging)
 *
 * Secrets the API needs (session secret, credential pepper, data key) are generated once per run in
 * the main Playwright process and inherited by the web servers and workers through the environment.
 */

export const REPO_ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));
export const E2E_DIR = join(REPO_ROOT, 'e2e');
export const RUN_DIR = join(E2E_DIR, 'test-results', 'run');
export const SECRETS_FILE = join(RUN_DIR, 'secrets-E2E.json');

function secret(): string {
  return randomBytes(32).toString('base64');
}

export interface E2eEnv {
  E2E_DATABASE_URL: string;
  E2E_API_PORT: string;
  E2E_WEB_PORT: string;
  E2E_SCENARIO: string;
  E2E_SESSION_SECRET: string;
  E2E_CREDENTIAL_PEPPER: string;
  E2E_DATA_ENCRYPTION_KEY: string;
}

/** Fill in per-run defaults once (idempotent: workers inherit the main process's values). */
export function e2eEnv(env: NodeJS.ProcessEnv = process.env): E2eEnv {
  env.E2E_DATABASE_URL ??= 'postgres://postgres@localhost:5432/bkl_e2e_scratch';
  env.E2E_API_PORT ??= '3000';
  env.E2E_WEB_PORT ??= '5173';
  env.E2E_SCENARIO ??= 'd1';
  env.E2E_SESSION_SECRET ??= secret();
  env.E2E_CREDENTIAL_PEPPER ??= secret();
  env.E2E_DATA_ENCRYPTION_KEY ??= secret();
  return {
    E2E_DATABASE_URL: env.E2E_DATABASE_URL,
    E2E_API_PORT: env.E2E_API_PORT,
    E2E_WEB_PORT: env.E2E_WEB_PORT,
    E2E_SCENARIO: env.E2E_SCENARIO,
    E2E_SESSION_SECRET: env.E2E_SESSION_SECRET,
    E2E_CREDENTIAL_PEPPER: env.E2E_CREDENTIAL_PEPPER,
    E2E_DATA_ENCRYPTION_KEY: env.E2E_DATA_ENCRYPTION_KEY,
  };
}

export function apiUrl(env: NodeJS.ProcessEnv = process.env): string {
  return `http://localhost:${env.E2E_API_PORT ?? '3000'}`;
}

export function webUrl(env: NodeJS.ProcessEnv = process.env): string {
  return `http://localhost:${env.E2E_WEB_PORT ?? '5173'}`;
}
