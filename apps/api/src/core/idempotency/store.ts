import { createHash } from 'node:crypto';
import type { FastifyRequest } from 'fastify';
import { canonicalJson } from '../audit/canonical.ts';
import type { Tx } from '../db/tx.ts';
import { AppError } from '../errors/problem.ts';

/**
 * Idempotency store (API-004, DOC-015 §15, VR-08, IMP-010).
 *  - missing key                         -> 400 idempotency-key-required
 *  - same key, same payload, completed   -> stored result replayed (no second record)
 *  - same key, different payload         -> 422 idempotency-key-mismatch
 *  - same key still being processed      -> 409 request-in-progress
 * Keys are scoped by principal and expire after `idempotency_ttl_h` (24-72 h, provisional).
 *
 * Usage inside ONE transaction (one scan = one transaction):
 *   const claim = await claimIdempotencyKey(tx, {...});
 *   if (claim.kind === 'replay') return claim.result;
 *   ... do the work ...
 *   await completeIdempotencyKey(tx, claim, 200, result);
 */

export interface IdempotencyIdentity {
  principalType: 'device' | 'user';
  principal: string;
  key: string;
}

export type IdempotencyClaim =
  | { kind: 'new'; identity: IdempotencyIdentity; fingerprint: Buffer }
  | { kind: 'replay'; identity: IdempotencyIdentity; status: number; result: unknown };

const KEY_RE = /^[A-Za-z0-9._:-]{1,128}$/;

export function requestFingerprint(payload: unknown): Buffer {
  return createHash('sha256').update(canonicalJson(payload)).digest();
}

/** Read and validate the Idempotency-Key header (400 when missing or malformed). */
export function idempotencyKeyFromRequest(request: FastifyRequest): string {
  const raw = request.headers['idempotency-key'];
  const key = Array.isArray(raw) ? raw[0] : raw;
  if (!key) throw new AppError('idempotency-key-required');
  const trimmed = key.trim().replace(/^"|"$/g, '');
  if (!KEY_RE.test(trimmed)) {
    throw new AppError('idempotency-key-required', { detail: 'Idempotency-Key is malformed' });
  }
  return trimmed;
}

function lockKey(id: IdempotencyIdentity): string {
  return `idem:${id.principalType}:${id.principal}:${id.key}`;
}

export async function claimIdempotencyKey(
  tx: Tx,
  opts: IdempotencyIdentity & { payload: unknown; ttlHours: number },
): Promise<IdempotencyClaim> {
  const identity: IdempotencyIdentity = {
    principalType: opts.principalType,
    principal: opts.principal,
    key: opts.key,
  };
  const fingerprint = requestFingerprint(opts.payload);
  // A concurrent request with the same key holds this lock until it commits: report 409 instead of waiting.
  const locked = await tx.query<{ ok: boolean }>(
    'SELECT pg_try_advisory_xact_lock(hashtextextended($1, 0)) AS ok',
    [lockKey(identity)],
  );
  if (!locked.rows[0]?.ok)
    throw new AppError('request-in-progress', { headers: { 'retry-after': '1' } });

  const existing = await tx.query<{
    fingerprint: Buffer;
    state: 'in_progress' | 'completed';
    response_status: number | null;
    result: unknown;
    expired: boolean;
  }>(
    `SELECT fingerprint, state, response_status, result, expires_at <= now() AS expired
       FROM idempotency_key
      WHERE principal_type = $1 AND principal = $2 AND key = $3`,
    [identity.principalType, identity.principal, identity.key],
  );
  const row = existing.rows[0];
  if (row && !row.expired) {
    if (!row.fingerprint.equals(fingerprint)) throw new AppError('idempotency-key-mismatch');
    if (row.state === 'completed') {
      return { kind: 'replay', identity, status: row.response_status ?? 200, result: row.result };
    }
    throw new AppError('request-in-progress', { headers: { 'retry-after': '1' } });
  }
  if (row?.expired) {
    await tx.query(
      'DELETE FROM idempotency_key WHERE principal_type = $1 AND principal = $2 AND key = $3',
      [identity.principalType, identity.principal, identity.key],
    );
  }
  await tx.query(
    `INSERT INTO idempotency_key (principal_type, principal, key, fingerprint, state, expires_at)
     VALUES ($1, $2, $3, $4, 'in_progress', now() + make_interval(hours => $5))`,
    [identity.principalType, identity.principal, identity.key, fingerprint, opts.ttlHours],
  );
  return { kind: 'new', identity, fingerprint };
}

export async function completeIdempotencyKey(
  tx: Tx,
  claim: Extract<IdempotencyClaim, { kind: 'new' }>,
  status: number,
  result: unknown,
): Promise<void> {
  await tx.query(
    `UPDATE idempotency_key
        SET state = 'completed', response_status = $4, result = $5, completed_at = now()
      WHERE principal_type = $1 AND principal = $2 AND key = $3`,
    [
      claim.identity.principalType,
      claim.identity.principal,
      claim.identity.key,
      status,
      JSON.stringify(result),
    ],
  );
}

/** Housekeeping: delete expired keys (job core.idempotency_expiry). */
export async function purgeExpiredIdempotencyKeys(tx: Tx, limit = 10_000): Promise<number> {
  const r = await tx.query(
    `DELETE FROM idempotency_key WHERE ctid IN (
       SELECT ctid FROM idempotency_key WHERE expires_at <= now() LIMIT $1)`,
    [limit],
  );
  return r.rowCount ?? 0;
}
