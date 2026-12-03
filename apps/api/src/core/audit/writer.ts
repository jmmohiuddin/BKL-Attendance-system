import { createHash, randomUUID } from 'node:crypto';
import type { ActorType } from '@bkl/contracts';
import type { Tx } from '../db/tx.ts';
import { canonicalJson, toJsonValue } from './canonical.ts';
import { emitSecurityEvent, isSecurityEvent, roleFromSummary } from './security-events.ts';

/**
 * Append-only, hash-chained audit log (FR-102, FR-103, DATA-009, SEC-029).
 *
 * writeAudit() must be called inside the same transaction as the change it records (DOC-015 §17).
 * Appends are serialised with a transaction-scoped advisory lock; the database trigger
 * (bkl_audit_chain_append) re-checks seq/prev_hash and advances the chain head, so a row inserted
 * without this writer breaks the chain visibly.
 *
 * hash = SHA-256(prev_hash || canonical_json(row fields)); genesis prev_hash = 32 zero bytes.
 * Summaries must contain IDs and minimal data only - never secrets or full codes (SEC-030).
 */

export const AUDIT_CHAIN_LOCK = 7_420_042_103;
export const GENESIS_HASH = Buffer.alloc(32);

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

export function auditHash(prevHash: Buffer, f: AuditRecordFields): Buffer {
  const canonical = canonicalJson({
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
    seq: f.seq,
  });
  return createHash('sha256').update(prevHash).update(canonical, 'utf8').digest();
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

export async function writeAudit(
  tx: Tx,
  entry: AuditEntry,
): Promise<{ auditId: string; seq: number }> {
  await tx.query('SELECT pg_advisory_xact_lock($1)', [AUDIT_CHAIN_LOCK]);
  const head = await tx.query<{ last_seq: number; last_hash: Buffer }>(
    'SELECT last_seq, last_hash FROM audit_chain_head WHERE id = 1',
  );
  const h = head.rows[0];
  if (!h) throw new Error('audit_chain_head missing');
  // Millisecond precision so the stored timestamptz round-trips exactly for verification.
  const occurredAt = new Date(Math.floor((entry.occurredAt ?? new Date()).getTime()));
  const fields: AuditRecordFields = {
    audit_id: uuidV7(occurredAt.getTime()),
    seq: h.last_seq + 1,
    actor_type: entry.actorType,
    actor_id: entry.actorId,
    action: entry.action,
    object_type: entry.objectType,
    object_id: entry.objectId ?? null,
    object_ref: entry.objectRef ?? null,
    center_id: entry.centerId ?? null,
    before_summary: toJsonValue(entry.before),
    after_summary: toJsonValue(entry.after),
    reason: entry.reason ?? null,
    occurred_at: occurredAt,
    ip_or_device: entry.ipOrDevice ? entry.ipOrDevice.slice(0, 64) : null,
    request_id: entry.requestId ? entry.requestId.slice(0, 64) : null,
  };
  const hash = auditHash(h.last_hash, fields);
  await tx.query(
    `INSERT INTO audit_event (audit_id, seq, actor_type, actor_id, action, object_type, object_id, object_ref,
                              center_id, before_summary, after_summary, reason, occurred_at, ip_or_device,
                              request_id, prev_hash, hash)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)`,
    [
      fields.audit_id,
      fields.seq,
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
      h.last_hash,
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

export interface ChainVerification {
  ok: boolean;
  checked: number;
  firstSeq: number | null;
  lastSeq: number | null;
  lastHash: string | null;
  brokenAtSeq: number | null;
  problem: string | null;
}

/**
 * Verify the chain from `fromSeq` (default: first row) to the head. Must run with all-centers scope
 * (audit_event is protected by RLS). Rows removed by an approved retention purge are tolerated only at
 * the start of the chain (the first remaining row's prev_hash anchors verification).
 */
export async function verifyAuditChain(
  tx: Tx,
  opts: { fromSeq?: number; batchSize?: number } = {},
): Promise<ChainVerification> {
  const batch = opts.batchSize ?? 2000;
  let afterSeq = (opts.fromSeq ?? 1) - 1;
  let prevHash: Buffer | null = null;
  let expectedSeq: number | null = null;
  let checked = 0;
  let firstSeq: number | null = null;
  let lastSeq: number | null = null;
  for (;;) {
    const { rows } = await tx.query<AuditRecordFields & { prev_hash: Buffer; hash: Buffer }>(
      `SELECT audit_id, seq, actor_type, actor_id, action, object_type, object_id, object_ref, center_id,
              before_summary, after_summary, reason, occurred_at, ip_or_device, request_id, prev_hash, hash
         FROM audit_event WHERE seq > $1 ORDER BY seq LIMIT $2`,
      [afterSeq, batch],
    );
    if (rows.length === 0) break;
    for (const r of rows) {
      if (firstSeq === null) {
        firstSeq = r.seq;
        if (r.seq === 1 && !r.prev_hash.equals(GENESIS_HASH)) {
          return fail(
            checked,
            firstSeq,
            lastSeq,
            r.seq,
            'first row does not link to the genesis hash',
          );
        }
      }
      if (expectedSeq !== null && r.seq !== expectedSeq) {
        return fail(
          checked,
          firstSeq,
          lastSeq,
          expectedSeq,
          `sequence gap: expected ${expectedSeq}, found ${r.seq}`,
        );
      }
      if (prevHash !== null && !r.prev_hash.equals(prevHash)) {
        return fail(checked, firstSeq, lastSeq, r.seq, 'prev_hash does not match the previous row');
      }
      const recomputed = auditHash(r.prev_hash, r);
      if (!recomputed.equals(r.hash)) {
        return fail(checked, firstSeq, lastSeq, r.seq, 'row content does not match its hash');
      }
      prevHash = r.hash;
      expectedSeq = r.seq + 1;
      lastSeq = r.seq;
      checked++;
    }
    afterSeq = rows[rows.length - 1]!.seq;
  }
  const head = await tx.query<{ last_seq: number; last_hash: Buffer }>(
    'SELECT last_seq, last_hash FROM audit_chain_head WHERE id = 1',
  );
  const h = head.rows[0];
  if (
    h &&
    lastSeq !== null &&
    (h.last_seq !== lastSeq || (prevHash && !h.last_hash.equals(prevHash)))
  ) {
    return fail(checked, firstSeq, lastSeq, lastSeq + 1, 'chain head does not match the last row');
  }
  return {
    ok: true,
    checked,
    firstSeq,
    lastSeq,
    lastHash: prevHash ? prevHash.toString('hex') : null,
    brokenAtSeq: null,
    problem: null,
  };
}

function fail(
  checked: number,
  firstSeq: number | null,
  lastSeq: number | null,
  brokenAtSeq: number,
  problem: string,
): ChainVerification {
  return { ok: false, checked, firstSeq, lastSeq, lastHash: null, brokenAtSeq, problem };
}
