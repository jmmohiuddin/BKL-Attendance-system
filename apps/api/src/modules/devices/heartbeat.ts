import type { FastifyRequest } from 'fastify';
import {
  STATION_SETTING_KEYS,
  type HeartbeatBody,
  type HeartbeatResponse,
  type StationEvent,
} from '@bkl/contracts';
import type { DevicePrincipal } from '../../core/auth/types.ts';
import { requestActor } from '../../core/audit/context.ts';
import { writeAudit } from '../../core/audit/writer.ts';
import type { Tx } from '../../core/db/tx.ts';
import { badRequest, forbidden, unauthenticated } from '../../core/errors/problem.ts';
import { publishLive } from '../../core/live/feed.ts';
import {
  recordStationEvent,
  stationEventSubjectId,
  type StationEventKind,
} from '../live/attention-store.ts';
import { ensureRoster, type RosterDeps } from './roster.ts';
import { DEVICE_SELECT, type DeviceRow } from './status.ts';
import { applyConditions, watchContext } from './watch.ts';

/**
 * POST /devices/{id}/heartbeat (INTEGRATION_CONTRACTS §5, FR-079, FR-083, FR-100, BR-ATT-031,
 * NFR-017, NFR-091). Records the station's telemetry, logs it (station_status_log), reports clock
 * offset and the configuration / roster versions, raises or clears the station conditions of the
 * needs-attention queue, and turns station-reported events into attention items.
 *
 * Every heartbeat is logged in station_status_log; audit events are written for transitions only
 * (connection restored, readiness changed, attention raised / cleared), so the audit chain is not
 * flooded with one row per station every 30 s.
 */

/** Station event types that become needs-attention items (FR-011, FR-035, NFR-013). */
const EVENT_ATTENTION: Partial<Record<StationEvent['type'], StationEventKind>> = {
  assistance_required: 'assistance',
  not_saved: 'not_saved',
  storage_failed: 'storage_failed',
};

/** Keys of a station event's detail that are kept (counts, reasons and instants). */
const STATION_EVENT_DETAIL_KEYS = 16;

/** A station event older than this is still logged but no longer raised as an attention item. */
const EVENT_ATTENTION_MAX_AGE_MS = 24 * 3600_000;

const iso = (d: Date | null | undefined): string | null => (d ? d.toISOString() : null);

/** Largest value of a PostgreSQL integer column (queue_depth, last_clock_offset_s). */
const INT4_MAX = 2_147_483_647;
/** A stored station instant later than this past the server clock is treated as corrupt. */
const FUTURE_TOLERANCE_MS = 60_000;

/**
 * Station clock (BR-ATT-031): instants the station reports (last scan, test-card verification,
 * oldest queued scan, station events) are read on the station's clock. They are moved onto the
 * server clock with the offset measured by this very heartbeat and never placed after the moment
 * the heartbeat arrived. Otherwise a station whose clock runs ahead would store "future" instants
 * that suppress the silence prompt and the Verified state until the clock catches up, and a clock
 * that runs behind would raise the unsent alert too early.
 */
export function toServerClock(
  reported: string | null | undefined,
  offsetMs: number,
  now: Date,
): Date | null {
  if (!reported) return null;
  const t = Date.parse(reported) - offsetMs;
  if (!Number.isFinite(t)) return null;
  return new Date(Math.min(t, now.getTime()));
}

/** The later of a stored and a reported instant; a stored instant in the future is dropped. */
function laterOf(stored: Date | null, reported: Date | null, now: Date): Date | null {
  const s = stored && stored.getTime() <= now.getTime() + FUTURE_TOLERANCE_MS ? stored : null;
  if (!reported) return s;
  return !s || reported > s ? reported : s;
}

/** Clamp a byte count into the exactly representable range (bigint column, JSON number). */
const bytes = (n: number): number => Math.min(Math.round(n), Number.MAX_SAFE_INTEGER);

