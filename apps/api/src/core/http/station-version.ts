import type { FastifyInstance, FastifyRequest } from 'fastify';
import {
  STATION_OUTDATED_CODE,
  STATION_VERSION_HEADER,
  isSemver,
  stationVersionStatus,
} from '@bkl/contracts';
import type { Db } from '../db/pool.ts';
import { SYSTEM_SCOPE, withTransaction } from '../db/tx.ts';
import { AppError, badRequest } from '../errors/problem.ts';
import type { SettingsService } from '../settings/service.ts';

/**
 * Station / API version-compatibility gate (NFR-094, OPS-015, OPS-004; TC-NFR-040 version-skew test).
 *
 * Runs after authentication (preValidation, so a request body in an older, incompatible format is
 * refused before it is parsed against the current schema). For a station principal calling a
 * state-changing route other than the heartbeat:
 *   - the station's version is the `X-BKL-Station-Version` header (every current build sends it), or,
 *     for builds that predate the header, the `app_version` the station last reported (heartbeat or
 *     enrolment);
 *   - a version older than the global setting `station_min_version` is refused with 426
 *     `station-outdated` (code `station_outdated`, header `X-BKL-Min-Station-Version`). Nothing is
 *     written; the station keeps the scans queued, updates and sends them again with the same event
 *     ids (no data loss, BR-ATT-017).
 * The heartbeat is never gated, so an outdated station stays visible on the fleet view and learns the
 * minimum version from the heartbeat settings. Reads (roster) are not gated. Staff requests are not
 * affected. An unknown version (never reported, or not a semantic version) is not blocked: it cannot
 * be proven older, and the header is mandatory for every build that knows the gate.
 */

export const MIN_STATION_VERSION_RESPONSE_HEADER = 'x-bkl-min-station-version';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/** Station routes that stay open to an outdated station (route URL patterns as registered). */
export const STATION_VERSION_EXEMPT_ROUTES: ReadonlySet<string> = new Set([
  '/api/v1/devices/:id/heartbeat',
]);

function headerVersion(request: FastifyRequest): string | null {
  const raw = request.headers[STATION_VERSION_HEADER.toLowerCase()];
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (value === undefined) return null;
  const v = value.trim();
  if (!isSemver(v)) {
    throw badRequest(
      `${STATION_VERSION_HEADER} must be a semantic version`,
      [
        {
          path: `headers.${STATION_VERSION_HEADER.toLowerCase()}`,
          message: 'Not a semantic version',
        },
      ],
      'station_version_invalid',
    );
  }
  return v;
}

async function reportedVersion(db: Db, deviceId: string): Promise<string | null> {
  return withTransaction(
    db,
    SYSTEM_SCOPE,
    async (tx) =>
      (
        await tx.query<{ app_version: string | null }>(
          'SELECT app_version FROM device WHERE device_id = $1',
          [deviceId],
        )
      ).rows[0]?.app_version ?? null,
    { readOnly: true },
  );
}

export function registerStationVersionGate(
  app: FastifyInstance,
  deps: { db: Db; settings: SettingsService },
): void {
  app.addHook('preValidation', async (request) => {
    const principal = request.principal;
    if (principal?.kind !== 'device') return;
    if (SAFE_METHODS.has(request.method)) return;
    if (STATION_VERSION_EXEMPT_ROUTES.has(request.routeOptions.url ?? '')) return;

    const version = headerVersion(request) ?? (await reportedVersion(deps.db, principal.deviceId));
    const min = await deps.settings.globalValue('station_min_version');
    if (stationVersionStatus(version, min) !== 'outdated') return;

    request.log.warn(
      { device_id: principal.deviceId, center_id: principal.centerId, app_version: version, min },
      'station below the minimum supported version refused',
    );
    throw new AppError('station-outdated', {
      code: STATION_OUTDATED_CODE,
      detail: `Station version ${version ?? 'unknown'} is older than the minimum supported version ${min}. Update the station; queued scans are kept.`,
      headers: { [MIN_STATION_VERSION_RESPONSE_HEADER]: min },
    });
  });
}
