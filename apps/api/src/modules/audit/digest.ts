import { createHash } from 'node:crypto';
import type { FastifyBaseLogger } from 'fastify';
import type { AuditVerification } from '@bkl/contracts';
import { canonicalJson } from '../../core/audit/canonical.ts';
import { GENESIS_HASH, GLOBAL_CHAIN_KEY } from '../../core/audit/writer.ts';
import { SYSTEM_SCOPE, withTransaction, type Tx } from '../../core/db/tx.ts';
import type { Db } from '../../core/db/pool.ts';
import type { AppServices } from '../../core/services.ts';
import { addDays, DEFAULT_TIME_ZONE, zonedLocalToInstant } from '../../core/time/index.ts';
import { recordVerification, verifySnapshot } from './service.ts';

/**
 * Daily audit digest (FR-103, NFR-050, SEC-029). Once a day (Asia/Dhaka 00:20) the chains are
 * verified and the head every chain reached by the end of the previous day is stored: the global
 * chain's head in audit_digest (seq + hash, as before 0160), every chain's head (center chains and the
 * global chain) in audit_digest_chain, and a SHA-256 over all of those heads in
 * audit_digest.chains_hash. The same values are written to the application log as a structured line,
 * which is shipped off the database host with the logs: an attacker who rewrites a chain consistently
 * cannot also change the copies already shipped. Any mismatch (broken chain or a stored digest that
 * no longer matches) is written as an `audit.chain_alert` entry and logged at error level.
 */

export const DIGEST_JOB = 'audit.daily_digest';
export const DIGEST_LOCAL_TIME = '00:20';
export const DIGEST_EXPORT_REF = 'app-log:audit_digest';

export interface DigestChainHead {
  /** null = global chain. */
  center_id: string | null;
  /** Global seq of the chain's last row of the day. */
  seq: number;
  /** Position of that row in its chain. */
  chain_seq: number;
  hash: string;
  /** Rows the chain gained that day. */
  rows: number;
}

export interface DigestOutcome {
  digest_date: string;
  created: boolean;
  last_seq: number;
  last_hash: string;
  row_count: number;
  chains_hash: string;
  chains: DigestChainHead[];
  verification: AuditVerification;
}

/** SHA-256 over the chain heads (sorted: global chain first, then by center id). */
export function chainsHash(heads: DigestChainHead[]): Buffer {
  const sorted = [...heads]
    .sort((a, b) => (a.center_id ?? '').localeCompare(b.center_id ?? ''))
    .map((h) => ({ center_id: h.center_id, chain_seq: h.chain_seq, hash: h.hash, seq: h.seq }));
  return createHash('sha256').update(canonicalJson(sorted), 'utf8').digest();
}

/**
 * Heads of every chain at the end of `date` (local midnight of the next day). Each chain is read
 * backwards from its newest position (audit_event_chain_position_idx) to its last row that occurred
 * before midnight, so only the rows appended since midnight are skipped. Day counts use the time
 * index. The global chain's head is also returned as `global` (seq 0 and the genesis hash when the
 * global chain has no row yet).
 */
async function headsAt(
  tx: Tx,
  date: string,
): Promise<{
  firstSeq: number | null;
  rows: number;
  global: { seq: number; hash: Buffer };
  chains: DigestChainHead[];
}> {
  const start = zonedLocalToInstant(date, '00:00', DEFAULT_TIME_ZONE);
  const end = zonedLocalToInstant(addDays(date, 1), '00:00', DEFAULT_TIME_ZONE);
  const day = await tx.query<{ first_seq: number | null; n: number }>(
    `SELECT min(seq) AS first_seq, count(*)::bigint AS n FROM audit_event
      WHERE occurred_at >= $1 AND occurred_at < $2`,
    [start, end],
  );
  const perChain = await tx.query<{ chain_key: string; n: number }>(
    `SELECT bkl_audit_chain_key(center_id, chain_seq)::text AS chain_key, count(*)::bigint AS n
       FROM audit_event WHERE occurred_at >= $1 AND occurred_at < $2 GROUP BY 1`,
    [start, end],
  );
  const dayRows = new Map(perChain.rows.map((r) => [r.chain_key, Number(r.n)]));
  const keys = await tx.query<{ chain_key: string }>(
    `SELECT $1::text AS chain_key UNION ALL SELECT center_id::text FROM audit_center_chain_head`,
    [GLOBAL_CHAIN_KEY],
  );
  const chains: DigestChainHead[] = [];
  let global: { seq: number; hash: Buffer } = { seq: 0, hash: GENESIS_HASH };
  for (const { chain_key: key } of keys.rows) {
    const { rows } = await tx.query<{ seq: number; pos: number; hash: Buffer }>(
      `SELECT seq, coalesce(chain_seq, seq) AS pos, hash FROM audit_event
        WHERE bkl_audit_chain_key(center_id, chain_seq) = $1::uuid AND occurred_at < $2
        ORDER BY bkl_audit_chain_key(center_id, chain_seq) DESC, coalesce(chain_seq, seq) DESC
        LIMIT 1`,
      [key, end],
    );
    const r = rows[0];
    if (!r) continue; // nothing in this chain yet at the end of that day (or purged)
    const head: DigestChainHead = {
      center_id: key === GLOBAL_CHAIN_KEY ? null : key,
      seq: Number(r.seq),
      chain_seq: Number(r.pos),
      hash: r.hash.toString('hex'),
      rows: dayRows.get(key) ?? 0,
    };
    chains.push(head);
    if (key === GLOBAL_CHAIN_KEY) global = { seq: head.seq, hash: r.hash };
  }
  return {
    firstSeq: day.rows[0]?.first_seq === null ? null : Number(day.rows[0]?.first_seq),
    rows: Number(day.rows[0]?.n ?? 0),
    global,
    chains,
  };
}

