import type { AppServices } from '../../core/services.ts';
import { scopeFor, withTransaction } from '../../core/db/tx.ts';
import { sweepAllCenters, sweepCenter } from './day-close.ts';
import { lastClosedDay, runIntegrityChecks } from './reconciliation.ts';
import { loadCenterConfig } from './repo.ts';

/**
 * Background jobs of the attendance module (IMP-013):
 *  - attendance.day_close (daily per center at its day_close_local): day close (FR-054, BR-ATT-015)
 *    followed by the daily integrity checks of the day that closed (NFR-029, OPS-021);
 *  - attendance.presence_sweep (every 5 minutes): long-stay "Presence uncertain" flags (FR-026,
 *    BR-ATT-014) and a safety-net day close for sessions missed while the process was down.
 */

export const DAY_CLOSE_JOB = 'attendance.day_close';
export const PRESENCE_SWEEP_JOB = 'attendance.presence_sweep';
const SWEEP_EVERY_S = 300;

export function registerAttendanceJobs(services: AppServices): void {
  const { db, settings, jobs, scheduler } = services;

  jobs.register(DAY_CLOSE_JOB, async ({ job, log }) => {
    const centerId = job.payload.center_id;
    if (typeof centerId !== 'string') throw new Error('day close job without center_id');
    const now = new Date();
    const closed = await sweepCenter(db, settings, centerId, now, { flagLongStays: false });
    const checks = await withTransaction(
      db,
      scopeFor([centerId], 'system:attendance'),
      async (tx) => {
        const cfg = await loadCenterConfig(tx, settings, centerId);
        return runIntegrityChecks(tx, settings, centerId, lastClosedDay(cfg, now), now);
      },
    );
    log.info({ centerId, dayClosed: closed.dayClosed, checks }, 'attendance day close finished');
    return { day_closed: closed.dayClosed, ...checks };
  });

  jobs.register(PRESENCE_SWEEP_JOB, async ({ log }) => {
    const r = await sweepAllCenters(db, settings, log, new Date());
    return { day_closed: r.dayClosed, flagged: r.flagged };
  });

  scheduler.add({
    kind: 'daily_per_center',
    name: 'attendance-day-close',
    jobName: DAY_CLOSE_JOB,
    localTime: async (centerId) => (await settings.forCenter(centerId)).values.day_close_local,
  });
  scheduler.add({
    kind: 'interval',
    name: 'attendance-presence-sweep',
    jobName: PRESENCE_SWEEP_JOB,
    everySeconds: SWEEP_EVERY_S,
  });
}
