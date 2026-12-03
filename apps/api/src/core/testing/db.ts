import { randomBytes } from 'node:crypto';
import pg from 'pg';
import { quoteIdent } from '../db/pool.ts';

/**
 * Test database helpers (IMP-016). A migrated TEMPLATE database is built once per run (global
 * setup); every test file clones it with CREATE DATABASE ... TEMPLATE and drops it afterwards, so
 * files are isolated and can run in parallel.
 */

export const DEFAULT_TEST_SERVER_URL = 'postgres://postgres@localhost:5432/bkl_test';
/**
 * Optional namespace (`BKL_TEST_NS`, lowercase letters/digits) so that independent test runs on the
 * same PostgreSQL server (e.g. parallel developers or agents) never clean up each other's databases.
 */
const TEST_NS = (process.env.BKL_TEST_NS ?? '')
  .toLowerCase()
  .replace(/[^a-z0-9]/g, '')
  .slice(0, 12);
const NS_PART = TEST_NS ? `ns${TEST_NS}_` : '';
export const TEMPLATE_PREFIX = `bkl_test_tpl_${NS_PART}`;
export const WORKER_PREFIX = `bkl_test_w_${NS_PART}`;

/** Server URL from DATABASE_URL_TEST (any database name; only host/credentials are used). */
export function testServerUrl(): string {
  return process.env.DATABASE_URL_TEST || DEFAULT_TEST_SERVER_URL;
}

export function urlForDatabase(serverUrl: string, database: string): string {
  const u = new URL(serverUrl);
  u.pathname = `/${database}`;
  return u.toString();
}

export async function withAdminClient<T>(fn: (client: pg.Client) => Promise<T>): Promise<T> {
  const client = new pg.Client({ connectionString: urlForDatabase(testServerUrl(), 'postgres') });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}

export interface TestDatabase {
  name: string;
  /** Owner (superuser) connection string: migrations, factories and tamper tests. */
  url: string;
  drop(): Promise<void>;
}

/** Clone the template into a fresh database for one test file. */
export async function createTestDatabase(template: string): Promise<TestDatabase> {
  const name = `${WORKER_PREFIX}${process.pid}_${randomBytes(4).toString('hex')}`;
  await withAdminClient(async (client) => {
    for (let attempt = 0; ; attempt++) {
      try {
        await client.query(`CREATE DATABASE ${quoteIdent(name)} TEMPLATE ${quoteIdent(template)}`);
        return;
      } catch (err) {
        // 55006: template is being accessed by another session (parallel clone); retry briefly.
        if ((err as { code?: string }).code === '55006' && attempt < 50) {
          await new Promise((r) => setTimeout(r, 100 + Math.random() * 200));
          continue;
        }
        throw err;
      }
    }
  });
  return {
    name,
    url: urlForDatabase(testServerUrl(), name),
    drop: () =>
      withAdminClient(async (client) => {
        await client.query(`DROP DATABASE IF EXISTS ${quoteIdent(name)} WITH (FORCE)`);
      }),
  };
}
