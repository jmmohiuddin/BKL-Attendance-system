import type { FastifyBaseLogger } from 'fastify';
import { SYSTEM_SCOPE, withTransaction } from '../../core/db/tx.ts';
import type { AppServices } from '../../core/services.ts';
import type { HttpMetrics } from './http-metrics.ts';
import { PromWriter } from './http-metrics.ts';
import { LATENCY_SQL, ONLINE_SCAN_FILTER, STATION_OFFSET_JOIN } from './latency.ts';

/**
 * Prometheus exposition (WP-C16, NFR-018, NFR-108, IMP-013). Database-derived gauges describe the whole
 * deployment (every instance reports the same values); bkl_http_* and bkl_process_* describe this
 * instance. Labels carry center codes, outcomes, job states and station counts only - never a student
 * name, number or card code (NFR-102).
 */

interface ScanRow {
  center_code: string;
  outcome: string;
  n: number;
}

interface LatencyRow {
  center_code: string;
  n: number;
  sum_ms: number | null;
  p50: number | null;
  p95: number | null;
  p99: number | null;
}

export async function renderMetrics(
  services: AppServices,
  http: HttpMetrics,
  log: FastifyBaseLogger,
): Promise<string> {
  const out = new PromWriter();
  const { db } = services;
  let dbUp = 1;
  try {
    await withTransaction(
      db,
      SYSTEM_SCOPE,
      async (tx) => {
        const stale = (await services.settings.resolve(tx, null)).values.station_stale_after_s;

        const scans = await tx.query<ScanRow>(
          `SELECT c.center_code, r.outcome, count(*)::int AS n
             FROM raw_scan_event r JOIN center c ON c.center_id = r.center_id
            WHERE r.recorded_at > now() - interval '24 hours'
            GROUP BY c.center_code, r.outcome
            ORDER BY c.center_code, r.outcome`,
        );
        out.header(
          'bkl_scans_last_24h',
          'gauge',
          'Scans recorded in the last 24 hours by center and outcome',
        );
        for (const s of scans.rows) {
          out.sample('bkl_scans_last_24h', { center: s.center_code, outcome: s.outcome }, s.n);
        }

        const lat = await tx.query<LatencyRow>(
          `WITH l AS (
             SELECT r.center_id, ${LATENCY_SQL} AS lat_ms
               FROM raw_scan_event r ${STATION_OFFSET_JOIN}
              WHERE r.recorded_at > now() - interval '24 hours' AND ${ONLINE_SCAN_FILTER}
           )
           SELECT c.center_code, count(*)::int AS n, sum(lat_ms)::float8 AS sum_ms,
                  percentile_cont(0.5) WITHIN GROUP (ORDER BY lat_ms) AS p50,
                  percentile_cont(0.95) WITHIN GROUP (ORDER BY lat_ms) AS p95,
                  percentile_cont(0.99) WITHIN GROUP (ORDER BY lat_ms) AS p99
             FROM l JOIN center c ON c.center_id = l.center_id
            GROUP BY c.center_code ORDER BY c.center_code`,
        );
        out.header(
          'bkl_scan_latency_seconds',
          'summary',
          'Capture-to-record latency of online scans in the last 24 hours by center',
        );
        for (const l of lat.rows) {
          const labels = { center: l.center_code };
          for (const [q, v] of [
            ['0.5', l.p50],
            ['0.95', l.p95],
            ['0.99', l.p99],
          ] as const) {
            out.sample('bkl_scan_latency_seconds', { ...labels, quantile: q }, (v ?? 0) / 1000);
          }
          out.sample('bkl_scan_latency_seconds_sum', labels, (l.sum_ms ?? 0) / 1000);
          out.sample('bkl_scan_latency_seconds_count', labels, l.n);
        }

        const jobs = await tx.query<{ status: string; n: number }>(
          `SELECT status, count(*)::int AS n FROM job
            WHERE status IN ('queued', 'running') OR finished_at > now() - interval '24 hours'
            GROUP BY status ORDER BY status`,
        );
        out.header(
          'bkl_jobs',
          'gauge',
          'Jobs by status (queued/running now; succeeded/dead finished in the last 24 hours)',
        );
        for (const j of jobs.rows) out.sample('bkl_jobs', { status: j.status }, j.n);
        const lag = await tx.query<{ lag: number | null }>(
          `SELECT extract(epoch FROM now() - min(run_at))::float8 AS lag
             FROM job WHERE status = 'queued' AND run_at <= now()`,
        );
        out.header('bkl_job_oldest_due_seconds', 'gauge', 'Age of the oldest due job still queued');
        out.sample('bkl_job_oldest_due_seconds', {}, Math.max(0, lag.rows[0]?.lag ?? 0));

        const outbox = await tx.query<{ n: number }>(
          `SELECT count(*)::int AS n FROM outbox WHERE delivered_at IS NULL`,
        );
        out.header(
          'bkl_outbox_undelivered',
          'gauge',
          'Integration outbox events not delivered (phase one has no delivery, API-016)',
        );
        out.sample('bkl_outbox_undelivered', {}, outbox.rows[0]?.n ?? 0);

        const st = await tx.query<{
          center_code: string;
          online: number;
          not_connected: number;
          queued: number;
        }>(
          `SELECT c.center_code,
                  count(*) FILTER (WHERE d.last_seen_at >= now() - make_interval(secs => $1))::int AS online,
                  count(*) FILTER (WHERE d.last_seen_at IS NULL OR d.last_seen_at < now() - make_interval(secs => $1))::int
                    AS not_connected,
                  coalesce(sum(d.queue_depth), 0)::int AS queued
             FROM device d JOIN center c ON c.center_id = d.center_id
            WHERE d.status = 'active' AND c.status = 'active'
            GROUP BY c.center_code ORDER BY c.center_code`,
          [stale],
        );
        out.header('bkl_stations', 'gauge', 'Active stations by center and connection');
        out.header(
          'bkl_station_queued_scans',
          'gauge',
          'Scans queued offline on stations (last heartbeat)',
        );
        for (const s of st.rows) {
          out.sample('bkl_stations', { center: s.center_code, connection: 'online' }, s.online);
          out.sample(
            'bkl_stations',
            { center: s.center_code, connection: 'not_connected' },
            s.not_connected,
          );
          out.sample('bkl_station_queued_scans', { center: s.center_code }, s.queued);
        }

        const audit = await tx.query<{ seq: string | null }>(
          `SELECT max(seq)::text AS seq FROM audit_event`,
        );
        out.header(
          'bkl_audit_chain_head_seq',
          'gauge',
          'Sequence number of the newest audit event',
        );
        out.sample('bkl_audit_chain_head_seq', {}, Number(audit.rows[0]?.seq ?? 0));

        const pr = await tx.query<{ open: number; overdue: number }>(
          `SELECT count(*) FILTER (WHERE status = 'open')::int AS open,
                  count(*) FILTER (WHERE status = 'open' AND due_at < now())::int AS overdue
             FROM privacy_request`,
        );
        out.header('bkl_privacy_requests_open', 'gauge', 'Open data-subject requests');
        out.sample('bkl_privacy_requests_open', {}, pr.rows[0]?.open ?? 0);
        out.header(
          'bkl_privacy_requests_overdue',
          'gauge',
          'Open data-subject requests past their due date',
        );
        out.sample('bkl_privacy_requests_overdue', {}, pr.rows[0]?.overdue ?? 0);

        const rr = await tx.query<{ age: number | null }>(
          `SELECT extract(epoch FROM now() - max(finished_at))::float8 AS age
             FROM retention_run WHERE status = 'succeeded'`,
        );
        out.header(
          'bkl_retention_last_success_age_seconds',
          'gauge',
          'Seconds since the last successful retention run (-1 = never)',
        );
        out.sample('bkl_retention_last_success_age_seconds', {}, rr.rows[0]?.age ?? -1);
      },
      { readOnly: true },
    );
  } catch (err) {
    dbUp = 0;
    log.warn({ err: { message: (err as Error).message } }, 'ops metrics: database query failed');
  }

  out.header('bkl_database_up', 'gauge', 'Database reachable for the metrics queries');
  out.sample('bkl_database_up', {}, dbUp);
  const pool = db.pool;
  out.header('bkl_db_pool_connections', 'gauge', 'Database pool connections of this instance');
  out.sample('bkl_db_pool_connections', { state: 'total' }, pool.totalCount);
  out.sample('bkl_db_pool_connections', { state: 'idle' }, pool.idleCount);
  out.sample('bkl_db_pool_connections', { state: 'waiting' }, pool.waitingCount);

  http.render(out);
  const totals = http.totals();
  out.header(
    'bkl_http_server_error_ratio',
    'gauge',
    'Share of 5xx responses since this instance started',
  );
  out.sample(
    'bkl_http_server_error_ratio',
    {},
    totals.requests > 0 ? totals.serverErrors / totals.requests : 0,
  );

  out.header('bkl_process_uptime_seconds', 'gauge', 'Seconds since this instance started');
  out.sample('bkl_process_uptime_seconds', {}, Math.round(process.uptime()));
  out.header('bkl_process_resident_memory_bytes', 'gauge', 'Resident memory of this instance');
  out.sample('bkl_process_resident_memory_bytes', {}, process.memoryUsage.rss());
  out.header('bkl_build_info', 'gauge', 'Build information');
  out.sample(
    'bkl_build_info',
    { version: services.config.version, commit: services.config.commit ?? 'unknown' },
    1,
  );
  return out.toString();
}
