import type { FastifyRequest } from 'fastify';
import {
  STUDENT_SYMBOLS,
  type CenterAssignment,
  type Enrollment,
  type Permission,
  type Student,
  type StudentApiStatus,
  type StudentSymbol,
} from '@bkl/contracts';
import type { UserPrincipal } from '../../core/auth/types.ts';
import type { Tx } from '../../core/db/tx.ts';
import { badRequest, conflict, forbidden, notFound } from '../../core/errors/problem.ts';
import { decodeCursor, type Cursor } from '../../core/http/pagination.ts';
import { DEFAULT_TIME_ZONE, localDate } from '../../core/time/index.ts';

/**
 * Shared student-register helpers: row mapping, center visibility (API-005: out-of-scope = 404),
 * optimistic locking (FR-053) and center-local dates (IMP-015).
 *
 * The student row has no center column; its centers come from student_center_assignment, which is
 * protected by RLS. A student is visible for a permission when one of its assignments (open, or ended
 * for history: "history at the old center stays with the old center", FR-060) is in a center where
 * the caller holds that permission. Changes need the permission at the current home center.
 */

export interface StudentRow {
  student_id: string;
  display_name: string;
  display_name_alt: string | null;
  short_display_name: string;
  student_number: string | null;
  status: 'active' | 'inactive' | 'withdrawn' | 'merged';
  record_state: 'draft' | 'complete';
  inactive_reason: string | null;
  merged_into: string | null;
  consent_reference: string | null;
  symbol: string | null;
  source: 'manual' | 'import';
  import_batch_id: string | null;
  created_at: Date;
  updated_at: Date;
  version: number;
  home_center_id: string | null;
  home_center_since: string | null;
}

export const STUDENT_SELECT = `
  SELECT s.student_id, s.display_name, s.display_name_alt, s.short_display_name, s.student_number,
         s.status, s.record_state, s.inactive_reason, s.merged_into, s.consent_reference, s.symbol, s.source,
         s.import_batch_id, s.created_at, s.updated_at, s.version,
         ha.center_id AS home_center_id, ha.valid_from AS home_center_since
    FROM student s
    LEFT JOIN LATERAL (
      SELECT a.center_id, a.valid_from FROM student_center_assignment a
       WHERE a.student_id = s.student_id AND a.valid_to IS NULL
       ORDER BY a.valid_from DESC LIMIT 1
    ) ha ON true`;

export function apiStatus(r: Pick<StudentRow, 'status' | 'record_state'>): StudentApiStatus {
  return r.record_state === 'draft' ? 'draft' : r.status;
}

const SYMBOLS = new Set<string>(STUDENT_SYMBOLS);

/** FR-034: a stored symbol outside the documented set (manual SQL) is never sent to clients. */
export function symbolOf(value: string | null): StudentSymbol | null {
  return value !== null && SYMBOLS.has(value) ? (value as StudentSymbol) : null;
}

export function toStudent(r: StudentRow): Student {
  return {
    student_id: r.student_id,
    display_name: r.display_name,
    display_name_alt: r.display_name_alt,
    short_display_name: r.short_display_name,
    student_number: r.student_number,
    status: apiStatus(r),
    inactive_reason: r.inactive_reason,
    merged_into: r.merged_into,
    consent_reference: r.consent_reference,
    symbol: symbolOf(r.symbol),
    home_center_id: r.home_center_id,
    home_center_since: r.home_center_since,
    source: r.source,
    import_batch_id: r.import_batch_id,
    created_at: r.created_at.toISOString(),
    updated_at: r.updated_at.toISOString(),
    version: r.version,
  };
}

