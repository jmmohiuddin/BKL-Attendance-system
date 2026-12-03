import type { FastifyBaseLogger } from 'fastify';
import type { AuditVerification } from '@bkl/contracts';
import { GENESIS_HASH } from '../../core/audit/writer.ts';
import { SYSTEM_SCOPE, withTransaction, type Tx } from '../../core/db/tx.ts';
import type { Db } from '../../core/db/pool.ts';
import type { AppServices } from '../../core/services.ts';
import { addDays, DEFAULT_TIME_ZONE, zonedLocalToInstant } from '../../core/time/index.ts';
import { recordVerification, verifySnapshot } from './service.ts';

/**
 * Daily audit digest (FR-103, NFR-050, SEC-029). Once a day (Asia/Dhaka 00:20) the chain is verified
 * and the head reached by the end of the previous day is stored in audit_digest (seq + hash). The
 * same values are written to the application log as a structured line, which is shipped off the
 * database host with the logs: an attacker who rewrites the whole chain consistently cannot also
 * change the copies already shipped. Any mismatch (broken chain or a stored digest that no longer
 * matches) is written as an `audit.chain_alert` entry and logged at error level.
 */

export const DIGEST_JOB = 'audit.daily_digest';
export const DIGEST_LOCAL_TIME = '00:20';
export const DIGEST_EXPORT_REF = 'app-log:audit_digest';

export interface DigestOutcome {
  digest_date: string;
  created: boolean;
  last_seq: number;
  last_hash: string;
  row_count: number;
  verification: AuditVerification;
}

/** Chain head at the end of `date` (local midnight of the next day). */
async function headAt(
  tx: Tx,
  date: string,
): Promise<{ firstSeq: number | null; lastSeq: number; lastHash: Buffer; rows: number }> {
  const start = zonedLocalToInstant(date, '00:00', DEFAULT_TIME_ZONE);
  const end = zonedLocalToInstant(addDays(date, 1), '00:00', DEFAULT_TIME_ZONE);
  const { rows } = await tx.query<{
    first_seq: string | null;
    last_seq: string | null;
    n: string;
  }>(
    `SELECT min(seq) FILTER (WHERE occurred_at >= $1) AS first_seq,
            max(seq) AS last_seq,
            count(*) FILTER (WHERE occurred_at >= $1) AS n
       FROM audit_event WHERE occurred_at < $2`,
    [start, end],
  );
  const r = rows[0];
  const lastSeq = r?.last_seq === null || r?.last_seq === undefined ? 0 : Number(r.last_seq);
  let lastHash: Buffer = GENESIS_HASH;
  if (lastSeq > 0) {
    const h = await tx.query<{ hash: Buffer }>('SELECT hash FROM audit_event WHERE seq = $1', [
      lastSeq,
    ]);
    lastHash = h.rows[0]?.hash ?? GENESIS_HASH;
  }
  return {
    firstSeq: r?.first_seq === null || r?.first_seq === undefined ? null : Number(r.first_seq),
    lastSeq,
    lastHash,
    rows: Number(r?.n ?? 0),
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
    const head = await headAt(tx, date);
    const inserted = await tx.query<{ digest_date: string }>(
      `INSERT INTO audit_digest (digest_date, first_seq, last_seq, last_hash, row_count, verified,
              verify_error, checked_rows, exported_at, export_ref)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, now(), $9)
       ON CONFLICT (digest_date) DO NOTHING
       RETURNING digest_date::text AS digest_date`,
      [
        date,
        head.firstSeq,
        head.lastSeq,
        head.lastHash,
        head.rows,
        verification.ok,
        verification.problem,
        verification.checked,
        DIGEST_EXPORT_REF,
      ],
    );
    const created = inserted.rows.length > 0;
    const lastHash = head.lastHash.toString('hex');
    // The off-database copy: one structured line per digest (shipped with the application logs).
    log.info(
      {
        audit_digest: {
          digest_date: date,
          first_seq: head.firstSeq,
          last_seq: head.lastSeq,
          last_hash: lastHash,
          row_count: head.rows,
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
          problem: verification.problem,
          mismatches: verification.digest_mismatches.map((m) => ({
            source: m.source,
            digest_date: m.digest_date,
            seq: m.seq,
          })),
        },
        'audit chain verification failed',
      );
    }
    return {
      digest_date: date,
      created,
      last_seq: head.lastSeq,
      last_hash: lastHash,
      row_count: head.rows,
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
