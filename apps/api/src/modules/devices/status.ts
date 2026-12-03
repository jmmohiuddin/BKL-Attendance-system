import type {
  Device,
  DeviceMode,
  DeviceStatus,
  ScannerReadiness,
  ScannerStatus,
  StationConnection,
} from '@bkl/contracts';
import type { Tx } from '../../core/db/tx.ts';
import type { SettingsService } from '../../core/settings/service.ts';
import { localDate } from '../../core/time/index.ts';

/**
 * Device rows and the honest station status computed from them (FR-079..FR-083, BR-ATT-020,
 * DOC-016 §9, DATA-017). Status is computed at read time from the heartbeat facts, the server's own
 * scan ledger and the test-card log, so it is never older than the data behind it.
 */

export interface DeviceRow {
  device_id: string;
  center_id: string;
  device_type: 'scanning_station';
  label: string;
  mode: DeviceMode;
  status: DeviceStatus;
  registered_at: Date | null;
  enrolled_by: string | null;
  revoked_at: Date | null;
  revoke_reason: string | null;
  pairing_code_hash: Buffer | null;
  pairing_expires_at: Date | null;
  replaced_by: string | null;
  last_seen_at: Date | null;
  last_clock_offset_s: number | null;
  app_version: string | null;
  queue_depth: number | null;
  oldest_queued_at: Date | null;
  persistence_granted: boolean | null;
  storage_usage_bytes: string | null;
  storage_quota_bytes: string | null;
  scanner_mode: DeviceMode | null;
  scanner_readiness: ScannerReadiness | null;
  readiness_changed_at: Date | null;
  last_scan_at: Date | null;
  reported_verified_at: Date | null;
  stale_since: Date | null;
  created_at: Date;
  updated_at: Date;
  version: number;
  /** Latest test-card scan of this station logged by the server (capture time). */
  self_test_at: Date | null;
  /** Latest scan of this station in the server ledger (capture time). */
  server_last_scan_at: Date | null;
}

/** Device columns plus the two evidence look-ups (latest self-test, latest ledger scan). */
export const DEVICE_SELECT = `
  SELECT d.device_id, d.center_id, d.device_type, d.label, d.mode, d.status, d.registered_at,
         d.enrolled_by, d.revoked_at, d.revoke_reason, d.pairing_code_hash, d.pairing_expires_at,
         d.replaced_by, d.last_seen_at, d.last_clock_offset_s, d.app_version, d.queue_depth,
         d.oldest_queued_at, d.persistence_granted, d.storage_usage_bytes, d.storage_quota_bytes,
         d.scanner_mode, d.scanner_readiness, d.readiness_changed_at, d.last_scan_at,
         d.reported_verified_at, d.stale_since, d.created_at, d.updated_at, d.version,
         st.self_test_at, rs.server_last_scan_at
    FROM device d
    LEFT JOIN LATERAL (
      SELECT coalesce((l.detail ->> 'occurred_at')::timestamptz, l.at) AS self_test_at
        FROM station_status_log l
       WHERE l.device_id = d.device_id AND l.event = 'self_test'
       ORDER BY l.at DESC
       LIMIT 1
    ) st ON true
    LEFT JOIN LATERAL (
      SELECT r.occurred_at AS server_last_scan_at
        FROM raw_scan_event r
       WHERE r.device_id = d.device_id
       ORDER BY r.occurred_at DESC
       LIMIT 1
    ) rs ON true`;

export interface StatusContext {
  now: Date;
  /** station_stale_after_s (NFR-017). */
  staleAfterS: number;
  /** test_card_valid_min (FR-081). */
  testCardValidMin: number;
  timeZone: string;
}

const maxDate = (...ds: Array<Date | null | undefined>): Date | null => {
  let best: Date | null = null;
  for (const d of ds) if (d && (!best || d > best)) best = d;
  return best;
};

export function connectionOf(lastSeenAt: Date | null, ctx: StatusContext): StationConnection {
  if (!lastSeenAt) return 'never_seen';
  return ctx.now.getTime() - lastSeenAt.getTime() <= ctx.staleAfterS * 1000
    ? 'online'
    : 'not_connected';
}

export function testCardVerifiedAt(row: DeviceRow): Date | null {
  return maxDate(row.self_test_at, row.reported_verified_at);
}