async function recordStationEvents(
  tx: Tx,
  request: FastifyRequest,
  device: DeviceRow,
  events: readonly StationEvent[],
  offsetMs: number,
  now: Date,
): Promise<void> {
  const actor = requestActor(request);
  for (const raw of events) {
    // The contract bounds each value but not the number of keys; keep what a person can read.
    const e: StationEvent = raw.detail
      ? {
          ...raw,
          detail: Object.fromEntries(
            Object.entries(raw.detail).slice(0, STATION_EVENT_DETAIL_KEYS),
          ),
        }
      : raw;
    const { rowCount } = await tx.query(
      `INSERT INTO station_status_log (device_id, center_id, event, detail, at)
       SELECT $1, $2, 'station_event', $3::jsonb, $4
        WHERE NOT EXISTS (
          SELECT 1 FROM station_status_log
           WHERE device_id = $1 AND event = 'station_event' AND at >= $4::timestamptz - interval '7 days'
             AND detail ->> 'type' = $5 AND detail ->> 'occurred_at' = $6)`,
      [
        device.device_id,
        device.center_id,
        JSON.stringify({
          type: e.type,
          occurred_at: e.at,
          ...(e.detail ? { detail: e.detail } : {}),
        }),
        now,
        e.type,
        e.at,
      ],
    );
    const kind = EVENT_ATTENTION[e.type];
    if (!rowCount || !kind) continue;
    const at = toServerClock(e.at, offsetMs, now)!;
    if (now.getTime() - at.getTime() > EVENT_ATTENTION_MAX_AGE_MS) continue;
    await recordStationEvent(tx, {
      centerId: device.center_id,
      deviceId: device.device_id,
      kind,
      subjectId: stationEventSubjectId(device.device_id, e.type, e.at),
      raisedAt: at,
      detail: { event_type: e.type, occurred_at: e.at, ...(e.detail ?? {}) },
      actor,
    });
  }
}

