import type { AvailabilityResponse, SettingValues } from '@bkl/contracts';
import type { Tx } from '../../core/db/tx.ts';
import { addDays, zonedLocalToInstant } from '../../core/time/index.ts';
import type { SettingsService } from '../../core/settings/service.ts';

/**
 * Capture availability per center (NFR-020 "scanning possible >= 99% with offline-tolerant station",
 * TC-NFR-005; validation "station heartbeat and queue logs per center").
 *
 * Evidence that capture was possible at instant t: a station heartbeat whose scanner readiness was not
 * 'not_detected' / 'not_ready', or a scan the station captured (by capture time, including scans it
 * queued offline and delivered later - the queue log). Each piece of evidence covers
 * [t, t + station_stale_after_s]; the union of these intervals is the capture time.
 *
 * Operating time per local day: the center's configured class hours (class_hours), or - while BKL has
 * not provided class hours (OQ-017) - the span between the first and the last station evidence of the
 * day (a closed center has no operating time). availability = capture time within operating time /
 * operating time.
 */

export const AVAILABILITY_TARGET_PCT = 99;
export const MAX_AVAILABILITY_DAYS = 31;

type Interval = [number, number];

function merge(intervals: Interval[]): Interval[] {
  const sorted = intervals.filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0]);
  const out: Interval[] = [];
  for (const [a, b] of sorted) {
    const last = out[out.length - 1];
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}

function overlap(windows: Interval[], covered: Interval[]): number {
  let total = 0;
  for (const [wa, wb] of windows) {
    for (const [ca, cb] of covered) {
      const a = Math.max(wa, ca);
      const b = Math.min(wb, cb);
      if (b > a) total += b - a;
    }
  }
  return total;
}

/** ISO weekday (1 = Monday .. 7 = Sunday) of a YYYY-MM-DD date. */
function isoWeekday(date: string): number {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return wd === 0 ? 7 : wd;
}

const pct = (num: number, den: number) => (den > 0 ? Math.round((num / den) * 10_000) / 100 : null);

export async function captureAvailability(
  tx: Tx,
  settings: SettingsService,
  scope: { all: boolean; centerIds: string[] },
  from: string,
  to: string,
): Promise<AvailabilityResponse> {
  const { rows: centers } = await tx.query<{
    center_id: string;
    center_code: string;
    time_zone: string;
  }>(
    `SELECT center_id, center_code, time_zone FROM center
      WHERE status = 'active' AND ($1::boolean OR center_id = ANY($2::uuid[]))
      ORDER BY center_code`,
    [scope.all, scope.centerIds],
  );
  const items: AvailabilityResponse['items'] = [];
  for (const c of centers) {
    const values: SettingValues = (await settings.resolve(tx, c.center_id)).values;
    const coverMs = values.station_stale_after_s * 1000;
    const start = zonedLocalToInstant(from, '00:00', c.time_zone);
    const end = zonedLocalToInstant(addDays(to, 1), '00:00', c.time_zone);
    const { rows: evidence } = await tx.query<{ t: number }>(
      `SELECT (extract(epoch FROM at) * 1000)::float8 AS t
         FROM station_status_log
        WHERE center_id = $1 AND event = 'heartbeat' AND at >= $2 AND at < $3
          AND (readiness IS NULL OR readiness NOT IN ('not_detected', 'not_ready'))
       UNION ALL
       SELECT (extract(epoch FROM occurred_at) * 1000)::float8 AS t
         FROM raw_scan_event
        WHERE center_id = $1 AND occurred_at >= $2 AND occurred_at < $3`,
      [c.center_id, start, end],
    );
    const points = evidence.map((e) => e.t).sort((a, b) => a - b);
    const covered = merge(points.map((t) => [t, t + coverMs] as Interval));
    const classHours = values.class_hours;
    const days: AvailabilityResponse['items'][number]['days'] = [];
    let opTotal = 0;
    let capTotal = 0;
    for (let day = from; day <= to; day = addDays(day, 1)) {
      const dayStart = zonedLocalToInstant(day, '00:00', c.time_zone).getTime();
      const dayEnd = zonedLocalToInstant(addDays(day, 1), '00:00', c.time_zone).getTime();
      let windows: Interval[];
      if (classHours && classHours.length > 0) {
        const wd = isoWeekday(day);
        windows = merge(
          classHours
            .filter((w) => w.days.includes(wd))
            .map(
              (w) =>
                [
                  zonedLocalToInstant(day, w.from, c.time_zone).getTime(),
                  zonedLocalToInstant(day, w.to, c.time_zone).getTime(),
                ] as Interval,
            ),
        );
      } else {
        const inDay = points.filter((t) => t >= dayStart && t < dayEnd);
        windows =
          inDay.length >= 2 ? [[inDay[0]!, Math.min(inDay[inDay.length - 1]!, dayEnd)]] : [];
      }
      const op = windows.reduce((n, [a, b]) => n + (b - a), 0);
      const cap = overlap(windows, covered);
      opTotal += op;
      capTotal += cap;
      days.push({
        date: day,
        operating_seconds: Math.round(op / 1000),
        capture_seconds: Math.round(cap / 1000),
        availability_pct: pct(cap, op),
      });
    }
    const availability = pct(capTotal, opTotal);
    items.push({
      center_id: c.center_id,
      center_code: c.center_code,
      basis: classHours && classHours.length > 0 ? 'class_hours' : 'station_activity',
      operating_seconds: Math.round(opTotal / 1000),
      capture_seconds: Math.round(capTotal / 1000),
      availability_pct: availability,
      target_pct: AVAILABILITY_TARGET_PCT,
      target_met: availability === null ? null : availability >= AVAILABILITY_TARGET_PCT,
      days,
    });
  }
  return { from, to, items };
}
