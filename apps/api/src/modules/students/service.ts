import type { FastifyRequest } from 'fastify';
import type {
  CreateEnrollmentBody,
  CreateStudentBody,
  EndEnrollmentBody,
  Enrollment,
  ProblemFieldError,
  ScanReadinessIssue,
  Student,
  StudentCounts,
  StudentDetail,
  StudentsListQuery,
  UpdateStudentBody,
} from '@bkl/contracts';
import type { AppConfig } from '../../config.ts';
import type { UserPrincipal } from '../../core/auth/types.ts';
import { requestActor } from '../../core/audit/context.ts';
import { writeAudit } from '../../core/audit/writer.ts';
import type { Tx } from '../../core/db/tx.ts';
import {
  AppError,
  assertVersion,
  conflict,
  notFound,
  unprocessable,
} from '../../core/errors/problem.ts';
import { page } from '../../core/http/pagination.ts';
import { scopedCenters } from '../../core/rbac/authorize.ts';
import type { SettingsService } from '../../core/settings/service.ts';
import { bumpRosterForStudent } from '../credentials/roster.ts';
import { suspendStudentCredentials } from '../credentials/service.ts';
import { hashCandidates, normaliseValue, patternFromSettings } from '../credentials/values.ts';
import {
  STUDENT_SELECT,
  assertNotMerged,
  centerToday,
  cursorWithUuid,
  likeEscape,
  listAssignments,
  listEnrollments,
  loadEnrollment,
  loadStudentRow,
  normaliseName,
  resolveStudent,
  toStudent,
  type StudentRow,
} from './common.ts';
import { findDuplicates, type DuplicateInput } from './duplicates.ts';

/**
 * Student register service (WP-C5): FR-057 minimum data, FR-058 duplicate warning, FR-059 status
 * lifecycle, FR-061 enrollments, FR-062 drafts, FR-114 consent reference / gate, DATA-003, DATA-022.
 * Audit summaries carry IDs, statuses and flags only - never names (API-017, SEC-030).
 */

export interface StudentDeps {
  config: AppConfig;
  settings: SettingsService;
}

async function consentGateOn(tx: Tx, settings: SettingsService): Promise<boolean> {
  return (await settings.resolve(tx, null)).values.consent_gate;
}

/**
 * FR-034: a newly chosen personal symbol must be in the HQ-approved set (`allowed_student_symbols`,
 * a subset of STUDENT_SYMBOLS). The request schema already restricts values to the documented set.
 */
async function assertSymbolAllowed(
  tx: Tx,
  settings: SettingsService,
  symbol: string | null | undefined,
): Promise<void> {
  if (symbol === null || symbol === undefined) return;
  const allowed: readonly string[] = (await settings.resolve(tx, null)).values
    .allowed_student_symbols;
  if (!allowed.includes(symbol)) {
    throw unprocessable('This symbol is not offered by HQ', [
      { path: 'symbol', message: 'Not in the allowed symbols', code: 'symbol_not_allowed' },
    ]);
  }
}

async function assertCenterUsable(tx: Tx, centerId: string): Promise<void> {
  const { rows } = await tx.query<{ status: string }>(
    'SELECT status FROM center WHERE center_id = $1',
    [centerId],
  );
  if (!rows[0]) throw notFound();
  if (rows[0].status !== 'active') {
    throw unprocessable('The center is inactive', [
      { path: 'center_id', message: 'Center is inactive', code: 'center_inactive' },
    ]);
  }
}

async function assertProgramsExist(tx: Tx, programIds: string[], path: string): Promise<void> {
  if (programIds.length === 0) return;
  const { rows } = await tx.query<{ program_id: string }>(
    'SELECT program_id FROM program WHERE program_id = ANY($1::uuid[])',
    [programIds],
  );
  const known = new Set(rows.map((r) => r.program_id));
  const missing = programIds.filter((p) => !known.has(p));
  if (missing.length > 0) {
    throw unprocessable(
      'Unknown program',
      missing.map((p) => ({ path, message: `Unknown program ${p}`, code: 'unknown_program' })),
    );
  }
}

