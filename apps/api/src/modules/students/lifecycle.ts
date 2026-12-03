import type { FastifyRequest } from 'fastify';
import type {
  MergeResult,
  MergeStudentsBody,
  StudentDetail,
  TransferStudentBody,
} from '@bkl/contracts';
import type { UserPrincipal } from '../../core/auth/types.ts';
import { requestActor } from '../../core/audit/context.ts';
import { writeAudit } from '../../core/audit/writer.ts';
import type { Tx } from '../../core/db/tx.ts';
import {
  assertVersion,
  conflict,
  forbidden,
  notFound,
  unprocessable,
} from '../../core/errors/problem.ts';
import { bumpRosterVersion } from '../credentials/roster.ts';
import { moveStudentCredentials, suspendStudentCredentials } from '../credentials/service.ts';
import {
  assertNotMerged,
  centerToday,
  loadStudentRow,
  studentCenters,
  type StudentRow,
} from './common.ts';
import { studentDetail, type StudentDeps } from './service.ts';

/**
 * Transfer (FR-060) and logical merge (FR-063) of students. Both are HQ actions (students.transfer,
 * students.merge) and keep every historical row: assignments and enrollments are ended with dates,
 * never deleted; credential assignments are ended and re-created; attendance events keep the IDs they
 * were recorded with (DOC-013 §9, Track 8 W13).
 */

function holdsAt(
  user: UserPrincipal,
  perm: 'students.transfer' | 'students.merge',
  centerId: string,
) {
  const p = user.access.permissions.get(perm);
  return p === 'all' || (p !== undefined && p.has(centerId));
}

async function lockStudent(tx: Tx, studentId: string): Promise<StudentRow> {
  const row = await loadStudentRow(tx, studentId, true);
  if (!row) throw notFound();
  return row;
}

/**
 * The home center and the merged-from list are part of the student resource, so a transfer or a merge
 * gives the record a new version (FR-053): a client still holding the old ETag gets 409 instead of
 * silently overwriting a record it has not seen in its new state.
 */
async function touchStudent(tx: Tx, studentId: string): Promise<void> {
  await tx.query('UPDATE student SET updated_at = now() WHERE student_id = $1', [studentId]);
}

// ---------------------------------------------------------------------------------------------
// Transfer
// ---------------------------------------------------------------------------------------------

export async function transferStudent(
  tx: Tx,
  deps: StudentDeps,
  request: FastifyRequest,
  user: UserPrincipal,
  studentId: string,
  body: TransferStudentBody,
  version: number | undefined,
): Promise<StudentDetail> {
  const student = await lockStudent(tx, studentId);
  const from = student.home_center_id;
  // Out of scope at the old center (or no visible assignment) -> 404; target out of scope -> 404.
  if (!from || !holdsAt(user, 'students.transfer', from)) throw notFound();
  if (!holdsAt(user, 'students.transfer', body.to_center_id)) throw notFound();
  assertNotMerged(student);
  assertVersion(version, student.version);
  if (student.status === 'withdrawn') {
    throw conflict(
      'A withdrawn student cannot be transferred; reactivate first',
      'student_withdrawn',
    );
  }
  if (body.to_center_id === from) {
    throw unprocessable('The student already belongs to this center', [
      { path: 'to_center_id', message: 'Same as the current center', code: 'same_center' },
    ]);
  }
  const target = await tx.query<{ status: string }>(
    'SELECT status FROM center WHERE center_id = $1',
    [body.to_center_id],
  );
  if (!target.rows[0]) throw notFound();
  if (target.rows[0].status !== 'active') {
    throw unprocessable('The target center is inactive', [
      { path: 'to_center_id', message: 'Center is inactive', code: 'center_inactive' },
    ]);
  }
  const today = await centerToday(tx, body.to_center_id);
  if (body.effective_date > today) {
    throw unprocessable('A transfer cannot take effect in the future', [
      { path: 'effective_date', message: 'Not after today', code: 'future_date' },
    ]);
  }
  if (student.home_center_since && body.effective_date < student.home_center_since) {
    throw unprocessable('The transfer date is before the current assignment started', [
      {
        path: 'effective_date',
        message: 'Before the current assignment',
        code: 'before_assignment',
      },
    ]);
  }

  // Close the old assignment (exclusive end) and open the new one from the effective date.
  await tx.query(
    `UPDATE student_center_assignment SET valid_to = $2
      WHERE student_id = $1 AND valid_to IS NULL`,
    [studentId, body.effective_date],
  );
  await tx.query(
    `INSERT INTO student_center_assignment (student_id, center_id, valid_from, reason, created_by)
     VALUES ($1, $2, $3, $4, $5)`,
    [studentId, body.to_center_id, body.effective_date, body.reason, user.userId],
  );

  let movedEnrollments = 0;
  if (body.move_enrollments) {
    const ended = await tx.query<{ program_id: string }>(
      `UPDATE program_enrollment SET status = 'ended', end_date = greatest($3::date, start_date)
        WHERE student_id = $1 AND center_id = $2 AND status = 'active'
        RETURNING program_id`,
      [studentId, from, body.effective_date],
    );
    for (const e of ended.rows) {
      const r = await tx.query(
        `INSERT INTO program_enrollment (student_id, program_id, center_id, start_date, created_by)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (student_id, program_id, center_id) WHERE status = 'active' DO NOTHING`,
        [studentId, e.program_id, body.to_center_id, body.effective_date, user.userId],
      );
      movedEnrollments += r.rowCount ?? 0;
    }
  }
  const moved = await moveStudentCredentials(
    tx,
    user,
    studentId,
    studentId,
    body.to_center_id,
    'transferred',
  );
  await bumpRosterVersion(tx, [from, body.to_center_id, ...moved.centers]);
  await touchStudent(tx, studentId);

  const summary = {
    student_id: studentId,
    from_center_id: from,
    to_center_id: body.to_center_id,
    effective_date: body.effective_date,
    moved_enrollments: movedEnrollments,
    moved_credentials: moved.count,
    credential_ids: moved.credentialIds,
  };
  await writeAudit(tx, {
    ...requestActor(request),
    action: 'student.transferred_out',
    objectType: 'student',
    objectId: studentId,
    centerId: from,
    before: { center_id: from },
    after: summary,
    reason: body.reason,
  });
  await writeAudit(tx, {
    ...requestActor(request),
    action: 'student.transferred_in',
    objectType: 'student',
    objectId: studentId,
    centerId: body.to_center_id,
    before: { center_id: from },
    after: summary,
    reason: body.reason,
  });
  const row = await loadStudentRow(tx, studentId);
  return studentDetail(tx, deps.settings, row!);
}

