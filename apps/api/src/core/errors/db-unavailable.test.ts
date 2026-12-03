import { createServer, type Server, type Socket } from 'node:net';
import { Writable } from 'node:stream';
import Fastify, { type FastifyInstance } from 'fastify';
import pg from 'pg';
import { afterAll, afterEach, beforeAll, describe, expect, inject, it } from 'vitest';
import { PROBLEM_CONTENT_TYPE, type Problem } from '@bkl/contracts';
import { buildApp } from '../../app.ts';
import { loadConfig } from '../../config.ts';
import { acquireBudgetFor } from '../db/acquire-budget.ts';
import { Db, PoolAcquireTimeoutError, runWithAcquireTimeout } from '../db/pool.ts';
import { SYSTEM_SCOPE, withReadTransaction, withTransaction } from '../db/tx.ts';
import { TEST_RATE_LIMITS, testConfig } from '../testing/app.ts';
import { createTestDatabase, type TestDatabase } from '../testing/db.ts';
import {
  DB_UNAVAILABLE_RETRY_AFTER_S,
  POOL_BUSY_RETRY_AFTER_S,
  isConnectionLevelDbError,
  registerErrorHandling,
  toAppError,
} from './handler.ts';
import { AppError } from './problem.ts';

/**
 * API-002, DOC-039 §8, performance finding F-2, resilience findings R-1 and R-2: when the database
 * cannot be reached, a connection is lost, or no pooled connection becomes free in time, the API
 * answers 503 service-unavailable (problem+json) with Retry-After instead of 500, and interactive
 * reads give up on the pool sooner than scans and writes.
 */

const pgError = (code: string, message = 'database error') => {
  const e = new pg.DatabaseError(message, 0, 'error');
  e.code = code;
  e.severity = 'FATAL';
  return e;
};
const sysError = (code: string, message: string) => Object.assign(new Error(message), { code });

