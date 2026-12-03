import { SYSTEM_SCOPE, withTransaction } from '../db/tx.ts';
import { purgeExpiredIdempotencyKeys } from '../idempotency/store.ts';
import { purgeLiveFeed } from '../live/feed.ts';
import type { AppServices } from '../services.ts';

/**
 * Core housekeeping jobs (IMP-013): idempotency-key expiry, live feed retention, session bookkeeping,
 * old job rows and sign-in attempt retention. Feature modules register their own jobs (day close,
 * retention purge, audit digest, monthly summaries, rebuild-and-compare, stale stations).
 */
export function registerCoreJobs(services: AppServices): void {
  const { jobs, scheduler, settings } = services;

  jobs.register('core.idempotency_expiry', async ({ db }) => {
    let total = 0;
    for (;;) {
      const n = await withTransaction(db, SYSTEM_SCOPE, (tx) =>
        purgeExpiredIdempotencyKeys(tx, 5000),
      );
      total += n;
      if (n < 5000) break;
    }
    return { deleted: total };
  });

  jobs.register('core.live_feed_purge', async ({ db }) => {
    const hours = await settings.globalValue('live_feed_retention_h');
    const deleted = await withTransaction(db, SYSTEM_SCOPE, (tx) => purgeLiveFeed(tx, hours));
    return { deleted };
  });

  jobs.register('core.session_cleanup', async ({ db }) => {
    const idleMin = await settings.globalValue('session_idle_timeout_min');
    return withTransaction(db, SYSTEM_SCOPE, async (tx) => {
      const absolute = await tx.query(
        `UPDATE staff_session SET ended_at = now(), end_reason = 'absolute_timeout'
          WHERE ended_at IS NULL AND absolute_expires_at <= now()`,
      );
      const idle = await tx.query(
        `UPDATE staff_session SET ended_at = now(), end_reason = 'idle_timeout'
          WHERE ended_at IS NULL AND last_seen_at <= now() - make_interval(mins => $1)`,
        [idleMin],
      );
      const deactivated = await tx.query(
        `UPDATE staff_session s SET ended_at = now(), end_reason = 'user_deactivated'
           FROM staff_user u
          WHERE u.user_id = s.user_id AND s.ended_at IS NULL AND u.status <> 'active'`,
      );
      const purged = await tx.query(
        `DELETE FROM staff_session WHERE ended_at IS NOT NULL AND ended_at < now() - interval '90 days'`,
      );
      return {
        absolute: absolute.rowCount ?? 0,
        idle: idle.rowCount ?? 0,
        deactivated: deactivated.rowCount ?? 0,
        purged: purged.rowCount ?? 0,
      };
    });
  });

  jobs.register('core.job_purge', async ({ db }) =>
    withTransaction(db, SYSTEM_SCOPE, async (tx) => {
      const r = await tx.query(
        `DELETE FROM job WHERE status IN ('succeeded', 'dead') AND coalesce(finished_at, created_at) < now() - interval '30 days'`,
      );
      return { deleted: r.rowCount ?? 0 };
    }),
  );

  jobs.register('core.login_attempt_purge', async ({ db }) =>
    withTransaction(db, SYSTEM_SCOPE, async (tx) => {
      // Security event detail kept 90 days (application-log class, DOC-013 §18); sign-ins remain in audit.
      const r = await tx.query(
        `DELETE FROM login_attempt WHERE attempted_at < now() - interval '90 days'`,
      );
      return { deleted: r.rowCount ?? 0 };
    }),
  );

  scheduler.add({
    kind: 'interval',
    name: 'core.idempotency_expiry',
    jobName: 'core.idempotency_expiry',
    everySeconds: 3600,
  });
  scheduler.add({
    kind: 'interval',
    name: 'core.live_feed_purge',
    jobName: 'core.live_feed_purge',
    everySeconds: 3600,
  });
  scheduler.add({
    kind: 'interval',
    name: 'core.session_cleanup',
    jobName: 'core.session_cleanup',
    everySeconds: 300,
  });
  scheduler.add({
    kind: 'interval',
    name: 'core.job_purge',
    jobName: 'core.job_purge',
    everySeconds: 86_400,
  });
  scheduler.add({
    kind: 'interval',
    name: 'core.login_attempt_purge',
    jobName: 'core.login_attempt_purge',
    everySeconds: 86_400,
  });
}