// ---------------------------------------------------------------------------------------------
// Merge
// ---------------------------------------------------------------------------------------------

/**
 * Merge `body.merged_student_id` (the duplicate) into `survivorId` (FR-063, DOC-013 §9). The duplicate
 * becomes status 'merged' with merged_into = survivor (read-only, both histories kept and linked);
 * its codes and active enrollments move to the survivor; attendance events keep their original IDs
 * and are resolved through merged_into by readers.
 */
export async function mergeStudents(
  tx: Tx,
  deps: StudentDeps,
  request: FastifyRequest,
  user: UserPrincipal,
  survivorId: string,
  body: MergeStudentsBody,
): Promise<MergeResult> {
  if (survivorId === body.merged_student_id) {
    throw unprocessable('A record cannot be merged into itself', [
      { path: 'merged_student_id', message: 'Same as the surviving record', code: 'same_student' },
    ]);
  }
  // Lock both rows in a stable order to avoid deadlocks between concurrent merges.
  const [firstId, secondId] = [survivorId, body.merged_student_id].sort();
  const first = await lockStudent(tx, firstId!);
  const second = await lockStudent(tx, secondId!);
  const survivor = first.student_id === survivorId ? first : second;
  const merged = first.student_id === survivorId ? second : first;

  for (const s of [survivor, merged]) {
    const centers = await studentCenters(tx, s.student_id);
    if (!centers.some((c) => holdsAt(user, 'students.merge', c.center_id))) throw notFound();
  }
  if (survivor.status === 'merged' || merged.status === 'merged') {
    throw conflict('One of the records was already merged', 'student_merged');
  }
  if (!merged.home_center_id || !holdsAt(user, 'students.merge', merged.home_center_id)) {
    throw forbidden(
      'The duplicate record belongs to a center outside your scope',
      'not_current_center',
    );
  }
  assertVersion(body.survivor_version, survivor.version);
  assertVersion(body.merged_version, merged.version);
  if (!survivor.home_center_id || !holdsAt(user, 'students.merge', survivor.home_center_id)) {
    throw forbidden('The surviving record has no current center in your scope', 'no_home_center');
  }
  const survivorCenter = survivor.home_center_id;
  const today = await centerToday(tx, survivorCenter);
  // A withdrawn survivor stays withdrawn: the duplicate's programs end without being continued and
  // its codes, once moved, are suspended like the survivor's own (FR-059, Track 8 W12).
  const survivorWithdrawn = survivor.status === 'withdrawn';

  // Fields taken from the duplicate (FR-063: "choose which field values to keep").
  const take = new Set(body.take_from_merged);
  const next = {
    display_name: take.has('display_name') ? merged.display_name : survivor.display_name,
    display_name_alt: take.has('display_name_alt')
      ? merged.display_name_alt
      : survivor.display_name_alt,
    short_display_name: take.has('short_display_name')
      ? merged.short_display_name
      : survivor.short_display_name,
    student_number: take.has('student_number') ? merged.student_number : survivor.student_number,
    consent_reference: take.has('consent_reference')
      ? merged.consent_reference
      : survivor.consent_reference,
  };

  // 1. The duplicate becomes Merged first (frees its student number and lets its codes move).
  await tx.query(
    `UPDATE student SET status = 'merged', record_state = 'complete', merged_into = $2, inactive_reason = NULL
      WHERE student_id = $1`,
    [merged.student_id, survivor.student_id],
  );
  if (take.size > 0) {
    await tx.query(
      `UPDATE student SET display_name = $2, display_name_alt = $3, short_display_name = $4,
              student_number = $5, consent_reference = $6
        WHERE student_id = $1`,
      [
        survivor.student_id,
        next.display_name,
        next.display_name_alt,
        next.short_display_name,
        next.student_number,
        next.consent_reference,
      ],
    );
  }

  // 2. Enrollments: end the duplicate's active ones; continue them at the survivor's center unless
  //    the survivor already has that program there.
  const active = await tx.query<{ enrollment_id: string; program_id: string; start_date: string }>(
    `SELECT enrollment_id, program_id, start_date FROM program_enrollment
      WHERE student_id = $1 AND status = 'active' ORDER BY start_date FOR UPDATE`,
    [merged.student_id],
  );
  let movedEnrollments = 0;
  let endedEnrollments = 0;
  for (const e of active.rows) {
    await tx.query(
      `UPDATE program_enrollment SET status = 'ended', end_date = greatest($2::date, start_date)
        WHERE enrollment_id = $1`,
      [e.enrollment_id, today],
    );
    endedEnrollments++;
    if (survivorWithdrawn) continue;
    const r = await tx.query(
      `INSERT INTO program_enrollment (student_id, program_id, center_id, start_date, created_by)
       VALUES ($1, $2, $3, least($4::date, $5::date), $6)
       ON CONFLICT (student_id, program_id, center_id) WHERE status = 'active' DO NOTHING`,
      [survivor.student_id, e.program_id, survivorCenter, e.start_date, today, user.userId],
    );
    movedEnrollments += r.rowCount ?? 0;
  }

  // 3. The duplicate's center assignment ends (its history stays with its center).
  await tx.query(
    `UPDATE student_center_assignment SET valid_to = greatest($2::date, valid_from)
      WHERE student_id = $1 AND valid_to IS NULL`,
    [merged.student_id, today],
  );

  // 4. Codes follow the survivor (the same-student trigger allows a move along merged_into).
  const moved = await moveStudentCredentials(
    tx,
    user,
    merged.student_id,
    survivor.student_id,
    survivorCenter,
    'merged',
  );
  const suspended = survivorWithdrawn
    ? await suspendStudentCredentials(tx, survivor.student_id, 'student_withdrawn')
    : { count: 0, centers: [] };
  await bumpRosterVersion(tx, [
    survivorCenter,
    merged.home_center_id,
    ...moved.centers,
    ...suspended.centers,
  ]);
  if (take.size === 0) await touchStudent(tx, survivor.student_id);

  const summary = {
    survivor_id: survivor.student_id,
    merged_student_id: merged.student_id,
    fields_from_merged: [...take].sort(),
    moved_enrollments: movedEnrollments,
    ended_enrollments: endedEnrollments,
    moved_credentials: moved.count,
    credential_ids: moved.credentialIds,
    suspended_credentials: suspended.count,
  };
  await writeAudit(tx, {
    ...requestActor(request),
    action: 'student.merged',
    objectType: 'student',
    objectId: survivor.student_id,
    centerId: survivorCenter,
    before: { merged_student_id: merged.student_id },
    after: summary,
    reason: body.reason,
  });
  await writeAudit(tx, {
    ...requestActor(request),
    action: 'student.merged_into',
    objectType: 'student',
    objectId: merged.student_id,
    centerId: merged.home_center_id,
    before: { status: merged.record_state === 'draft' ? 'draft' : merged.status },
    after: { status: 'merged', merged_into: survivor.student_id },
    reason: body.reason,
  });

  const row = await loadStudentRow(tx, survivor.student_id);
  return {
    survivor: await studentDetail(tx, deps.settings, row!),
    merged_student_id: merged.student_id,
    moved_enrollments: movedEnrollments,
    ended_enrollments: endedEnrollments,
    moved_credentials: moved.count,
  };
}
