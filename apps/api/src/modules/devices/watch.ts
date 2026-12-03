import type { FastifyBaseLogger } from 'fastify';
import type { SettingValues } from '@bkl/contracts';
import { writeAudit } from '../../core/audit/writer.ts';
import type { Db } from '../../core/db/pool.ts';
import { SYSTEM_SCOPE, scopeFor, withTransaction, type Tx } from '../../core/db/tx.ts';
import { publishLive } from '../../core/live/feed.ts';
import type { SettingsService } from '../../core/settings/service.ts';
import { localDate, localTime, zonedLocalToInstant } from '../../core/time/index.ts';
import {
  SYSTEM_AUDIT_ACTOR,
  clearStationCondition,
  raiseStationCondition,
  type StationConditionKind,
} from '../live/attention-store.ts';
import {
  DEVICE_SELECT,
  connectionOf,
  lastScanAt,
  testCardVerifiedAt,
  type DeviceRow,
} from './status.ts';

/**
 * Station watch (FR-079, FR-082, FR-100, NFR-017, NFR-031, NFR-105, NFR-106). Evaluated for every
 * active station by the `devices.station_watch` job (every 30 s) and for one station on each of its
 * heartbeats. It raises and clears the station conditions of the needs-attention queue:
 *
 *  - station_offline   : no heartbeat within station_stale_after_s during a class session;
 *  - silence           : connected, in a class session, and no scan or test card for silence_min
 *                        (FR-082 asks staff to scan the test card);
 *  - unsent            : connected while the oldest queued scan is older than unsent_alert_min;
 *                        while not connected the last known state is kept ("while online");
 *  - station_storage   : persistent storage refused, or the station's storage use at or above
 *                        offline_queue_warn_pct of its quota;
 *  - scanner_not_ready : connected, in a class session, and the station reports its scan input as
 *                        not detected / not ready / degraded.
 *
 * A class session is a configured class window (class_hours) or, while class hours are not configured
 * (OQ-017), the time during which at least one child is present at the center.
 */

export interface ClassSession {
  inSession: boolean;
  /** Start of the current class window / of the earliest open visit; null outside a session. */
  since: Date | null;
}

function isoWeekday(date: string): number {
  const d = new Date(`${date}T12:00:00Z`).getUTCDay();
  return d === 0 ? 7 : d;
}

export async function classSession(
  tx: Tx,
  centerId: string,
  values: Pick<SettingValues, 'class_hours'>,
  timeZone: string,
  now: Date,
): Promise<ClassSession> {
  const today = localDate(now, timeZone);
  if (values.class_hours && values.class_hours.length > 0) {
    const weekday = isoWeekday(today);
    const time = localTime(now, timeZone).slice(0, 5);
    for (const w of values.class_hours) {
      if (w.days.includes(weekday) && time >= w.from && time < w.to) {
        return { inSession: true, since: zonedLocalToInstant(today, w.from, timeZone) };
      }
    }
    return { inSession: false, since: null };
  }
  const { rows } = await tx.query<{ since: Date | null }>(
    `SELECT min(arrival_time) AS since FROM attendance_session
      WHERE center_id = $1 AND state = 'open' AND business_date = $2`,
    [centerId, today],
  );
  const since = rows[0]?.since ?? null;
  return { inSession: since !== null, since };
}

export interface WatchContext {
  centerId: string;
  timeZone: string;
  now: Date;
  values: SettingValues;
  session: ClassSession;
}

export async function watchContext(
  tx: Tx,
  settings: SettingsService,
  centerId: string,
  now: Date,
): Promise<WatchContext> {
  const resolved = await settings.resolve(tx, centerId);
  const { rows } = await tx.query<{ time_zone: string }>(
    'SELECT time_zone FROM center WHERE center_id = $1',
    [centerId],
  );
  const timeZone = rows[0]?.time_zone ?? 'Asia/Dhaka';
  return {
    centerId,
    timeZone,
    now,
    values: resolved.values,
    session: await classSession(tx, centerId, resolved.values, timeZone, now),
  };
}

type Verdict = { on: true; detail: Record<string, unknown> } | { on: false } | 'keep';

