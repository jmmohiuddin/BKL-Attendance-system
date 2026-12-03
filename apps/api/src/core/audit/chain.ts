import type { Tx } from '../db/tx.ts';
import { auditHash, GENESIS_HASH, GLOBAL_CHAIN_KEY, type AuditRecordFields } from './writer.ts';

/**
 * Verification of the audit hash chains (FR-102, FR-103, NFR-050, SEC-029; migration 0160).
 *
 * Every chain (one per center, plus the global chain that also holds every row written before 0160)
 * is walked in position order and checked for: contiguous positions (no gap), prev_hash linking to the
 * previous row (genesis for position 1), the content hash, global seq increasing along the chain, and
 * finally the chain head row (last position, global seq and hash). Rows removed by an approved
 * retention purge are tolerated only at the START of a chain (the first remaining row anchors it), and
 * a chain whose rows were all purged keeps only its head; such chains are reported in `chains`
 * (`prefixRemoved`) so the audit module can demand the recorded purge evidence (verifyAll).
 *
 * Must run with all-centers scope (audit_event is protected by RLS), preferably on one snapshot
 * (modules/audit verifySnapshot).
 */

export interface ChainState {
  /** Center of the chain; null = global chain. */
  centerId: string | null;
  /** Rows checked in this chain. */
  rows: number;
  firstPosition: number | null;
  lastPosition: number | null;
  firstSeq: number | null;
  lastSeq: number | null;
  lastHash: string | null;
  /** Head of the chain: position and global seq of its newest row (null when no head was read). */
  headPosition: number | null;
  headSeq: number | null;
  /** Rows before the first remaining one are gone (or every row is): needs retention evidence. */
  prefixRemoved: boolean;
}

export interface ChainVerification {
  ok: boolean;
  /** Rows checked over all chains. */
  checked: number;
  /** Lowest and highest global seq among the rows checked. */
  firstSeq: number | null;
  lastSeq: number | null;
  /** Hash of the row with the highest seq. */
  lastHash: string | null;
  /** Global seq of the row (or missing head row) where the first problem was found. */
  brokenAtSeq: number | null;
  /** Chain of that problem (null = global chain or no problem). */
  brokenChainCenterId: string | null;
  problem: string | null;
  chains: ChainState[];
}

type Row = AuditRecordFields & { prev_hash: Buffer; hash: Buffer; chain_key: string; pos: number };

interface HeadRow {
  center_id: string | null;
  last_seq: number;
  last_global_seq: number;
  last_hash: Buffer;
}

const ROW_SELECT = `SELECT audit_id, seq, chain_seq, actor_type, actor_id, action, object_type, object_id,
       object_ref, center_id, before_summary, after_summary, reason, occurred_at, ip_or_device,
       request_id, prev_hash, hash,
       bkl_audit_chain_key(center_id, chain_seq)::text AS chain_key, coalesce(chain_seq, seq) AS pos
  FROM audit_event`;

const label = (key: string) =>
  key === GLOBAL_CHAIN_KEY ? 'global chain' : `chain of center ${key}`;

/**
 * Verify every chain from `fromSeq` (default: all rows). With `fromSeq` each chain starts at its first
 * row with seq >= fromSeq, and heads whose newest row lies before it are not checked.
 */
