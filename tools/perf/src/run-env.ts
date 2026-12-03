import { type ChildProcess, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isScratchDatabase } from '../../testdata/src/safety.ts';

/**
 * Run environment of the performance harness (WP-G3). One run = one SCRATCH database (dropped and
 * re-created by `setup`), per-run API secrets and the synthetic data set's secrets file, all kept in
 * a private run directory (mode 0700/0600) outside the repository. Nothing here is ever committed.
 *
 *   PERF_RUN_DIR       run directory (default <tmp>/bkl-perf)
 *   PERF_DATABASE_URL  owner URL of the scratch database (default postgres://postgres@localhost:5432/bkl_prf_perf_scratch)
 *   PERF_API_PORT      port of the API under test (default 3410)
 *   PERF_API_ENTRY     built server entry, relative to the repository (default apps/api/dist/server.js);
 *                      lets two builds (before/after a change) be measured without touching the shared
 *                      dist directory. It must stay inside apps/api so the API's dependencies resolve.
 */

export const REPO_ROOT = resolve(fileURLToPath(new URL('../../..', import.meta.url)));

export interface PerfRun {
  kind: 'bkl-perf-run';
  databaseUrl: string;
  apiPort: number;
  sessionSecret: string;
  credentialPepper: string;
  dataEncryptionKey: string;
  /** Secrets file written by tools/testdata generate (staff password, TOTP seeds, codes). */
  secretsPath: string;
  scenario: string;
  /** Stations enrolled through the real API (POST /devices/enrolment + redeem), one per center. */
  stations: Array<{ centerId: string; centerCode: string; deviceId: string; token: string }>;
}

export function runDir(env: NodeJS.ProcessEnv = process.env): string {
  return env.PERF_RUN_DIR ?? join(tmpdir(), 'bkl-perf');
}

export function runFile(env: NodeJS.ProcessEnv = process.env): string {
  return join(runDir(env), 'perf-run.json');
}

export function defaultDatabaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  return env.PERF_DATABASE_URL ?? 'postgres://postgres@localhost:5432/bkl_prf_perf_scratch';
}

/** The database name of a URL, refused unless it is a plain identifier marked `scratch`. */
export function scratchName(url: string): string {
  const name = decodeURIComponent(new URL(url).pathname.replace(/^\//, ''));
  if (!/^[a-z_][a-z0-9_]*$/.test(name) || !isScratchDatabase(name)) {
    throw new Error(`the performance database must be a plain scratch database name: ${name}`);
  }
  return name;
}

export function newSecrets(): Pick<
  PerfRun,
  'sessionSecret' | 'credentialPepper' | 'dataEncryptionKey'
> {
  const s = () => randomBytes(32).toString('base64');
  return { sessionSecret: s(), credentialPepper: s(), dataEncryptionKey: s() };
}

export async function saveRun(run: PerfRun, env: NodeJS.ProcessEnv = process.env): Promise<void> {
  await mkdir(runDir(env), { recursive: true, mode: 0o700 });
  await writeFile(runFile(env), JSON.stringify(run, null, 2), { mode: 0o600 });
}

export async function loadRun(env: NodeJS.ProcessEnv = process.env): Promise<PerfRun> {
  const run = JSON.parse(await readFile(runFile(env), 'utf8')) as PerfRun;
  if (run.kind !== 'bkl-perf-run') throw new Error(`${runFile(env)} is not a perf run file`);
  return run;
}

export function apiBase(run: PerfRun): string {
  return `http://127.0.0.1:${run.apiPort}`;
}

export interface ApiProcess {
  child: ChildProcess;
  pid: number;
  url: string;
  stop(): Promise<void>;
}

/**
 * Start the BUILT API (apps/api/dist/server.js) against the scratch database. Background jobs are
 * off unless asked for (the day-close scenario drives the job function directly and times it).
 */
export async function startApi(
  run: PerfRun,
  opts: { jobs?: boolean; logLevel?: string; poolMax?: number; databaseUrl?: string } = {},
): Promise<ApiProcess> {
  const entry = process.env.PERF_API_ENTRY ?? 'apps/api/dist/server.js';
  if (!/^apps\/api\/[\w.-]+(\/[\w.-]+)*\.js$/.test(entry)) {
    throw new Error('PERF_API_ENTRY must be a .js file under apps/api/');
  }
  const child = spawn(process.execPath, [entry], {
    cwd: REPO_ROOT,
    stdio: ['ignore', 'ignore', 'pipe'],
    env: {
      PATH: process.env.PATH,
      NODE_ENV: 'test',
      PORT: String(run.apiPort),
      HOST: '127.0.0.1',
      BASE_URL: `http://127.0.0.1:${run.apiPort}`,
      LOG_LEVEL: opts.logLevel ?? 'warn',
      DATABASE_URL: opts.databaseUrl ?? run.databaseUrl,
      DATABASE_MIGRATION_URL: run.databaseUrl,
      DATABASE_APP_ROLE: 'bkl_app',
      DATABASE_POOL_MAX: String(opts.poolMax ?? 20),
      SESSION_SECRET: run.sessionSecret,
      CREDENTIAL_PEPPER: run.credentialPepper,
      DATA_ENCRYPTION_KEY: run.dataEncryptionKey,
      JOBS_ENABLED: opts.jobs ? 'true' : 'false',
    },
  });
  let stderr = '';
  child.stderr?.on('data', (d: Buffer) => {
    stderr = (stderr + d.toString('utf8')).slice(-4000);
  });
  const url = apiBase(run);
  const deadline = Date.now() + 60_000;
  for (;;) {
    if (child.exitCode !== null) {
      throw new Error(`API exited with ${child.exitCode}: ${stderr.slice(-800)}`);
    }
    try {
      const res = await fetch(`${url}/ready`);
      if (res.status === 200) break;
    } catch {
      // not listening yet
    }
    if (Date.now() > deadline) {
      child.kill('SIGKILL');
      throw new Error(`API did not become ready: ${stderr.slice(-800)}`);
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  return {
    child,
    pid: child.pid!,
    url,
    stop: () =>
      new Promise<void>((done) => {
        if (child.exitCode !== null) return done();
        child.once('exit', () => done());
        child.kill('SIGTERM');
        setTimeout(() => child.kill('SIGKILL'), 10_000).unref();
      }),
  };
}

/** Resident memory and open file descriptors of a process (Linux /proc). */
export async function processStats(pid: number): Promise<{ rssMb: number; fds: number }> {
  const status = await readFile(`/proc/${pid}/status`, 'utf8');
  const rss = /VmRSS:\s+(\d+) kB/.exec(status);
  const fds = (await readdir(`/proc/${pid}/fd`)).length;
  return { rssMb: rss ? Math.round(Number(rss[1]) / 102.4) / 10 : 0, fds };
}