async function assertStudentNumberFree(
  tx: Tx,
  studentNumber: string,
  exceptStudentId: string | null,
): Promise<void> {
  const { rows } = await tx.query(
    `SELECT 1 FROM student WHERE student_number = $1 AND status IN ('active', 'inactive')
        AND ($2::uuid IS NULL OR student_id <> $2) LIMIT 1`,
    [studentNumber, exceptStudentId],
  );
  if (rows.length > 0) {
    throw conflict(
      'This student number is already used by another student',
      'student_number_in_use',
    );
  }
}

/** The partial unique index on student_number (active/inactive rows) as a readable 409. */
function studentNumberConflict(err: unknown): AppError | null {
  const e = err as { code?: string; constraint?: string };
  if (e?.code === '23505' && e.constraint === 'student_number_active_key') {
    return conflict(
      'This student number is already used by another student',
      'student_number_in_use',
    );
  }
  return null;
}

/** FR-058: 409 possible_duplicate unless staff confirmed 'different student'. */
async function assertNoDuplicates(
  tx: Tx,
  user: UserPrincipal,
  input: DuplicateInput,
): Promise<void> {
  const candidates = await findDuplicates(tx, user, input);
  if (candidates.length === 0) return;
  throw new AppError('conflict', {
    detail: 'Possible duplicate students found; confirm that this is a different student',
    code: 'possible_duplicate',
    errors: candidates.map((c) => ({
      path: 'confirm_not_duplicate',
      message: `Possible duplicate of student ${c.student_id}`,
      code: c.same_center ? 'possible_duplicate_same_center' : 'possible_duplicate_other_center',
    })),
  });
}

/**
 * Enrollments that let the student scan at the center today: the same window the scan pipeline uses
 * (bkl_scan_student_facts) - started, and not ended before today (BR-ATT-003).
 */
async function enrollmentsInForceToday(
  tx: Tx,
  studentId: string,
  centerId: string,
): Promise<number> {
  const today = await centerToday(tx, centerId);
  const { rows } = await tx.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM program_enrollment
      WHERE student_id = $1 AND center_id = $2 AND start_date <= $3::date
        AND (end_date IS NULL OR end_date >= $3::date)
        AND (status = 'active' OR end_date IS NOT NULL)`,
    [studentId, centerId, today],
  );
  return rows[0]!.n;
}

/** Active (or not yet ended) enrollments at the student's home center. */
async function activeEnrollmentCount(tx: Tx, studentId: string, centerId: string): Promise<number> {
  const { rows } = await tx.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM program_enrollment
      WHERE student_id = $1 AND center_id = $2 AND status = 'active'`,
    [studentId, centerId],
  );
  return rows[0]!.n;
}

/** VR-06 / FR-114: what an active (scannable) record must have. */
function completenessErrors(args: {
  homeCenterId: string | null;
  enrollments: number;
  consentReference: string | null;
  gate: boolean;
}): ProblemFieldError[] {
  const errors: ProblemFieldError[] = [];
  if (!args.homeCenterId) {
    errors.push({ path: 'center_id', message: 'A home center is required', code: 'required' });
  }
  if (args.enrollments === 0) {
    errors.push({
      path: 'programs',
      message: 'At least one program enrollment is required',
      code: 'required',
    });
  }
  if (args.gate && !args.consentReference) {
    errors.push({
      path: 'consent_reference',
      message: 'A consent reference is required before the student can be active',
      code: 'consent_missing',
    });
  }
  return errors;
}

// ---------------------------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------------------------