describe('API-002 R-1 F-2 connection-level database errors map to 503 (unit)', () => {
  const unavailable: Array<[string, unknown]> = [
    ['ECONNREFUSED', sysError('ECONNREFUSED', 'connect ECONNREFUSED 127.0.0.1:5432')],
    ['ECONNRESET', sysError('ECONNRESET', 'read ECONNRESET')],
    ['ETIMEDOUT', sysError('ETIMEDOUT', 'connect ETIMEDOUT 10.0.0.1:5432')],
    ['EHOSTUNREACH', sysError('EHOSTUNREACH', 'connect EHOSTUNREACH 10.0.0.1:5432')],
    ['ENOTFOUND', sysError('ENOTFOUND', 'getaddrinfo ENOTFOUND db')],
    [
      'AggregateError of refused sockets',
      new AggregateError(
        [
          sysError('ECONNREFUSED', 'connect ECONNREFUSED ::1:5432'),
          sysError('ECONNREFUSED', 'connect ECONNREFUSED 127.0.0.1:5432'),
        ],
        '',
      ),
    ],
    ['Connection terminated unexpectedly', new Error('Connection terminated unexpectedly')],
    ['Connection terminated', new Error('Connection terminated')],
    [
      'Connection terminated due to connection timeout',
      new Error('Connection terminated due to connection timeout'),
    ],
    ['pg-pool connect timeout', new Error('timeout exceeded when trying to connect')],
    [
      'client not queryable',
      new Error('Client has encountered a connection error and is not queryable'),
    ],
    [
      'wrapped cause',
      new Error('scan failed', { cause: sysError('ECONNREFUSED', 'connect ECONNREFUSED') }),
    ],
    [
      '57P01 admin_shutdown',
      pgError('57P01', 'terminating connection due to administrator command'),
    ],
    ['57P02 crash_shutdown', pgError('57P02')],
    ['57P03 cannot_connect_now', pgError('57P03', 'the database system is starting up')],
    ['53300 too_many_connections', pgError('53300', 'sorry, too many clients already')],
    ['08006 connection_failure', pgError('08006')],
    ['08001 sqlclient_unable_to_establish', pgError('08001')],
  ];

  it.each(unavailable)('TC-API-002 %s -> 503 service-unavailable, Retry-After', (_name, err) => {
    const appErr = toAppError(err);
    expect(appErr.slug).toBe('service-unavailable');
    expect(appErr.status).toBe(503);
    expect(appErr.code).toBe('database_unavailable');
    expect(appErr.headers?.['retry-after']).toBe(String(DB_UNAVAILABLE_RETRY_AFTER_S));
  });

  it('TC-API-002 R-2 a pool acquire timeout is 503 database_busy with a short Retry-After', () => {
    const appErr = toAppError(new PoolAcquireTimeoutError(3000));
    expect(appErr).toMatchObject({
      slug: 'service-unavailable',
      status: 503,
      code: 'database_busy',
    });
    expect(appErr.headers?.['retry-after']).toBe(String(POOL_BUSY_RETRY_AFTER_S));
  });

  it('TC-API-002 R-2 an acquire timeout while a new connection was opening is an outage, not overload', () => {
    const appErr = toAppError(new PoolAcquireTimeoutError(3000, 'new_connection'));
    expect(appErr).toMatchObject({ status: 503, code: 'database_unavailable' });
    expect(appErr.headers?.['retry-after']).toBe(String(DB_UNAVAILABLE_RETRY_AFTER_S));
  });

  it('TC-API-002 serialization failures and statement timeouts keep their 503 Retry-After 1', () => {
    for (const code of ['40001', '40P01', '57014']) {
      const appErr = toAppError(pgError(code));
      expect(appErr.status).toBe(503);
      expect(appErr.headers?.['retry-after']).toBe('1');
    }
  });

  it('TC-API-002 genuine faults and data-rule errors are not reported as an outage', () => {
    expect(toAppError(new Error('boom')).status).toBe(500);
    expect(toAppError(sysError('ENOENT', 'no such file')).status).toBe(500);
    expect(toAppError(new TypeError('x is undefined')).status).toBe(500);
    expect(toAppError(pgError('42P01', 'relation does not exist')).status).toBe(500);
    expect(toAppError(pgError('28P01', 'password authentication failed')).status).toBe(500);
    expect(toAppError(pgError('23505')).status).toBe(409);
    expect(toAppError(new AggregateError([new Error('a'), new Error('b')], '')).status).toBe(500);
    expect(isConnectionLevelDbError('ECONNREFUSED')).toBe(false);
    expect(isConnectionLevelDbError(null)).toBe(false);
  });

  it('an application error passes through unchanged', () => {
    const e = new AppError('not-found');
    expect(toAppError(e)).toBe(e);
  });
});

describe('R-2 pool acquire timeouts are configurable (DATABASE_POOL_*_ACQUIRE_TIMEOUT_MS)', () => {
  const base = { DATABASE_URL: 'postgres://x@localhost/x' };

  it('defaults: 10 s for writes and scans, 3 s for interactive reads', () => {
    const c = testConfig(base.DATABASE_URL);
    expect(c.database.acquireTimeoutMs).toBe(10_000);
    expect(c.database.readAcquireTimeoutMs).toBe(3_000);
  });

  it('accepts overrides and never lets reads wait longer than writes', () => {
    expect(
      testConfig(base.DATABASE_URL, {
        DATABASE_POOL_ACQUIRE_TIMEOUT_MS: '8000',
        DATABASE_POOL_READ_ACQUIRE_TIMEOUT_MS: '1500',
      }).database,
    ).toMatchObject({ acquireTimeoutMs: 8000, readAcquireTimeoutMs: 1500 });
    expect(
      testConfig(base.DATABASE_URL, {
        DATABASE_POOL_ACQUIRE_TIMEOUT_MS: '2000',
        DATABASE_POOL_READ_ACQUIRE_TIMEOUT_MS: '5000',
      }).database.readAcquireTimeoutMs,
    ).toBe(2000);
  });

  it('rejects out-of-range values, naming the variable', () => {
    for (const v of ['0', '50', '600000', 'abc']) {
      expect(() =>
        loadConfig({
          NODE_ENV: 'test',
          BASE_URL: 'http://localhost:3000',
          DATABASE_URL: base.DATABASE_URL,
          SESSION_SECRET: Buffer.alloc(32, 1).toString('base64'),
          CREDENTIAL_PEPPER: Buffer.alloc(32, 2).toString('base64'),
          DATA_ENCRYPTION_KEY: Buffer.alloc(32, 3).toString('base64'),
          DATABASE_POOL_READ_ACQUIRE_TIMEOUT_MS: v,
        }),
      ).toThrow(/DATABASE_POOL_READ_ACQUIRE_TIMEOUT_MS/);
    }
  });

  it('GET and HEAD use the read budget; scans and other writes the write budget', () => {
    const opts = { readTimeoutMs: 3000, writeTimeoutMs: 10_000 };
    expect(acquireBudgetFor('GET', opts)).toBe(3000);
    expect(acquireBudgetFor('HEAD', opts)).toBe(3000);
    for (const m of ['POST', 'PUT', 'PATCH', 'DELETE'])
      expect(acquireBudgetFor(m, opts)).toBe(10_000);
    expect(acquireBudgetFor('GET', { readTimeoutMs: 20_000, writeTimeoutMs: 10_000 })).toBe(10_000);
  });
});

