import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { migrate } from '../../../apps/api/src/core/db/migrate.ts';
import { Db } from '../../../apps/api/src/core/db/pool.ts';
import { generateRun } from '../../../tools/testdata/src/generate.ts';
import { assertSafeTarget, isScratchDatabase } from '../../../tools/testdata/src/safety.ts';
import { scenario } from '../../../tools/testdata/src/scenarios.ts';
import { REPO_ROOT } from '../../fixtures/env.ts';
import { A11Y_RUN_DIR, a11yApiUrl, a11yDatabaseUrl, a11yPorts, a11yWebUrl } from './stack.ts';

/**
 * Playwright `webServer` command for the accessibility suite's API: refuse an unmarked database
 * (SEC-042), drop and re-create the scratch database, migrate, seed the synthetic D-1 scenario
 * (two centers, every role; secrets file under e2e/test-results/a11y-run, mode 0600) and run the
 * real API (apps/api/src/server.ts) with the per-run secrets from the environment.
 */

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`${name} must be set by e2e/a11y/playwright.config.ts`);
  return v;
}

async function prepareDatabase(url: string): Promise<void> {
  const name = decodeURIComponent(new URL(url).pathname.replace(/^\//, ''));
  if (!/^[a-z_][a-z0-9_]*$/.test(name)) throw new Error('database name must be a plain identifier');
  if (!isScratchDatabase(name)) {
    throw new Error(`A11Y_DATABASE_URL must name a scratch database (e.g. bkl_a11y_scratch)`);
  }
  const admin = new URL(url);
  admin.pathname = '/postgres';
  const db = new Db({
    connectionString: admin.toString(),
    appRole: null,
    max: 1,
    applicationName: 'bkl-a11y',
  });
  try {
    await db.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await db.query(`CREATE DATABASE "${name}"`);
  } finally {
    await db.close();
  }
  await migrate({ connectionString: url });
}

async function main(): Promise<void> {
  const databaseUrl = a11yDatabaseUrl();
  const ports = a11yPorts();
  assertSafeTarget({ databaseUrl, apiUrl: a11yApiUrl() });
  const pepper = required('A11Y_CREDENTIAL_PEPPER');
  const dataKey = required('A11Y_DATA_ENCRYPTION_KEY');
  await prepareDatabase(databaseUrl);
  await mkdir(A11Y_RUN_DIR, { recursive: true, mode: 0o700 });
  const run = await generateRun({
    databaseUrl,
    scenario: scenario('d1'),
    seed: `a11y-${Date.now()}`,
    tag: 'A11Y',
    env: { ...process.env, NODE_ENV: 'test' },
    outDir: A11Y_RUN_DIR,
    secrets: {
      credentialPepper: Buffer.from(pepper, 'base64'),
      dataEncryptionKey: Buffer.from(dataKey, 'base64'),
    },
  });
  console.warn(`[a11y] scratch database seeded (${run.manifest.counts.students} students)`);

  const child = spawn(process.execPath, ['apps/api/src/server.ts'], {
    cwd: REPO_ROOT,
    stdio: 'inherit',
    env: {
      ...process.env,
      NODE_ENV: 'test',
      PORT: ports.api,
      HOST: '127.0.0.1',
      BASE_URL: a11yWebUrl(),
      LOG_LEVEL: 'warn',
      DATABASE_URL: databaseUrl,
      DATABASE_APP_ROLE: 'bkl_app',
      SESSION_SECRET: required('A11Y_SESSION_SECRET'),
      CREDENTIAL_PEPPER: pepper,
      DATA_ENCRYPTION_KEY: dataKey,
      JOBS_ENABLED: 'false',
    },
  });
  const stop = () => child.kill('SIGTERM');
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
  child.on('exit', (code) => process.exit(code ?? 0));
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? `${err.name}: ${err.message}` : err);
  process.exit(1);
});
