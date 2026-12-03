import { createHash } from 'node:crypto';
import type { FastifyRequest } from 'fastify';
import { ACCESS_EXPORT_SCHEMA_VERSION, type AccessExport } from '@bkl/contracts';
import { requestActor, writeAudit } from '../../core/audit/index.ts';
import type { UserPrincipal } from '../../core/auth/types.ts';
import type { Tx } from '../../core/db/tx.ts';
import { conflict, notFound } from '../../core/errors/problem.ts';
import { externalIdentifiersForStudents } from '../integration/external-identifiers.ts';
import { assertOpen, type PrivacyRequestRow } from './requests.ts';

/**
 * Access request copy (FR-113, SEC-037, DOC-050 §13 "per-child export of record, visits and
 * corrections"). The bundle contains every row the system holds about ONE child - the record (with
 * the personal symbol, FR-034), any duplicate records merged into it (the same child, FR-063),
 * assignments, enrollments, codes (masked), visits, attendance events, scans (masked values),
 * corrections, monthly summaries, external identifiers, privacy requests and the record's change
 * history - and nothing about other children:
 * an id of another student inside a correction's before/after values is replaced by a marker, and
 * staff identities are reduced to the actor type.
 *
 * The export is logged in export_log (format json, IMP-017) and audited in the same transaction.
 */

const OTHER_STUDENT = '[other student]';
const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

type Row = Record<string, unknown>;

function iso(v: unknown): unknown {
  return v instanceof Date ? v.toISOString() : v;
}

function plain(row: Row): Row {
  const out: Row = {};
  for (const [k, v] of Object.entries(row)) out[k] = iso(v);
  return out;
}

function collectUuids(value: unknown, into: Set<string>): void {
  if (typeof value === 'string') {
    for (const m of value.matchAll(UUID_RE)) into.add(m[0].toLowerCase());
  } else if (Array.isArray(value)) {
    for (const v of value) collectUuids(v, into);
  } else if (value && typeof value === 'object') {
    for (const v of Object.values(value)) collectUuids(v, into);
  }
}

function redact(value: unknown, others: ReadonlySet<string>): unknown {
  if (typeof value === 'string') {
    return value.replace(UUID_RE, (m) => (others.has(m.toLowerCase()) ? OTHER_STUDENT : m));
  }
  if (Array.isArray(value)) return value.map((v) => redact(v, others));
  if (value && typeof value === 'object') {
    const out: Row = {};
    for (const [k, v] of Object.entries(value)) out[k] = redact(v, others);
    return out;
  }
  return value;
}

/** The child's record ids: the record itself plus duplicates merged into it (directly or by chain). */
export async function subjectStudentIds(tx: Tx, studentId: string): Promise<string[]> {
  const { rows } = await tx.query<{ student_id: string }>(
    `SELECT student_id FROM student
      WHERE student_id = $1 OR (merged_into IS NOT NULL AND bkl_student_merged_into(student_id, $1))
      ORDER BY student_id`,
    [studentId],
  );
  return rows.map((r) => r.student_id);
}

