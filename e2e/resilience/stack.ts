import { type ChildProcess, execFile, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readdir, readFile, rm, stat, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import {
  createServer as createHttpServer,
  request as httpRequest,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from 'node:http';
import { createServer as createTcpServer, connect, type Socket } from 'node:net';
import { extname, join, normalize } from 'node:path';
import { promisify } from 'node:util';
import { migrate } from '../../apps/api/src/core/db/migrate.ts';
import { Db } from '../../apps/api/src/core/db/pool.ts';
import { generateRun, type RunSecrets } from '../../tools/testdata/src/generate.ts';
import { assertSafeTarget, isScratchDatabase } from '../../tools/testdata/src/safety.ts';
import { scenario } from '../../tools/testdata/src/scenarios.ts';
import { E2E_DIR, REPO_ROOT } from '../fixtures/env.ts';

/**
 * Resilience test stack (WP-G4, DOC-044): every moving part is a real process or socket the tests
 * can break on purpose.
 *
 *   browser / test --HTTP--> edge (static web build + /api reverse proxy, like the Caddy edge)
 *                                   \--> API process (apps/api/dist/server.js)  [kill / restart]
 *                                               \--TCP--> PgLink --> PostgreSQL  [cut / black-hole / restore]
 *
 * Only synthetic data in a SCRATCH database (SEC-042). Ports and names are separate from the shared
 * e2e suite so both can run on one machine:
 *   RES_DATABASE_URL  owner URL of the scratch DB (default postgres://postgres@localhost:5432/bkl_prf_res_scratch)
 *   RES_PORT_BASE     first of three ports: edge, API, PostgreSQL link (default 3420)
 */

const run = promisify(execFile);

export const RES_DIR = join(E2E_DIR, 'test-results', 'resilience');
export const WEB_DIR = join(RES_DIR, 'web');

export function resEnv(env: NodeJS.ProcessEnv = process.env) {
  const base = Number(env.RES_PORT_BASE ?? '3420');
  return {
    databaseUrl: env.RES_DATABASE_URL ?? 'postgres://postgres@localhost:5432/bkl_prf_res_scratch',
    edgePort: base,
    apiPort: base + 1,
    pgLinkPort: base + 2,
  };
}

/**
 * Build the web app (station + staff) once per run into the resilience result folder.
 * RES_WEB_SOURCE=head (default) builds the COMMITTED web sources (git archive HEAD), so work in
 * progress elsewhere in the working tree cannot break or change the system under test;
 * RES_WEB_SOURCE=worktree builds the working tree as it is.
 */
export async function buildWeb(): Promise<void> {
  if (existsSync(join(WEB_DIR, 'index.html')) && process.env.RES_REBUILD_WEB !== '1') return;
  await mkdir(RES_DIR, { recursive: true });
  const repoWeb = join(REPO_ROOT, 'apps', 'web');
  const vite = join(repoWeb, 'node_modules', 'vite', 'bin', 'vite.js');
  let webRoot = repoWeb;
  let src: string | null = null;
  if ((process.env.RES_WEB_SOURCE ?? 'head') === 'head') {
    // Outside the repository so no tsconfig/eslint glob picks the copy up; removed after the build.
    src = await mkdtemp(join(tmpdir(), 'bkl-res-web-'));
    await run('sh', [
      '-c',
      `git -C "${REPO_ROOT}" archive HEAD apps/web packages tsconfig.base.json | tar -x -C "${src}"`,
    ]);
    // Dependencies come from the installed tree; the workspace packages from the same commit.
    const nm = join(src, 'apps', 'web', 'node_modules');
    await mkdir(join(nm, '@bkl'), { recursive: true });
    for (const entry of await readdir(join(repoWeb, 'node_modules'))) {
      if (entry === '@bkl') continue;
      await symlink(join(repoWeb, 'node_modules', entry), join(nm, entry));
    }
    for (const pkg of await readdir(join(repoWeb, 'node_modules', '@bkl'))) {
      await symlink(join(src, 'packages', pkg), join(nm, '@bkl', pkg));
    }
    await symlink(join(REPO_ROOT, 'node_modules'), join(src, 'node_modules'));
    for (const pkg of await readdir(join(src, 'packages'))) {
      const own = join(REPO_ROOT, 'packages', pkg, 'node_modules');
      if (existsSync(own)) await symlink(own, join(src, 'packages', pkg, 'node_modules'));
    }
    webRoot = join(src, 'apps', 'web');
  }
  try {
    await run(
      process.execPath,
      [vite, 'build', '--logLevel', 'warn', '--outDir', WEB_DIR, '--emptyOutDir'],
      { cwd: webRoot, maxBuffer: 16 * 1024 * 1024 },
    );
  } finally {
    if (src) await rm(src, { recursive: true, force: true });
  }
}

// --- PostgreSQL link: a TCP hop the tests can cut ------------------------------------------------

export type LinkMode = 'up' | 'refuse' | 'blackhole';

export class PgLink {
  private server: ReturnType<typeof createTcpServer> | null = null;
  private readonly sockets = new Set<Socket>();
  mode: LinkMode = 'up';
  private readonly port: number;
  private readonly target: { host: string; port: number };

  constructor(port: number, target: { host: string; port: number }) {
    this.port = port;
    this.target = target;
  }

  async start(): Promise<void> {
    this.server = createTcpServer((client) => {
      this.sockets.add(client);
      client.on('close', () => this.sockets.delete(client));
      client.on('error', () => undefined);
      if (this.mode === 'refuse') {
        client.destroy();
        return;
      }
      if (this.mode === 'blackhole') return; // accepted, never answered
      const upstream = connect(this.target.port, this.target.host);
      this.sockets.add(upstream);
      upstream.on('close', () => {
        this.sockets.delete(upstream);
        client.destroy();
      });
      upstream.on('error', () => client.destroy());
      client.on('close', () => upstream.destroy());
      client.pipe(upstream);
      upstream.pipe(client);
    });
    await new Promise<void>((resolve) => this.server!.listen(this.port, '127.0.0.1', resolve));
  }

  /** Drop every open connection (network loss) and handle new ones per `mode`. */
  cut(mode: Exclude<LinkMode, 'up'> = 'refuse'): void {
    this.mode = mode;
    for (const s of this.sockets) s.destroy();
    this.sockets.clear();
  }

  restore(): void {
    if (this.mode === 'blackhole') {
      for (const s of this.sockets) s.destroy();
      this.sockets.clear();
    }
    this.mode = 'up';
  }

  async stop(): Promise<void> {
    for (const s of this.sockets) s.destroy();
    await new Promise<void>((resolve) =>
      this.server ? this.server.close(() => resolve()) : resolve(),
    );
  }
}

// --- API process ----------------------------------------------------------------------------------

export interface ApiSecrets {
  sessionSecret: string;
  credentialPepper: string;
  dataEncryptionKey: string;
}

export class ApiProc {
  child: ChildProcess | null = null;
  stderr = '';
  private readonly env: Record<string, string>;
  readonly url: string;

  constructor(opts: {
    port: number;
    databaseUrl: string;
    ownerUrl: string;
    secrets: ApiSecrets;
    baseUrl: string;
  }) {
    this.url = `http://127.0.0.1:${opts.port}`;
    this.env = {
      PATH: process.env.PATH ?? '',
      NODE_ENV: 'test',
      PORT: String(opts.port),
      HOST: '127.0.0.1',
      BASE_URL: opts.baseUrl,
      LOG_LEVEL: 'warn',
      DATABASE_URL: opts.databaseUrl,
      DATABASE_MIGRATION_URL: opts.ownerUrl,
      DATABASE_APP_ROLE: 'bkl_app',
      SESSION_SECRET: opts.secrets.sessionSecret,
      CREDENTIAL_PEPPER: opts.secrets.credentialPepper,
      DATA_ENCRYPTION_KEY: opts.secrets.dataEncryptionKey,
      JOBS_ENABLED: 'false',
    };
  }

  async start(): Promise<void> {
    // RES_API_ENTRY: another build of the API (e.g. a private outDir) when the shared dist is stale.
    const entry = process.env.RES_API_ENTRY ?? 'apps/api/dist/server.js';
    const child = spawn(process.execPath, [entry], {
      cwd: REPO_ROOT,
      stdio: ['ignore', 'ignore', 'pipe'],
      env: this.env,
    });
    this.child = child;
    child.stderr?.on('data', (d: Buffer) => {
      this.stderr = (this.stderr + d.toString('utf8')).slice(-8000);
    });
    const deadline = Date.now() + 60_000;
    for (;;) {
      if (child.exitCode !== null)
        throw new Error(`API exited ${child.exitCode}: ${this.stderr.slice(-600)}`);
      try {
        if ((await fetch(`${this.url}/ready`)).status === 200) return;
      } catch {
        // not listening yet
      }
      if (Date.now() > deadline) throw new Error(`API not ready: ${this.stderr.slice(-600)}`);
      await new Promise((r) => setTimeout(r, 200));
    }
  }

  /** SIGKILL = process crash / power loss of the server; SIGTERM = orderly restart. */
  async kill(signal: NodeJS.Signals = 'SIGKILL'): Promise<void> {
    const child = this.child;
    if (!child || child.exitCode !== null || child.signalCode !== null) return;
    await new Promise<void>((resolve) => {
      child.once('exit', () => resolve());
      child.kill(signal);
    });
    this.child = null;
  }

  async restart(signal: NodeJS.Signals = 'SIGKILL'): Promise<void> {
    await this.kill(signal);
    await this.start();
  }
}

// --- Edge: static web build + reverse proxy -----------------------------------------------------

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
  '.map': 'application/json',
};

export function startEdge(port: number, apiPort: number): Promise<Server> {
  const serveFile = async (path: string, res: ServerResponse) => {
    const body = await readFile(path);
    res.writeHead(200, {
      'content-type': TYPES[extname(path)] ?? 'application/octet-stream',
      'cache-control': 'no-cache',
    });
    res.end(body);
  };
  const server = createHttpServer((req: IncomingMessage, res: ServerResponse) => {
    const url = new URL(req.url ?? '/', 'http://edge');
    if (url.pathname.startsWith('/api/') || url.pathname === '/ready') {
      const up = httpRequest(
        {
          host: '127.0.0.1',
          port: apiPort,
          path: req.url,
          method: req.method,
          headers: req.headers,
        },
        (r) => {
          res.writeHead(r.statusCode ?? 502, r.headers);
          r.pipe(res);
        },
      );
      up.on('error', () => {
        if (!res.headersSent) {
          res.writeHead(502, { 'content-type': 'text/plain' });
          res.end('bad gateway');
        } else res.destroy();
      });
      req.pipe(up);
      return;
    }
    void (async () => {
      const rel = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '');
      const file = join(WEB_DIR, rel);
      if (file.startsWith(WEB_DIR) && existsSync(file) && (await stat(file)).isFile()) {
        return serveFile(file, res);
      }
      // SPA routes (/station/*, /staff/*) fall back to index.html.
      return serveFile(join(WEB_DIR, 'index.html'), res);
    })().catch(() => {
      res.writeHead(500);
      res.end();
    });
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve(server)));
}

