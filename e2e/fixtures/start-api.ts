import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { migrate } from '../../apps/api/src/core/db/migrate.ts';
import { Db } from '../../apps/api/src/core/db/pool.ts';
import { generateRun } from '../../tools/testdata/src/generate.ts';
import { assertSafeTarget, isScratchDatabase } from '../../tools/testdata/src/safety.ts';
import { scenario } from '../../tools/testdata/src/scenarios.ts';
import { apiUrl, e2eEnv, REPO_ROOT, RUN_DIR, webUrl } from './env.ts';

/**
 * Playwright `webServer` command for the API: (1) refuse an unmarked database (SEC-042), (2) drop and
 * re-create the scratch database, (3) apply every migration, (4) seed the synthetic scenario through
 * tools/testdata (secrets file under e2e/test-results/run, mode 0600), (5) run the real API process
 * (apps/api/src/server.ts) with the per-run secrets. Stops the API when Playwright stops this script.
 */

async function prepareDatabase(url: string): Promise<void> {
  const target = new URL(url);
  const name = decodeURIComponent(target.pathname.replace(/^\//, ''));
  if (!/^[a-z_][a-z0-9_]*$/.test(name))
    throw new Error('scratch database name must be a plain identifier');
  // The database is DROPPED: a "test" or "staging" marker is not enough (bkl_test is the shared test
  // server's maintenance database, staging holds UAT data). Only a database named as scratch.
  if (!isScratchDatabase(name)) {
    throw new Error(
      `E2E_DATABASE_URL must name a scratch database (e.g. bkl_e2e_scratch): ${name}`,
    );
  }
  const admin = new URL(url);
  admin.pathname = '/postgres';
  const db = new Db({
    connectionString: admin.toString(),
    appRole: null,
    max: 1,
    applicationName: 'bkl-e2e',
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
  const env = e2eEnv();
  assertSafeTarget({ databaseUrl: env.E2E_DATABASE_URL, apiUrl: apiUrl() });
  await prepareDatabase(env.E2E_DATABASE_URL);
  await mkdir(RUN_DIR, { recursive: true, mode: 0o700 });
  const run = await generateRun({
    databaseUrl: env.E2E_DATABASE_URL,
    scenario: scenario(env.E2E_SCENARIO),
    seed: `e2e-${Date.now()}`,
    tag: 'E2E',
    env: { ...process.env, NODE_ENV: 'test' },
    outDir: RUN_DIR,
    secrets: {
      credentialPepper: Buffer.from(env.E2E_CREDENTIAL_PEPPER, 'base64'),
      dataEncryptionKey: Buffer.from(env.E2E_DATA_ENCRYPTION_KEY, 'base64'),
    },
  });
  console.warn(
    `[e2e] scratch database seeded (${run.manifest.counts.students} synthetic students)`,
  );

  const child = spawn(process.execPath, ['apps/api/src/server.ts'], {
    cwd: REPO_ROOT,
    stdio: 'inherit',
    env: {
      ...process.env,
      NODE_ENV: 'test',
      PORT: env.E2E_API_PORT,
      HOST: '127.0.0.1',
      BASE_URL: webUrl(),
      LOG_LEVEL: process.env.E2E_API_LOG_LEVEL ?? 'warn',
      DATABASE_URL: env.E2E_DATABASE_URL,
      DATABASE_APP_ROLE: 'bkl_app',
      SESSION_SECRET: env.E2E_SESSION_SECRET,
      CREDENTIAL_PEPPER: env.E2E_CREDENTIAL_PEPPER,
      DATA_ENCRYPTION_KEY: env.E2E_DATA_ENCRYPTION_KEY,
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
