import { LATENCY_BUCKETS_S, type LatencyResponse } from '@bkl/contracts';
import type { Tx } from '../../core/db/tx.ts';
import { addDays, localDate, zonedLocalToInstant } from '../../core/time/index.ts';

/**
 * Scan latency per center (NFR-108 "latency histograms per center, daily p50/p95/p99", TC-NFR-054).
 *
 * Measure: capture-to-record latency of ONLINE scans = server commit time (recorded_at) minus the
 * station capture time (occurred_at), corrected by the station clock offset when the station clock was
 * off by 2 s or more (offsets are known to the second only). Scans the station queued offline, debounce
 * suppressions and test-card checks are excluded: they measure queueing, not the live path. Negative
 * values (residual clock skew) count as 0. The figures come from the scan ledger, so every API instance
 * reports the same numbers.
 *
 * The clock offset is the station's own, measured by its latest heartbeat at or before the scan
 * (station_status_log.clock_offset_s = station clock - server clock, within the last day). The scan
 * row's clock_offset_s is NOT used: for an online scan the pipeline derives it from the same scan
 * (capture time - server time), so it already contains the latency and would cancel it out.
 */

/** Join (alias `hb`, column `off`) giving the station clock offset at the time of scan `r`. */
export const STATION_OFFSET_JOIN = `
  LEFT JOIN LATERAL (
    SELECT s.clock_offset_s AS off
      FROM station_status_log s
     WHERE s.device_id = r.device_id AND s.event = 'heartbeat' AND s.clock_offset_s IS NOT NULL
       AND s.at <= r.recorded_at AND s.at > r.recorded_at - interval '1 day'
     ORDER BY s.at DESC
     LIMIT 1
  ) hb ON true`;

export const LATENCY_SQL = `
  greatest(0, extract(epoch FROM r.recorded_at - r.occurred_at) * 1000
              + CASE WHEN abs(coalesce(hb.off, 0)) >= 2 THEN hb.off * 1000 ELSE 0 END)`;

export const ONLINE_SCAN_FILTER = `r.offline = false AND r.outcome <> 'suppressed'`;

interface CenterRow {
  center_id: string;
  center_code: string;
  time_zone: string;
}

export async function latencyByCenter(
  tx: Tx,
  scope: { all: boolean; centerIds: string[] },
  date: string | undefined,
  now: Date = new Date(),
): Promise<LatencyResponse> {
  const { rows: centers } = await tx.query<CenterRow>(
    `SELECT center_id, center_code, time_zone FROM center
      WHERE status = 'active' AND ($1::boolean OR center_id = ANY($2::uuid[]))
      ORDER BY center_code`,
    [scope.all, scope.centerIds],
  );
  const items: LatencyResponse['items'] = [];
  for (const c of centers) {
    const day = date ?? localDate(now, c.time_zone);
    const from = zonedLocalToInstant(day, '00:00', c.time_zone);
    const to = zonedLocalToInstant(addDays(day, 1), '00:00', c.time_zone);
    const bucketCols = LATENCY_BUCKETS_S.map(
      (b, i) => `count(*) FILTER (WHERE lat_ms <= ${b * 1000})::int AS b${i}`,
    ).join(', ');
    const { rows } = await tx.query<Record<string, number | null>>(
      `WITH l AS (
         SELECT ${LATENCY_SQL} AS lat_ms
           FROM raw_scan_event r ${STATION_OFFSET_JOIN}
          WHERE r.center_id = $1 AND r.occurred_at >= $2 AND r.occurred_at < $3 AND ${ONLINE_SCAN_FILTER}
       )
       SELECT count(*)::int AS n,
              percentile_cont(0.5) WITHIN GROUP (ORDER BY lat_ms) AS p50,
              percentile_cont(0.95) WITHIN GROUP (ORDER BY lat_ms) AS p95,
              percentile_cont(0.99) WITHIN GROUP (ORDER BY lat_ms) AS p99,
              max(lat_ms) AS max_ms, ${bucketCols}
         FROM l`,
      [c.center_id, from, to],
    );
    const r = rows[0]!;
    const round = (v: number | null | undefined) =>
      v === null || v === undefined ? null : Math.round(v);
    items.push({
      center_id: c.center_id,
      center_code: c.center_code,
      date: day,
      scans: Number(r.n ?? 0),
      p50_ms: round(r.p50),
      p95_ms: round(r.p95),
      p99_ms: round(r.p99),
      max_ms: round(r.max_ms),
      buckets: [
        ...LATENCY_BUCKETS_S.map((b, i) => ({ le: String(b), count: Number(r[`b${i}`] ?? 0) })),
        { le: '+Inf', count: Number(r.n ?? 0) },
      ],
    });
  }
  return { measure: 'capture_to_record_online_scans', items };
}