export async function recordHeartbeat(
  tx: Tx,
  deps: RosterDeps,
  request: FastifyRequest,
  principal: DevicePrincipal,
  deviceId: string,
  body: HeartbeatBody,
  now: Date = new Date(),
): Promise<HeartbeatResponse> {
  if (deviceId !== principal.deviceId) {
    throw forbidden('A station can only report for itself', 'device_mismatch');
  }
  const { rows } = await tx.query<DeviceRow>(
    `${DEVICE_SELECT} WHERE d.device_id = $1 FOR UPDATE OF d`,
    [deviceId],
  );
  const before = rows[0];
  // Revoked between authentication and this transaction: the credential no longer works.
  if (!before || before.status !== 'active') throw unauthenticated('device_revoked');

  if (body.queue_depth > INT4_MAX) {
    throw badRequest('queue_depth is out of range', [
      { path: 'body.queue_depth', message: `At most ${INT4_MAX}` },
    ]);
  }
  const offsetMs = Date.parse(body.device_time) - now.getTime();
  // A wildly wrong station clock is still answered (the station needs server_time to correct it);
  // the stored offset saturates at the column range instead of failing the heartbeat.
  const clockOffsetS = Math.max(-INT4_MAX, Math.min(INT4_MAX, Math.round(offsetMs / 1000)));
  const oldestQueuedAt =
    body.queue_depth > 0 ? toServerClock(body.oldest_queued_at, offsetMs, now) : null;
  const readinessChanged =
    before.scanner_readiness !== body.readiness || before.scanner_mode !== body.scanner_mode;
  const recovered = before.stale_since !== null;
  const firstContact = before.last_seen_at === null;
  const queueChanged = before.queue_depth !== body.queue_depth;
  const storage = body.storage_estimate ?? null;

  await tx.query(
    `UPDATE device
        SET last_seen_at = $2, last_clock_offset_s = $3, app_version = $4, queue_depth = $5,
            oldest_queued_at = $6, persistence_granted = $7, storage_usage_bytes = $8,
            storage_quota_bytes = $9, scanner_mode = $10, scanner_readiness = $11,
            readiness_changed_at = CASE WHEN $12::boolean THEN $2 ELSE readiness_changed_at END,
            last_scan_at = $13, reported_verified_at = $14, stale_since = NULL
      WHERE device_id = $1`,
    [
      deviceId,
      now,
      clockOffsetS,
      body.app_version,
      body.queue_depth,
      oldestQueuedAt,
      body.persistence_granted,
      storage ? bytes(storage.usage) : null,
      storage ? bytes(storage.quota) : null,
      body.scanner_mode,
      body.readiness,
      // FR-081: after a reconnection (or a readiness change) the test card must be scanned again.
      readinessChanged || recovered,
      laterOf(before.last_scan_at, toServerClock(body.last_scan_at, offsetMs, now), now),
      laterOf(before.reported_verified_at, toServerClock(body.verified_at, offsetMs, now), now),
    ],
  );

  await tx.query(
    `INSERT INTO station_status_log
            (device_id, center_id, event, readiness, queue_depth, persistence_granted, clock_offset_s,
             app_version, detail, at)
     VALUES ($1, $2, 'heartbeat', $3, $4, $5, $6, $7, $8, $9)`,
    [
      deviceId,
      before.center_id,
      body.readiness,
      body.queue_depth,
      body.persistence_granted,
      clockOffsetS,
      body.app_version,
      JSON.stringify({
        scanner_mode: body.scanner_mode,
        oldest_queued_at: iso(oldestQueuedAt),
        storage_usage: storage ? bytes(storage.usage) : null,
        storage_quota: storage ? bytes(storage.quota) : null,
      }),
      now,
    ],
  );

  const actor = requestActor(request);
  if (recovered) {
    await tx.query(
      `INSERT INTO station_status_log (device_id, center_id, event, readiness, queue_depth, detail, at)
       VALUES ($1, $2, 'recovered', $3, $4, $5, $6)`,
      [
        deviceId,
        before.center_id,
        body.readiness,
        body.queue_depth,
        JSON.stringify({
          stale_since: iso(before.stale_since),
          last_seen_at: iso(before.last_seen_at),
        }),
        now,
      ],
    );
    await writeAudit(tx, {
      ...actor,
      action: 'device.connection_restored',
      objectType: 'device',
      objectId: deviceId,
      centerId: before.center_id,
      before: { stale_since: iso(before.stale_since) },
      after: { last_seen_at: now.toISOString(), queue_depth: body.queue_depth },
    });
  }
  if (readinessChanged) {
    await tx.query(
      `INSERT INTO station_status_log (device_id, center_id, event, readiness, detail, at)
       VALUES ($1, $2, 'readiness_changed', $3, $4, $5)`,
      [
        deviceId,
        before.center_id,
        body.readiness,
        JSON.stringify({
          from: before.scanner_readiness,
          to: body.readiness,
          scanner_mode: body.scanner_mode,
        }),
        now,
      ],
    );
    await writeAudit(tx, {
      ...actor,
      action: 'device.readiness_changed',
      objectType: 'device',
      objectId: deviceId,
      centerId: before.center_id,
      before: { readiness: before.scanner_readiness, scanner_mode: before.scanner_mode },
      after: { readiness: body.readiness, scanner_mode: body.scanner_mode },
    });
  }
  if (recovered || firstContact || readinessChanged || queueChanged) {
    await publishLive(tx, before.center_id, 'station.status', {
      device_id: deviceId,
      change: recovered || firstContact ? 'connected' : readinessChanged ? 'readiness' : 'queue',
      connection: 'online',
      readiness: body.readiness,
      scanner_mode: body.scanner_mode,
      queue_depth: body.queue_depth,
      last_seen_at: now.toISOString(),
    });
  }

  if (body.station_events && body.station_events.length > 0) {
    await recordStationEvents(tx, request, before, body.station_events, offsetMs, now);
  }

  const ctx = await watchContext(tx, deps.settings, before.center_id, now);
  const after = (await tx.query<DeviceRow>(`${DEVICE_SELECT} WHERE d.device_id = $1`, [deviceId]))
    .rows[0]!;
  await applyConditions(tx, after, ctx);

  const resolved = await deps.settings.resolve(tx, before.center_id);
  const roster = await ensureRoster(tx, deps, before.center_id, now);
  const settings: Record<string, unknown> = {};
  for (const k of STATION_SETTING_KEYS) settings[k] = resolved.values[k];
  return {
    server_time: now.toISOString(),
    clock_offset_s: clockOffsetS,
    config_version: resolved.configVersion,
    roster_version: roster.version,
    settings,
  };
}