export async function buildAccessExport(
  tx: Tx,
  requestId: string,
  studentId: string,
  now: Date = new Date(),
): Promise<AccessExport> {
  const ids = await subjectStudentIds(tx, studentId);
  if (ids.length === 0) throw notFound();
  const q = async (sql: string, params: unknown[] = [ids]): Promise<Row[]> =>
    (await tx.query<Row>(sql, params)).rows.map(plain);

  const studentRows = await q(
    `SELECT student_id, display_name, display_name_alt, short_display_name, symbol, student_number, status,
            record_state, inactive_reason, merged_into, consent_reference, source, import_batch_id,
            anonymised_at, created_at, updated_at
       FROM student WHERE student_id = ANY($1::uuid[]) ORDER BY created_at, student_id`,
  );
  const main = studentRows.find((r) => r.student_id === studentId)!;
  const merged = studentRows.filter((r) => r.student_id !== studentId);

  const centerAssignments = await q(
    `SELECT a.student_id, a.center_id, c.center_code, a.valid_from, a.valid_to, a.reason, a.created_at
       FROM student_center_assignment a JOIN center c ON c.center_id = a.center_id
      WHERE a.student_id = ANY($1::uuid[]) ORDER BY a.valid_from, a.created_at`,
  );
  const enrollments = await q(
    `SELECT e.student_id, e.enrollment_id, p.program_code, e.center_id, e.start_date, e.end_date, e.status,
            e.created_at
       FROM program_enrollment e JOIN program p ON p.program_id = e.program_id
      WHERE e.student_id = ANY($1::uuid[]) ORDER BY e.start_date, e.created_at`,
  );
  // Codes are shown masked (last 3 characters, IMP-016), never decrypted for an export.
  const credentials = await q(
    `SELECT ca.student_id, c.credential_id, c.kind, c.value_masked, c.status, c.status_changed_at,
            ca.center_id, ca.valid_from, ca.valid_to, ca.reason AS assignment_reason
       FROM credential_assignment ca JOIN scan_credential c ON c.credential_id = ca.credential_id
      WHERE ca.student_id = ANY($1::uuid[]) ORDER BY ca.valid_from, c.credential_id`,
  );
  const sessions = await q(
    `SELECT session_id, student_id, center_id, business_date, arrival_time, departure_time, state, flags,
            duration_seconds, created_at, updated_at
       FROM attendance_session WHERE student_id = ANY($1::uuid[]) ORDER BY arrival_time, session_id`,
  );
  const events = await q(
    `SELECT attendance_event_id, student_id, center_id, type, effective_time, business_date, recorded_at,
            source, status, scan_id, correction_id, supersedes, flags, status_changed_at
       FROM attendance_event WHERE student_id = ANY($1::uuid[]) ORDER BY effective_time, attendance_event_id`,
  );
  const scans = await q(
    `SELECT scan_id, student_id, center_id, device_id, value_masked, occurred_at, recorded_at, outcome,
            reason, offline, flags
       FROM raw_scan_event WHERE student_id = ANY($1::uuid[]) ORDER BY occurred_at, scan_id`,
  );
  const sessionIds = sessions.map((s) => s.session_id as string);
  // Corrections may target the child's events or scans (e.g. converting a rejected scan).
  const targetIds = [
    ...events.map((e) => e.attendance_event_id as string),
    ...scans.map((r) => r.scan_id as string),
  ];
  const correctionRows = (
    await tx.query<Row>(
      `SELECT c.correction_id, c.center_id, c.type, c.student_id, c.session_id, c.business_date,
              c.target_ids, c.before_value, c.after_value, c.reason_code, c.note, c.source, c.source_ref,
              c.created_at, s.approval_status, s.approved_at
         FROM correction c JOIN correction_status s ON s.correction_id = c.correction_id
        WHERE c.student_id = ANY($1::uuid[]) OR c.session_id = ANY($2::uuid[]) OR c.target_ids && $3::uuid[]
        ORDER BY c.created_at, c.correction_id`,
      [ids, sessionIds, targetIds],
    )
  ).rows.map(plain);
  const summaries = await q(
    `SELECT student_id, center_id, month, attended_days, sessions, total_minutes, unresolved, revision,
            generated_at, schema_version
       FROM monthly_summary WHERE student_id = ANY($1::uuid[]) ORDER BY month, revision`,
  );
  const externalIdentifiers = (await externalIdentifiersForStudents(tx, ids)).map((e) => ({
    ...e,
  }));
  const requests = await q(
    `SELECT request_id, student_id, type, status, requester, received_at, due_at, outcome, closed_at
       FROM privacy_request WHERE student_id = ANY($1::uuid[]) ORDER BY received_at, request_id`,
  );
  const history = await q(
    `SELECT object_id AS student_id, action, actor_type, occurred_at, before_summary, after_summary, reason
       FROM audit_event WHERE object_type = 'student' AND object_id = ANY($1::uuid[])
      ORDER BY seq`,
  );

  // Ids of other students that appear inside corrections or record history are masked.
  const mentioned = new Set<string>();
  collectUuids(correctionRows, mentioned);
  collectUuids(history, mentioned);
  for (const id of ids) mentioned.delete(id);
  const others = new Set<string>();
  if (mentioned.size > 0) {
    const { rows } = await tx.query<{ student_id: string }>(
      'SELECT student_id FROM student WHERE student_id = ANY($1::uuid[])',
      [[...mentioned]],
    );
    for (const r of rows) others.add(r.student_id.toLowerCase());
  }
  const corrections = correctionRows.map((c) => redact(c, others) as Row);
  const recordHistory = history.map((h) => redact(h, others) as Row);

  return {
    schema_version: ACCESS_EXPORT_SCHEMA_VERSION,
    generated_at: now.toISOString(),
    request_id: requestId,
    student: { ...main, merged_records: merged },
    center_assignments: centerAssignments,
    enrollments,
    credentials,
    sessions,
    attendance_events: events,
    scans,
    corrections,
    monthly_summaries: summaries,
    external_identifiers: externalIdentifiers,
    privacy_requests: requests,
    record_history: recordHistory,
  };
}

