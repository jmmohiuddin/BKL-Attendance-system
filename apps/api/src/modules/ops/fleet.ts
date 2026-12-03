import { stationVersionStatus, type FleetResponse, type FleetStation } from '@bkl/contracts';
import type { Tx } from '../../core/db/tx.ts';

/**
 * Fleet view (WP-C16, FR-083 support, WP-I4 fleet version control): every station in scope with its
 * last heartbeat, connection, app version, offline queue depth, persistence and scanner state. Reads
 * the device table only (the devices module owns writes); no personal data.
 */

interface FleetRow {
  device_id: string;
  center_id: string;
  center_code: string;
  label: string;
  status: FleetStation['status'];
  last_seen_at: Date | null;
  app_version: string | null;
  queue_depth: number | null;
  oldest_queued_at: Date | null;
  persistence_granted: boolean | null;
  scanner_mode: string | null;
  scanner_readiness: string | null;
  last_scan_at: Date | null;
  last_clock_offset_s: number | null;
}

export async function fleetView(
  tx: Tx,
  scope: { all: boolean; centerIds: string[] },
  staleAfterS: number,
  includeRevoked: boolean,
  now: Date = new Date(),
  minSupportedVersion: string | null = null,
): Promise<FleetResponse> {
  const { rows } = await tx.query<FleetRow>(
    `SELECT d.device_id, d.center_id, c.center_code, d.label, d.status, d.last_seen_at, d.app_version,
            d.queue_depth, d.oldest_queued_at, d.persistence_granted, d.scanner_mode, d.scanner_readiness,
            d.last_scan_at, d.last_clock_offset_s
       FROM device d JOIN center c ON c.center_id = d.center_id
      WHERE ($1::boolean OR d.center_id = ANY($2::uuid[]))
        AND ($3::boolean OR d.status <> 'revoked')
      ORDER BY c.center_code, d.label, d.device_id`,
    [scope.all, scope.centerIds, includeRevoked],
  );
  const items: FleetStation[] = rows.map((r) => {
    const age =
      r.last_seen_at === null
        ? null
        : Math.max(0, Math.floor((now.getTime() - r.last_seen_at.getTime()) / 1000));
    const connection: FleetStation['connection'] =
      age === null ? 'never_seen' : age <= staleAfterS ? 'online' : 'not_connected';
    return {
      device_id: r.device_id,
      center_id: r.center_id,
      center_code: r.center_code,
      label: r.label,
      status: r.status,
      connection,
      last_heartbeat_at: r.last_seen_at ? r.last_seen_at.toISOString() : null,
      heartbeat_age_s: age,
      app_version: r.app_version,
      queue_depth: r.queue_depth,
      oldest_queued_at: r.oldest_queued_at ? r.oldest_queued_at.toISOString() : null,
      persistence_granted: r.persistence_granted,
      scanner_mode: r.scanner_mode,
      scanner_readiness: r.scanner_readiness,
      last_scan_at: r.last_scan_at ? r.last_scan_at.toISOString() : null,
      clock_offset_s: r.last_clock_offset_s,
      ...(minSupportedVersion === null
        ? {}
        : { version_status: stationVersionStatus(r.app_version, minSupportedVersion) }),
    };
  });
  const live = items.filter((i) => i.status === 'active');
  const versions = new Map<string | null, number>();
  for (const i of live) versions.set(i.app_version, (versions.get(i.app_version) ?? 0) + 1);
  return {
    generated_at: now.toISOString(),
    stale_after_s: staleAfterS,
    ...(minSupportedVersion === null ? {} : { min_supported_version: minSupportedVersion }),
    summary: {
      stations: live.length,
      online: live.filter((i) => i.connection === 'online').length,
      not_connected: live.filter((i) => i.connection === 'not_connected').length,
      never_seen: live.filter((i) => i.connection === 'never_seen').length,
      queued_scans: live.reduce((n, i) => n + (i.queue_depth ?? 0), 0),
      ...(minSupportedVersion === null
        ? {}
        : { outdated: live.filter((i) => i.version_status === 'outdated').length }),
      versions: [...versions.entries()]
        .map(([app_version, stations]) => ({ app_version, stations }))
        .sort((a, b) => (a.app_version ?? '').localeCompare(b.app_version ?? '')),
    },
    items,
  };
}