export async function listStudents(
  tx: Tx,
  deps: StudentDeps,
  user: UserPrincipal,
  q: StudentsListQuery,
): Promise<{ items: Student[]; next_cursor: string | null }> {
  const scope = scopedCenters(user, 'students.read', q.center_id);
  const cursor = cursorWithUuid(q.cursor);
  const params: unknown[] = [];
  const p = (v: unknown) => {
    params.push(v);
    return `$${params.length}`;
  };
  const where: string[] = [];
  const includeFormer = q.include_former === true;
  if (!scope.all) {
    where.push(`EXISTS (SELECT 1 FROM student_center_assignment a
                         WHERE a.student_id = s.student_id AND a.center_id = ANY(${p(scope.centerIds)}::uuid[])
                           ${includeFormer ? '' : 'AND a.valid_to IS NULL'})`);
  }
  // An all-centers caller without a center filter sees every student (their current center shown).
  if (q.status === 'draft') where.push(`s.record_state = 'draft'`);
  else if (q.status === 'inactive')
    where.push(`s.status = 'inactive' AND s.record_state = 'complete'`);
  else if (q.status) where.push(`s.status = ${p(q.status)}`);
  else where.push(`s.status <> 'merged'`);
  if (q.program_id) {
    where.push(`EXISTS (SELECT 1 FROM program_enrollment e WHERE e.student_id = s.student_id
                          AND e.program_id = ${p(q.program_id)} AND e.status = 'active')`);
  }
  // DOC-046 §9 reconciliation / FR-114: students without a consent reference.
  if (q.consent_missing === true) where.push('s.consent_reference IS NULL');
  if (q.q) {
    const term = normaliseName(q.q);
    const like = `%${likeEscape(term)}%`;
    const alternatives = [
      `s.display_name ILIKE ${p(like)}`,
      `s.display_name_alt ILIKE $${params.length}`,
      `s.short_display_name ILIKE $${params.length}`,
      `s.student_number = ${p(term)}`,
    ];
    // Code search: hash the term the way the center normalises codes (scanned or typed). A center
    // whose pattern is not usable simply gets no code matches; name search still works.
    let hashes: Buffer[] = [];
    try {
      const pattern = patternFromSettings(
        (await deps.settings.resolve(tx, q.center_id ?? null)).values.scan_pattern,
      );
      hashes = (['scanned', 'typed'] as const)
        .map((mode) => normaliseValue(pattern, term, mode))
        .filter((r): r is { ok: true; value: string } => r.ok)
        .flatMap((r) => hashCandidates(deps.config, r.value));
    } catch (err) {
      if (!(err instanceof AppError)) throw err;
    }
    if (hashes.length > 0) {
      alternatives.push(`EXISTS (SELECT 1 FROM credential_assignment ca
                                  JOIN scan_credential c ON c.credential_id = ca.credential_id
                                 WHERE ca.student_id = s.student_id AND c.value_hash = ANY(${p(hashes)}::bytea[]))`);
    }
    where.push(`(${alternatives.join(' OR ')})`);
  }
  if (cursor) {
    where.push(`(s.display_name, s.student_id) > (${p(String(cursor.k))}, ${p(cursor.id)}::uuid)`);
  }
  const { rows } = await tx.query<StudentRow>(
    `${STUDENT_SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
      ORDER BY s.display_name, s.student_id LIMIT ${p(q.limit + 1)}`,
    params,
  );
  const result = page(rows, q.limit, (r) => ({ k: r.display_name, id: r.student_id }));
  return { items: result.items.map(toStudent), next_cursor: result.next_cursor };
}

async function scanReadiness(
  tx: Tx,
  settings: SettingsService,
  row: StudentRow,
): Promise<StudentDetail['scan_readiness']> {
  const issues: ScanReadinessIssue[] = [];
  if (row.status !== 'active' || row.record_state !== 'complete') issues.push('not_active');
  if (!row.home_center_id) issues.push('no_home_center');
  else if ((await enrollmentsInForceToday(tx, row.student_id, row.home_center_id)) === 0) {
    issues.push('no_active_enrollment');
  }
  const { rows } = await tx.query(
    `SELECT 1 FROM credential_assignment ca JOIN scan_credential c ON c.credential_id = ca.credential_id
      WHERE ca.student_id = $1 AND ca.valid_to IS NULL AND c.status = 'active' LIMIT 1`,
    [row.student_id],
  );
  if (rows.length === 0) issues.push('no_active_credential');
  if (!row.consent_reference && (await consentGateOn(tx, settings))) issues.push('consent_missing');
  return { ready: issues.length === 0, issues };
}

export async function studentDetail(
  tx: Tx,
  settings: SettingsService,
  row: StudentRow,
): Promise<StudentDetail> {
  const merged = await tx.query<{ student_id: string }>(
    'SELECT student_id FROM student WHERE merged_into = $1 ORDER BY student_id',
    [row.student_id],
  );
  return {
    ...toStudent(row),
    enrollments: await listEnrollments(tx, row.student_id),
    assignments: await listAssignments(tx, row.student_id),
    merged_from: merged.rows.map((r) => r.student_id),
    scan_readiness: await scanReadiness(tx, settings, row),
  };
}

