import { randomBytes } from 'node:crypto';
import { join, resolve } from 'node:path';
import { E2E_DIR } from '../../fixtures/env.ts';

/**
 * Environment of the journey suite (WP-G2, DOC-021 TC-E2E-*). The suite runs its OWN stack - scratch
 * database, API port, web port, secrets file - so it never drops or reseeds a database another suite
 * (e2e/tests, e2e/resilience, the feature smoke tests) is using on the same machine:
 *
 *   JRN_DATABASE_URL  owner URL of the scratch database (default postgres://postgres@localhost:5432/bkl_jrn_e2e_scratch)
 *   JRN_API_PORT      API port (default 3330)
 *   JRN_WEB_PORT      Vite dev server port (default 5330; proxies /api to JRN_API_PORT)
 *   JRN_REUSE         "1" to reuse servers that are already running (local debugging only)
 *   JRN_DIR           directory of the run's private files and reports (default e2e/test-results/journeys)
 *
 * Per-run secrets (session secret, credential pepper, data key) are generated once in the main
 * Playwright process and inherited by the web servers and the workers through the environment.
 */

/**
 * JRN_DIR moves the run's files (secrets, TOTP claims, results) so two runs never share them. A
 * relative JRN_DIR is resolved against the current directory once, and written back to the
 * environment, so the web servers and workers (which may start elsewhere) see the same absolute path.
 */
export const JRN_DIR = process.env.JRN_DIR
  ? resolve(process.env.JRN_DIR)
  : join(E2E_DIR, 'test-results', 'journeys');
if (process.env.JRN_DIR) process.env.JRN_DIR = JRN_DIR;
export const JRN_RUN_DIR = join(JRN_DIR, 'run');
/** Private synthetic-data secrets of this run (mode 0600, never attached to reports). */
export const JRN_SECRETS_FILE = join(JRN_RUN_DIR, 'secrets-JRN.json');
/** Students that own one of the seeded revoked codes: never handed to a journey as a scannable child. */
export const JRN_RESERVED_FILE = join(JRN_RUN_DIR, 'reserved-students.json');
/** Cross-worker TOTP step claims (one directory per used login + time step). */
export const JRN_TOTP_DIR = join(JRN_RUN_DIR, 'totp');

export interface JourneyEnv {
  JRN_DATABASE_URL: string;
  JRN_API_PORT: string;
  JRN_WEB_PORT: string;
  JRN_SESSION_SECRET: string;
  JRN_CREDENTIAL_PEPPER: string;
  JRN_DATA_ENCRYPTION_KEY: string;
}

function secret(): string {
  return randomBytes(32).toString('base64');
}

/** Fill in per-run defaults once (idempotent: workers inherit the main process's values). */
export function journeyEnv(env: NodeJS.ProcessEnv = process.env): JourneyEnv {
  env.JRN_DATABASE_URL ??= 'postgres://postgres@localhost:5432/bkl_jrn_e2e_scratch';
  env.JRN_API_PORT ??= '3330';
  env.JRN_WEB_PORT ??= '5330';
  env.JRN_SESSION_SECRET ??= secret();
  env.JRN_CREDENTIAL_PEPPER ??= secret();
  env.JRN_DATA_ENCRYPTION_KEY ??= secret();
  return {
    JRN_DATABASE_URL: env.JRN_DATABASE_URL,
    JRN_API_PORT: env.JRN_API_PORT,
    JRN_WEB_PORT: env.JRN_WEB_PORT,
    JRN_SESSION_SECRET: env.JRN_SESSION_SECRET,
    JRN_CREDENTIAL_PEPPER: env.JRN_CREDENTIAL_PEPPER,
    JRN_DATA_ENCRYPTION_KEY: env.JRN_DATA_ENCRYPTION_KEY,
  };
}

export function jrnApiUrl(env: NodeJS.ProcessEnv = process.env): string {
  return `http://127.0.0.1:${env.JRN_API_PORT ?? '3330'}`;
}

export function jrnWebUrl(env: NodeJS.ProcessEnv = process.env): string {
  return `http://localhost:${env.JRN_WEB_PORT ?? '5330'}`;
}