/** App with two diagnostic routes that each run one transaction on the injected pool. */
async function probeApp(db: Db, env: Record<string, string>): Promise<FastifyInstance> {
  const config = testConfig('postgres://unused@localhost/unused', env);
  const app = await buildApp({ config, db, logger: false, rateLimits: TEST_RATE_LIMITS });
  app.get('/probe/read', () =>
    withReadTransaction(db, SYSTEM_SCOPE, async (tx) => {
      await tx.query('SELECT 1');
      return { ok: true };
    }),
  );
  app.post('/probe/write', () =>
    withTransaction(db, SYSTEM_SCOPE, async (tx) => {
      await tx.query('SELECT 1');
      return { ok: true };
    }),
  );
  app.get('/probe/sleep', () =>
    withReadTransaction(db, SYSTEM_SCOPE, async (tx) => {
      await tx.query('SELECT pg_sleep(10)');
      return { ok: true };
    }),
  );
  await app.ready();
  return app;
}

function expectUnavailable(
  res: { statusCode: number; headers: Record<string, unknown>; json: <T>() => T; body: string },
  retryAfter: number,
  code: string,
): void {
  expect(res.statusCode).toBe(503);
  expect(res.headers['retry-after']).toBe(String(retryAfter));
  expect(String(res.headers['content-type'])).toContain(PROBLEM_CONTENT_TYPE);
  expect(res.headers['cache-control']).toBe('no-store');
  const body = res.json<Problem>();
  expect(body).toMatchObject({
    status: 503,
    code,
    title: 'The service is temporarily unavailable',
  });
  expect(body.type).toMatch(/\/problems\/service-unavailable$/);
  // SEC-030: no stack, no internal message, no connection target.
  expect(res.body).not.toMatch(/ECONNREFUSED|127\.0\.0\.1|terminat|at .*\.ts|stack/i);
}