export async function getStudent(
  tx: Tx,
  deps: StudentDeps,
  user: UserPrincipal,
  studentId: string,
): Promise<StudentDetail> {
  const row = await resolveStudent(tx, user, studentId, 'students.read', 'read');
  return studentDetail(tx, deps.settings, row);
}

export async function studentCounts(
  tx: Tx,
  user: UserPrincipal,
  centerId: string | undefined,
): Promise<StudentCounts> {
  const scope = scopedCenters(user, 'students.read', centerId);
  const { rows } = await tx.query<Omit<StudentCounts, 'center_id'>>(
    `SELECT count(*) FILTER (WHERE s.status = 'active')::int AS active,
            count(*) FILTER (WHERE s.status = 'inactive' AND s.record_state = 'complete')::int AS inactive,
            count(*) FILTER (WHERE s.status = 'withdrawn')::int AS withdrawn,
            count(*) FILTER (WHERE s.record_state = 'draft')::int AS draft
       FROM student s
      WHERE s.status <> 'merged'
        AND EXISTS (SELECT 1 FROM student_center_assignment a
                     WHERE a.student_id = s.student_id AND a.valid_to IS NULL
                       AND ($1::boolean OR a.center_id = ANY($2::uuid[])))`,
    [scope.all, scope.centerIds],
  );
  return { center_id: centerId ?? null, ...rows[0]! };
}

// ---------------------------------------------------------------------------------------------
// Create
// ---------------------------------------------------------------------------------------------

/** FR-057 / FR-058 / FR-062 / FR-114: create a student with the minimum data set. */
export async function createStudent(
  tx: Tx,
  deps: StudentDeps,
  request: FastifyRequest,
  user: UserPrincipal,
  body: CreateStudentBody,
): Promise<StudentDetail> {
  await assertCenterUsable(tx, body.center_id);
  await assertProgramsExist(
    tx,
    body.programs.map((pr) => pr.program_id),
    'programs',
  );
  const today = await centerToday(tx, body.center_id);
  const assignedFrom = body.assigned_from ?? today;
  if (assignedFrom > today) {
    throw unprocessable('The home-center start cannot be in the future', [
      { path: 'assigned_from', message: 'Not after today', code: 'future_date' },
    ]);
  }
  const displayName = normaliseName(body.display_name);
  const displayNameAlt = body.display_name_alt ? normaliseName(body.display_name_alt) : null;
  if (body.student_number) await assertStudentNumberFree(tx, body.student_number, null);
  await assertSymbolAllowed(tx, deps.settings, body.symbol);

  const gate = await consentGateOn(tx, deps.settings);
  if (!body.draft) {
    if (body.status === 'inactive' && !body.inactive_reason) {
      throw unprocessable('A reason is required for an inactive student', [
        { path: 'inactive_reason', message: 'Required', code: 'required' },
      ]);
    }
    const errors = completenessErrors({
      homeCenterId: body.center_id,
      enrollments: body.programs.length,
      consentReference: body.consent_reference ?? null,
      gate: gate && body.status === 'active',
    });
    if (errors.length > 0) {
      throw unprocessable(
        'Fill in the required fields or save as a draft',
        errors,
        'incomplete_record',
      );
    }
  }

  if (!body.confirm_not_duplicate) {
    await assertNoDuplicates(tx, user, {
      names: [displayName, ...(displayNameAlt ? [displayNameAlt] : [])],
      studentNumber: body.student_number,
      centerId: body.center_id,
    });
  }

  const status = body.draft ? 'inactive' : body.status;
  const { rows } = await tx
    .query<{ student_id: string }>(
      `INSERT INTO student (display_name, display_name_alt, short_display_name, student_number, status,
                          inactive_reason, consent_reference, record_state, created_by, symbol)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING student_id`,
      [
        displayName,
        displayNameAlt,
        normaliseName(body.short_display_name),
        body.student_number ?? null,
        status,
        status === 'inactive' && !body.draft ? (body.inactive_reason ?? null) : null,
        body.consent_reference ?? null,
        body.draft ? 'draft' : 'complete',
        user.userId,
        body.symbol ?? null,
      ],
    )
    .catch((err: unknown) => {
      // A concurrent create with the same number passed the check above (partial unique index).
      throw studentNumberConflict(err) ?? err;
    });
  const studentId = rows[0]!.student_id;
  await tx.query(
    `INSERT INTO student_center_assignment (student_id, center_id, valid_from, reason, created_by)
     VALUES ($1, $2, $3, 'enrolled', $4)`,
    [studentId, body.center_id, assignedFrom, user.userId],
  );
  for (const pr of body.programs) {
    await tx.query(
      `INSERT INTO program_enrollment (student_id, program_id, center_id, start_date, created_by)
       VALUES ($1, $2, $3, $4, $5)`,
      [studentId, pr.program_id, body.center_id, pr.start_date, user.userId],
    );
  }
  await writeAudit(tx, {
    ...requestActor(request),
    action: body.draft ? 'student.draft_created' : 'student.created',
    objectType: 'student',
    objectId: studentId,
    centerId: body.center_id,
    after: {
      status: body.draft ? 'draft' : status,
      center_id: body.center_id,
      program_ids: body.programs.map((pr) => pr.program_id),
      has_student_number: Boolean(body.student_number),
      has_consent_reference: Boolean(body.consent_reference),
      has_symbol: Boolean(body.symbol),
      duplicate_warning_confirmed: body.confirm_not_duplicate,
    },
  });
  const row = await loadStudentRow(tx, studentId);
  return studentDetail(tx, deps.settings, row!);
}