export async function loadStudentRow(
  tx: Tx,
  studentId: string,
  forUpdate = false,
): Promise<StudentRow | null> {
  if (forUpdate) {
    // Lock the student row first (FOR UPDATE cannot be applied to the nullable side of the join).
    const locked = await tx.query('SELECT 1 FROM student WHERE student_id = $1 FOR UPDATE', [
      studentId,
    ]);
    if (locked.rowCount === 0) return null;
  }
  const { rows } = await tx.query<StudentRow>(`${STUDENT_SELECT} WHERE s.student_id = $1`, [
    studentId,
  ]);
  return rows[0] ?? null;
}

/** Centers of the student's assignments visible in this transaction (RLS), with open flag. */
export async function studentCenters(
  tx: Tx,
  studentId: string,
): Promise<Array<{ center_id: string; open: boolean }>> {
  const { rows } = await tx.query<{ center_id: string; open: boolean }>(
    `SELECT center_id, bool_or(valid_to IS NULL) AS open
       FROM student_center_assignment WHERE student_id = $1 GROUP BY center_id`,
    [studentId],
  );
  return rows;
}

function holds(user: UserPrincipal, perm: Permission, centerId: string): boolean {
  const p = user.access.permissions.get(perm);
  if (!p) return false;
  return p === 'all' || p.has(centerId);
}

export type AccessMode = 'read' | 'write';

/**
 * Load a student the caller may act on with `perm`. 'read' accepts any (current or former) center
 * of the student in the permission's scope; 'write' requires the current home center. Out of scope
 * -> 404; visible only through history for a write -> 403 not_current_center.
 */
export async function resolveStudent(
  tx: Tx,
  user: UserPrincipal,
  studentId: string,
  perm: Permission,
  mode: AccessMode,
  forUpdate = false,
): Promise<StudentRow> {
  const row = await loadStudentRow(tx, studentId, forUpdate);
  if (!row) throw notFound();
  const all = user.access.permissions.get(perm) === 'all';
  if (all) return row;
  const centers = await studentCenters(tx, studentId);
  const readable = centers.some((c) => holds(user, perm, c.center_id));
  if (!readable) throw notFound();
  if (mode === 'write') {
    const current = centers.find((c) => c.open);
    if (!current || !holds(user, perm, current.center_id)) {
      throw forbidden(
        'The student now belongs to another center; changes are made there',
        'not_current_center',
      );
    }
  }
  return row;
}

/** Does the caller hold `perm` for some center of the student (current or former)? */
export async function canSeeStudent(
  tx: Tx,
  user: UserPrincipal,
  studentId: string,
  perm: Permission,
): Promise<boolean> {
  const p = user.access.permissions.get(perm);
  if (!p) return false;
  if (p === 'all') return true;
  const centers = await studentCenters(tx, studentId);
  return centers.some((c) => p.has(c.center_id));
}

export function assertNotMerged(row: StudentRow): void {
  if (row.status === 'merged') {
    throw conflict(
      'This record was merged into another student and is read-only',
      'student_merged',
    );
  }
}

/**
 * Optimistic locking (FR-053, INTEGRATION_CONTRACTS §2): `If-Match: <version>` (quotes and W/ allowed)
 * or body `version`. When both are given they must agree. `required` makes one of them mandatory.
 */
export function expectedVersion(
  request: FastifyRequest,
  bodyVersion: number | undefined,
  required: boolean,
): number | undefined {
  const raw: unknown = request.headers['if-match'];
  const header: unknown = Array.isArray(raw) ? (raw as unknown[])[0] : raw;
  let fromHeader: number | undefined;
  if (typeof header === 'string' && header !== '') {
    const m = /^\s*(?:W\/)?"?(\d{1,9})"?\s*$/.exec(header);
    if (!m) {
      throw badRequest('If-Match must carry the resource version', [
        { path: 'headers.if-match', message: 'Expected a version number' },
      ]);
    }
    fromHeader = Number(m[1]);
  }
  if (fromHeader !== undefined && bodyVersion !== undefined && fromHeader !== bodyVersion) {
    throw badRequest('If-Match and body version disagree', [
      { path: 'body.version', message: 'Does not match If-Match' },
    ]);
  }
  const v = fromHeader ?? bodyVersion;
  if (v === undefined && required) {
    throw badRequest(
      'The current version is required (If-Match header or body version)',
      [{ path: 'headers.if-match', message: 'Required' }],
      'version_required',
    );
  }
  return v;
}

