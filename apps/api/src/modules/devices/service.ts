import type { FastifyRequest } from 'fastify';
import {
  PAIRING_CODE_DIGITS,
  PAIRING_CODE_TTL_MIN,
  type CenterStationsResponse,
  type Device,
  type DeviceEnrolmentBody,
  type DevicePairingCodeResponse,
  type DeviceReplacementBody,
  type DeviceReplacementResponse,
  type DeviceRevocationBody,
  type DevicesListQuery,
  type DeviceUpdateBody,
  type StationEnrolmentRedeemBody,
  type StationEnrolmentRedeemResponse,
  type StationStatusLogItem,
} from '@bkl/contracts';
import type { UserPrincipal } from '../../core/auth/types.ts';
import { requestActor } from '../../core/audit/context.ts';
import { writeAudit } from '../../core/audit/writer.ts';
import { randomDigits, randomToken, sha256 } from '../../core/crypto/index.ts';
import type { Tx } from '../../core/db/tx.ts';
import {
  AppError,
  assertVersion,
  badRequest,
  conflict,
  notFound,
} from '../../core/errors/problem.ts';
import { decodeCursor, page } from '../../core/http/pagination.ts';
import { publishLive } from '../../core/live/feed.ts';
import { scopedCenters } from '../../core/rbac/authorize.ts';
import type { SettingsService } from '../../core/settings/service.ts';
import { clearAllStationConditions } from '../live/attention-store.ts';
import {
  DEVICE_SELECT,
  statusContext,
  toDeviceDto,
  type DeviceRow,
  type StatusContext,
} from './status.ts';

/**
 * Station administration (WP-C8; FR-078, FR-083, IMP-007, API-006, SEC-014):
 *  - enrolment by staff: a pending station and a one-time 12-digit pairing code, shown once, stored
 *    as SHA-256 only, valid for PAIRING_CODE_TTL_MIN;
 *  - redeeming the code on the station PC: a 32-byte device credential, shown once, stored as SHA-256
 *    only (core/auth/device.ts authenticates it);
 *  - rename / change mode, revoke (retire, lost, stolen, ...), replace, and a new pairing code
 *    (expired code or credential rotation; the old credential stops working once the new code is
 *    redeemed).
 * Every change writes an audit_event and a live `station.status` event in the same transaction.
 */

export const PAIRING_REDEEM_FAILED = 'pairing_code_invalid';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface DeviceDeps {
  settings: SettingsService;
}

/** Group a 12-digit code for reading aloud / typing: 1234-5678-9012. */
export function formatPairingCode(digits: string): string {
  return digits.replace(/(\d{4})(?=\d)/g, '$1-');
}

/** Hyphens and spaces are ignored; anything else that is not 12 digits cannot match. */
export function normalisePairingCode(raw: string): string | null {
  const digits = raw.replace(/[\s-]/g, '');
  return new RegExp(`^\\d{${PAIRING_CODE_DIGITS}}$`).test(digits) ? digits : null;
}

interface PairingCode {
  code: string;
  hash: Buffer;
  expiresAt: Date;
}

function newPairingCode(now: Date): PairingCode {
  const digits = randomDigits(PAIRING_CODE_DIGITS);
  return {
    code: formatPairingCode(digits),
    hash: sha256(digits),
    expiresAt: new Date(now.getTime() + PAIRING_CODE_TTL_MIN * 60_000),
  };
}

function isUniqueViolation(err: unknown, constraint: string): boolean {
  const e = err as { code?: string; constraint?: string };
  return e.code === '23505' && e.constraint === constraint;
}

/**
 * Run `write` with a fresh pairing code; a (1 in 10^12) clash with an outstanding code is retried
 * with a new code inside a savepoint so the surrounding transaction stays usable.
 */
async function withNewPairingCode<T>(
  tx: Tx,
  now: Date,
  write: (code: PairingCode) => Promise<T>,
): Promise<{ code: PairingCode; result: T }> {
  for (let attempt = 0; ; attempt++) {
    const code = newPairingCode(now);
    await tx.query('SAVEPOINT pairing_code');
    try {
      const result = await write(code);
      await tx.query('RELEASE SAVEPOINT pairing_code');
      return { code, result };
    } catch (err) {
      await tx.query('ROLLBACK TO SAVEPOINT pairing_code');
      if (attempt < 4 && isUniqueViolation(err, 'device_pairing_code_hash_key')) continue;
      throw err;
    }
  }
}