// ---------------------------------------------------------------------------------------------
// Update (fields and status lifecycle)
// ---------------------------------------------------------------------------------------------

type ApiFrom = 'draft' | 'active' | 'inactive' | 'withdrawn';

/** FR-059 status moves (merged is system only; history is never deleted). */
const STATUS_MOVES: Readonly<Record<ApiFrom, readonly string[]>> = {
  draft: ['active', 'withdrawn'],
  active: ['inactive', 'withdrawn'],
  inactive: ['active', 'withdrawn'],
  withdrawn: ['active'],
};

export async function updateStudent(
  tx: Tx,
  deps: StudentDeps,
  request: FastifyRequest,
  user: UserPrincipal,
  studentId: string,
  body: UpdateStudentBody,
  version: number | undefined,
): Promise<StudentDetail> {
  const current = await resolveStudent(tx, user, studentId, 'students.write', 'write', true);
  assertNotMerged(current);
  assertVersion(version, current.version);
  const from: ApiFrom = current.record_state === 'draft' ? 'draft' : (current.status as ApiFrom);

  const next = {
    display_name:
      body.display_name !== undefined ? normaliseName(body.display_name) : current.display_name,
    display_name_alt:
      body.display_name_alt !== undefined
        ? body.display_name_alt === null
          ? null
          : normaliseName(body.display_name_alt)
        : current.display_name_alt,
    short_display_name:
      body.short_display_name !== undefined
        ? normaliseName(body.short_display_name)
        : current.short_display_name,
    student_number:
      body.student_number !== undefined ? body.student_number : current.student_number,
    consent_reference:
      body.consent_reference !== undefined ? body.consent_reference : current.consent_reference,
    symbol: body.symbol !== undefined ? body.symbol : current.symbol,
    status: current.status as string,
    record_state: current.record_state as string,
    inactive_reason: current.inactive_reason,
  };

  let toStatus: string | null = null;
  if (body.status !== undefined && body.status !== from) {
    if (!STATUS_MOVES[from].includes(body.status)) {
      throw conflict(`A ${from} student cannot become ${body.status}`, 'invalid_status_transition');
    }
    toStatus = body.status;
    next.status = body.status;
    next.record_state = 'complete';
    next.inactive_reason = null;
    if (body.status === 'inactive') {
      if (!body.inactive_reason) {
        throw unprocessable('A reason is required for an inactive student', [
          { path: 'inactive_reason', message: 'Required', code: 'required' },
        ]);
      }
      next.inactive_reason = body.inactive_reason;
    }
  } else if (body.inactive_reason !== undefined) {
    if (from !== 'inactive') {
      throw unprocessable('Only an inactive student has an inactive reason', [
        { path: 'inactive_reason', message: 'Not inactive', code: 'not_inactive' },
      ]);
    }
    next.inactive_reason = body.inactive_reason;
  }

  // The number is unique among records in use (active/inactive, incl. drafts): check it when it
  // changes, and when a withdrawn record comes back into use with its old number.
  if (
    next.student_number &&
    (next.student_number !== current.student_number ||
      (current.status === 'withdrawn' && next.status !== 'withdrawn'))
  ) {
    await assertStudentNumberFree(tx, next.student_number, studentId);
  }

  if (next.symbol !== current.symbol) await assertSymbolAllowed(tx, deps.settings, next.symbol);

  // FR-058: a renamed record is checked for look-alikes like a new one (never merged automatically).
  const renamed =
    next.display_name !== current.display_name ||
    (next.display_name_alt !== null && next.display_name_alt !== current.display_name_alt);
  if (renamed && !body.confirm_not_duplicate && current.home_center_id) {
    await assertNoDuplicates(tx, user, {
      names: [next.display_name, ...(next.display_name_alt ? [next.display_name_alt] : [])],
      centerId: current.home_center_id,
      excludeStudentId: studentId,
    });
  }

  const gate = await consentGateOn(tx, deps.settings);
  if (next.status === 'active' && next.record_state === 'complete') {
    const enrollments = current.home_center_id
      ? await activeEnrollmentCount(tx, studentId, current.home_center_id)
      : 0;
    const errors = completenessErrors({
      homeCenterId: current.home_center_id,
      enrollments,
      consentReference: next.consent_reference,
      gate,
    });
    // An already active student only needs to stay consistent with the consent gate.
    const relevant =
      toStatus === 'active'
        ? errors
        : errors.filter((e) => e.code === 'consent_missing' && body.consent_reference === null);
    if (relevant.length > 0) {
      throw unprocessable(
        'The student cannot be active without the required fields',
        relevant,
        'incomplete_record',
      );
    }
  }

  const changed: string[] = [];
  for (const k of [
    'display_name',
    'display_name_alt',
    'short_display_name',
    'student_number',
    'consent_reference',
    'symbol',
    'inactive_reason',
  ] as const) {
    if (next[k] !== current[k]) changed.push(k);
  }
  if (toStatus === null && changed.length === 0) {
    return studentDetail(tx, deps.settings, current);
  }

  await tx
    .query(
      `UPDATE student SET display_name = $2, display_name_alt = $3, short_display_name = $4,
            student_number = $5, consent_reference = $6, status = $7, record_state = $8,
            inactive_reason = $9, symbol = $10
      WHERE student_id = $1`,
      [
        studentId,
        next.display_name,
        next.display_name_alt,
        next.short_display_name,
        next.student_number,
        next.consent_reference,
        next.status,
        next.record_state,
        next.inactive_reason,
        next.symbol,
      ],
    )
    .catch((err: unknown) => {
      throw studentNumberConflict(err) ?? err;
    });

  const effects: Record<string, number> = {};
  if (toStatus === 'withdrawn') {
    // Track 8 W12: enrollments end and codes stop working; history stays readable.
    const today = await centerToday(tx, current.home_center_id);
    const ended = await tx.query(
      `UPDATE program_enrollment SET status = 'ended', end_date = greatest($2::date, start_date)
        WHERE student_id = $1 AND status = 'active'`,
      [studentId, today],
    );
    effects.ended_enrollments = ended.rowCount ?? 0;
    const suspended = await suspendStudentCredentials(tx, studentId, 'student_withdrawn');
    effects.suspended_credentials = suspended.count;
  }

  // The station roster carries the short name and the personal symbol (FR-034): either change is a
  // roster change for the home center.
  if (toStatus !== null || changed.includes('short_display_name') || changed.includes('symbol')) {
    await bumpRosterForStudent(tx, studentId, [current.home_center_id]);
  }

  const before: Record<string, unknown> = {};
  const after: Record<string, unknown> = {};
  for (const k of changed) {
    if (k === 'inactive_reason') {
      before[k] = current.inactive_reason;
      after[k] = next.inactive_reason;
    } else if (k === 'symbol') {
      // A symbol code is not a name; it is recorded so staff can see what the station showed.
      before.symbol = current.symbol;
      after.symbol = next.symbol;
    } else if (k === 'student_number' || k === 'consent_reference') {
      before[`has_${k}`] = current[k] !== null;
      after[`has_${k}`] = next[k] !== null;
    } else {
      before[k] = '[changed]';
      after[k] = '[changed]';
    }
  }
  if (toStatus !== null) {
    before.status = from;
    after.status = toStatus;
  }
  await writeAudit(tx, {
    ...requestActor(request),
    action: toStatus !== null ? 'student.status_changed' : 'student.updated',
    objectType: 'student',
    objectId: studentId,
    centerId: current.home_center_id,
    before,
    after: { ...after, ...effects },
    reason: body.reason ?? (toStatus === 'inactive' ? next.inactive_reason : null),
  });
  const row = await loadStudentRow(tx, studentId);
  return studentDetail(tx, deps.settings, row!);
}

