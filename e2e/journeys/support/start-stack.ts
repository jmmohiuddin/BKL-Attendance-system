import { spawn } from 'node:child_process';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { migrate } from '../../../apps/api/src/core/db/migrate.ts';
import { Db } from '../../../apps/api/src/core/db/pool.ts';
import { generateRun } from '../../../tools/testdata/src/generate.ts';
import { assertSafeTarget, isScratchDatabase } from '../../../tools/testdata/src/safety.ts';
import { scenario } from '../../../tools/testdata/src/scenarios.ts';
import { REPO_ROOT } from '../../fixtures/env.ts';
import { journeyEnv, JRN_RESERVED_FILE, JRN_RUN_DIR, jrnApiUrl, jrnWebUrl } from './env.ts';

/**
 * Playwright `webServer` command for the journey suite's API (WP-G2):
 *  1. refuse a database that is not named as scratch (SEC-042; the database is DROPPED),
 *  2. drop, re-create and migrate it,
 *  3. seed synthetic data: the DOC-035 D-1 shape (two centers, one account per role, one station
 *     per center) with 80 students per center so parallel journeys use disjoint children,
 *  4. run the real API process (apps/api/src/server.ts) with the per-run secrets.
 */

async function prepareDatabase(url: string): Promise<void> {
  const name = decodeURIComponent(new URL(url).pathname.replace(/^\//, ''));
  if (!/^[a-z_][a-z0-9_]*$/.test(name))
    throw new Error('scratch database name must be a plain identifier');
  if (!isScratchDatabase(name)) {
    throw new Error(`JRN_DATABASE_URL must name a scratch database: ${name}`);
  }
  const admin = new URL(url);
  admin.pathname = '/postgres';
  const db = new Db({
    connectionString: admin.toString(),
    appRole: null,
    max: 1,
    applicationName: 'bkl-e2e-journeys',
  });
  try {
    await db.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await db.query(`CREATE DATABASE "${name}"`);
  } finally {
    await db.close();
  }
  await migrate({ connectionString: url });
}

/**
 * Students who own a revoked code. The unknown-code journey scans those revoked codes, so these
 * students are kept out of every other journey's children (no cross-journey interference).
 */
async function revokedCodeOwners(url: string): Promise<string[]> {
  const db = new Db({
    connectionString: url,
    appRole: null,
    max: 1,
    applicationName: 'bkl-e2e-journeys',
  });
  try {
    const r = await db.query<{ student_id: string }>(
      `SELECT DISTINCT a.student_id
         FROM credential_assignment a
         JOIN scan_credential k USING (credential_id)
        WHERE k.status = 'revoked'`,
    );
    return r.rows.map((row) => row.student_id);
  } finally {
    await db.close();
  }
}

async function main(): Promise<void> {
  const env = journeyEnv();
  assertSafeTarget({ databaseUrl: env.JRN_DATABASE_URL, apiUrl: jrnApiUrl() });
  await prepareDatabase(env.JRN_DATABASE_URL);
  await rm(JRN_RUN_DIR, { recursive: true, force: true });
  await mkdir(JRN_RUN_DIR, { recursive: true, mode: 0o700 });
  const run = await generateRun({
    databaseUrl: env.JRN_DATABASE_URL,
    scenario: { ...scenario('d1'), name: 'd1-journeys', studentsPerCenter: 80 },
    seed: `jrn-${Date.now()}`,
    tag: 'JRN',
    env: { ...process.env, NODE_ENV: 'test' },
    outDir: JRN_RUN_DIR,
    secrets: {
      credentialPepper: Buffer.from(env.JRN_CREDENTIAL_PEPPER, 'base64'),
      dataEncryptionKey: Buffer.from(env.JRN_DATA_ENCRYPTION_KEY, 'base64'),
    },
  });
  await writeFile(
    JRN_RESERVED_FILE,
    JSON.stringify(await revokedCodeOwners(env.JRN_DATABASE_URL)),
    {
      mode: 0o600,
    },
  );
  console.warn(
    `[journeys] scratch database seeded (${run.manifest.counts.students} synthetic students)`,
  );

  // The release version the API reports (SMK-01 compares it with the package being released); an
  // npm_package_version inherited from whatever launched Playwright must not stand in for it.
  const releaseVersion = (
    JSON.parse(await readFile(`${REPO_ROOT}/apps/api/package.json`, 'utf8')) as { version: string }
  ).version;
  const child = spawn(process.execPath, ['apps/api/src/server.ts'], {
    cwd: REPO_ROOT,
    stdio: 'inherit',
    env: {
      ...process.env,
      NODE_ENV: 'test',
      PORT: env.JRN_API_PORT,
      HOST: '127.0.0.1',
      BASE_URL: jrnWebUrl(),
      LOG_LEVEL: process.env.JRN_API_LOG_LEVEL ?? 'error',
      DATABASE_URL: env.JRN_DATABASE_URL,
      DATABASE_APP_ROLE: 'bkl_app',
      SESSION_SECRET: env.JRN_SESSION_SECRET,
      CREDENTIAL_PEPPER: env.JRN_CREDENTIAL_PEPPER,
      DATA_ENCRYPTION_KEY: env.JRN_DATA_ENCRYPTION_KEY,
      JOBS_ENABLED: 'false',
      npm_package_version: releaseVersion,
      APP_VERSION: releaseVersion,
    },
  });
  const stop = () => child.kill('SIGTERM');
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
  child.on('exit', (code, signal) => {
    // An API that stops in the middle of a run is reported, with how it stopped.
    console.error(`[journeys] API process exited (code ${code ?? '-'}, signal ${signal ?? '-'})`);
    process.exit(code ?? (signal ? 1 : 0));
  });
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? `${err.name}: ${err.message}` : err);
  process.exit(1);
});
