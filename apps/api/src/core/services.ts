import type { AppConfig } from '../config.ts';
import type { Db } from './db/pool.ts';
import type { RateLimitOptions } from './http/rate-limit.ts';
import type { JobQueue } from './jobs/queue.ts';
import type { Scheduler } from './jobs/scheduler.ts';
import type { LiveHub } from './live/hub.ts';
import type { SettingsService } from './settings/service.ts';

/** Shared services available to every module as `app.services`. */
export interface AppServices {
  config: AppConfig;
  db: Db;
  settings: SettingsService;
  live: LiveHub;
  jobs: JobQueue;
  scheduler: Scheduler;
  rateLimits: RateLimitOptions;
}

declare module 'fastify' {
  interface FastifyInstance {
    services: AppServices;
  }
}
