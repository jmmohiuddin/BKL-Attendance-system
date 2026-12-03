import type { TestProject } from 'vitest/node';
import { loadMigrationFiles, migrate, migrationsFingerprint } from '../db/migrate.ts';
import { quoteIdent } from '../db/pool.ts';
import {
  TEMPLATE_PREFIX,
  WORKER_PREFIX,
  testServerUrl,
  urlForDatabase,
  withAdminClient,
} from './db.ts';

declare module 'vitest' {
  export interface ProvidedContext {
    bklTemplateDb: string;
  }
}

/**
 * Build the migrated template database once per migrations fingerprint (re-used across runs while
 * the migrations do not change). Stale templates and leftover per-file databases are removed.
 */
export default async function setup(project: TestProject): Promise<() => Promise<void>> {
  const files = await loadMigrationFiles();
  const template = `${TEMPLATE_PREFIX}${migrationsFingerprint(files).slice(0, 16)}`;

  await withAdminClient(async (client) => {
    // Serialise concurrent test runs on the same server.
    await client.query('SELECT pg_advisory_lock(7420042999)');
    try {
      const { rows } = await client.query<{ datname: string }>(
        `SELECT datname FROM pg_database WHERE datname LIKE $1 OR datname LIKE $2`,
        [`${TEMPLATE_PREFIX}%`, `${WORKER_PREFIX}%`],
      );
      // Without a namespace, leave namespaced databases (other concurrent runs) alone.
      const namespaced = /^bkl_test_(tpl|w)_ns[a-z0-9]+_/;
      for (const { datname } of rows) {
        if (datname === template) continue;
        // LIKE treats `_` as a wildcard: namespace "lft" would also match "lftrtm" databases of
        // another concurrent run (and fail on its templates). Only this namespace's own names.
        if (!datname.startsWith(TEMPLATE_PREFIX) && !datname.startsWith(WORKER_PREFIX)) continue;
        if (!process.env.BKL_TEST_NS && namespaced.test(datname)) continue;
        // Worker databases of a crashed earlier run, and templates of older migrations.
        if (datname.startsWith(TEMPLATE_PREFIX)) {
          await client.query(`ALTER DATABASE ${quoteIdent(datname)} WITH IS_TEMPLATE false`);
        }
        await client.query(`DROP DATABASE IF EXISTS ${quoteIdent(datname)} WITH (FORCE)`);
      }
      if (!rows.some((r) => r.datname === template)) {
        const building = `${template}_build`;
        await client.query(`DROP DATABASE IF EXISTS ${quoteIdent(building)} WITH (FORCE)`);
        await client.query(`CREATE DATABASE ${quoteIdent(building)}`);
        await migrate({ connectionString: urlForDatabase(testServerUrl(), building) });
        await client.query(
          `ALTER DATABASE ${quoteIdent(building)} RENAME TO ${quoteIdent(template)}`,
        );
        await client.query(`ALTER DATABASE ${quoteIdent(template)} WITH IS_TEMPLATE true`);
      }
    } finally {
      await client.query('SELECT pg_advisory_unlock(7420042999)');
    }
  });

  project.provide('bklTemplateDb', template);
  return async () => {
    // Per-file databases drop themselves; the template is kept for the next run.
  };
}