/** Audit summary of a device (no secrets: neither the credential nor the pairing code). */
function summary(d: Pick<DeviceRow, 'label' | 'mode' | 'status'>): Record<string, unknown> {
  return { label: d.label, mode: d.mode, status: d.status };
}

async function loadRow(tx: Tx, deviceId: string, lock = false): Promise<DeviceRow | undefined> {
  const { rows } = await tx.query<DeviceRow>(
    `${DEVICE_SELECT} WHERE d.device_id = $1${lock ? ' FOR UPDATE OF d' : ''}`,
    [deviceId],
  );
  return rows[0];
}

/** Center of a device visible to the caller (RLS), or 404. */
export async function deviceCenter(tx: Tx, deviceId: string): Promise<string> {
  const { rows } = await tx.query<{ center_id: string }>(
    'SELECT center_id FROM device WHERE device_id = $1',
    [deviceId],
  );
  if (!rows[0]) throw notFound();
  return rows[0].center_id;
}

async function dto(
  tx: Tx,
  deps: DeviceDeps,
  row: DeviceRow,
  now: Date,
  ctx?: StatusContext,
): Promise<Device> {
  return toDeviceDto(row, ctx ?? (await statusContext(tx, deps.settings, row.center_id, now)));
}

async function assertCenterActive(tx: Tx, centerId: string): Promise<void> {
  const { rows } = await tx.query<{ status: string }>(
    'SELECT status FROM center WHERE center_id = $1',
    [centerId],
  );
  if (!rows[0]) throw notFound();
  if (rows[0].status !== 'active') {
    throw conflict('Stations can only be enrolled for an active center', 'center_inactive');
  }
}

function labelInUse(): AppError {
  return new AppError('conflict', {
    detail: 'Another station of this center already has this name',
    code: 'label_in_use',
    errors: [{ path: 'body.label', message: 'Name already used in this center' }],
  });
}

async function assertLabelFree(
  tx: Tx,
  centerId: string,
  label: string,
  exceptDeviceId: string | null,
): Promise<void> {
  // Name checks of one center are serialised (until commit) so two enrolments or renames sent at
  // the same moment cannot both pass the check and leave two stations with one name.
  await tx.query(`SELECT pg_advisory_xact_lock(hashtext('bkl:device-label:' || $1::text))`, [
    centerId,
  ]);
  const { rows } = await tx.query(
    `SELECT 1 FROM device
      WHERE center_id = $1 AND lower(label) = lower($2) AND status <> 'revoked'
        AND ($3::uuid IS NULL OR device_id <> $3)
      LIMIT 1`,
    [centerId, label, exceptDeviceId],
  );
  if (rows[0]) throw labelInUse();
}

async function insertPendingDevice(
  tx: Tx,
  user: UserPrincipal,
  centerId: string,
  label: string,
  mode: Device['mode'],
  now: Date,
): Promise<{ deviceId: string; code: PairingCode }> {
  const { code, result } = await withNewPairingCode(tx, now, async (c) => {
    const { rows } = await tx.query<{ device_id: string }>(
      `INSERT INTO device (center_id, label, mode, status, enrolled_by, pairing_code_hash,
                           pairing_expires_at, pairing_issued_by, pairing_issued_at)
       VALUES ($1, $2, $3, 'pending', $4, $5, $6, $4, $7)
       RETURNING device_id`,
      [centerId, label, mode, user.userId, c.hash, c.expiresAt, now],
    );
    return rows[0]!.device_id;
  });
  return { deviceId: result, code };
}

/** POST /devices/enrolment (FR-078). */
export async function enrolDevice(
  tx: Tx,
  deps: DeviceDeps,
  request: FastifyRequest,
  user: UserPrincipal,
  body: DeviceEnrolmentBody,
  now: Date = new Date(),
): Promise<DevicePairingCodeResponse> {
  await assertCenterActive(tx, body.center_id);
  await assertLabelFree(tx, body.center_id, body.label, null);
  const { deviceId, code } = await insertPendingDevice(
    tx,
    user,
    body.center_id,
    body.label,
    body.mode,
    now,
  );
  await writeAudit(tx, {
    ...requestActor(request),
    action: 'device.enrolment_started',
    objectType: 'device',
    objectId: deviceId,
    centerId: body.center_id,
    after: {
      label: body.label,
      mode: body.mode,
      status: 'pending',
      pairing_expires_at: code.expiresAt.toISOString(),
    },
  });
  await publishLive(tx, body.center_id, 'station.status', {
    device_id: deviceId,
    change: 'pending',
  });
  const row = (await loadRow(tx, deviceId))!;
  return {
    device: await dto(tx, deps, row, now),
    pairing_code: code.code,
    pairing_expires_at: code.expiresAt.toISOString(),
  };
}

