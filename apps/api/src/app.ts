import cookie from '@fastify/cookie';
import Fastify, { type FastifyBaseLogger, type FastifyInstance } from 'fastify';
import { serializerCompiler, validatorCompiler } from 'fastify-type-provider-zod';
import type { AppConfig } from './config.ts';
import { registerAuth } from './core/auth/plugin.ts';
import { registerAcquireBudget } from './core/db/acquire-budget.ts';
import { Db } from './core/db/pool.ts';
import { frameworkErrorHandler, registerErrorHandling } from './core/errors/handler.ts';
import { healthRoutes } from './core/health/routes.ts';
import { registerDeprecation } from './core/http/deprecation.ts';
import { registerOpenApi } from './core/http/openapi.ts';
import {
  DEFAULT_RATE_LIMITS,
  registerRateLimit,
  type RateLimitOptions,
} from './core/http/rate-limit.ts';
import { registerSecurityHeaders } from './core/http/security.ts';
import { registerStationVersionGate } from './core/http/station-version.ts';
import { registerCoreJobs } from './core/jobs/housekeeping.ts';
import { JobQueue } from './core/jobs/queue.ts';
import { Scheduler } from './core/jobs/scheduler.ts';
import { LiveHub } from './core/live/hub.ts';
import { genRequestId, loggerOptions } from './core/logging/logger.ts';
import type { AppServices } from './core/services.ts';
import { SettingsService } from './core/settings/service.ts';
import { MODULES } from './modules/registry.ts';

export interface BuildAppOptions {
  config: AppConfig;
  /** Existing pool (tests share one per file); created from config when omitted. */
  db?: Db;
  /** false disables logging (tests); defaults to the configured level. */
  logger?: boolean;
  rateLimits?: RateLimitOptions;
}

/** Body size limit for JSON requests (API-018: batches of up to 200 scans fit comfortably). */
const BODY_LIMIT_BYTES = 1024 * 1024;

/**
 * Build the Fastify application with every core plugin and all module plugins. Background work
 * (live LISTEN connection, job workers, scheduler) is NOT started here; server.ts starts it.
 */
export async function buildApp(opts: BuildAppOptions): Promise<FastifyInstance> {
  const { config } = opts;
  const app = Fastify({
    logger:
      opts.logger === false
        ? false
        : loggerOptions(config.logLevel, config.nodeEnv === 'development'),
    genReqId: genRequestId,
    trustProxy:
      typeof config.trustProxy === 'number'
        ? (_address: string, hop: number) => hop < (config.trustProxy as number)
        : config.trustProxy,
    bodyLimit: BODY_LIMIT_BYTES,
    // Rejected on purpose: unknown keys are stripped by zod; prototype poisoning is refused.
    onProtoPoisoning: 'error',
    onConstructorPoisoning: 'error',
    routerOptions: { ignoreTrailingSlash: false, maxParamLength: 200 },
    // Router-level errors (bad URL encoding, over-long parameters) as problem+json (SEC-030).
    frameworkErrors: frameworkErrorHandler(config.baseUrl),
  });

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  const ownsDb = !opts.db;
  const db =
    opts.db ??
    new Db({
      connectionString: config.database.url,
      appRole: config.database.appRole,
      max: config.database.poolMax,
      acquireTimeoutMs: config.database.acquireTimeoutMs,
    });
  const log: FastifyBaseLogger = app.log;
  const settings = new SettingsService(db);
  const services: AppServices = {
    config,
    db,
    settings,
    live: new LiveHub(db, config.database.url, log),
    jobs: new JobQueue(db, log),
    scheduler: new Scheduler(db, log),
    rateLimits: opts.rateLimits ?? DEFAULT_RATE_LIMITS,
  };
  app.decorate('services', services);
  registerCoreJobs(services);

  app.addHook('onClose', async () => {
    services.scheduler.stop();
    await services.jobs.stop();
    await services.live.stop();
    if (ownsDb) await db.close();
  });

  await app.register(cookie);
  await registerSecurityHeaders(app, config);
  registerErrorHandling(app, config.baseUrl);
  // R-2: GET/HEAD wait less for a pooled connection than scans and writes (503 + Retry-After).
  registerAcquireBudget(app, {
    readTimeoutMs: config.database.readAcquireTimeoutMs,
    writeTimeoutMs: config.database.acquireTimeoutMs,
  });
  registerAuth(app, { db, config, settings });
  // NFR-094: outdated stations cannot submit (after auth, before body validation).
  registerStationVersionGate(app, { db, settings });
  // API-009: Deprecation / Sunset headers on retired operations (none in phase one).
  registerDeprecation(app);
  await registerRateLimit(app, services.rateLimits);
  await registerOpenApi(app, config);

  await app.register(async (instance) => healthRoutes(instance, { db, config }));

  for (const mod of MODULES) {
    await app.register(mod.plugin, { prefix: '/api/v1' });
    mod.registerJobs?.(services);
  }

  return app;
}