// ---------------------------------------------------------------------------------------------
// Enrollments (FR-061)
// ---------------------------------------------------------------------------------------------

export async function getEnrollments(
  tx: Tx,
  user: UserPrincipal,
  studentId: string,
): Promise<Enrollment[]> {
  await resolveStudent(tx, user, studentId, 'students.read', 'read');
  return listEnrollments(tx, studentId);
}

export async function addEnrollment(
  tx: Tx,
  request: FastifyRequest,
  user: UserPrincipal,
  studentId: string,
  body: CreateEnrollmentBody,
): Promise<Enrollment> {
  const student = await resolveStudent(tx, user, studentId, 'students.write', 'write', true);
  assertNotMerged(student);
  const centerId = student.home_center_id;
  if (!centerId) throw conflict('The student has no current home center', 'no_home_center');
  await assertProgramsExist(tx, [body.program_id], 'program_id');
  const existing = await tx.query(
    `SELECT 1 FROM program_enrollment
      WHERE student_id = $1 AND program_id = $2 AND center_id = $3 AND status = 'active'`,
    [studentId, body.program_id, centerId],
  );
  if (existing.rows.length > 0) {
    throw conflict(
      'The student already has an active enrollment in this program',
      'enrollment_exists',
    );
  }
  const { rows } = await tx.query<{ enrollment_id: string }>(
    `INSERT INTO program_enrollment (student_id, program_id, center_id, start_date, created_by)
     VALUES ($1, $2, $3, $4, $5) RETURNING enrollment_id`,
    [studentId, body.program_id, centerId, body.start_date, user.userId],
  );
  const enrollmentId = rows[0]!.enrollment_id;
  await bumpRosterForStudent(tx, studentId, [centerId]);
  await writeAudit(tx, {
    ...requestActor(request),
    action: 'enrollment.created',
    objectType: 'program_enrollment',
    objectId: enrollmentId,
    centerId,
    after: { student_id: studentId, program_id: body.program_id, start_date: body.start_date },
  });
  return (await loadEnrollment(tx, enrollmentId))!;
}

