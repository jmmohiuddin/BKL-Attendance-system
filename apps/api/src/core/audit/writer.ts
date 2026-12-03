import { createHash, randomUUID } from 'node:crypto';
import type { ActorType } from '@bkl/contracts';
import type { Tx } from '../db/tx.ts';
import { canonicalJson, toJsonValue } from './canonical.ts';
import { emitSecurityEvent, isSecurityEvent, roleFromSummary } from './security-events.ts';

/**
 * Append-only, hash-chained audit log (FR-102, FR-103, DATA-009, SEC-029).
 *
 * writeAudit() must be called inside the same transaction as the change it records (DOC-015 §17).
 *
 * Chains (migration 0160, finding F-3): in 'per_center' chain mode every center has its own hash chain
 * and rows without a center extend the global chain, which also holds every row written before 0160.
 * An installation upgraded with audit rows stays in 'global' mode (one chain, version-1 rows, exactly
 * the previous behaviour, so an older release can run beside this one) until an operator runs
 * `audit-chains enable` (apps/api/src/cli/audit-chains.ts). An append reserves the next
 * position of ITS chain with bkl_audit_chain_reserve(center), which locks only that chain's head row
 * until COMMIT, so appends of different centers (e.g. scans) no longer wait for each other. The insert
 * trigger (bkl_audit_chain_append) re-checks position, prev_hash and global order and advances the
 * head, so a row inserted without this writer breaks its chain visibly.
 *
 *  - seq       global, unique, increasing inside every chain (viewer order, cursors, digests, anchors,
 *              retention prefix); it may have gaps (a rolled-back append consumes a number).
 *  - chain_seq gapless position inside the chain (NULL on rows written in 'global' mode, whose
 *              position in the global chain is their seq).
 *  - hash      SHA-256(prev_hash || canonical_json(row)); the canonical row of a chained row includes
 *              chain_seq (version 2), older rows keep the version-1 form. Genesis prev_hash of every
 *              chain = 32 zero bytes.
 *
 * Summaries must contain IDs and minimal data only - never secrets or full codes (SEC-030).
 */

export const GENESIS_HASH = Buffer.alloc(32);
/** Chain key of the global chain (rows without a center and every row written before 0160). */
export const GLOBAL_CHAIN_KEY = '00000000-0000-0000-0000-000000000000';

export interface AuditEntry {
  actorType: ActorType;
  actorId: string | null;
  action: string;
  objectType: string;
  objectId?: string | null;
  objectRef?: string | null;
  centerId?: string | null;
  before?: unknown;
  after?: unknown;
  reason?: string | null;
  ipOrDevice?: string | null;
  requestId?: string | null;
  occurredAt?: Date;
}

export interface AuditRecordFields {
  audit_id: string;
  seq: number;
  /** Position inside the row's chain; null only for rows written before migration 0160. */
  chain_seq?: number | null;
  actor_type: ActorType;
  actor_id: string | null;
  action: string;
  object_type: string;
  object_id: string | null;
  object_ref: string | null;
  center_id: string | null;
  before_summary: unknown;
  after_summary: unknown;
  reason: string | null;
  occurred_at: Date;
  ip_or_device: string | null;
  request_id: string | null;
}

function canonicalFields(f: AuditRecordFields): Record<string, unknown> {
  return {
    action: f.action,
    actor_id: f.actor_id,
    actor_type: f.actor_type,
    after_summary: toJsonValue(f.after_summary),
    audit_id: f.audit_id,
    before_summary: toJsonValue(f.before_summary),
    center_id: f.center_id,
    ip_or_device: f.ip_or_device,
    object_id: f.object_id,
    object_ref: f.object_ref,
    occurred_at: f.occurred_at.toISOString(),
    reason: f.reason,
    request_id: f.request_id,
    seq: Number(f.seq),
  };
}

/**
 * Row hash. A row with `chain_seq` (written since 0160) hashes the version-2 canonical form, which adds
 * chain_seq; a row without it hashes exactly the version-1 form it was written with.
 */
export function auditHash(prevHash: Buffer, f: AuditRecordFields): Buffer {
  const fields = canonicalFields(f);
  if (f.chain_seq !== null && f.chain_seq !== undefined) fields.chain_seq = Number(f.chain_seq);
  return createHash('sha256').update(prevHash).update(canonicalJson(fields), 'utf8').digest();
}

/** Chain key of a row: its center for rows written since 0160, else the global chain. */
export function chainKeyOf(r: { center_id: string | null; chain_seq?: number | null }): string {
  return r.chain_seq !== null && r.chain_seq !== undefined && r.center_id !== null
    ? r.center_id
    : GLOBAL_CHAIN_KEY;
}