const iso = (d: Date | null | undefined): string | null => (d ? d.toISOString() : null);

/** Pure evaluation of the five station conditions for one station. */
export function evaluateConditions(
  d: DeviceRow,
  ctx: WatchContext,
): Record<StationConditionKind, Verdict> {
  const { now, values, session } = ctx;
  const online =
    connectionOf(d.last_seen_at, {
      now,
      staleAfterS: values.station_stale_after_s,
      testCardValidMin: values.test_card_valid_min,
      timeZone: ctx.timeZone,
    }) === 'online';

  const offline: Verdict =
    d.last_seen_at && !online && session.inSession
      ? {
          on: true,
          detail: {
            last_seen_at: iso(d.last_seen_at),
            threshold_s: values.station_stale_after_s,
          },
        }
      : { on: false };

  let silence: Verdict = { on: false };
  if (online && session.inSession) {
    const activity =
      [lastScanAt(d), testCardVerifiedAt(d), session.since]
        .filter((x): x is Date => x !== null)
        .sort((a, b) => b.getTime() - a.getTime())[0] ?? null;
    const thresholdMs = values.silence_min * 60_000;
    if (activity && now.getTime() - activity.getTime() >= thresholdMs) {
      silence = {
        on: true,
        detail: { silent_since: iso(activity), threshold_min: values.silence_min },
      };
    }
  }

  let unsent: Verdict = 'keep';
  if (online) {
    const ageMs = d.oldest_queued_at ? now.getTime() - d.oldest_queued_at.getTime() : null;
    unsent =
      (d.queue_depth ?? 0) > 0 && ageMs !== null && ageMs >= values.unsent_alert_min * 60_000
        ? {
            on: true,
            detail: {
              queue_depth: d.queue_depth,
              oldest_queued_at: iso(d.oldest_queued_at),
              threshold_min: values.unsent_alert_min,
            },
          }
        : { on: false };
  }

  const usage = d.storage_usage_bytes === null ? null : Number(d.storage_usage_bytes);
  const quota = d.storage_quota_bytes === null ? null : Number(d.storage_quota_bytes);
  const usagePct = usage !== null && quota !== null && quota > 0 ? (usage * 100) / quota : null;
  const storage: Verdict =
    d.persistence_granted === false ||
    (usagePct !== null && usagePct >= values.offline_queue_warn_pct)
      ? {
          on: true,
          detail: {
            persistence_granted: d.persistence_granted,
            usage_pct: usagePct === null ? null : Math.round(usagePct),
            threshold_pct: values.offline_queue_warn_pct,
          },
        }
      : { on: false };

  const notReady: Verdict =
    online &&
    session.inSession &&
    (d.scanner_readiness === 'not_detected' ||
      d.scanner_readiness === 'not_ready' ||
      d.scanner_readiness === 'degraded')
      ? {
          on: true,
          detail: {
            readiness: d.scanner_readiness,
            since: iso(d.readiness_changed_at),
            scanner_mode: d.scanner_mode ?? d.mode,
          },
        }
      : { on: false };

  return {
    station_offline: offline,
    silence,
    unsent,
    station_storage: storage,
    scanner_not_ready: notReady,
  };
}

/** Apply the verdicts for one (locked) station. Returns the number of items raised and cleared. */
export async function applyConditions(
  tx: Tx,
  d: DeviceRow,
  ctx: WatchContext,
): Promise<{ raised: number; cleared: number }> {
  const verdicts = evaluateConditions(d, ctx);
  let raised = 0;
  let cleared = 0;
  for (const [kind, v] of Object.entries(verdicts) as Array<[StationConditionKind, Verdict]>) {
    if (v === 'keep') continue;
    if (v.on) {
      if (
        await raiseStationCondition(tx, {
          centerId: d.center_id,
          deviceId: d.device_id,
          kind,
          detail: v.detail,
        })
      ) {
        raised++;
      }
    } else if (
      await clearStationCondition(tx, { centerId: d.center_id, deviceId: d.device_id, kind })
    ) {
      cleared++;
    }
  }
  return { raised, cleared };
}