export async function verifyAuditChain(
  tx: Tx,
  opts: { fromSeq?: number; batchSize?: number } = {},
): Promise<ChainVerification> {
  const batch = opts.batchSize ?? 2000;
  const fromSeq = opts.fromSeq ?? 1;
  const chains: ChainState[] = [];
  let checked = 0;
  let firstSeq: number | null = null;
  let lastSeq: number | null = null;
  let lastHash: string | null = null;

  let current: ChainState | null = null;
  let currentKey: string | null = null;
  let prevHash: Buffer | null = null;
  let after = { key: GLOBAL_CHAIN_KEY, pos: 0 };
  let started = false;

  const fail = (brokenAtSeq: number, key: string, problem: string): ChainVerification => ({
    ok: false,
    checked,
    firstSeq,
    lastSeq,
    lastHash: null,
    brokenAtSeq,
    brokenChainCenterId: key === GLOBAL_CHAIN_KEY ? null : key,
    problem,
    chains,
  });

  for (;;) {
    const order = 'ORDER BY bkl_audit_chain_key(center_id, chain_seq), coalesce(chain_seq, seq)';
    const { rows } = started
      ? await tx.query<Row>(
          `${ROW_SELECT}
            WHERE (bkl_audit_chain_key(center_id, chain_seq), coalesce(chain_seq, seq)) > ($1::uuid, $2::bigint)
              AND seq >= $3
            ${order} LIMIT $4`,
          [after.key, after.pos, fromSeq, batch],
        )
      : await tx.query<Row>(`${ROW_SELECT} WHERE seq >= $1 ${order} LIMIT $2`, [fromSeq, batch]);
    started = true;
    if (rows.length === 0) break;
    for (const r of rows) {
      const pos = Number(r.pos);
      const seq = Number(r.seq);
      if (currentKey !== r.chain_key) {
        current = {
          centerId: r.chain_key === GLOBAL_CHAIN_KEY ? null : r.chain_key,
          rows: 0,
          firstPosition: pos,
          lastPosition: null,
          firstSeq: seq,
          lastSeq: null,
          lastHash: null,
          headPosition: null,
          headSeq: null,
          prefixRemoved: pos > 1 && fromSeq <= 1,
        };
        chains.push(current);
        currentKey = r.chain_key;
        prevHash = null;
        if (pos === 1 && !r.prev_hash.equals(GENESIS_HASH)) {
          return fail(
            seq,
            r.chain_key,
            `${label(r.chain_key)}: first row does not link to the genesis hash`,
          );
        }
      } else if (current && current.lastPosition !== null) {
        if (pos !== current.lastPosition + 1) {
          return fail(
            seq,
            r.chain_key,
            `${label(r.chain_key)}: sequence gap: expected position ${current.lastPosition + 1}, found ${pos}`,
          );
        }
        if (current.lastSeq !== null && seq <= current.lastSeq) {
          return fail(
            seq,
            r.chain_key,
            `${label(r.chain_key)}: seq does not increase along the chain`,
          );
        }
        if (prevHash !== null && !r.prev_hash.equals(prevHash)) {
          return fail(
            seq,
            r.chain_key,
            `${label(r.chain_key)}: prev_hash does not match the previous row`,
          );
        }
      }
      if (!auditHash(r.prev_hash, r).equals(r.hash)) {
        return fail(seq, r.chain_key, `${label(r.chain_key)}: row content does not match its hash`);
      }
      const c = current!;
      c.rows++;
      c.lastPosition = pos;
      c.lastSeq = seq;
      c.lastHash = r.hash.toString('hex');
      prevHash = r.hash;
      checked++;
      if (firstSeq === null || seq < firstSeq) firstSeq = seq;
      if (lastSeq === null || seq > lastSeq) {
        lastSeq = seq;
        lastHash = c.lastHash;
      }
    }
    const last = rows[rows.length - 1]!;
    after = { key: last.chain_key, pos: Number(last.pos) };
  }

  // Heads last (on one snapshot they match the rows read above).
  const { rows: heads } = await tx.query<HeadRow>(
    `SELECT NULL::uuid AS center_id, last_seq, last_global_seq, last_hash FROM audit_chain_head WHERE id = 1
     UNION ALL
     SELECT center_id, last_seq, last_global_seq, last_hash FROM audit_center_chain_head`,
  );
  const byKey = new Map(chains.map((c) => [c.centerId ?? GLOBAL_CHAIN_KEY, c]));
  for (const h of heads) {
    const key = h.center_id ?? GLOBAL_CHAIN_KEY;
    const headPos = Number(h.last_seq);
    const headSeq = Number(h.last_global_seq);
    const c = byKey.get(key);
    if (!c) {
      // No row of this chain was read: nothing appended yet, all before fromSeq, or all purged.
      if (headPos === 0 || headSeq < fromSeq) continue;
      chains.push({
        centerId: h.center_id,
        rows: 0,
        firstPosition: null,
        lastPosition: null,
        firstSeq: null,
        lastSeq: null,
        lastHash: null,
        headPosition: headPos,
        headSeq,
        prefixRemoved: true,
      });
      continue;
    }
    c.headPosition = headPos;
    c.headSeq = headSeq;
    if (
      c.lastPosition !== headPos ||
      c.lastSeq !== headSeq ||
      c.lastHash !== h.last_hash.toString('hex')
    ) {
      return fail(headSeq, key, `${label(key)}: chain head does not match the last row`);
    }
  }
  for (const c of chains) {
    if (c.headPosition === null && c.rows > 0) {
      return fail(
        c.lastSeq ?? 0,
        c.centerId ?? GLOBAL_CHAIN_KEY,
        `${label(c.centerId ?? GLOBAL_CHAIN_KEY)}: chain head is missing`,
      );
    }
  }
  return {
    ok: true,
    checked,
    firstSeq,
    lastSeq,
    lastHash,
    brokenAtSeq: null,
    brokenChainCenterId: null,
    problem: null,
    chains,
  };
}
