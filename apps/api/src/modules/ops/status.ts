import type { OpsReady, OpsStatus } from '@bkl/contracts';
import { schemaStatus } from '../../core/db/migrate.ts';
import { SYSTEM_SCOPE, withTransaction } from '../../core/db/tx.ts';
import type { AppServices } from '../../core/services.ts';

/**
 * Readiness including the job scheduler and workers (WP-C16, NFR-102, IMP-013). The core /ready probe
 * checks the database and schema only; this view adds:
 *  - job_scheduler : the in-process schedulers keep enqueuing (the 5-minute core.session_cleanup
 *                    schedule is the heartbeat: nothing enqueued for > 2 intervals = degraded);
 *  - job_workers   : due jobs are drained (oldest due job waiting > 5 min, or a job dead in the last
 *                    24 h = degraded).
 * Degraded keeps the instance in service (200); only a database or schema failure is not ready (503).
 * Nothing here contains personal data.
 */

/** Interval schedules registered by the core (core/jobs/housekeeping.ts), in seconds. */
export const KNOWN_INTERVALS: Readonly<Record<string, number>> = {
  'core.session_cleanup': 300,
  'core.idempotency_expiry': 3600,
  'core.live_feed_purge': 3600,
  'core.job_purge': 86_400,
  'core.login_attempt_purge': 86_400,
};
const SCHEDULER_HEARTBEAT = 'core.session_cleanup';
/** Scheduler tick (30 s) plus margin. */
const LATE_MARGIN_S = 90;
const WORKER_LAG_LIMIT_S = 300;

interface StatusData {
  jobs: JobFigures;
  schedules: { schedule: string; last_enqueued_at: Date | null; last_succeeded_at: Date | null }[];
  outbox: { undelivered: number; oldest: Date | null };
  stations: { active: number; not_connected: number };
}

interface JobFigures {
  queued: number;
  due: number;
  running: number;
  failed_retrying: number;
  dead_last_24h: number;
  oldest_due_lag_s: number | null;
}

