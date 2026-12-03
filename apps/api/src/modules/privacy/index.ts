import type { FastifyPluginAsync } from 'fastify';
import type { RetentionMode } from '@bkl/contracts';
import { Db } from '../../core/db/pool.ts';
import type { AppServices } from '../../core/services.ts';
import type { ModuleDefinition } from '../registry.ts';
import {
  RETENTION_TIME_ZONE,
  runRetention,
  scheduledRunDue,
  type RetentionDeps,
} from './retention.ts';
import { RETENTION_JOB, privacyRoutes } from './routes.ts';

/**
 * Module 'privacy' (WP-C15): data-subject requests, access export, anonymisation, consent-reference
 * data check and retention jobs (FR-113, SEC-037, DATA-019, NFR-057, NFR-060, NFR-061, NFR-109,
 * OPS-027, BR-ATT-034).
 *
 * Ledger purges need the database OWNER (DATABASE_MIGRATION_URL): the application role bkl_app has no
 * DELETE on raw_scan_event / audit_event and the ledger triggers refuse it even with the purge flag.
 * The owner pool is created lazily on the first purge and closed with the app.
 */

class OwnerPool {
  private pool: Db | null = null;
  private readonly services: AppServices;

  constructor(services: AppServices) {
    this.services = services;
  }

  get(): Db {
    this.pool ??= new Db({
      connectionString: this.services.config.database.migrationUrl,
      appRole: null,
      max: 1,
      applicationName: 'bkl-retention',
      statementTimeoutMs: 10 * 60_000,
    });
    return this.pool;
  }

  async close(): Promise<void> {
    const p = this.pool;
    this.pool = null;
    if (p) await p.close();
  }
}

const ownerPools = new WeakMap<AppServices, OwnerPool>();

function ownerPool(services: AppServices): OwnerPool {
  let p = ownerPools.get(services);
  if (!p) {
    p = new OwnerPool(services);
    ownerPools.set(services, p);
  }
  return p;
}

export function retentionDeps(services: AppServices): RetentionDeps {
  const owner = ownerPool(services);
  return { db: services.db, ownerDb: () => owner.get(), settings: services.settings };
}

const plugin: FastifyPluginAsync = (app) => {
  privacyRoutes(app);
  app.addHook('onClose', async () => {
    await ownerPool(app.services).close();
  });
  return Promise.resolve();
};

function registerJobs(services: AppServices): void {
  services.jobs.register(RETENTION_JOB, async ({ db, log, job }) => {
    const payload = job.payload as {
      trigger?: string;
      mode?: RetentionMode;
      requested_by?: string;
    };
    const trigger = payload.trigger === 'manual' ? 'manual' : 'schedule';
    if (trigger === 'schedule' && !(await scheduledRunDue(db))) {
      return { skipped: 'already ran this month' };
    }
    const results = await runRetention(
      { ...retentionDeps(services), db, log },
      {
        trigger,
        ...(payload.mode ? { mode: payload.mode } : {}),
        requestedBy: payload.requested_by ?? null,
      },
    );
    const failed = results.filter((r) => r.status === 'failed');
    if (failed.length > 0) {
      throw new Error(`retention policies failed: ${failed.map((f) => f.policy).join(', ')}`);
    }
    return {
      runs: results.map((r) => ({
        policy: r.policy,
        mode: r.mode,
        rows_affected: r.rows_affected,
        eligible: r.eligible,
      })),
    };
  });
  // OPS-027: monthly. The schedule is evaluated daily (02:30 Asia/Dhaka, quiet hours) and the handler
  // runs only when this month has no successful scheduled run yet, so a missed day is caught up.
  services.scheduler.add({
    kind: 'daily_global',
    name: RETENTION_JOB,
    jobName: RETENTION_JOB,
    localTime: '02:30',
    timeZone: RETENTION_TIME_ZONE,
    payload: () => ({ trigger: 'schedule' }),
  });
}

export const privacyModule: ModuleDefinition = { name: 'privacy', plugin, registerJobs };