export function lastScanAt(row: DeviceRow): Date | null {
  return maxDate(row.last_scan_at, row.server_last_scan_at);
}

/**
 * DOC-016 §9 readiness ladder. Keyboard mode NEVER reports 'connected' (Track 25 C6, FR-080): ready
 * input is 'receiving' (shown with the last scan time). 'verified' needs a test-card scan inside the
 * configured window, on the same attendance day, with no readiness change since (FR-081: scan the
 * test card again after any reconnection).
 */
export function scannerStatusOf(row: DeviceRow, ctx: StatusContext): ScannerStatus {
  if (row.status !== 'active') return 'unknown';
  if (connectionOf(row.last_seen_at, ctx) !== 'online') return 'unknown';
  const readiness = row.scanner_readiness;
  const mode = row.scanner_mode ?? row.mode;
  if (!readiness || readiness === 'unknown') return 'unknown';
  if (readiness === 'degraded') return 'degraded';
  if (readiness === 'not_detected' || readiness === 'not_ready') {
    if (mode === 'web_serial') return 'disconnected';
    return readiness;
  }
  const verifiedAt = testCardVerifiedAt(row);
  if (
    verifiedAt &&
    ctx.now.getTime() - verifiedAt.getTime() <= ctx.testCardValidMin * 60_000 &&
    verifiedAt.getTime() <= ctx.now.getTime() + 60_000 &&
    localDate(verifiedAt, ctx.timeZone) === localDate(ctx.now, ctx.timeZone) &&
    (!row.readiness_changed_at || row.readiness_changed_at <= verifiedAt)
  ) {
    return 'verified';
  }
  return mode === 'web_serial' ? 'connected' : 'receiving';
}

const iso = (d: Date | null): string | null => (d ? d.toISOString() : null);
const num = (v: string | null): number | null => (v === null ? null : Number(v));

export function toDeviceDto(row: DeviceRow, ctx: StatusContext): Device {
  const pairingPending =
    row.pairing_code_hash !== null &&
    row.pairing_expires_at !== null &&
    row.pairing_expires_at > ctx.now;
  return {
    device_id: row.device_id,
    center_id: row.center_id,
    device_type: row.device_type,
    label: row.label,
    mode: row.mode,
    status: row.status,
    registered_at: iso(row.registered_at),
    enrolled_by: row.enrolled_by,
    revoked_at: iso(row.revoked_at),
    revoke_reason: row.revoke_reason,
    pairing_pending: pairingPending,
    pairing_expires_at: pairingPending ? iso(row.pairing_expires_at) : null,
    replaced_by: row.replaced_by,
    last_seen_at: iso(row.last_seen_at),
    last_clock_offset_s: row.last_clock_offset_s,
    app_version: row.app_version,
    queue_depth: row.queue_depth,
    oldest_queued_at: iso(row.oldest_queued_at),
    persistence_granted: row.persistence_granted,
    storage_usage_bytes: num(row.storage_usage_bytes),
    storage_quota_bytes: num(row.storage_quota_bytes),
    scanner_mode: row.scanner_mode,
    scanner_readiness: row.scanner_readiness,
    last_scan_at: iso(lastScanAt(row)),
    connection: row.status === 'active' ? connectionOf(row.last_seen_at, ctx) : 'never_seen',
    scanner_status: scannerStatusOf(row, ctx),
    test_card_verified_at: iso(testCardVerifiedAt(row)),
    created_at: row.created_at.toISOString(),
    updated_at: row.updated_at.toISOString(),
    version: row.version,
  };
}

/** Status context of a center (settings resolved inside `tx`). */
export async function statusContext(
  tx: Tx,
  settings: SettingsService,
  centerId: string,
  now: Date,
): Promise<StatusContext> {
  const resolved = await settings.resolve(tx, centerId);
  const { rows } = await tx.query<{ time_zone: string }>(
    'SELECT time_zone FROM center WHERE center_id = $1',
    [centerId],
  );
  return {
    now,
    staleAfterS: resolved.values.station_stale_after_s,
    testCardValidMin: resolved.values.test_card_valid_min,
    timeZone: rows[0]?.time_zone ?? 'Asia/Dhaka',
  };
}