/** Why a pairing code was refused (audit only; the caller always gets the same 401). */
export type PairingFailure = 'malformed' | 'unknown' | 'expired' | 'revoked' | 'center_inactive';

/**
 * A refused pairing attempt is recorded in the audit log (security monitoring: guessing pairing
 * codes, a stolen code used after revocation) without the code itself. It is written in the same
 * transaction, which commits; the route answers 401 afterwards.
 */
async function auditPairingFailure(
  tx: Tx,
  request: FastifyRequest,
  reason: PairingFailure,
  device: { device_id: string; center_id: string } | null,
): Promise<{ failed: PairingFailure }> {
  await writeAudit(tx, {
    actorType: 'system',
    actorId: null,
    ipOrDevice: request.ip,
    requestId: String(request.id),
    action: 'device.pairing_failed',
    objectType: 'device',
    objectId: device?.device_id ?? null,
    objectRef: device ? null : 'unknown',
    centerId: device?.center_id ?? null,
    after: { reason },
  });
  return { failed: reason };
}

/**
 * POST /devices/enrolment/redeem (station, unauthenticated, rate limited). Runs in the system scope
 * because the caller has no identity yet; the pairing-code hash is the only lookup key. Unknown,
 * malformed, expired and revoked codes are audited and all answer the same 401 (the route throws
 * PAIRING_REDEEM_FAILED for `{ failed }`) so codes cannot be probed.
 */
export async function redeemPairingCode(
  tx: Tx,
  request: FastifyRequest,
  body: StationEnrolmentRedeemBody,
  now: Date = new Date(),
): Promise<StationEnrolmentRedeemResponse | { failed: PairingFailure }> {
  const digits = normalisePairingCode(body.pairing_code);
  if (!digits) return auditPairingFailure(tx, request, 'malformed', null);
  const { rows } = await tx.query<{
    device_id: string;
    center_id: string;
    label: string;
    mode: Device['mode'];
    status: Device['status'];
    pairing_expires_at: Date;
    center_status: string;
    registered_at: Date | null;
  }>(
    `SELECT d.device_id, d.center_id, d.label, d.mode, d.status, d.pairing_expires_at,
            d.registered_at, c.status AS center_status
       FROM device d JOIN center c ON c.center_id = d.center_id
      WHERE d.pairing_code_hash = $1
      FOR UPDATE OF d`,
    [sha256(digits)],
  );
  const d = rows[0];
  if (!d) return auditPairingFailure(tx, request, 'unknown', null);
  if (d.status === 'revoked') return auditPairingFailure(tx, request, 'revoked', d);
  if (d.center_status !== 'active') return auditPairingFailure(tx, request, 'center_inactive', d);
  if (d.pairing_expires_at <= now) return auditPairingFailure(tx, request, 'expired', d);
  const rotation = d.status === 'active';
  const credential = randomToken(32);
  await tx.query(
    `UPDATE device
        SET credential_hash = $2, pairing_code_hash = NULL, pairing_expires_at = NULL,
            status = 'active', registered_at = coalesce(registered_at, $3), app_version = $4,
            stale_since = NULL
      WHERE device_id = $1`,
    [d.device_id, sha256(credential), now, body.app_version],
  );
  await tx.query(
    `INSERT INTO station_status_log (device_id, center_id, event, app_version, detail, at)
     VALUES ($1, $2, 'enrolled', $3, $4, $5)`,
    [
      d.device_id,
      d.center_id,
      body.app_version,
      JSON.stringify({
        rotation,
        ...(body.user_agent ? { user_agent: body.user_agent.slice(0, 200) } : {}),
      }),
      now,
    ],
  );
  await writeAudit(tx, {
    actorType: 'device',
    actorId: d.device_id,
    ipOrDevice: request.ip,
    requestId: String(request.id),
    action: rotation ? 'device.credential_rotated' : 'device.enrolled',
    objectType: 'device',
    objectId: d.device_id,
    centerId: d.center_id,
    before: { status: d.status },
    after: { status: 'active', app_version: body.app_version },
  });
  await publishLive(tx, d.center_id, 'station.status', {
    device_id: d.device_id,
    change: rotation ? 'credential_rotated' : 'enrolled',
  });
  return {
    device_id: d.device_id,
    center_id: d.center_id,
    label: d.label,
    credential,
    mode: d.mode,
  };
}

