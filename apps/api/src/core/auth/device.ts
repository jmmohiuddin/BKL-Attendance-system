import type { FastifyRequest } from 'fastify';
import type { Db } from '../db/pool.ts';
import { SYSTEM_SCOPE, withTransaction } from '../db/tx.ts';
import { sha256 } from '../crypto/index.ts';
import { unauthenticated } from '../errors/problem.ts';
import type { DevicePrincipal } from './types.ts';

/**
 * Station authentication (IMP-007, API-006, FR-078): `Authorization: Bearer <device credential>`.
 * The credential is 32 random bytes (base64url) shown once at enrolment; only SHA-256 is stored.
 * Revoked or pending devices are rejected with 401 (re-enrol).
 */

const BEARER_RE = /^Bearer\s+([A-Za-z0-9_-]{20,200})$/;

export function bearerToken(request: FastifyRequest): string | null {
  const h = request.headers.authorization;
  if (!h) return null;
  const m = BEARER_RE.exec(h.trim());
  return m ? m[1]! : null;
}

export async function authenticateDevice(
  request: FastifyRequest,
  token: string,
  db: Db,
): Promise<DevicePrincipal> {
  const hash = sha256(token);
  // Authentication lookup by credential hash needs the system scope (device rows are center-scoped by RLS).
  const row = await withTransaction(
    db,
    SYSTEM_SCOPE,
    async (tx) =>
      (
        await tx.query<{
          device_id: string;
          center_id: string;
          label: string;
          mode: DevicePrincipal['mode'];
          status: string;
          center_status: string;
        }>(
          `SELECT d.device_id, d.center_id, d.label, d.mode, d.status, c.status AS center_status
             FROM device d JOIN center c ON c.center_id = d.center_id
            WHERE d.credential_hash = $1`,
          [hash],
        )
      ).rows[0],
    { readOnly: true },
  );
  if (!row) throw unauthenticated('device_unknown');
  if (row.status !== 'active')
    throw unauthenticated(row.status === 'revoked' ? 'device_revoked' : 'device_not_enrolled');
  if (row.center_status !== 'active') throw unauthenticated('center_inactive');
  return {
    kind: 'device',
    deviceId: row.device_id,
    centerId: row.center_id,
    label: row.label,
    mode: row.mode,
    ip: request.ip,
  };
}

/** Read-only re-check that a station credential is still usable (long-lived connections). */
export async function deviceStillActive(db: Db, deviceId: string): Promise<boolean> {
  return withTransaction(
    db,
    SYSTEM_SCOPE,
    async (tx) =>
      (
        await tx.query(
          `SELECT 1 FROM device d JOIN center c ON c.center_id = d.center_id
            WHERE d.device_id = $1 AND d.status = 'active' AND c.status = 'active'`,
          [deviceId],
        )
      ).rowCount === 1,
    { readOnly: true },
  );
}