export async function endEnrollment(
  tx: Tx,
  request: FastifyRequest,
  user: UserPrincipal,
  studentId: string,
  enrollmentId: string,
  body: EndEnrollmentBody,
  version: number | undefined,
): Promise<Enrollment> {
  const student = await resolveStudent(tx, user, studentId, 'students.write', 'write', true);
  assertNotMerged(student);
  const enrollment = await loadEnrollment(tx, enrollmentId, true);
  if (!enrollment || enrollment.student_id !== studentId) throw notFound();
  assertVersion(version, enrollment.version);
  if (enrollment.status !== 'active') {
    throw conflict('The enrollment has already ended', 'enrollment_ended');
  }
  if (body.end_date < enrollment.start_date) {
    throw unprocessable('The end date cannot be before the start date', [
      { path: 'end_date', message: 'Before start date', code: 'before_start' },
    ]);
  }
  await tx.query(
    `UPDATE program_enrollment SET status = 'ended', end_date = $2 WHERE enrollment_id = $1`,
    [enrollmentId, body.end_date],
  );
  await bumpRosterForStudent(tx, studentId, [enrollment.center_id]);
  await writeAudit(tx, {
    ...requestActor(request),
    action: 'enrollment.ended',
    objectType: 'program_enrollment',
    objectId: enrollmentId,
    centerId: enrollment.center_id,
    before: { status: 'active' },
    after: { status: 'ended', end_date: body.end_date, student_id: studentId },
  });
  return (await loadEnrollment(tx, enrollmentId))!;
}