/** GET /devices (fleet view, FR-083). */
export async function listDevices(
  tx: Tx,
  deps: DeviceDeps,
  user: UserPrincipal,
  query: DevicesListQuery,
  now: Date = new Date(),
): Promise<{ items: Device[]; next_cursor: string | null }> {
  const scope = scopedCenters(user, 'devices.read', query.center_id);
  const cursor = decodeCursor(query.cursor);
  if (cursor && !UUID_RE.test(cursor.id)) {
    throw badRequest('Invalid cursor', [{ path: 'query.cursor', message: 'Invalid cursor' }]);
  }
  const { rows } = await tx.query<DeviceRow>(
    `${DEVICE_SELECT}
      WHERE ($1::boolean OR d.center_id = ANY($2::uuid[]))
        AND ($3::text IS NULL OR d.status = $3)
        AND ($4::uuid IS NULL OR d.device_id > $4::uuid)
      ORDER BY d.device_id
      LIMIT $5`,
    [scope.all, scope.centerIds, query.status ?? null, cursor ? cursor.id : null, query.limit + 1],
  );
  const contexts = new Map<string, StatusContext>();
  const items: Array<{ dto: Device; row: DeviceRow }> = [];
  for (const row of rows) {
    let ctx = contexts.get(row.center_id);
    if (!ctx) {
      ctx = await statusContext(tx, deps.settings, row.center_id, now);
      contexts.set(row.center_id, ctx);
    }
    items.push({ dto: toDeviceDto(row, ctx), row });
  }
  // Device ids are time-ordered (UUID v7), so the id alone is a stable enrolment-order cursor.
  const p = page(items, query.limit, (x) => ({ k: x.row.device_id, id: x.row.device_id }));
  return { items: p.items.map((x) => x.dto), next_cursor: p.next_cursor };
}

export async function getDevice(
  tx: Tx,
  deps: DeviceDeps,
  deviceId: string,
  now: Date = new Date(),
): Promise<Device> {
  const row = await loadRow(tx, deviceId);
  if (!row) throw notFound();
  return dto(tx, deps, row, now);
}

async function lockForChange(tx: Tx, deviceId: string, version: number | undefined) {
  const row = await loadRow(tx, deviceId, true);
  if (!row) throw notFound();
  if (row.status === 'revoked') {
    throw conflict('This station was revoked; enrol a new one', 'device_revoked');
  }
  assertVersion(version, row.version);
  return row;
}

/** PATCH /devices/{id} (FR-083): rename or change the scanner mode. */
export async function updateDevice(
  tx: Tx,
  deps: DeviceDeps,
  request: FastifyRequest,
  deviceId: string,
  body: DeviceUpdateBody,
  version: number | undefined,
  now: Date = new Date(),
): Promise<Device> {
  const row = await lockForChange(tx, deviceId, version);
  const label = body.label ?? row.label;
  const mode = body.mode ?? row.mode;
  if (label === row.label && mode === row.mode) return dto(tx, deps, row, now);
  if (label.toLowerCase() !== row.label.toLowerCase()) {
    await assertLabelFree(tx, row.center_id, label, deviceId);
  }
  await tx.query('UPDATE device SET label = $2, mode = $3 WHERE device_id = $1', [
    deviceId,
    label,
    mode,
  ]);
  await writeAudit(tx, {
    ...requestActor(request),
    action: 'device.updated',
    objectType: 'device',
    objectId: deviceId,
    centerId: row.center_id,
    before: { label: row.label, mode: row.mode },
    after: { label, mode },
  });
  await publishLive(tx, row.center_id, 'station.status', {
    device_id: deviceId,
    change: 'updated',
  });
  return dto(tx, deps, (await loadRow(tx, deviceId))!, now);
}

