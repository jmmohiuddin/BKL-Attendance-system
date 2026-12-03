import type { FastifyRequest } from 'fastify';
import type { AnonymisationResult, AnonymiseBody } from '@bkl/contracts';
import { requestActor, writeAudit } from '../../core/audit/index.ts';
import type { UserPrincipal } from '../../core/auth/types.ts';
import type { Tx } from '../../core/db/tx.ts';
import { conflict, unprocessable } from '../../core/errors/problem.ts';
import { bumpRosterVersion } from '../credentials/roster.ts';
import { subjectStudentIds } from './access-export.ts';
import { assertOpen, closeRequest, toPrivacyRequest, type PrivacyRequestRow } from './requests.ts';

/**
 * Anonymisation on an approved erasure request (FR-113, SEC-037, DOC-014 §13, DOC-017 §17, DOC-050
 * R-P14): the name is removed and the internal id kept. There is no hard delete of a student with
 * attendance: attendance events, sessions, scans, corrections and monthly summaries stay under the
 * pseudonymous internal id, so center totals and reports stay correct (aggregate integrity).
 *
 * Removed: display name, alternative-script name, short display name (replaced by a neutral token
 * `ANON-<first 8 hex of the id>`), BKL number, the consent reference (free text) and the personal
 * symbol (FR-034, a confirmation cue chosen for this child). Codes the child held are revoked and
 * their assignments ended so no station can resolve them again; open enrollments end. The roster
 * of every center that listed the child is bumped in the same transaction, so stations drop the
 * entry (and its symbol) on their next refresh. A database trigger (migrations 0060, 0170) keeps the change one-way.
 *
 * Preconditions: an open erasure request, counsel's approval reference, the student repeated as a
 * confirmation, a record that is not active (withdraw it first through the student register so the
 * normal withdrawal rules run) and no open visit.
 */

export function anonymisedToken(studentId: string): string {
  return `ANON-${studentId.replace(/-/g, '').slice(0, 8).toUpperCase()}`;
}

interface StudentState {
  student_id: string;
  status: 'active' | 'inactive' | 'withdrawn' | 'merged';
  record_state: 'draft' | 'complete';
  display_name_alt: string | null;
  student_number: string | null;
  consent_reference: string | null;
  symbol: string | null;
  anonymised_at: Date | null;
}