export async function centerTimeZone(tx: Tx, centerId: string): Promise<string | null> {
  const { rows } = await tx.query<{ time_zone: string }>(
    'SELECT time_zone FROM center WHERE center_id = $1',
    [centerId],
  );
  return rows[0]?.time_zone ?? null;
}

/** Today's business date at a center (IMP-015). */
export async function centerToday(tx: Tx, centerId: string | null): Promise<string> {
  const tz = centerId ? await centerTimeZone(tx, centerId) : null;
  return localDate(new Date(), tz ?? DEFAULT_TIME_ZONE);
}

interface EnrollmentRow {
  enrollment_id: string;
  student_id: string;
  program_id: string;
  program_code: string;
  center_id: string;
  start_date: string;
  end_date: string | null;
  status: 'active' | 'ended';
  created_at: Date;
  updated_at: Date;
  version: number;
}

export const ENROLLMENT_SELECT = `
  SELECT e.enrollment_id, e.student_id, e.program_id, p.program_code, e.center_id, e.start_date,
         e.end_date, e.status, e.created_at, e.updated_at, e.version
    FROM program_enrollment e JOIN program p ON p.program_id = e.program_id`;

export function toEnrollment(r: EnrollmentRow): Enrollment {
  return {
    ...r,
    created_at: r.created_at.toISOString(),
    updated_at: r.updated_at.toISOString(),
  };
}

export async function listEnrollments(tx: Tx, studentId: string): Promise<Enrollment[]> {
  const { rows } = await tx.query<EnrollmentRow>(
    `${ENROLLMENT_SELECT} WHERE e.student_id = $1 ORDER BY e.start_date, p.program_code, e.enrollment_id`,
    [studentId],
  );
  return rows.map(toEnrollment);
}

export async function loadEnrollment(
  tx: Tx,
  enrollmentId: string,
  forUpdate = false,
): Promise<Enrollment | null> {
  const { rows } = await tx.query<EnrollmentRow>(
    `${ENROLLMENT_SELECT} WHERE e.enrollment_id = $1 ${forUpdate ? 'FOR UPDATE OF e' : ''}`,
    [enrollmentId],
  );
  return rows[0] ? toEnrollment(rows[0]) : null;
}

export async function listAssignments(tx: Tx, studentId: string): Promise<CenterAssignment[]> {
  const { rows } = await tx.query<{
    assignment_id: string;
    center_id: string;
    valid_from: string;
    valid_to: string | null;
    reason: string | null;
    created_at: Date;
  }>(
    `SELECT assignment_id, center_id, valid_from, valid_to, reason, created_at
       FROM student_center_assignment WHERE student_id = $1 ORDER BY valid_from, created_at`,
    [studentId],
  );
  return rows.map((r) => ({ ...r, created_at: r.created_at.toISOString() }));
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Decode a list cursor whose tie-breaker is a UUID; a tampered cursor is a 400, not a 422/500. */
export function cursorWithUuid(raw: string | undefined): Cursor | null {
  const c = decodeCursor(raw);
  if (c && !UUID_RE.test(c.id)) {
    throw badRequest('Invalid cursor', [{ path: 'query.cursor', message: 'Invalid cursor' }]);
  }
  return c;
}

/** Escape LIKE wildcards in user input. */
export function likeEscape(s: string): string {
  return s.replace(/[\\%_]/g, (c) => `\\${c}`);
}

/** Collapse inner whitespace and trim (DOC-046 §5); scripts are kept exactly as written. */
export function normaliseName(s: string): string {
  return s.replace(/\s+/gu, ' ').trim();
}
