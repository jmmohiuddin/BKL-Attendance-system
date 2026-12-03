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
import { forbidden, unauthenticated } from '../../core/errors/problem.ts';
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

/** A station event older than this is still logged but no longer raised as an attention item. */
const EVENT_ATTENTION_MAX_AGE_MS = 24 * 3600_000;

const iso = (d: Date | null | undefined): string | null => (d ? d.toISOString() : null);

function laterOf(a: Date | null, b: string | null | undefined): Date | null {
  if (!b) return a;
  const d = new Date(b);
  return !a || d > a ? d : a;
}

async function recordStationEvents(
  tx: Tx,
  request: FastifyRequest,
  device: DeviceRow,
  events: readonly StationEvent[],
  now: Date,
): Promise<void> {
  const actor = requestActor(request);
  for (const e of events) {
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
        JSON.stringify({ type: e.type, occurred_at: e.at, ...(e.detail ? { detail: e.detail } : {}) }),
        now,
        e.type,
        e.at,
      ],
    );
    const kind = EVENT_ATTENTION[e.type];
    if (!rowCount || !kind) continue;
    const at = new Date(e.at);
    if (now.getTime() - at.getTime() > EVENT_ATTENTION_MAX_AGE_MS) continue;
    await recordStationEvent(tx, {
      centerId: device.center_id,
      deviceId: device.device_id,
      kind,
      subjectId: stationEventSubjectId(device.device_id, e.type, e.at),
      raisedAt: at > now ? now : at,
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

  const clockOffsetS = Math.round((new Date(body.device_time).getTime() - now.getTime()) / 1000);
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
      body.queue_depth > 0 ? (body.oldest_queued_at ?? null) : null,
      body.persistence_granted,
      storage ? Math.round(storage.usage) : null,
      storage ? Math.round(storage.quota) : null,
      body.scanner_mode,
      body.readiness,
      readinessChanged,
      laterOf(before.last_scan_at, body.last_scan_at),
      laterOf(before.reported_verified_at, body.verified_at),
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
        oldest_queued_at: body.oldest_queued_at ?? null,
        storage_usage: storage?.usage ?? null,
        storage_quota: storage?.quota ?? null,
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
        JSON.stringify({ stale_since: iso(before.stale_since), last_seen_at: iso(before.last_seen_at) }),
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
    await recordStationEvents(tx, request, before, body.station_events, now);
  }

  const ctx = await watchContext(tx, deps.settings, before.center_id, now);
  const after = (
    await tx.query<DeviceRow>(`${DEVICE_SELECT} WHERE d.device_id = $1`, [deviceId])
  ).rows[0]!;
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
