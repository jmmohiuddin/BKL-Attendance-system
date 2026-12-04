import { readFile } from 'node:fs/promises';
import { migrate } from '../../../apps/api/src/core/db/migrate.ts';
import { Db } from '../../../apps/api/src/core/db/pool.ts';
import { generateRun, type RunSecrets } from '../../testdata/src/generate.ts';
import { assertSafeTarget } from '../../testdata/src/safety.ts';
import { scenario } from '../../testdata/src/scenarios.ts';
import { apiBase, newSecrets, type PerfRun, runDir, saveRun, scratchName } from './run-env.ts';
import { signIn, sleep } from './staff.ts';

/**
 * Prepare a performance run (WP-G3): drop and re-create the SCRATCH database, apply every migration,
 * generate the synthetic scenario with tools/testdata (default `large`: 25 centers x 300 students,
 * 12 months of history, 50,000 credentials; DOC-035 D-6, DOC-039 §10) and store the run file.
 * Stations used by the load are enrolled afterwards through the real API (`enrolStations`).
 */

export async function prepareDatabase(url: string): Promise<void> {
  assertSafeTarget({ databaseUrl: url });
  const name = scratchName(url);
  const admin = new URL(url);
  admin.pathname = '/postgres';
  const db = new Db({ connectionString: admin.toString(), appRole: null, max: 1 });
  try {
    await db.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await db.query(`CREATE DATABASE "${name}"`);
  } finally {
    await db.close();
  }
  await migrate({ connectionString: url });
}

export async function dropDatabase(url: string): Promise<void> {
  const name = scratchName(url);
  const admin = new URL(url);
  admin.pathname = '/postgres';
  const db = new Db({ connectionString: admin.toString(), appRole: null, max: 1 });
  try {
    await db.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
  } finally {
    await db.close();
  }
}

export async function setupRun(opts: {
  databaseUrl: string;
  apiPort: number;
  scenario: string;
  seed: string;
  /** Override the scenario's months of history (NFR-063: h5 with 36 months = 50 centers x 3 years). */
  historyMonths?: number;
  log: (m: string) => void;
}): Promise<PerfRun> {
  if (
    opts.historyMonths !== undefined &&
    (!Number.isInteger(opts.historyMonths) || opts.historyMonths < 0 || opts.historyMonths > 60)
  ) {
    throw new Error('--history-months must be an integer from 0 to 60');
  }
  const secrets = newSecrets();
  opts.log(`preparing scratch database ${scratchName(opts.databaseUrl)}`);
  await prepareDatabase(opts.databaseUrl);
  const generated = await generateRun({
    databaseUrl: opts.databaseUrl,
    scenario: scenario(
      opts.scenario,
      opts.historyMonths !== undefined ? { historyMonths: opts.historyMonths } : {},
    ),
    seed: opts.seed,
    tag: 'PRF',
    env: { ...process.env, NODE_ENV: 'test' },
    outDir: runDir(),
    secrets: {
      credentialPepper: Buffer.from(secrets.credentialPepper, 'base64'),
      dataEncryptionKey: Buffer.from(secrets.dataEncryptionKey, 'base64'),
    },
    log: opts.log,
  });
  opts.log(`generated ${JSON.stringify(generated.manifest.counts)}`);
  const run: PerfRun = {
    kind: 'bkl-perf-run',
    databaseUrl: opts.databaseUrl,
    apiPort: opts.apiPort,
    ...secrets,
    secretsPath: generated.secretsPath,
    scenario:
      opts.historyMonths !== undefined ? `${opts.scenario}+${opts.historyMonths}m` : opts.scenario,
    stations: [],
  };
  await saveRun(run);
  return run;
}

export async function readSecrets(run: PerfRun): Promise<RunSecrets> {
  return JSON.parse(await readFile(run.secretsPath, 'utf8')) as RunSecrets;
}

/** Synthetic account with a role (optionally at a center), with the run's password. */
export function account(
  secrets: RunSecrets,
  role: string,
  centerCode?: string,
): { login: string; password: string; totpSecret: string } {
  const s = secrets.staff.find(
    (x) =>
      x.role === role &&
      !x.login.endsWith('-x') &&
      (centerCode === undefined || x.centerCode === centerCode),
  );
  if (!s) throw new Error(`no synthetic ${role} account${centerCode ? ` at ${centerCode}` : ''}`);
  return { login: s.login, password: secrets.password, totpSecret: s.totpSecret };
}

/**
 * Enrol one station per center through the real API: HQ Administrator creates the pending station and
 * its one-time pairing code (POST /devices/enrolment), the "station" redeems it (public redeem path)
 * and receives its bearer credential, then sends a first heartbeat.
 */
export async function enrolStations(run: PerfRun, log: (m: string) => void): Promise<PerfRun> {
  const base = apiBase(run);
  const secrets = await readSecrets(run);
  const hq = await signIn(base, account(secrets, 'hq_admin'));
  const stations: PerfRun['stations'] = [];
  const attempt = Date.now().toString(36).slice(-5).toUpperCase();
  for (const c of secrets.centers) {
    const created = await hq.post('/api/v1/devices/enrolment', {
      center_id: c.centerId,
      // Labels are unique per center: a repeated enrolment run gets a new suffix.
      label: `PERF ${c.code} ${attempt}`.slice(0, 40),
    });
    if (created.status !== 201) throw new Error(`enrolment failed: HTTP ${created.status}`);
    const code = (created.body as { pairing_code: string }).pairing_code;
    // The public redeem path is rate limited per address (anonymous limit): wait when told to.
    let redeemed: Response;
    for (;;) {
      redeemed = await fetch(`${base}/api/v1/devices/enrolment/redeem`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ pairing_code: code, app_version: 'perf-harness' }),
      });
      if (redeemed.status !== 429) break;
      const wait = Number(redeemed.headers.get('retry-after') ?? '5');
      log(`redeem rate limited, waiting ${wait} s`);
      await sleep(wait * 1000 + 200);
    }
    if (redeemed.status !== 200 && redeemed.status !== 201) {
      throw new Error(`redeem failed: HTTP ${redeemed.status}`);
    }
    const r = (await redeemed.json()) as { device_id: string; credential: string };
    const hb = await fetch(`${base}/api/v1/devices/${r.device_id}/heartbeat`, {
      method: 'POST',
      headers: { authorization: `Bearer ${r.credential}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        app_version: 'perf-harness',
        queue_depth: 0,
        persistence_granted: true,
        scanner_mode: 'keyboard_wedge',
        readiness: 'ready',
        device_time: new Date().toISOString(),
      }),
    });
    if (hb.status !== 200) throw new Error(`heartbeat failed: HTTP ${hb.status}`);
    stations.push({
      centerId: c.centerId,
      centerCode: c.code,
      deviceId: r.device_id,
      token: r.credential,
    });
  }
  log(`enrolled ${stations.length} stations through the API`);
  const next = { ...run, stations };
  await saveRun(next);
  return next;
}
