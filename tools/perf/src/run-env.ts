import { type ChildProcess, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createServer, connect, type Server, type Socket } from 'node:net';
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
 *
 * Horizontal scaling (NFR-010, NFR-063, BIZ-012; docs/ops/environments/README.md "Horizontal scaling"):
 * `startApiCluster` runs N API processes on PERF_API_PORT+1..+N behind a round-robin TCP balancer on
 * PERF_API_PORT, standing in for the edge proxy in front of several API instances.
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
  /** Every API process behind `url` (one entry unless started with startApiCluster). */
  pids?: number[];
  stop(): Promise<void>;
}

/**
 * Start the BUILT API (apps/api/dist/server.js) against the scratch database. Background jobs are
 * off unless asked for (the day-close scenario drives the job function directly and times it).
 */
export async function startApi(
  run: PerfRun,
  opts: {
    jobs?: boolean;
    logLevel?: string;
    poolMax?: number;
    databaseUrl?: string;
    /** Listen on this port instead of run.apiPort (cluster members). */
    port?: number;
  } = {},
): Promise<ApiProcess> {
  const port = opts.port ?? run.apiPort;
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
      PORT: String(port),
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
  const url = `http://127.0.0.1:${port}`;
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

/**
 * A round-robin TCP balancer: each new client connection goes to the next backend port. Connections
 * are piped byte for byte (HTTP keep-alive and server-sent events pass through unchanged), like an
 * L4 edge in front of several API instances.
 */
export interface Balancer {
  port: number;
  /** Connections handed to each backend so far, in backend order. */
  counts(): number[];
  close(): Promise<void>;
}

export async function startBalancer(listenPort: number, backendPorts: number[]): Promise<Balancer> {
  if (backendPorts.length === 0) throw new Error('the balancer needs at least one backend');
  const counts = backendPorts.map(() => 0);
  const open = new Set<Socket>();
  let next = 0;
  const server: Server = createServer((client) => {
    const i = next;
    next = (next + 1) % backendPorts.length;
    counts[i]! += 1;
    const upstream = connect({ host: '127.0.0.1', port: backendPorts[i]! });
    open.add(client);
    open.add(upstream);
    const end = () => {
      client.destroy();
      upstream.destroy();
      open.delete(client);
      open.delete(upstream);
    };
    client.on('error', end).on('close', end);
    upstream.on('error', end).on('close', end);
    client.pipe(upstream);
    upstream.pipe(client);
  });
  await new Promise<void>((resolveListen, reject) => {
    server.once('error', reject);
    server.listen(listenPort, '127.0.0.1', () => resolveListen());
  });
  return {
    port: listenPort,
    counts: () => [...counts],
    close: () =>
      new Promise<void>((done) => {
        for (const s of open) s.destroy();
        server.close(() => done());
      }),
  };
}

/**
 * Start `processes` API processes (ports run.apiPort+1..+n) behind a balancer on run.apiPort. Only the
 * first process runs background jobs, as in a deployment with one job runner. With one process this is
 * startApi.
 */
export async function startApiCluster(
  run: PerfRun,
  processes: number,
  opts: { jobs?: boolean; logLevel?: string; poolMax?: number } = {},
): Promise<ApiProcess & { balancer: Balancer | null }> {
  if (!Number.isInteger(processes) || processes < 1 || processes > 8) {
    throw new Error('--api-processes must be an integer from 1 to 8');
  }
  if (processes === 1) return { ...(await startApi(run, opts)), balancer: null };
  const members: ApiProcess[] = [];
  try {
    for (let i = 0; i < processes; i++) {
      members.push(
        await startApi(run, {
          ...opts,
          jobs: i === 0 && opts.jobs === true,
          port: run.apiPort + 1 + i,
        }),
      );
    }
  } catch (err) {
    await Promise.all(members.map((m) => m.stop()));
    throw err;
  }
  const balancer = await startBalancer(
    run.apiPort,
    members.map((_, i) => run.apiPort + 1 + i),
  );
  const first = members[0]!;
  return {
    child: first.child,
    pid: first.pid,
    pids: members.map((m) => m.pid),
    url: apiBase(run),
    balancer,
    stop: async () => {
      await balancer.close();
      await Promise.all(members.map((m) => m.stop()));
    },
  };
}

/** Resident memory and open file descriptors of a process (Linux /proc). */
export async function processStats(pid: number): Promise<{ rssMb: number; fds: number }> {
  const status = await readFile(`/proc/${pid}/status`, 'utf8');
  const rss = /VmRSS:\s+(\d+) kB/.exec(status);
  const fds = (await readdir(`/proc/${pid}/fd`)).length;
  return { rssMb: rss ? Math.round(Number(rss[1]) / 102.4) / 10 : 0, fds };
}