/**
 * Compute and store the digest of `date`, verifying the chain first. Idempotent per date: a second
 * run keeps the first stored digest (it is the value to compare against) and only re-verifies.
 */
export async function runDailyDigest(
  db: Db,
  log: FastifyBaseLogger,
  date: string,
): Promise<DigestOutcome> {
  // Verify on one consistent snapshot first (a busy chain never looks broken), then store.
  const verification = await verifySnapshot(db, SYSTEM_SCOPE);
  return withTransaction(db, SYSTEM_SCOPE, async (tx) => {
    const head = await headsAt(tx, date);
    const allHash = chainsHash(head.chains);
    const inserted = await tx.query<{ digest_date: string }>(
      `INSERT INTO audit_digest (digest_date, first_seq, last_seq, last_hash, row_count, verified,
              verify_error, checked_rows, exported_at, export_ref, chains_hash, chain_count)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, now(), $9, $10, $11)
       ON CONFLICT (digest_date) DO NOTHING
       RETURNING digest_date::text AS digest_date`,
      [
        date,
        head.firstSeq,
        head.global.seq,
        head.global.hash,
        head.rows,
        verification.ok,
        verification.problem,
        verification.checked,
        DIGEST_EXPORT_REF,
        allHash,
        head.chains.length,
      ],
    );
    const created = inserted.rows.length > 0;
    if (created && head.chains.length > 0) {
      await tx.query(
        `INSERT INTO audit_digest_chain (digest_date, center_id, last_seq, chain_seq, last_hash, row_count)
         SELECT $1::date, c, s, p, decode(h, 'hex'), n
           FROM unnest($2::uuid[], $3::bigint[], $4::bigint[], $5::text[], $6::bigint[]) AS u(c, s, p, h, n)`,
        [
          date,
          head.chains.map((c) => c.center_id),
          head.chains.map((c) => c.seq),
          head.chains.map((c) => c.chain_seq),
          head.chains.map((c) => c.hash),
          head.chains.map((c) => c.rows),
        ],
      );
    }
    const lastHash = head.global.hash.toString('hex');
    // The off-database copy: one structured line per digest (shipped with the application logs).
    log.info(
      {
        audit_digest: {
          digest_date: date,
          first_seq: head.firstSeq,
          last_seq: head.global.seq,
          last_hash: lastHash,
          row_count: head.rows,
          chains_hash: allHash.toString('hex'),
          chains: head.chains.map((c) => ({
            center_id: c.center_id,
            seq: c.seq,
            chain_seq: c.chain_seq,
            hash: c.hash,
          })),
          verified: verification.ok,
        },
      },
      'audit daily digest',
    );
    await recordVerification(
      tx,
      { actorType: 'system', actorId: null, ipOrDevice: null, requestId: null },
      verification,
      'daily_digest',
    );
    if (!verification.ok) {
      await tx.query(
        'UPDATE audit_digest SET alerted_at = now() WHERE digest_date = $1 AND alerted_at IS NULL',
        [date],
      );
      log.error(
        {
          alert: 'audit_chain_mismatch',
          broken_at_seq: verification.broken_at_seq,
          broken_chain_center_id: verification.broken_chain_center_id ?? null,
          problem: verification.problem,
          mismatches: verification.digest_mismatches.map((m) => ({
            source: m.source,
            digest_date: m.digest_date,
            seq: m.seq,
            center_id: m.center_id ?? null,
          })),
        },
        'audit chain verification failed',
      );
    }
    return {
      digest_date: date,
      created,
      last_seq: head.global.seq,
      last_hash: lastHash,
      row_count: head.rows,
      chains_hash: allHash.toString('hex'),
      chains: head.chains,
      verification,
    };
  });
}

export function registerAuditJobs(services: AppServices): void {
  const { jobs, scheduler } = services;
  jobs.register(DIGEST_JOB, async ({ db, log, job }) => {
    const localDate = job.payload.local_date;
    if (typeof localDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(localDate)) {
      throw new Error('audit digest job without local_date');
    }
    // The job runs just after local midnight and seals the day that has ended.
    const outcome = await runDailyDigest(db, log, addDays(localDate, -1));
    return {
      digest_date: outcome.digest_date,
      created: outcome.created,
      last_seq: outcome.last_seq,
      ok: outcome.verification.ok,
    };
  });
  scheduler.add({
    kind: 'daily_global',
    name: DIGEST_JOB,
    jobName: DIGEST_JOB,
    localTime: DIGEST_LOCAL_TIME,
    timeZone: DEFAULT_TIME_ZONE,
  });
}
