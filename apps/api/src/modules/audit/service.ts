import type {
  AuditDigest,
  AuditEntry as AuditEntryDto,
  AuditLogQuery,
  AuditVerification,
  AuditVerifyBody,
} from '@bkl/contracts';
import { maskValue } from '../../core/crypto/index.ts';
import { verifyAuditChain, writeAudit, type AuditEntry } from '../../core/audit/writer.ts';
import type { Db } from '../../core/db/pool.ts';
import { withTransaction, type Tx, type TxScope } from '../../core/db/tx.ts';
import { badRequest } from '../../core/errors/problem.ts';
import { decodeCursor, page } from '../../core/http/pagination.ts';
import { DEFAULT_TIME_ZONE, zonedLocalToInstant } from '../../core/time/index.ts';

/**
 * Audit viewer, export and tamper evidence (WP-C12; FR-102..FR-104, DATA-009, NFR-050, SEC-015,
 * SEC-029, SEC-030). The log is read through RLS: a Center Lead sees rows of their own centers;
 * all-centers roles also see HQ-wide rows (center_id NULL). Nothing here changes an audit row.
 */

export type AuditActor = Pick<AuditEntry, 'actorType' | 'actorId' | 'ipOrDevice' | 'requestId'>;

// ---------------------------------------------------------------------------------------------
// Masking (API-017, SEC-030)
// ---------------------------------------------------------------------------------------------

/** Keys whose values are secrets or raw codes; they are never shown, whatever wrote them. */
const SECRET_KEY =
  /^(password|passcode|passphrase|secret|.+_secret|token|.+_token|totp.*|otp|pin|recovery_codes?|api_key|private_key|ciphertext|.+_ciphertext|value_hash|code_hash|lookup_hash|raw_value|credential_value|card_value|pairing_code|session_token)$/i;
/** Credential objects: a plain `value`/`code` key holds the scanned code itself. */
const CODE_KEY = /^(value|code|scan_value)$/i;
const CREDENTIAL_OBJECTS = new Set(['scan_credential', 'credential', 'credential_assignment']);
const MASK = '[masked]';

