import type { FastifyBaseLogger } from 'fastify';
import type { AppServices } from '../../core/services.ts';
import type { Db } from '../../core/db/pool.ts';
import { scopeFor, SYSTEM_SCOPE, withTransaction } from '../../core/db/tx.ts';
import type { SettingsService } from '../../core/settings/service.ts';
import { localMonth, previousMonth } from '../../core/time/index.ts';
import { EXPORT_PURGE_JOB, purgeExpiredExports } from './exports.ts';
import { ensureCurrent, MONTHLY_SUMMARY_JOB } from './monthly.ts';

/**
 * Background jobs of the reporting module (IMP-013):
 *  - reporting.monthly_summary_sweep (every 15 min): for every active center, bring the monthly
 *    summary of the current and previous month, and of every month whose sessions changed in the last
 *    day (late corrections), up to date. A new revision is written only when the figures changed
 *    (FR-115, DATA-024).
 *  - reporting.monthly_summary (on demand, payload {center_id, month}): one center month; other
 *    modules enqueue it with `enqueueMonthlySummary` after a late change.
 *  - reporting.export_purge (hourly): delete the content of expired exports (FR-089, IMP-017).
 */

export const MONTHLY_SWEEP_JOB = 'reporting.monthly_summary_sweep';
const SWEEP_EVERY_S = 900;
const PURGE_EVERY_S = 3600;
/** Late changes to older months are picked up when they happened within this window. */
const LATE_CHANGE_WINDOW_H = 26;

const SYSTEM_ACTOR = { actorType: 'system' as const, actorId: null };

async function refreshMonth(
  db: Db,
  settings: SettingsService,
  centerId: string,
  month: string,
): Promise<boolean> {
  return withTransaction(db, scopeFor([centerId], 'system:reporting'), async (tx) => {
    const r = await ensureCurrent(tx, settings, centerId, month, {
      trigger: 'schedule',
      actor: SYSTEM_ACTOR,
    });
    return r.changed;
  });
}

/** Months of a center to check now: current, previous, and months with recent late changes. */
export async function monthsToCheck(
  db: Db,
  centerId: string,
  timeZone: string,
  now: Date,
): Promise<string[]> {
  const current = localMonth(now, timeZone);
  const months = new Set([current, previousMonth(current)]);
  const recent = await withTransaction(
    db,
    scopeFor([centerId], 'system:reporting'),
    async (tx) =>
      (
        await tx.query<{ month: string }>(
          `SELECT DISTINCT to_char(business_date, 'YYYY-MM') AS month FROM attendance_session
            WHERE center_id = $1 AND updated_at >= $2::timestamptz - make_interval(hours => $3)`,
          [centerId, now, LATE_CHANGE_WINDOW_H],
        )
      ).rows,
    { readOnly: true },
  );
  for (const r of recent) if (r.month <= current) months.add(r.month);
  return [...months].sort();
}

export async function sweepMonthlySummaries(
  db: Db,
  settings: SettingsService,
  log: FastifyBaseLogger,
  now: Date = new Date(),
): Promise<{ checked: number; revised: number }> {
  const centers = await withTransaction(
    db,
    SYSTEM_SCOPE,
    async (tx) =>
      (
        await tx.query<{ center_id: string; time_zone: string }>(
          `SELECT center_id, time_zone FROM center WHERE status = 'active' ORDER BY center_id`,
        )
      ).rows,
    { readOnly: true },
  );
  let checked = 0;
  let revised = 0;
  for (const c of centers) {
    for (const month of await monthsToCheck(db, c.center_id, c.time_zone, now)) {
      try {
        checked += 1;
        if (await refreshMonth(db, settings, c.center_id, month)) revised += 1;
      } catch (err) {
        log.error(
          { err: { message: (err as Error).message }, centerId: c.center_id, month },
          'monthly summary refresh failed',
        );
      }
    }
  }
  return { checked, revised };
}

export function registerReportingJobs(services: AppServices): void {
  const { db, settings, jobs, scheduler } = services;

  jobs.register(MONTHLY_SWEEP_JOB, async ({ log }) => sweepMonthlySummaries(db, settings, log));

  jobs.register(MONTHLY_SUMMARY_JOB, async ({ job }) => {
    const centerId = job.payload.center_id;
    const month = job.payload.month;
    if (typeof centerId !== 'string' || typeof month !== 'string' || !/^\d{4}-\d{2}$/.test(month)) {
      throw new Error('monthly summary job needs center_id and month');
    }
    return { changed: await refreshMonth(db, settings, centerId, month) };
  });

  jobs.register(EXPORT_PURGE_JOB, async () => ({ purged: await purgeExpiredExports(db) }));

  scheduler.add({
    kind: 'interval',
    name: 'reporting-monthly-summary-sweep',
    jobName: MONTHLY_SWEEP_JOB,
    everySeconds: SWEEP_EVERY_S,
  });
  scheduler.add({
    kind: 'interval',
    name: 'reporting-export-purge',
    jobName: EXPORT_PURGE_JOB,
    everySeconds: PURGE_EVERY_S,
  });
}