// --- Stack ----------------------------------------------------------------------------------------

export interface Stack {
  edgeUrl: string;
  api: ApiProc;
  pg: PgLink;
  secrets: RunSecrets;
  /** Owner connection to the scratch database (assertions only). */
  db: Db;
  stop(): Promise<void>;
}

async function prepareDatabase(url: string): Promise<void> {
  assertSafeTarget({ databaseUrl: url });
  const name = decodeURIComponent(new URL(url).pathname.slice(1));
  if (!/^[a-z_][a-z0-9_]*$/.test(name) || !isScratchDatabase(name)) {
    throw new Error(`RES_DATABASE_URL must name a scratch database: ${name}`);
  }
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

export async function dropScratchDatabase(): Promise<void> {
  const url = resEnv().databaseUrl;
  const name = decodeURIComponent(new URL(url).pathname.slice(1));
  if (!isScratchDatabase(name)) return;
  const admin = new URL(url);
  admin.pathname = '/postgres';
  const db = new Db({ connectionString: admin.toString(), appRole: null, max: 1 });
  try {
    await db.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
  } finally {
    await db.close();
  }
}

/** Fresh scratch DB + synthetic center(s), PostgreSQL link, API process and edge. */
export async function startStack(opts: { studentsPerCenter?: number } = {}): Promise<Stack> {
  const env = resEnv();
  await prepareDatabase(env.databaseUrl);
  const secretValues: ApiSecrets = {
    sessionSecret: randomBytes(32).toString('base64'),
    credentialPepper: randomBytes(32).toString('base64'),
    dataEncryptionKey: randomBytes(32).toString('base64'),
  };
  await mkdir(RES_DIR, { recursive: true, mode: 0o700 });
  const generated = await generateRun({
    databaseUrl: env.databaseUrl,
    scenario: scenario('d1', { studentsPerCenter: opts.studentsPerCenter ?? 60 }),
    seed: `res-${Date.now()}`,
    tag: 'RES',
    env: { ...process.env, NODE_ENV: 'test' },
    outDir: RES_DIR,
    secrets: {
      credentialPepper: Buffer.from(secretValues.credentialPepper, 'base64'),
      dataEncryptionKey: Buffer.from(secretValues.dataEncryptionKey, 'base64'),
    },
  });
  const target = new URL(env.databaseUrl);
  const pg = new PgLink(env.pgLinkPort, {
    host: '127.0.0.1',
    port: Number(target.port || '5432'),
  });
  await pg.start();
  const linked = new URL(env.databaseUrl);
  linked.hostname = '127.0.0.1';
  linked.port = String(env.pgLinkPort);
  const edgeUrl = `http://127.0.0.1:${env.edgePort}`;
  const api = new ApiProc({
    port: env.apiPort,
    databaseUrl: linked.toString(),
    ownerUrl: env.databaseUrl,
    secrets: secretValues,
    baseUrl: edgeUrl,
  });
  await api.start();
  const edge = await startEdge(env.edgePort, env.apiPort);
  const db = new Db({ connectionString: env.databaseUrl, appRole: null, max: 2 });
  return {
    edgeUrl,
    api,
    pg,
    secrets: generated.secrets,
    db,
    stop: async () => {
      await api.kill('SIGTERM');
      const closed = new Promise<void>((resolve) => edge.close(() => resolve()));
      edge.closeAllConnections();
      await closed;
      await pg.stop();
      await db.close();
    },
  };
}