export function maskSummary(value: unknown, objectType: string, depth = 0): unknown {
  if (value === null || value === undefined) return null;
  if (depth > 8) return MASK;
  if (Array.isArray(value)) return value.map((v) => maskSummary(v, objectType, depth + 1));
  if (typeof value !== 'object') return value;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (k.endsWith('_masked')) {
      out[k] = v;
    } else if (SECRET_KEY.test(k)) {
      out[k] = v === null ? null : MASK;
    } else if (CODE_KEY.test(k) && CREDENTIAL_OBJECTS.has(objectType) && typeof v === 'string') {
      out[k] = maskValue(v);
    } else {
      out[k] = maskSummary(v, objectType, depth + 1);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Viewer (FR-104)
// ---------------------------------------------------------------------------------------------

interface AuditRow {
  audit_id: string;
  seq: string | number;
  chain_seq: string | number | null;
  occurred_at: Date;
  actor_type: AuditEntryDto['actor_type'];
  actor_id: string | null;
  actor_name: string | null;
  action: string;
  object_type: string;
  object_id: string | null;
  object_ref: string | null;
  center_id: string | null;
  before_summary: unknown;
  after_summary: unknown;
  reason: string | null;
  ip_or_device: string | null;
  request_id: string | null;
  hash: Buffer;
}

export function toEntryDto(r: AuditRow): AuditEntryDto {
  return {
    audit_id: r.audit_id,
    seq: Number(r.seq),
    // Position inside the row's chain (its center's chain, or the global chain; migration 0160).
    chain_seq: r.chain_seq === null ? Number(r.seq) : Number(r.chain_seq),
    chain_center_id: r.chain_seq === null ? null : r.center_id,
    occurred_at: r.occurred_at.toISOString(),
    actor_type: r.actor_type,
    actor_id: r.actor_id,
    actor_name: r.actor_name,
    action: r.action,
    object_type: r.object_type,
    object_id: r.object_id,
    object_ref: r.object_ref,
    center_id: r.center_id,
    before: maskSummary(r.before_summary, r.object_type),
    after: maskSummary(r.after_summary, r.object_type),
    reason: r.reason,
    ip_or_device: r.ip_or_device,
    request_id: r.request_id,
    hash: r.hash.toString('hex'),
  };
}

const AUDIT_SELECT = `SELECT e.audit_id, e.seq, e.chain_seq, e.occurred_at, e.actor_type, e.actor_id,
         CASE WHEN e.actor_type = 'user' THEN u.display_name END AS actor_name,
         e.action, e.object_type, e.object_id, e.object_ref, e.center_id, e.before_summary,
         e.after_summary, e.reason, e.ip_or_device, e.request_id, e.hash
    FROM audit_event e
    LEFT JOIN staff_user u ON e.actor_type = 'user' AND u.user_id = e.actor_id`;

export type AuditFilter = Omit<AuditLogQuery, 'limit' | 'cursor'>;

/** WHERE clause of the viewer filters; `scope` narrows to centers (RLS also applies). */
function filterSql(
  scope: { all: boolean; centerIds: string[] },
  q: AuditFilter,
): { where: string[]; params: unknown[] } {
  const params: unknown[] = [];
  const where: string[] = [];
  const add = (sql: string, v: unknown) => {
    params.push(v);
    where.push(sql.replaceAll('?', `$${params.length}`));
  };
  if (!scope.all) add('e.center_id = ANY(?::uuid[])', scope.centerIds);
  if (q.center_id) add('e.center_id = ?', q.center_id);
  if (q.actor_id) add('e.actor_id = ?', q.actor_id);
  if (q.actor_type) add('e.actor_type = ?', q.actor_type);
  if (q.action) {
    if (q.action.endsWith('.')) add(`starts_with(e.action, ?)`, q.action);
    else add('e.action = ?', q.action);
  }
  if (q.object_type) add('e.object_type = ?', q.object_type);
  if (q.object_id) add('e.object_id = ?', q.object_id);
  if (q.from) add('e.occurred_at >= ?::timestamptz', q.from);
  if (q.to) add('e.occurred_at <= ?::timestamptz', q.to);
  if (q.from && q.to && Date.parse(q.from) > Date.parse(q.to)) {
    throw badRequest('from must not be after to', [
      { path: 'query.from', message: 'invalid range' },
    ]);
  }
  return { where, params };
}

/** Newest first, cursor on seq (the chain order). */
export async function listAudit(
  tx: Tx,
  scope: { all: boolean; centerIds: string[] },
  q: AuditLogQuery,
): Promise<{ items: AuditEntryDto[]; next_cursor: string | null }> {
  const { where, params } = filterSql(scope, q);
  const c = decodeCursor(q.cursor);
  if (c) {
    const seq = typeof c.k === 'number' ? c.k : Number.NaN;
    if (!Number.isSafeInteger(seq) || seq < 1) {
      throw badRequest('Invalid cursor', [{ path: 'query.cursor', message: 'Invalid cursor' }]);
    }
    params.push(seq);
    where.push(`e.seq < $${params.length}`);
  }
  params.push(q.limit + 1);
  const { rows } = await tx.query<AuditRow>(
    `${AUDIT_SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
      ORDER BY e.seq DESC LIMIT $${params.length}`,
    params,
  );
  const p = page(rows, q.limit, (r) => ({ k: Number(r.seq), id: r.audit_id }));
  return { items: p.items.map(toEntryDto), next_cursor: p.next_cursor };
}

// ---------------------------------------------------------------------------------------------
// Export (FR-104: only audit.export holders, with MFA)
// ---------------------------------------------------------------------------------------------

export const AUDIT_EXPORT_MAX_ROWS = 50_000;
const CSV_COLUMNS = [
  'seq',
  'occurred_at',
  'actor_type',
  'actor_id',
  'actor_name',
  'action',
  'object_type',
  'object_id',
  'object_ref',
  'center_id',
  'before',
  'after',
  'reason',
  'ip_or_device',
  'request_id',
  'hash',
] as const;

/** A text cell starting with = + - @ tab or CR is prefixed with ' so spreadsheets do not run it. */
export function csvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  let text = typeof value === 'string' ? value : JSON.stringify(value);
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export async function exportAudit(
  tx: Tx,
  actor: AuditActor & { userId: string },
  scope: { all: boolean; centerIds: string[] },
  q: AuditFilter,
): Promise<{ fileName: string; body: string; rows: number }> {
  const { where, params } = filterSql(scope, q);
  params.push(AUDIT_EXPORT_MAX_ROWS + 1);
  const { rows } = await tx.query<AuditRow>(
    `${AUDIT_SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
      ORDER BY e.seq LIMIT $${params.length}`,
    params,
  );
  if (rows.length > AUDIT_EXPORT_MAX_ROWS) {
    throw badRequest(`At most ${AUDIT_EXPORT_MAX_ROWS} rows per export; narrow the filters`, [
      { path: 'query.from', message: 'too many rows' },
    ]);
  }
  const lines = [CSV_COLUMNS.join(',')];
  for (const r of rows) {
    const dto = toEntryDto(r);
    lines.push(CSV_COLUMNS.map((k) => csvCell(dto[k])).join(','));
  }
  const body = `﻿${lines.join('\r\n')}\r\n`;
  const stamp = new Date().toISOString().slice(0, 10);
  const fileName = `audit-log_${q.center_id ?? 'all'}_${stamp}.csv`;
  const filters = Object.fromEntries(Object.entries(q).filter(([, v]) => v !== undefined));
  const { rows: logged } = await tx.query<{ export_id: string }>(
    `INSERT INTO export_log (user_id, center_id, report, filters, format, schema_version, row_count,
            file_name, expires_at)
     VALUES ($1, $2, 'audit_log', $3, 'csv', 'audit.export.v1', $4, $5, now() + interval '1 day')
     RETURNING export_id`,
    [actor.userId, q.center_id ?? null, JSON.stringify(filters), rows.length, fileName],
  );
  await writeAudit(tx, {
    actorType: actor.actorType,
    actorId: actor.actorId,
    ipOrDevice: actor.ipOrDevice,
    requestId: actor.requestId,
    action: 'audit.exported',
    objectType: 'export_log',
    objectId: logged[0]!.export_id,
    objectRef: fileName.slice(0, 120),
    centerId: q.center_id ?? null,
    after: { rows: rows.length, filters },
  });
  return { fileName, body, rows: rows.length };
}

// ---------------------------------------------------------------------------------------------
// Verification (FR-103, NFR-050)
// ---------------------------------------------------------------------------------------------

interface DigestRow {
  digest_date: string;
  first_seq: string | number | null;
  last_seq: string | number;
  last_hash: Buffer;
  row_count: string | number;
  verified: boolean;
  verify_error: string | null;
  created_at: Date;
  exported_at: Date | null;
  export_ref: string | null;
  alerted_at: Date | null;
  chains_hash: Buffer | null;
}

/** One chain head of a daily digest (migration 0160): center null = global chain. */
interface DigestChainRow {
  digest_date: string;
  center_id: string | null;
  last_seq: string | number;
  chain_seq: string | number;
  last_hash: Buffer;
  row_count: string | number;
}

export function toDigestDto(r: DigestRow, chains: DigestChainRow[] = []): AuditDigest {
  return {
    digest_date: r.digest_date,
    first_seq: r.first_seq === null ? null : Number(r.first_seq),
    last_seq: Number(r.last_seq),
    last_hash: r.last_hash.toString('hex'),
    row_count: Number(r.row_count),
    verified: r.verified,
    verify_error: r.verify_error,
    created_at: r.created_at.toISOString(),
    exported_at: r.exported_at?.toISOString() ?? null,
    export_ref: r.export_ref,
    alerted_at: r.alerted_at?.toISOString() ?? null,
    chains_hash: r.chains_hash?.toString('hex') ?? null,
    chains: chains.map((c) => ({
      center_id: c.center_id,
      last_seq: Number(c.last_seq),
      chain_seq: Number(c.chain_seq),
      last_hash: c.last_hash.toString('hex'),
      row_count: Number(c.row_count),
    })),
  };
}

const DIGEST_SELECT = `SELECT digest_date::text AS digest_date, first_seq, last_seq, last_hash, row_count,
         verified, verify_error, created_at, exported_at, export_ref, alerted_at, chains_hash
    FROM audit_digest`;

const DIGEST_CHAIN_SELECT = `SELECT digest_date::text AS digest_date, center_id, last_seq, chain_seq,
         last_hash, row_count
    FROM audit_digest_chain`;

async function digestChains(tx: Tx, dates: string[]): Promise<Map<string, DigestChainRow[]>> {
  const out = new Map<string, DigestChainRow[]>();
  if (dates.length === 0) return out;
  const { rows } = await tx.query<DigestChainRow>(
    `${DIGEST_CHAIN_SELECT} WHERE digest_date = ANY($1::date[])
      ORDER BY digest_date, center_id NULLS FIRST`,
    [dates],
  );
  for (const r of rows) {
    const list = out.get(r.digest_date) ?? [];
    list.push(r);
    out.set(r.digest_date, list);
  }
  return out;
}

export async function listDigests(
  tx: Tx,
  q: { limit: number; cursor?: string | undefined },
): Promise<{ items: AuditDigest[]; next_cursor: string | null }> {
  const params: unknown[] = [];
  let where = '';
  const c = decodeCursor(q.cursor);
  if (c) {
    if (typeof c.k !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(c.k)) {
      throw badRequest('Invalid cursor', [{ path: 'query.cursor', message: 'Invalid cursor' }]);
    }
    params.push(c.k);
    where = 'WHERE digest_date < $1::date';
  }
  params.push(q.limit + 1);
  const { rows } = await tx.query<DigestRow>(
    `${DIGEST_SELECT} ${where} ORDER BY digest_date DESC LIMIT $${params.length}`,
    params,
  );
  const p = page(rows, q.limit, (r) => ({ k: r.digest_date, id: r.digest_date }));
  const chains = await digestChains(
    tx,
    p.items.map((d) => d.digest_date),
  );
  return {
    items: p.items.map((d) => toDigestDto(d, chains.get(d.digest_date) ?? [])),
    next_cursor: p.next_cursor,
  };
}

type Mismatch = AuditVerification['digest_mismatches'][number];

/** Hash of the chain row at each requested seq (null when the row is gone). */
async function hashesAt(tx: Tx, seqs: number[]): Promise<Map<number, string | null>> {
  const out = new Map<number, string | null>();
  if (seqs.length === 0) return out;
  const { rows } = await tx.query<{ seq: string | number; hash: Buffer }>(
    'SELECT seq, hash FROM audit_event WHERE seq = ANY($1::bigint[])',
    [seqs],
  );
  for (const s of seqs) out.set(s, null);
  for (const r of rows) out.set(Number(r.seq), r.hash.toString('hex'));
  return out;
}

/** Evidence that an older prefix of the chains left through the audit retention purge. */
interface RetentionEvidence {
  /** Lowest seq still present: digests and anchors below it are retained out. */
  floor: number;
  /** Latest cutoff of those purges: no row that occurred at or after it was purged. */
  cutoff: Date;
}

/**
 * Evidence for chains that start after position 1, else null. The privacy module's audit retention
 * purge (policy `audit_events`) deletes every row below one global seq and writes `retention.purged`
 * with `policy`, `cutoff` and `rows_affected` in the same transaction, so the evidence is itself a
 * chain row newer than everything it removed. A chain that starts after position 1 (or whose rows are
 * all gone) WITHOUT that evidence is reported as broken (a prefix was deleted outside the purge).
 */
async function purgeEvidence(tx: Tx, firstSeq: number | null): Promise<RetentionEvidence | null> {
  if (firstSeq === null) return null;
  const { rows } = await tx.query<{ cutoff: Date | null }>(
    // object_type narrows the read to audit_event_object_idx (the chain can hold millions of rows).
    // CASE: a malformed cutoff is ignored (no evidence) instead of failing the verification.
    `SELECT max(CASE WHEN after_summary ->> 'cutoff' ~ '^\\d{4}-\\d{2}-\\d{2}T[0-9:.]+Z$'
                     THEN (after_summary ->> 'cutoff')::timestamptz END) AS cutoff FROM audit_event
      WHERE object_type = 'retention_run' AND action = 'retention.purged' AND seq >= $1
        AND after_summary ->> 'policy' = 'audit_events'
        AND CASE WHEN jsonb_typeof(after_summary -> 'rows_affected') = 'number'
                 THEN (after_summary ->> 'rows_affected')::numeric > 0 ELSE false END`,
    [firstSeq],
  );
  const cutoff = rows[0]?.cutoff ?? null;
  return cutoff ? { floor: firstSeq, cutoff } : null;
}

/**
 * Whether a stored digest value may have left through retention: its row is below the first kept row
 * AND its day could hold rows older than the purge cutoff. A digest of a day that started at or after
 * the cutoff (with rows that day) covers rows the purge never removes (the purge only deletes the
 * prefix before the first row inside the retention period), so its missing row is a mismatch.
 */
function retainedOut(
  d: { digest_date: string; last_seq: string | number; had_rows: boolean },
  evidence: RetentionEvidence | null,
): boolean {
  if (!evidence || Number(d.last_seq) >= evidence.floor) return false;
  if (!d.had_rows) return true;
  const dayStart = zonedLocalToInstant(d.digest_date, '00:00', DEFAULT_TIME_ZONE);
  return dayStart.getTime() < evidence.cutoff.getTime();
}

const chainLabel = (centerId: string | null) =>
  centerId === null ? 'global chain' : `chain of center ${centerId}`;

/**
 * Full verification: every chain (links, content hashes, heads), every stored daily digest (global
 * head and, since 0160, the head of every chain) and any digest values supplied from outside the
 * system. Needs all-centers (RLS) scope.
 *
 * Retention (NFR-060, NFR-109): after the audit retention purge removed the oldest rows (a prefix of
 * every chain), digests and anchors whose `seq` lies below the first remaining row are "retained out":
 * their rows are gone by policy, so they are neither compared nor reported as mismatches. Digests
 * whose row is still present are compared as usual, and so is a digest of a day newer than the purge
 * cutoff (the purge never removes such rows, so its absence is tampering or a faulty purge).
 */
export async function verifyAll(tx: Tx, body: AuditVerifyBody = {}): Promise<AuditVerification> {
  const verified = await verifyAuditChain(tx);
  let chain = verified;
  const evidence = await purgeEvidence(tx, verified.firstSeq);
  if (verified.ok) {
    for (const c of verified.chains.filter((x) => x.prefixRemoved)) {
      // A fully purged chain: its newest row must lie below the first remaining row.
      const outside =
        c.rows === 0 && evidence !== null && c.headSeq !== null && c.headSeq >= evidence.floor;
      if (evidence === null || outside) {
        chain = {
          ...verified,
          ok: false,
          brokenAtSeq: c.firstSeq ?? c.headSeq ?? 1,
          brokenChainCenterId: c.centerId,
          problem:
            c.rows === 0
              ? `${chainLabel(c.centerId)} has no rows left without a recorded audit retention purge`
              : `${chainLabel(c.centerId)} starts at seq ${c.firstSeq} without a recorded audit retention purge`,
        };
        break;
      }
    }
  }
  /** Rows below this seq left through the retention purge; 0 when nothing was purged. */
  const floor = evidence?.floor ?? 0;
  const { rows: allDigests } = await tx.query<DigestRow>(`${DIGEST_SELECT} ORDER BY digest_date`);
  const digests = allDigests.filter(
    (d) =>
      Number(d.last_seq) > 0 && !retainedOut({ ...d, had_rows: d.first_seq !== null }, evidence),
  );
  const { rows: allChainDigests } = await tx.query<DigestChainRow>(
    `${DIGEST_CHAIN_SELECT} ORDER BY digest_date, center_id NULLS FIRST`,
  );
  // The global chain's head of a day is also the day's audit_digest value: compared once.
  const dayHead = new Map(allDigests.map((d) => [d.digest_date, Number(d.last_seq)]));
  const chainDigests = allChainDigests.filter(
    (d) =>
      !(d.center_id === null && dayHead.get(d.digest_date) === Number(d.last_seq)) &&
      !retainedOut({ ...d, had_rows: Number(d.row_count) > 0 }, evidence),
  );
  // External anchors carry no date: those below the first kept row are retained out.
  const anchors = (body.anchors ?? []).filter((a) => a.seq >= floor);
  const wanted = [
    ...new Set([
      ...digests.map((d) => Number(d.last_seq)),
      ...chainDigests.map((d) => Number(d.last_seq)),
      ...anchors.map((a) => a.seq),
    ]),
  ];
  const actual = await hashesAt(tx, wanted);
  const mismatches: Mismatch[] = [];
  const compare = (
    source: Mismatch['source'],
    digestDate: string | null,
    seq: number,
    expected: string,
    centerId: string | null | undefined,
  ) => {
    const got = actual.get(seq) ?? null;
    if (got !== expected) {
      mismatches.push({
        source,
        digest_date: digestDate,
        seq,
        expected_hash: expected,
        actual_hash: got,
        ...(centerId !== undefined ? { center_id: centerId } : {}),
      });
    }
  };
  for (const d of digests) {
    compare(
      'stored_digest',
      d.digest_date,
      Number(d.last_seq),
      d.last_hash.toString('hex'),
      undefined,
    );
  }
  for (const d of chainDigests) {
    compare(
      'stored_digest',
      d.digest_date,
      Number(d.last_seq),
      d.last_hash.toString('hex'),
      d.center_id,
    );
  }
  for (const a of anchors) compare('anchor', null, a.seq, a.hash, undefined);
  return {
    ok: chain.ok && mismatches.length === 0,
    checked: chain.checked,
    first_seq: chain.firstSeq,
    last_seq: chain.lastSeq,
    last_hash: chain.lastHash,
    broken_at_seq: chain.brokenAtSeq,
    broken_chain_center_id: chain.brokenChainCenterId,
    problem:
      chain.problem ?? (mismatches.length > 0 ? 'stored digest does not match the chain' : null),
    digests_checked: digests.length + chainDigests.length + anchors.length,
    digest_mismatches: mismatches,
    chains: verified.chains.map((c) => ({
      center_id: c.centerId,
      rows: c.rows,
      first_seq: c.firstSeq,
      last_seq: c.lastSeq,
      first_position: c.firstPosition,
      last_position: c.lastPosition,
      last_hash: c.lastHash,
      prefix_removed: c.prefixRemoved,
    })),
    verified_at: new Date().toISOString(),
  };
}

/**
 * verifyAll on ONE snapshot (REPEATABLE READ, read-only). The chain is read in batches and the head
 * row last; under READ COMMITTED an audit entry committed between those statements made the head
 * look ahead of the rows read and raised a false tamper alert on a busy system. The result is
 * recorded afterwards in its own transaction (recordVerification), which needs the live chain head.
 */
export function verifySnapshot(
  db: Db,
  scope: TxScope,
  body: AuditVerifyBody = {},
  afterSnapshot?: () => Promise<void>,
): Promise<AuditVerification> {
  return withTransaction(
    db,
    scope,
    async (tx) => {
      // The first statement fixes the snapshot; the hook lets tests commit writes after it.
      await tx.query('SELECT last_seq FROM audit_chain_head WHERE id = 1');
      if (afterSnapshot) await afterSnapshot();
      return verifyAll(tx, body);
    },
    { isolation: 'repeatable read', readOnly: true },
  );
}

/** Audited result of a verification; a failure is also recorded as a chain alert. */
export async function recordVerification(
  tx: Tx,
  actor: AuditActor,
  result: AuditVerification,
  trigger: 'manual' | 'daily_digest',
): Promise<void> {
  const summary = {
    ok: result.ok,
    checked: result.checked,
    last_seq: result.last_seq,
    broken_at_seq: result.broken_at_seq,
    digests_checked: result.digests_checked,
    mismatches: result.digest_mismatches.length,
    trigger,
  };
  await writeAudit(tx, {
    ...actor,
    action: 'audit.verified',
    objectType: 'audit_chain',
    objectRef: trigger,
    after: summary,
  });
  if (!result.ok) {
    await writeAudit(tx, {
      ...actor,
      action: 'audit.chain_alert',
      objectType: 'audit_chain',
      objectRef: trigger,
      after: { ...summary, problem: result.problem },
      reason: result.problem,
    });
  }
}