async function revokeRow(
  tx: Tx,
  request: FastifyRequest,
  user: UserPrincipal,
  row: DeviceRow,
  reason: DeviceRevocationBody['reason'],
  note: string | undefined,
  replacedBy: string | null,
  now: Date,
): Promise<void> {
  await tx.query(
    `UPDATE device
        SET status = 'revoked', revoked_at = $2, revoked_by = $3, revoke_reason = $4,
            pairing_code_hash = NULL, pairing_expires_at = NULL, replaced_by = $5, stale_since = NULL
      WHERE device_id = $1`,
    [row.device_id, now, user.userId, reason, replacedBy],
  );
  await tx.query(
    `INSERT INTO station_status_log (device_id, center_id, event, queue_depth, detail, at)
     VALUES ($1, $2, 'revoked', $3, $4, $5)`,
    [
      row.device_id,
      row.center_id,
      row.queue_depth,
      JSON.stringify({ reason, replaced_by: replacedBy }),
      now,
    ],
  );
  const actor = requestActor(request);
  await clearAllStationConditions(tx, row.center_id, row.device_id, actor);
  await writeAudit(tx, {
    ...actor,
    action: 'device.revoked',
    objectType: 'device',
    objectId: row.device_id,
    centerId: row.center_id,
    before: summary(row),
    after: {
      status: 'revoked',
      revoke_reason: reason,
      replaced_by: replacedBy,
      // Scans still queued on the station at revocation (FR-100: they can no longer be sent).
      queue_depth: row.queue_depth,
    },
    reason: note ?? null,
  });
  await publishLive(tx, row.center_id, 'station.status', {
    device_id: row.device_id,
    change: 'revoked',
  });
}

/** POST /devices/{id}/revocation: the credential is refused from the next request (401). */
export async function revokeDevice(
  tx: Tx,
  deps: DeviceDeps,
  request: FastifyRequest,
  user: UserPrincipal,
  deviceId: string,
  body: DeviceRevocationBody,
  version: number | undefined,
  now: Date = new Date(),
): Promise<Device> {
  const row = await lockForChange(tx, deviceId, version);
  await revokeRow(tx, request, user, row, body.reason, body.note, null, now);
  return dto(tx, deps, (await loadRow(tx, deviceId))!, now);
}

/** POST /devices/{id}/replacement: revoke this station and enrol its replacement. */
export async function replaceDevice(
  tx: Tx,
  deps: DeviceDeps,
  request: FastifyRequest,
  user: UserPrincipal,
  deviceId: string,
  body: DeviceReplacementBody,
  version: number | undefined,
  now: Date = new Date(),
): Promise<DeviceReplacementResponse> {
  const row = await lockForChange(tx, deviceId, version);
  await assertCenterActive(tx, row.center_id);
  const label = body.label ?? row.label;
  const mode = body.mode ?? row.mode;
  // The old station is revoked first so the replacement may take over its name.
  await revokeRow(tx, request, user, row, 'replaced', body.note, null, now);
  if (label.toLowerCase() !== row.label.toLowerCase()) {
    await assertLabelFree(tx, row.center_id, label, null);
  }
  const { deviceId: newId, code } = await insertPendingDevice(
    tx,
    user,
    row.center_id,
    label,
    mode,
    now,
  );
  await tx.query('UPDATE device SET replaced_by = $2 WHERE device_id = $1', [deviceId, newId]);
  await writeAudit(tx, {
    ...requestActor(request),
    action: 'device.enrolment_started',
    objectType: 'device',
    objectId: newId,
    centerId: row.center_id,
    after: {
      label,
      mode,
      status: 'pending',
      replaces: deviceId,
      pairing_expires_at: code.expiresAt.toISOString(),
    },
    reason: body.note ?? null,
  });
  await publishLive(tx, row.center_id, 'station.status', { device_id: newId, change: 'pending' });
  const ctx = await statusContext(tx, deps.settings, row.center_id, now);
  return {
    revoked: toDeviceDto((await loadRow(tx, deviceId))!, ctx),
    replacement: toDeviceDto((await loadRow(tx, newId))!, ctx),
    pairing_code: code.code,
    pairing_expires_at: code.expiresAt.toISOString(),
  };
}