export async function collectStatus(
  services: AppServices,
  now: Date = new Date(),
): Promise<OpsStatus> {
  const { db, config, scheduler, jobs } = services;
  const components: OpsStatus['components'] = [];
  let schemaVersion: string | null = null;
  let dbOk = true;
  try {
    const s = await schemaStatus((sql) =>
      db.query<{ version: string; name: string; checksum: string }>(sql),
    );
    schemaVersion = s.latestApplied;
    components.push({ name: 'database', status: 'ok', detail: null });
    components.push(
      s.current
        ? { name: 'schema', status: 'ok', detail: s.latestApplied }
        : { name: 'schema', status: 'failed', detail: s.problem ?? 'schema not current' },
    );
  } catch {
    dbOk = false;
    components.push({ name: 'database', status: 'failed', detail: 'database unavailable' });
  }

  const empty: JobFigures = {
    queued: 0,
    due: 0,
    running: 0,
    failed_retrying: 0,
    dead_last_24h: 0,
    oldest_due_lag_s: null,
  };
  let figures = empty;
  let schedules: OpsStatus['jobs']['schedules'] = [];
  let outbox: OpsStatus['outbox'] = {
    undelivered: 0,
    oldest_created_at: null,
    delivery_enabled: false,
  };
  let stations = { active: 0, not_connected: 0 };

  let data: StatusData | null = null;
  if (dbOk) {
    try {
      data = await withTransaction(
        db,
        SYSTEM_SCOPE,
        async (tx) => {
          const j = await tx.query<JobFigures>(
            `SELECT count(*) FILTER (WHERE status = 'queued')::int AS queued,
                  count(*) FILTER (WHERE status = 'queued' AND run_at <= now())::int AS due,
                  count(*) FILTER (WHERE status = 'running')::int AS running,
                  count(*) FILTER (WHERE status = 'queued' AND attempts > 0)::int AS failed_retrying,
                  count(*) FILTER (WHERE status = 'dead' AND finished_at > now() - interval '24 hours')::int
                    AS dead_last_24h,
                  extract(epoch FROM now() - min(run_at) FILTER (WHERE status = 'queued' AND run_at <= now()))::float8
                    AS oldest_due_lag_s
             FROM job WHERE status IN ('queued', 'running', 'dead')`,
          );
          const names = scheduler.names;
          const s = await tx.query<{
            schedule: string;
            last_enqueued_at: Date | null;
            last_succeeded_at: Date | null;
          }>(
            `SELECT n.schedule,
                  (SELECT max(created_at) FROM job WHERE starts_with(dedupe_key, n.schedule || ':')) AS last_enqueued_at,
                  (SELECT max(finished_at) FROM job
                    WHERE starts_with(dedupe_key, n.schedule || ':') AND status = 'succeeded') AS last_succeeded_at
             FROM unnest($1::text[]) AS n (schedule)
            ORDER BY n.schedule`,
            [names],
          );
          const o = await tx.query<{ undelivered: number; oldest: Date | null }>(
            `SELECT count(*)::int AS undelivered, min(created_at) AS oldest FROM outbox WHERE delivered_at IS NULL`,
          );
          const stale = (await services.settings.resolve(tx, null)).values.station_stale_after_s;
          const st = await tx.query<{ active: number; not_connected: number }>(
            `SELECT count(*)::int AS active,
                  count(*) FILTER (WHERE last_seen_at IS NULL OR last_seen_at < now() - make_interval(secs => $1))::int
                    AS not_connected
             FROM device d JOIN center c ON c.center_id = d.center_id
            WHERE d.status = 'active' AND c.status = 'active'`,
            [stale],
          );
          return { jobs: j.rows[0]!, schedules: s.rows, outbox: o.rows[0]!, stations: st.rows[0]! };
        },
        { readOnly: true },
      );
    } catch {
      // A database that answers the schema check but fails the status queries is not ready (503),
      // never an unhandled 500 on the public probe.
      dbOk = false;
      const i = components.findIndex((c) => c.name === 'database');
      components.splice(i < 0 ? 0 : i, i < 0 ? 0 : 1, {
        name: 'database',
        status: 'failed',
        detail: 'database unavailable',
      });
    }
  }
  if (data) {
    figures = data.jobs;
    outbox = {
      undelivered: data.outbox.undelivered,
      oldest_created_at: data.outbox.oldest ? data.outbox.oldest.toISOString() : null,
      delivery_enabled: false,
    };
    stations = data.stations;
    schedules = data.schedules.map((s) => {
      const every = KNOWN_INTERVALS[s.schedule] ?? null;
      const late =
        every !== null &&
        (s.last_enqueued_at === null ||
          now.getTime() - s.last_enqueued_at.getTime() > (2 * every + LATE_MARGIN_S) * 1000);
      return {
        schedule: s.schedule,
        job: s.schedule,
        every_seconds: every,
        last_enqueued_at: s.last_enqueued_at ? s.last_enqueued_at.toISOString() : null,
        last_succeeded_at: s.last_succeeded_at ? s.last_succeeded_at.toISOString() : null,
        late,
      };
    });
    const heartbeat = schedules.find((s) => s.schedule === SCHEDULER_HEARTBEAT);
    components.push(
      heartbeat && !heartbeat.late
        ? { name: 'job_scheduler', status: 'ok', detail: null }
        : {
            name: 'job_scheduler',
            status: 'degraded',
            detail: config.jobsEnabled
              ? 'scheduled jobs are not being enqueued'
              : 'no instance is enqueueing scheduled jobs (jobs disabled on this instance)',
          },
    );
    const lagging =
      figures.oldest_due_lag_s !== null && figures.oldest_due_lag_s > WORKER_LAG_LIMIT_S;
    components.push(
      lagging
        ? {
            name: 'job_workers',
            status: 'degraded',
            detail: 'due jobs are waiting longer than 5 min',
          }
        : figures.dead_last_24h > 0
          ? {
              name: 'job_workers',
              status: 'degraded',
              detail: 'a job failed permanently in the last 24 h',
            }
          : { name: 'job_workers', status: 'ok', detail: null },
    );
  }

  const status = components.some((c) => c.status === 'failed')
    ? 'not_ready'
    : components.some((c) => c.status === 'degraded')
      ? 'degraded'
      : 'ready';
  const pool = db.pool;
  return {
    status,
    checked_at: now.toISOString(),
    version: config.version,
    commit: config.commit,
    schema_version: schemaVersion,
    components,
    jobs: {
      enabled: config.jobsEnabled,
      registered: jobs.registeredNames.sort(),
      ...figures,
      schedules,
    },
    database: {
      pool_total: pool.totalCount,
      pool_idle: pool.idleCount,
      pool_waiting: pool.waitingCount,
    },
    outbox,
    stations,
  };
}

export function publicReady(s: OpsStatus): OpsReady {
  return { status: s.status, checked_at: s.checked_at, components: s.components };
}