describe('API-002 R-1 F-2 R-2 database outages over HTTP (real PostgreSQL and sockets)', () => {
  let database: TestDatabase;
  let ownerDb: Db;
  const apps: FastifyInstance[] = [];
  const pools: Db[] = [];
  const servers: Server[] = [];
  const sockets: Socket[] = [];

  beforeAll(async () => {
    database = await createTestDatabase(inject('bklTemplateDb'));
    ownerDb = new Db({ connectionString: database.url, appRole: null, max: 2 });
  });
  afterEach(async () => {
    // Sockets first: a pool still connecting to the black hole then fails at once.
    for (const s of sockets.splice(0)) s.destroy();
    for (const s of servers.splice(0)) await new Promise((r) => s.close(r));
    for (const a of apps.splice(0)) await a.close();
    for (const p of pools.splice(0)) await p.close().catch(() => undefined);
  });
  afterAll(async () => {
    await ownerDb?.close();
    await database?.drop();
  });

  const pool = (opts: Partial<ConstructorParameters<typeof Db>[0]> = {}) => {
    const db = new Db({ connectionString: database.url, appRole: 'bkl_app', max: 2, ...opts });
    pools.push(db);
    return db;
  };
  const app = async (db: Db, env: Record<string, string> = {}) => {
    const a = await probeApp(db, env);
    apps.push(a);
    return a;
  };

  it('TC-INT-003 TC-API-002 refused connections answer 503 with Retry-After, for reads and scans', async () => {
    // Bind and close a port so nothing listens there: a real ECONNREFUSED.
    const port = await new Promise<number>((resolve) => {
      const s = createServer();
      s.listen(0, '127.0.0.1', () => {
        const p = (s.address() as { port: number }).port;
        s.close(() => resolve(p));
      });
    });
    const db = pool({ connectionString: `postgres://bkl@127.0.0.1:${port}/none` });
    const a = await app(db);
    expectUnavailable(
      await a.inject({ method: 'GET', url: '/probe/read' }),
      DB_UNAVAILABLE_RETRY_AFTER_S,
      'database_unavailable',
    );
    expectUnavailable(
      await a.inject({ method: 'POST', url: '/probe/write' }),
      DB_UNAVAILABLE_RETRY_AFTER_S,
      'database_unavailable',
    );
    // A station request fails in device authentication (onRequest) and gets the same answer.
    const scan = await a.inject({
      method: 'POST',
      url: '/api/v1/scans',
      headers: { authorization: 'Bearer bkl_dev_0123456789abcdef0123456789abcdef' },
      payload: {},
    });
    expect(scan.statusCode).toBe(503);
    expect(scan.headers['retry-after']).toBe(String(DB_UNAVAILABLE_RETRY_AFTER_S));
  });

  it('TC-INT-003 57P01 a connection terminated by the server mid-query answers 503', async () => {
    const db = pool({ applicationName: 'bkl-test-terminate' });
    const a = await app(db);
    const pending = a.inject({ method: 'GET', url: '/probe/sleep' });
    // Wait until the query runs, then terminate its backend as an administrator would.
    for (let i = 0; i < 100; i++) {
      const { rows } = await ownerDb.query<{ n: number }>(
        `SELECT count(*)::int AS n FROM pg_stat_activity
          WHERE application_name = 'bkl-test-terminate' AND query LIKE 'SELECT pg_sleep%'`,
      );
      if (rows[0]!.n > 0) break;
      await new Promise((r) => setTimeout(r, 20));
    }
    await ownerDb.query(
      `SELECT pg_terminate_backend(pid) FROM pg_stat_activity
        WHERE application_name = 'bkl-test-terminate' AND query LIKE 'SELECT pg_sleep%'`,
    );
    expectUnavailable(await pending, DB_UNAVAILABLE_RETRY_AFTER_S, 'database_unavailable');
    // The pool recovers without a restart.
    expect((await a.inject({ method: 'GET', url: '/probe/read' })).statusCode).toBe(200);
  });

  it('TC-PERF-008 F-2 R-2 pool exhaustion: reads give up after the read budget with 503, writes wait longer', async () => {
    const db = pool({ max: 1, acquireTimeoutMs: 5000 });
    const a = await app(db, {
      DATABASE_POOL_ACQUIRE_TIMEOUT_MS: '5000',
      DATABASE_POOL_READ_ACQUIRE_TIMEOUT_MS: '200',
    });
    const held = await db.connect();
    let released = false;
    try {
      const t0 = Date.now();
      const read = await a.inject({ method: 'GET', url: '/probe/read' });
      const readMs = Date.now() - t0;
      expectUnavailable(read, POOL_BUSY_RETRY_AFTER_S, 'database_busy');
      expect(readMs).toBeGreaterThanOrEqual(150);
      expect(readMs).toBeLessThan(2000);

      // A write started now outlives the read budget and succeeds once the connection is free.
      const t1 = Date.now();
      const write = a.inject({ method: 'POST', url: '/probe/write' });
      setTimeout(() => {
        held.release();
        released = true;
      }, 600);
      const res = await write;
      expect(res.statusCode).toBe(200);
      expect(Date.now() - t1).toBeGreaterThanOrEqual(500);
    } finally {
      if (!released) held.release();
    }
    // The connection handed to the timed-out read was returned: the pool still serves requests.
    for (let i = 0; i < 3; i++) {
      expect((await a.inject({ method: 'GET', url: '/probe/read' })).statusCode).toBe(200);
    }
    expect(db.pool.totalCount).toBe(1);
  });

  it('R-2 a black-holed database link fails a staff read within the read budget, not the 10 s pool timeout', async () => {
    const hole = createServer((s) => {
      sockets.push(s); // accept, never answer
    });
    servers.push(hole);
    const port = await new Promise<number>((resolve) =>
      hole.listen(0, '127.0.0.1', () => resolve((hole.address() as { port: number }).port)),
    );
    const db = pool({ connectionString: `postgres://bkl@127.0.0.1:${port}/none` });
    const a = await app(db, { DATABASE_POOL_READ_ACQUIRE_TIMEOUT_MS: '300' });
    const t0 = Date.now();
    const res = await a.inject({ method: 'GET', url: '/probe/read' });
    expect(Date.now() - t0).toBeLessThan(3000);
    // The pool had room: the wait was for a connection that never opened. That is an outage, not
    // overload, so it is reported as database_unavailable (Retry-After 5), not database_busy.
    expectUnavailable(res, DB_UNAVAILABLE_RETRY_AFTER_S, 'database_unavailable');
    await expect(db.connect(100)).rejects.toMatchObject({
      code: 'BKL_POOL_ACQUIRE_TIMEOUT',
      waitingFor: 'new_connection',
    });
  });

  it('Db.connect honours an explicit or ambient budget and leaves no client checked out', async () => {
    const db = pool({ max: 1, acquireTimeoutMs: 5000 });
    const held = await db.connect();
    try {
      await expect(db.connect(100)).rejects.toBeInstanceOf(PoolAcquireTimeoutError);
      await expect(db.connect(100)).rejects.toMatchObject({ waitingFor: 'free_connection' });
      await expect(runWithAcquireTimeout(100, () => db.connect())).rejects.toMatchObject({
        code: 'BKL_POOL_ACQUIRE_TIMEOUT',
        timeoutMs: 100,
      });
    } finally {
      held.release();
    }
    // Both abandoned waits are served and handed straight back.
    await new Promise((r) => setTimeout(r, 50));
    expect(db.pool.waitingCount).toBe(0);
    const c = await db.connect(1000);
    expect((await c.query<{ r: string }>('SELECT current_user AS r')).rows[0]!.r).toBe('bkl_app');
    c.release();
    expect(db.pool.idleCount).toBe(1);
  });
});