/** POST /devices/{id}/pairing-code: a new one-time code (expired code, re-pairing, rotation). */
export async function issuePairingCode(
  tx: Tx,
  deps: DeviceDeps,
  request: FastifyRequest,
  user: UserPrincipal,
  deviceId: string,
  version: number | undefined,
  now: Date = new Date(),
): Promise<DevicePairingCodeResponse> {
  const row = await lockForChange(tx, deviceId, version);
  await assertCenterActive(tx, row.center_id);
  const { code } = await withNewPairingCode(tx, now, async (c) => {
    await tx.query(
      `UPDATE device
          SET pairing_code_hash = $2, pairing_expires_at = $3, pairing_issued_by = $4,
              pairing_issued_at = $5
        WHERE device_id = $1`,
      [deviceId, c.hash, c.expiresAt, user.userId, now],
    );
  });
  await writeAudit(tx, {
    ...requestActor(request),
    action: 'device.pairing_code_issued',
    objectType: 'device',
    objectId: deviceId,
    centerId: row.center_id,
    before: { status: row.status, pairing_pending: row.pairing_code_hash !== null },
    after: {
      status: row.status,
      purpose: row.status === 'active' ? 'credential_rotation' : 'enrolment',
      pairing_expires_at: code.expiresAt.toISOString(),
    },
  });
  await publishLive(tx, row.center_id, 'station.status', {
    device_id: deviceId,
    change: 'pairing_code_issued',
  });
  return {
    device: await dto(tx, deps, (await loadRow(tx, deviceId))!, now),
    pairing_code: code.code,
    pairing_expires_at: code.expiresAt.toISOString(),
  };
}

/** GET /devices/{id}/status-log (diagnostics, newest first). */
export async function stationStatusLog(
  tx: Tx,
  deviceId: string,
  query: { event?: StationStatusLogItem['event']; limit: number; cursor?: string },
): Promise<{ items: StationStatusLogItem[]; next_cursor: string | null }> {
  const cursor = decodeCursor(query.cursor);
  if (cursor && !/^\d{1,18}$/.test(cursor.id)) {
    throw badRequest('Invalid cursor', [{ path: 'query.cursor', message: 'Invalid cursor' }]);
  }
  const { rows } = await tx.query<{
    id: string;
    device_id: string;
    event: StationStatusLogItem['event'];
    readiness: string | null;
    queue_depth: number | null;
    persistence_granted: boolean | null;
    clock_offset_s: number | null;
    app_version: string | null;
    detail: Record<string, unknown> | null;
    at: Date;
  }>(
    `SELECT id, device_id, event, readiness, queue_depth, persistence_granted, clock_offset_s,
            app_version, detail, at
       FROM station_status_log
      WHERE device_id = $1 AND ($2::text IS NULL OR event = $2)
        AND ($3::bigint IS NULL OR id < $3)
      ORDER BY id DESC
      LIMIT $4`,
    [deviceId, query.event ?? null, cursor ? Number(cursor.id) : null, query.limit + 1],
  );
  const p = page(rows, query.limit, (r) => ({ k: r.at.toISOString(), id: String(r.id) }));
  return {
    items: p.items.map((r) => ({
      id: Number(r.id),
      device_id: r.device_id,
      event: r.event,
      readiness: r.readiness,
      queue_depth: r.queue_depth,
      persistence_granted: r.persistence_granted,
      clock_offset_s: r.clock_offset_s,
      app_version: r.app_version,
      detail: r.detail,
      at: r.at.toISOString(),
    })),
    next_cursor: p.next_cursor,
  };
}

/** Stations of a center for the status strip (W21) and the unsent total (FR-100). */
export async function centerStations(
  tx: Tx,
  deps: DeviceDeps,
  centerId: string,
  now: Date = new Date(),
): Promise<CenterStationsResponse> {
  const center = await tx.query('SELECT 1 FROM center WHERE center_id = $1', [centerId]);
  if (center.rowCount !== 1) throw notFound();
  const { rows } = await tx.query<DeviceRow>(
    `${DEVICE_SELECT} WHERE d.center_id = $1 AND d.status <> 'revoked'
      ORDER BY d.label, d.device_id`,
    [centerId],
  );
  const ctx = await statusContext(tx, deps.settings, centerId, now);
  return {
    center_id: centerId,
    server_time: now.toISOString(),
    items: rows.map((r) => toDeviceDto(r, ctx)),
    unsent_count: rows
      .filter((r) => r.status === 'active')
      .reduce((n, r) => n + (r.queue_depth ?? 0), 0),
  };
}