export function exportRowCount(bundle: AccessExport): number {
  return (
    1 +
    bundle.center_assignments.length +
    bundle.enrollments.length +
    bundle.credentials.length +
    bundle.sessions.length +
    bundle.attendance_events.length +
    bundle.scans.length +
    bundle.corrections.length +
    bundle.monthly_summaries.length +
    bundle.external_identifiers.length +
    bundle.privacy_requests.length +
    bundle.record_history.length
  );
}

/**
 * Produce the access export of an open access request: build the bundle, log it as an export, mark the
 * request as exported and audit - all in one transaction.
 */
export async function produceAccessExport(
  tx: Tx,
  request: FastifyRequest,
  user: UserPrincipal,
  row: PrivacyRequestRow,
  exportTtlHours: number,
): Promise<{ bundle: AccessExport; body: string; fileName: string }> {
  assertOpen(row, undefined);
  if (row.type !== 'access') {
    throw conflict('Only an access request produces an access export', 'not_access_request');
  }
  const now = new Date();
  const bundle = await buildAccessExport(tx, row.request_id, row.student_id, now);
  const body = JSON.stringify(bundle, null, 2);
  const sha = createHash('sha256').update(body, 'utf8').digest();
  const fileName = `privacy-access-export_${row.request_id}_${now.toISOString().slice(0, 10)}.json`;
  const rowCount = exportRowCount(bundle);
  const { rows } = await tx.query<{ export_id: string }>(
    `INSERT INTO export_log (user_id, center_id, report, filters, format, schema_version, row_count,
                             file_name, file_sha256, provisional, expires_at)
     VALUES ($1, $2, 'privacy_access_export', $3, 'json', $4, $5, $6, $7, false,
             now() + make_interval(hours => $8))
     RETURNING export_id`,
    [
      user.userId,
      row.center_id,
      JSON.stringify({ request_id: row.request_id, student_id: row.student_id }),
      ACCESS_EXPORT_SCHEMA_VERSION,
      rowCount,
      fileName,
      sha,
      exportTtlHours,
    ],
  );
  await tx.query(
    `UPDATE privacy_request SET last_exported_at = now(), export_count = export_count + 1
      WHERE request_id = $1`,
    [row.request_id],
  );
  await writeAudit(tx, {
    ...requestActor(request),
    action: 'privacy.access_exported',
    objectType: 'privacy_request',
    objectId: row.request_id,
    centerId: row.center_id,
    after: {
      student_id: row.student_id,
      export_id: rows[0]!.export_id,
      row_count: rowCount,
      file_sha256: sha.toString('hex'),
      schema_version: ACCESS_EXPORT_SCHEMA_VERSION,
    },
  });
  return { bundle, body, fileName };
}