describe('DOC-039 §8 R-2 shed requests are logged as warnings, outages as errors', () => {
  async function loggedApp(lines: string[]): Promise<FastifyInstance> {
    const stream = new Writable({
      write(chunk: Buffer, _enc, cb) {
        lines.push(chunk.toString());
        cb();
      },
    });
    const a = Fastify({ logger: { level: 'info', stream } });
    registerErrorHandling(a, 'https://bkl.test');
    a.get('/busy', () => {
      throw new PoolAcquireTimeoutError(3000);
    });
    a.get('/down', () => {
      throw Object.assign(new Error('connect ECONNREFUSED 127.0.0.1:5432'), {
        code: 'ECONNREFUSED',
      });
    });
    await a.ready();
    return a;
  }

  it('TC-API-002 database_busy is a warning without a stack; database_unavailable stays an error', async () => {
    const lines: string[] = [];
    const a = await loggedApp(lines);
    try {
      expect((await a.inject({ method: 'GET', url: '/busy' })).statusCode).toBe(503);
      expect((await a.inject({ method: 'GET', url: '/down' })).statusCode).toBe(503);
    } finally {
      await a.close();
    }
    const entries = lines.map((l) => JSON.parse(l) as Record<string, unknown>);
    const shed = entries.find((e) => e.msg === 'request shed: no database connection free');
    expect(shed).toMatchObject({ level: 40, code: 'database_busy', status: 503 });
    expect(JSON.stringify(shed)).not.toMatch(/stack/);
    const failed = entries.filter((e) => e.msg === 'request failed');
    expect(failed).toHaveLength(1);
    expect(failed[0]).toMatchObject({ level: 50, err: { code: 'ECONNREFUSED' } });
  });
});