/**
 * Missed heartbeat (FR-079, NFR-017): mark the station not connected once, log it and tell the staff
 * screens. The next heartbeat records the recovery.
 */
async function markStale(tx: Tx, d: DeviceRow, ctx: WatchContext): Promise<boolean> {
  const { rowCount } = await tx.query(
    `UPDATE device SET stale_since = $2
      WHERE device_id = $1 AND stale_since IS NULL AND status = 'active'`,
    [d.device_id, ctx.now],
  );
  if (!rowCount) return false;
  await tx.query(
    `INSERT INTO station_status_log (device_id, center_id, event, readiness, queue_depth, detail)
     VALUES ($1, $2, 'stale', $3, $4, $5)`,
    [
      d.device_id,
      d.center_id,
      d.scanner_readiness,
      d.queue_depth,
      JSON.stringify({ last_seen_at: iso(d.last_seen_at) }),
    ],
  );
  await publishLive(tx, d.center_id, 'station.status', {
    device_id: d.device_id,
    change: 'not_connected',
    connection: 'not_connected',
    last_seen_at: iso(d.last_seen_at),
  });
  await writeAudit(tx, {
    ...SYSTEM_AUDIT_ACTOR,
    action: 'device.connection_lost',
    objectType: 'device',
    objectId: d.device_id,
    centerId: d.center_id,
    after: { last_seen_at: iso(d.last_seen_at), threshold_s: ctx.values.station_stale_after_s },
  });
  return true;
}

export interface WatchResult {
  centers: number;
  stations: number;
  raised: number;
  cleared: number;
  stale: number;
}

/** Evaluate every active station of one center (one transaction, stations locked in id order). */
export async function watchCenter(
  db: Db,
  settings: SettingsService,
  centerId: string,
  now: Date,
): Promise<Omit<WatchResult, 'centers'>> {
  return withTransaction(db, scopeFor([centerId], 'system:station-watch'), async (tx) => {
    const ctx = await watchContext(tx, settings, centerId, now);
    const { rows: locked } = await tx.query<{ device_id: string }>(
      `SELECT device_id FROM device WHERE center_id = $1 AND status = 'active'
        ORDER BY device_id FOR UPDATE`,
      [centerId],
    );
    const result = { stations: locked.length, raised: 0, cleared: 0, stale: 0 };
    if (locked.length === 0) return result;
    const { rows } = await tx.query<DeviceRow>(
      `${DEVICE_SELECT} WHERE d.center_id = $1 AND d.status = 'active' ORDER BY d.device_id`,
      [centerId],
    );
    for (const d of rows) {
      const online =
        d.last_seen_at !== null &&
        now.getTime() - d.last_seen_at.getTime() <= ctx.values.station_stale_after_s * 1000;
      if (d.last_seen_at && !online && d.stale_since === null && (await markStale(tx, d, ctx))) {
        result.stale++;
      }
      const r = await applyConditions(tx, d, ctx);
      result.raised += r.raised;
      result.cleared += r.cleared;
    }
    return result;
  });
}

/** The `devices.station_watch` job: every active center. */
export async function runStationWatch(
  db: Db,
  settings: SettingsService,
  log: FastifyBaseLogger,
  now: Date = new Date(),
): Promise<WatchResult> {
  const centers = await withTransaction(
    db,
    SYSTEM_SCOPE,
    async (tx) =>
      (
        await tx.query<{ center_id: string }>(
          `SELECT DISTINCT d.center_id FROM device d JOIN center c ON c.center_id = d.center_id
            WHERE d.status = 'active' AND c.status = 'active' ORDER BY d.center_id`,
        )
      ).rows.map((r) => r.center_id),
    { readOnly: true },
  );
  const total: WatchResult = {
    centers: centers.length,
    stations: 0,
    raised: 0,
    cleared: 0,
    stale: 0,
  };
  for (const centerId of centers) {
    try {
      const r = await watchCenter(db, settings, centerId, now);
      total.stations += r.stations;
      total.raised += r.raised;
      total.cleared += r.cleared;
      total.stale += r.stale;
    } catch (err) {
      log.error({ err: { message: (err as Error).message }, centerId }, 'station watch failed');
    }
  }
  return total;
}
