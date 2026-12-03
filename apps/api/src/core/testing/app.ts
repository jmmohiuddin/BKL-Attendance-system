import { randomBytes } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, inject } from 'vitest';
import { buildApp } from '../../app.ts';
import { loadConfig, type AppConfig } from '../../config.ts';
import { Db } from '../db/pool.ts';
import type { RateLimitOptions } from '../http/rate-limit.ts';
import { createTestDatabase, type TestDatabase } from './db.ts';

/** Rate limits high enough that functional tests never hit them (rate-limit tests pass their own). */
export const TEST_RATE_LIMITS: RateLimitOptions = {
  userPerMinute: 100_000,
  devicePerMinute: 100_000,
  anonymousPerMinute: 100_000,
  signInPerMinute: 100_000,
};

export function testConfig(databaseUrl: string, overrides: Record<string, string> = {}): AppConfig {
  const secret = () => randomBytes(32).toString('base64');
  return loadConfig({
    NODE_ENV: 'test',
    BASE_URL: 'http://localhost:3000',
    LOG_LEVEL: 'silent',
    DATABASE_URL: databaseUrl,
    DATABASE_APP_ROLE: 'bkl_app',
    SESSION_SECRET: secret(),
    CREDENTIAL_PEPPER: secret(),
    DATA_ENCRYPTION_KEY: secret(),
    JOBS_ENABLED: 'false',
    ...overrides,
  });
}

export interface TestContext {
  app: FastifyInstance;
  config: AppConfig;
  database: TestDatabase;
  /** Owner (superuser) pool: bypasses RLS and ledger privileges (factories, tamper tests). */
  ownerDb: Db;
  /** Pool running as bkl_app, like the API. */
  appDb: Db;
}

export interface TestAppOptions {
  rateLimits?: RateLimitOptions;
  env?: Record<string, string>;
}

/** Fresh database + app for one test file; closed and dropped after the file. */
export function useTestApp(opts: TestAppOptions = {}): TestContext {
  const ctx = {} as TestContext;
  beforeAll(async () => {
    ctx.database = await createTestDatabase(inject('bklTemplateDb'));
    ctx.config = testConfig(ctx.database.url, opts.env);
    ctx.ownerDb = new Db({
      connectionString: ctx.database.url,
      appRole: null,
      max: 4,
      applicationName: 'bkl-test-owner',
    });
    ctx.appDb = new Db({
      connectionString: ctx.database.url,
      appRole: 'bkl_app',
      max: 10,
      applicationName: 'bkl-test-app',
    });
    ctx.app = await buildApp({
      config: ctx.config,
      db: ctx.appDb,
      logger: false,
      rateLimits: opts.rateLimits ?? TEST_RATE_LIMITS,
    });
    await ctx.app.ready();
  });
  afterAll(async () => {
    await ctx.app?.close();
    await ctx.appDb?.close();
    await ctx.ownerDb?.close();
    await ctx.database?.drop();
  });
  return ctx;
}

/** Fresh database only (no app), for schema/constraint tests. */
export function useTestDatabase(): { database: TestDatabase; ownerDb: Db; appDb: Db } {
  const ctx = {} as { database: TestDatabase; ownerDb: Db; appDb: Db };
  beforeAll(async () => {
    ctx.database = await createTestDatabase(inject('bklTemplateDb'));
    ctx.ownerDb = new Db({ connectionString: ctx.database.url, appRole: null, max: 4 });
    ctx.appDb = new Db({ connectionString: ctx.database.url, appRole: 'bkl_app', max: 4 });
  });
  afterAll(async () => {
    await ctx.appDb?.close();
    await ctx.ownerDb?.close();
    await ctx.database?.drop();
  });
  return ctx;
}