function uuidV7(now: number): string {
  const b = Buffer.alloc(16);
  b.writeUIntBE(now, 0, 6);
  const rnd = Buffer.from(randomUUID().replace(/-/g, ''), 'hex');
  rnd.copy(b, 6, 6, 16);
  b[6] = (b[6]! & 0x0f) | 0x70;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const h = b.toString('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export interface ChainReservation {
  seq: number;
  /** Null while the installation is still in 'global' chain mode (version-1 row, position = seq). */
  chainSeq: number | null;
  prevHash: Buffer;
}

/**
 * Reserve the next position of a chain (`centerId` null = global chain). Locks that chain's head row
 * until the transaction ends; appends to other chains are not blocked.
 */
export async function reserveChainPosition(
  tx: Tx,
  centerId: string | null,
): Promise<ChainReservation> {
  const { rows } = await tx.query<{ seq: string; chain_seq: string | null; prev_hash: Buffer }>(
    'SELECT seq, chain_seq, prev_hash FROM bkl_audit_chain_reserve($1::uuid)',
    [centerId],
  );
  const r = rows[0];
  if (!r) throw new Error('audit chain reservation failed');
  return {
    seq: Number(r.seq),
    chainSeq: r.chain_seq === null ? null : Number(r.chain_seq),
    prevHash: r.prev_hash,
  };
}

/**
 * Bulk form for writers that append `count` rows to ONE chain in one transaction (synthetic history):
 * the global seq and chain position of each row, in append order, and the prev_hash of the first.
 * The rows must then be inserted in that order (the trigger checks every link).
 */
export async function reserveChainPositions(
  tx: Tx,
  centerId: string | null,
  count: number,
): Promise<{ seqs: number[]; chainSeqs: Array<number | null>; prevHash: Buffer }> {
  const { rows } = await tx.query<{
    seq: string;
    chain_seq: string | null;
    prev_hash: Buffer | null;
  }>('SELECT seq, chain_seq, prev_hash FROM bkl_audit_chain_reserve($1::uuid, $2::int)', [
    centerId,
    count,
  ]);
  const first = rows[0];
  if (!first?.prev_hash || rows.length !== count) throw new Error('audit chain reservation failed');
  return {
    seqs: rows.map((r) => Number(r.seq)),
    chainSeqs: rows.map((r) => (r.chain_seq === null ? null : Number(r.chain_seq))),
    prevHash: first.prev_hash,
  };
}

export async function writeAudit(
  tx: Tx,
  entry: AuditEntry,
): Promise<{ auditId: string; seq: number }> {
  const centerId = entry.centerId ?? null;
  const reserved = await reserveChainPosition(tx, centerId);
  // Millisecond precision so the stored timestamptz round-trips exactly for verification. Taken after
  // the reservation, so occurred_at follows the chain order.
  const occurredAt = new Date(Math.floor((entry.occurredAt ?? new Date()).getTime()));
  const fields: AuditRecordFields = {
    audit_id: uuidV7(occurredAt.getTime()),
    seq: reserved.seq,
    chain_seq: reserved.chainSeq,
    actor_type: entry.actorType,
    actor_id: entry.actorId,
    action: entry.action,
    object_type: entry.objectType,
    object_id: entry.objectId ?? null,
    object_ref: entry.objectRef ?? null,
    center_id: centerId,
    before_summary: toJsonValue(entry.before),
    after_summary: toJsonValue(entry.after),
    reason: entry.reason ?? null,
    occurred_at: occurredAt,
    ip_or_device: entry.ipOrDevice ? entry.ipOrDevice.slice(0, 64) : null,
    request_id: entry.requestId ? entry.requestId.slice(0, 64) : null,
  };
  const hash = auditHash(reserved.prevHash, fields);
  await tx.query(
    `INSERT INTO audit_event (audit_id, seq, chain_seq, actor_type, actor_id, action, object_type,
                              object_id, object_ref, center_id, before_summary, after_summary, reason,
                              occurred_at, ip_or_device, request_id, prev_hash, hash)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)`,
    [
      fields.audit_id,
      fields.seq,
      fields.chain_seq,
      fields.actor_type,
      fields.actor_id,
      fields.action,
      fields.object_type,
      fields.object_id,
      fields.object_ref,
      fields.center_id,
      fields.before_summary === null ? null : JSON.stringify(fields.before_summary),
      fields.after_summary === null ? null : JSON.stringify(fields.after_summary),
      fields.reason,
      fields.occurred_at,
      fields.ip_or_device,
      fields.request_id,
      reserved.prevHash,
      hash,
    ],
  );
  if (isSecurityEvent(fields.action)) {
    // Copy to the security event log once the change is durable (SEC-028): ids only.
    tx.onCommit(() =>
      emitSecurityEvent({
        action: fields.action,
        actorType: fields.actor_type,
        actorId: fields.actor_id,
        objectType: fields.object_type,
        objectId: fields.object_id,
        centerId: fields.center_id,
        requestId: fields.request_id,
        role: roleFromSummary(fields.after_summary) ?? roleFromSummary(fields.before_summary),
      }),
    );
  }
  return { auditId: fields.audit_id, seq: fields.seq };
}

export { verifyAuditChain, type ChainState, type ChainVerification } from './chain.ts';