export async function anonymiseStudent(
  tx: Tx,
  request: FastifyRequest,
  user: UserPrincipal,
  row: PrivacyRequestRow,
  body: AnonymiseBody,
): Promise<AnonymisationResult> {
  assertOpen(row, body.version);
  if (row.type !== 'erasure') {
    throw conflict('Only an erasure request leads to anonymisation', 'not_erasure_request');
  }
  if (body.confirm_student_id !== row.student_id) {
    throw unprocessable('The confirmation does not match the student of this request', [
      { path: 'body.confirm_student_id', message: 'Must equal the request student_id' },
    ]);
  }

  // Lock order (INTEGRATION_CONTRACTS §10): student rows first (sorted), then credentials.
  const ids = await subjectStudentIds(tx, row.student_id);
  const { rows: students } = await tx.query<StudentState>(
    `SELECT student_id, status, record_state, display_name_alt, student_number, consent_reference,
            symbol, anonymised_at
       FROM student WHERE student_id = ANY($1::uuid[]) ORDER BY student_id FOR UPDATE`,
    [ids],
  );
  const main = students.find((s) => s.student_id === row.student_id);
  if (!main) throw conflict('The student record no longer exists', 'student_missing');
  if (main.anonymised_at) throw conflict('The student is already anonymised', 'already_anonymised');
  if (students.some((s) => s.status === 'active' && s.record_state === 'complete')) {
    throw conflict(
      'Withdraw the student in the register before anonymising the record',
      'student_active',
    );
  }
  const open = await tx.query(
    `SELECT 1 FROM attendance_session WHERE student_id = ANY($1::uuid[]) AND state = 'open' LIMIT 1`,
    [ids],
  );
  if ((open.rowCount ?? 0) > 0) {
    throw conflict('Close the open visit before anonymising the record', 'open_visit');
  }

  // Codes: no station may resolve this child again.
  const rosterCenters = (
    await tx.query<{ center_id: string }>(
      `SELECT DISTINCT center_id FROM credential_assignment
        WHERE student_id = ANY($1::uuid[]) AND valid_to IS NULL`,
      [ids],
    )
  ).rows.map((r) => r.center_id);
  const revoked = await tx.query(
    `UPDATE scan_credential c SET status = 'revoked', status_reason = 'student_anonymised'
       FROM credential_assignment ca
      WHERE ca.credential_id = c.credential_id AND ca.student_id = ANY($1::uuid[])
        AND ca.valid_to IS NULL AND c.status IN ('active', 'suspended')`,
    [ids],
  );
  const ended = await tx.query(
    `UPDATE credential_assignment
        SET valid_to = greatest(now(), valid_from + interval '1 millisecond'), ended_by = $2
      WHERE student_id = ANY($1::uuid[]) AND valid_to IS NULL`,
    [ids, user.userId],
  );
  const enrollments = await tx.query(
    `UPDATE program_enrollment SET status = 'ended', end_date = greatest(current_date, start_date)
      WHERE student_id = ANY($1::uuid[]) AND status = 'active'`,
    [ids],
  );
  await bumpRosterVersion(tx, rosterCenters);

  const anonymisedAt = new Date();
  for (const s of students) {
    const token = anonymisedToken(s.student_id);
    await tx.query(
      `UPDATE student
          SET display_name = $2, display_name_alt = NULL, short_display_name = $2, student_number = NULL,
              consent_reference = NULL, symbol = NULL, anonymised_at = $3
        WHERE student_id = $1 AND anonymised_at IS NULL`,
      [s.student_id, token, anonymisedAt],
    );
  }

  const kept = await tx.query<{ events: number; sessions: number }>(
    `SELECT (SELECT count(*)::int FROM attendance_event WHERE student_id = ANY($1::uuid[])) AS events,
            (SELECT count(*)::int FROM attendance_session WHERE student_id = ANY($1::uuid[])) AS sessions`,
    [ids],
  );
  const closed = await closeRequest(
    tx,
    row,
    user,
    'completed',
    'anonymised',
    undefined,
    body.counsel_reference,
  );

  const result = {
    revoked_credentials: revoked.rowCount ?? 0,
    ended_credential_assignments: ended.rowCount ?? 0,
    ended_enrollments: enrollments.rowCount ?? 0,
    kept_attendance_events: kept.rows[0]!.events,
    kept_sessions: kept.rows[0]!.sessions,
  };
  // Summaries carry ids and flags only (SEC-030): never the removed values.
  await writeAudit(tx, {
    ...requestActor(request),
    action: 'privacy.student_anonymised',
    objectType: 'student',
    objectId: row.student_id,
    centerId: row.center_id,
    before: {
      status: main.status,
      had_display_name_alt: main.display_name_alt !== null,
      had_student_number: main.student_number !== null,
      had_consent_reference: main.consent_reference !== null,
      had_symbol: students.some((s) => s.symbol !== null),
      merged_record_ids: ids.filter((id) => id !== row.student_id),
    },
    after: {
      anonymised_at: anonymisedAt.toISOString(),
      privacy_request_id: row.request_id,
      ...result,
    },
    reason: `erasure approved: ${body.counsel_reference}`,
  });
  await writeAudit(tx, {
    ...requestActor(request),
    action: 'privacy.request_completed',
    objectType: 'privacy_request',
    objectId: row.request_id,
    centerId: row.center_id,
    before: { status: 'open' },
    after: { status: 'completed', outcome: 'anonymised', student_id: row.student_id },
  });
  return {
    request: toPrivacyRequest(closed),
    student_id: row.student_id,
    anonymised_at: anonymisedAt.toISOString(),
    ...result,
  };
}
