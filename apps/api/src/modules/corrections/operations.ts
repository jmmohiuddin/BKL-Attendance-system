import {
  businessDate as toBusinessDate,
  correctionNeedsConfirmation,
  dayCloseInstant,
  durationSeconds,
  gapSecondsOf,
  isDayCloseDue,
  openSession,
  transitionSession,
  validateConvertRepeat,
  validateManualArrival,
  validateManualDeparture,
  type CorrectionType,
  type SessionFlag,
  type SessionSnapshot,
  type TransitionResult,
} from '@bkl/domain';
import type { CorrectionRequest, CorrectionSource, OutboxEventType } from '@bkl/contracts';
import type { Tx } from '../../core/db/tx.ts';
import { AppError, assertVersion, conflict, notFound } from '../../core/errors/problem.ts';
import type { SettingsService } from '../../core/settings/service.ts';
import {
  insertEvent,
  insertSession as insertSessionRow,
  loadCenterConfig,
  lockedSessions,
  lockStudent,
  newId,
  setEventStatus,
  toSnapshot,
  writeSnapshot as writeSnapshotRow,
  type CenterAttendanceConfig,
  type SessionRow,
} from '../attendance/repo.ts';

/**
 * Storage form of a snapshot: the session table keeps a stay only for Closed sessions
 * (attendance_session_duration). A voided visit drops it; a visit restored to Closed by a void
 * reversal gets it back from its times.
 */
function storable(s: SessionSnapshot): SessionSnapshot {
  if (s.state !== 'Closed') return s.durationSeconds === null ? s : { ...s, durationSeconds: null };
  if (s.durationSeconds !== null || !s.departureAt) return s;
  const stay = durationSeconds(s.arrivalAt, s.departureAt) - gapSecondsOf(s.gaps);
  return stay > 0 ? { ...s, durationSeconds: stay } : s;
}

const writeSnapshot: typeof writeSnapshotRow = (tx, s, opts) =>
  writeSnapshotRow(tx, storable(s), opts);
const insertSession: typeof insertSessionRow = (tx, s, opts) =>
  insertSessionRow(tx, storable(s), opts);

/**
 * Correction operations (BR-ATT-021..025, FR-045..FR-049, FR-052, VR-01..VR-03). Each request is
 * PLANNED first (locks, validation against the current ledger) and APPLIED only when the authority
 * matrix allows it directly or when an approver approves it - a pending correction is re-planned at
 * approval time, so it is validated against the ledger as it is then (FR-053).
 *
 * Ledger rules (IMP-009, BR-ATT-024/028): events are never updated except effective -> voided |
 * superseded; every new event carries the correction id (so a late offline sync never rebuilds a
 * staff-touched day, INTEGRATION_CONTRACTS §11); sessions are derived rows updated through the
 * domain state machine.
 */

export type LiveSessionEvent = 'session.opened' | 'session.closed' | 'session.updated';

export interface AppliedChange {
  /** The session holding the result (a new session for add_arrival and move_student). */
  session: SessionRow;
  outbox: OutboxEventType;
  live: LiveSessionEvent;
  /** Other sessions changed by the same correction (the voided original of a move). */
  others: Array<{ session: SessionRow; outbox: OutboxEventType; live: LiveSessionEvent }>;
  summary: Record<string, unknown>;
}

export interface Plan {
  type: CorrectionType;
  centerId: string;
  studentId: string;
  sessionId: string | null;
  businessDate: string;
  baseVersion: number | null;
  targetIds: string[];
  before: Record<string, unknown>;
  /** What the change will do, stored in after_value next to the request. */
  preview: Record<string, unknown>;
  source: CorrectionSource;
  sourceRef: string | null;
  needsConfirmation: boolean;
  cfg: CenterAttendanceConfig;
  apply(args: {
    correctionId: string;
    periodLocked: boolean;
    actorId: string;
  }): Promise<AppliedChange>;
}

export interface PlanContext {
  tx: Tx;
  settings: SettingsService;
  now: Date;
  /** Permission check for the center of the target (out of scope -> 404, missing -> 403). */
  authorize: (centerId: string) => void;
}

// ---------------------------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------------------------

const STATE_CONFLICTS = new Set([
  'session_not_open_or_incomplete',
  'open_session_exists',
  'invalid_transition',
  'nothing_to_reverse',
]);

/** 422 for impossible values (VR-01..VR-03), 409 for a session in the wrong state. */
export function refused(code: string, path: string, detail?: string): AppError {
  if (STATE_CONFLICTS.has(code)) {
    return new AppError('conflict', { code, detail: detail ?? humanise(code) });
  }
  return new AppError('validation-error', {
    status: 422,
    code,
    detail: detail ?? humanise(code),
    errors: [{ path, message: code }],
  });
}

function humanise(code: string): string {
  const text: Record<string, string> = {
    time_in_future: 'The time cannot be in the future',
    outside_attendance_day: 'The time is outside the attendance day',
    open_session_exists: 'The student already has an open visit at this center',
    session_not_open_or_incomplete: 'Only an open or incomplete visit can get a departure',
    departure_not_after_arrival: 'The departure must be later than the arrival',
    after_day_close: 'The time is after the day close of the visit',
    not_an_ignored_repeat: 'The scan is not an ignored repeat',
    repeat_not_for_this_session: 'The repeat scan does not belong to this visit',
    arrival_changes_attendance_day: 'The new arrival would move the visit to another day',
    invalid_transition: 'The visit is not in a state that allows this change',
    nothing_to_reverse: 'There is nothing to reverse',
    confirmation_required: 'This change needs an explicit confirmation',
    student_not_at_center: 'The student does not belong to this center on that day',
    student_inactive: 'The student is not active',
    guest_note_required: 'A guest visit needs a note explaining the visit',
    student_merged: 'The student record was merged into another record',
    overlaps_existing_session: 'The times overlap another visit of the student',
    existing_record: 'The student already has a visit on that day',
    same_student: 'The visit already belongs to this student',
    no_change: 'The new values equal the current ones',
    scan_not_found: 'The scan was not found',
    already_converted: 'The repeat scan was already converted',
    session_voided: 'The visit is voided',
    not_voided: 'Only a voided visit can be restored',
    no_departure: 'The visit has no departure to void',
  };
  return text[code] ?? code;
}

function fromTransition(t: TransitionResult, path: string): SessionSnapshot {
  if (!t.ok) throw refused(t.error, path);
  return t.session;
}

function firstError(errors: readonly string[], path: string): void {
  const e = errors[0];
  if (e) throw refused(e, path);
}

// ---------------------------------------------------------------------------------------------
// Shared lookups
// ---------------------------------------------------------------------------------------------

interface StudentFactsRow {
  student_status: string;
  assigned_to_center: boolean;
  enrollment_ids: string[];
}

async function studentFacts(
  tx: Tx,
  studentId: string,
  centerId: string,
  date: string,
  path: string,
  /** BR-ATT-004: the center allows guest visits; an unassigned active student is then a guest. */
  guestAllowed = false,
): Promise<StudentFactsRow> {
  const { rows } = await tx.query<StudentFactsRow>(
    `SELECT student_status, assigned_to_center, enrollment_ids
       FROM bkl_scan_student_facts($1, $2, $3)`,
    [studentId, centerId, date],
  );
  const f = rows[0];
  if (!f) throw notFound();
  if (f.student_status === 'merged') throw refused('student_merged', path);
  if (!f.assigned_to_center) {
    if (!guestAllowed) throw refused('student_not_at_center', path);
    // A guest must be an active student (of another center); never a draft, inactive or withdrawn one.
    if (f.student_status !== 'active') throw refused('student_inactive', path);
  }
  return f;
}

async function probeSession(
  tx: Tx,
  sessionId: string,
): Promise<{ center_id: string; student_id: string }> {
  const { rows } = await tx.query<{ center_id: string; student_id: string }>(
    'SELECT center_id, student_id FROM attendance_session WHERE session_id = $1',
    [sessionId],
  );
  const r = rows[0];
  if (!r) throw notFound();
  return r;
}

/** Lock the students (in a fixed order, IMP-010) and the target session; check its version. */
async function lockTarget(
  ctx: PlanContext,
  sessionId: string,
  version: number,
  alsoLock: readonly string[] = [],
): Promise<{ row: SessionRow; cfg: CenterAttendanceConfig }> {
  const probe = await probeSession(ctx.tx, sessionId);
  ctx.authorize(probe.center_id);
  const students = [...new Set([probe.student_id, ...alsoLock])].sort();
  for (const s of students) {
    if (!(await lockStudent(ctx.tx, s))) throw notFound();
  }
  const row = (
    await lockedSessions(ctx.tx, probe.student_id, probe.center_id, 's.session_id = $3', [
      sessionId,
    ])
  )[0];
  if (!row) throw notFound();
  assertVersion(version, row.version);
  const cfg = await loadCenterConfig(ctx.tx, ctx.settings, probe.center_id);
  return { row, cfg };
}

/** Non-voided sessions of the student on that day overlapping [from, to) (open end = +inf). */
async function overlappingSessions(
  tx: Tx,
  studentId: string,
  centerId: string,
  date: string,
  from: Date,
  to: Date | null,
  excludeSessionId: string | null,
): Promise<SessionRow[]> {
  const sameDay = await lockedSessions(
    tx,
    studentId,
    centerId,
    `s.business_date = $3 AND s.state <> 'voided' AND ($4::uuid IS NULL OR s.session_id <> $4)`,
    [date, excludeSessionId],
  );
  const end = to ? to.getTime() : Number.POSITIVE_INFINITY;
  return sameDay.filter((s) => {
    const sEnd = s.departure_time ? s.departure_time.getTime() : Number.POSITIVE_INFINITY;
    return from.getTime() < sEnd && s.arrival_time.getTime() < end;
  });
}

/**
 * Existing records a new visit would collide with (FR-105 keep-or-correct, BR-ATT-011): overlapping
 * visits, or under policy P1 (one visit per day) any visit of that day.
 */
export async function existingRecords(
  tx: Tx,
  cfg: CenterAttendanceConfig,
  studentId: string,
  date: string,
  from: Date,
  to: Date | null,
): Promise<SessionRow[]> {
  if (cfg.rule.multiVisitPolicy === 'P1') {
    return lockedSessions(
      tx,
      studentId,
      cfg.centerId,
      `s.business_date = $3 AND s.state <> 'voided'`,
      [date],
    );
  }
  return overlappingSessions(tx, studentId, cfg.centerId, date, from, to, null);
}

async function openSessionsOf(
  tx: Tx,
  studentId: string,
  centerId: string,
  exclude: string | null,
): Promise<SessionRow[]> {
  return lockedSessions(
    tx,
    studentId,
    centerId,
    `s.state = 'open' AND ($3::uuid IS NULL OR s.session_id <> $3)`,
    [exclude],
  );
}

export function sessionSummary(r: SessionRow): Record<string, unknown> {
  return {
    session_id: r.session_id,
    student_id: r.student_id,
    business_date: r.business_date,
    state: r.state,
    arrival_event_id: r.arrival_event_id,
    departure_event_id: r.departure_event_id,
    arrival_time: r.arrival_time.toISOString(),
    departure_time: r.departure_time ? r.departure_time.toISOString() : null,
    flags: r.flags,
    departure_unknown: r.departure_unknown,
    version: r.version,
  };
}

function withFlags(flags: readonly SessionFlag[], ...add: (SessionFlag | null)[]): SessionFlag[] {
  const out = [...flags];
  for (const f of add) if (f && !out.includes(f)) out.push(f);
  return out;
}

/** Events of a voided visit: arrival, departure and P3 re-entry arrivals inside it. */
async function visitEventIds(tx: Tx, row: SessionRow): Promise<string[]> {
  const { rows } = await tx.query<{ attendance_event_id: string }>(
    `SELECT e.attendance_event_id
       FROM attendance_event e JOIN attendance_event d ON d.attendance_event_id = e.supersedes
      WHERE e.student_id = $1 AND e.center_id = $2 AND e.business_date = $3 AND e.type = 'arrival'
        AND e.status = 'effective' AND d.type = 'departure'
        AND d.effective_time >= $4 AND ($5::timestamptz IS NULL OR d.effective_time <= $5)`,
    [row.student_id, row.center_id, row.business_date, row.arrival_time, row.departure_time],
  );
  return [
    row.arrival_event_id,
    ...(row.departure_event_id ? [row.departure_event_id] : []),
    ...rows.map((r) => r.attendance_event_id),
  ];
}

function requireConfirmation(needed: boolean, confirmed: boolean | undefined): void {
  if (needed && confirmed !== true) {
    throw new AppError('validation-error', {
      status: 422,
      code: 'confirmation_required',
      detail: humanise('confirmation_required'),
      errors: [{ path: 'body.confirmed', message: 'confirmation_required' }],
    });
  }
}

// ---------------------------------------------------------------------------------------------
// Planner
// ---------------------------------------------------------------------------------------------

export async function planCorrection(ctx: PlanContext, req: CorrectionRequest): Promise<Plan> {
  switch (req.type) {
    case 'add_arrival':
      return planAddArrival(ctx, req);
    case 'add_departure':
      return planAddDeparture(ctx, req);
    case 'convert_repeat':
      return planConvertRepeat(ctx, req);
    case 'void':
      return planVoid(ctx, req);
    case 'replace_time':
      return planReplaceTime(ctx, req);
    case 'move_student':
      return planMove(ctx, req);
    case 'reopen':
      return planReopen(ctx, req);
  }
}

type Req<T extends CorrectionRequest['type']> = Extract<CorrectionRequest, { type: T }>;

function sourceOf(req: { source?: CorrectionSource | undefined; source_ref?: string | undefined }) {
  return { source: req.source ?? 'staff', sourceRef: req.source_ref ?? null } as const;
}

// BR-ATT-021 / FR-045 / VR-01 / VR-03 ---------------------------------------------------------
async function planAddArrival(ctx: PlanContext, req: Req<'add_arrival'>): Promise<Plan> {
  const { tx, now } = ctx;
  const visible = await tx.query('SELECT 1 FROM center WHERE center_id = $1', [req.center_id]);
  if (visible.rows.length === 0) throw notFound();
  ctx.authorize(req.center_id);
  if (!(await lockStudent(tx, req.student_id))) throw notFound();
  const cfg = await loadCenterConfig(tx, ctx.settings, req.center_id);
  const tz = cfg.timeZone;
  const arrivalAt = new Date(req.arrival_time);
  const bd = toBusinessDate(arrivalAt, tz);
  const facts = await studentFacts(
    tx,
    req.student_id,
    req.center_id,
    bd,
    'body.student_id',
    cfg.visitingAllowed,
  );
  // BR-ATT-004 / FR-017 (OQ-019): with visiting allowed, a student of another center may be recorded
  // as a guest by staff only (scans stay rejected); the reason must be written down and the visit is
  // flagged 'guest' and Needs review.
  const guest = !facts.assigned_to_center;
  if (guest && !req.note) throw refused('guest_note_required', 'body.note');
  const dayClosed = isDayCloseDue(bd, now, tz, cfg.dayCloseLocal);
  const departureAt = req.departure_time ? new Date(req.departure_time) : null;
  const willBeOpen = departureAt === null && !dayClosed;
  const open = willBeOpen ? await openSessionsOf(tx, req.student_id, req.center_id, null) : [];
  const arrival = validateManualArrival({
    arrivalAt,
    now,
    attendanceDate: req.business_date ?? bd,
    hasOpenSession: open.length > 0,
    timeZone: tz,
  });
  const arrivalErrors = arrival.errors.filter((e) => e !== 'open_session_exists');
  firstError(arrivalErrors, 'body.arrival_time');
  if (departureAt) {
    const dep = validateManualDeparture({
      session: { state: 'Open', arrivalAt, businessDate: bd },
      departureAt,
      now,
      timeZone: tz,
      dayCloseLocal: cfg.dayCloseLocal,
      maxStayS: cfg.rule.maxStayS,
    });
    firstError(dep.errors, 'body.departure_time');
  }
  firstError(arrival.errors, 'body.arrival_time');
  const existing = await existingRecords(tx, cfg, req.student_id, bd, arrivalAt, departureAt);
  if (existing.length > 0) {
    const code =
      cfg.rule.multiVisitPolicy === 'P1' ? 'existing_record' : 'overlaps_existing_session';
    throw new AppError('conflict', {
      code,
      detail: `${humanise(code)} (session ${existing[0]!.session_id})`,
    });
  }
  const { source, sourceRef } = sourceOf(req);
  return {
    type: 'add_arrival',
    centerId: req.center_id,
    studentId: req.student_id,
    sessionId: null,
    businessDate: bd,
    baseVersion: null,
    targetIds: [],
    before: { student_id: req.student_id, business_date: bd, session: null },
    preview: {
      arrival_time: arrivalAt.toISOString(),
      departure_time: departureAt ? departureAt.toISOString() : null,
      ...(req.assisted ? { assisted: true } : {}),
      ...(guest ? { guest: true } : {}),
    },
    source,
    sourceRef,
    needsConfirmation: false,
    cfg,
    async apply({ correctionId, periodLocked, actorId }) {
      const arrivalId = newId();
      await insertEvent(tx, {
        id: arrivalId,
        studentId: req.student_id,
        centerId: req.center_id,
        type: 'arrival',
        effectiveTime: arrivalAt,
        businessDate: bd,
        source,
        sourceRef,
        correctionId,
        createdBy: actorId,
        // UX-024: an assisted check-in is the same record, flagged 'assisted' (never a failure).
        flags: req.assisted ? ['manual', 'assisted'] : ['manual'],
        ruleConfigVersion: cfg.configVersion,
      });
      let snap = openSession({
        id: newId(),
        arrivalAt,
        timeZone: tz,
        flags: [
          'manual',
          ...(guest ? (['guest', 'needs_review'] as const) : []),
          ...(periodLocked ? (['changed_after_reporting'] as const) : []),
        ],
      });
      let departureId: string | null = null;
      if (departureAt) {
        departureId = newId();
        await insertEvent(tx, {
          id: departureId,
          studentId: req.student_id,
          centerId: req.center_id,
          type: 'departure',
          effectiveTime: departureAt,
          businessDate: bd,
          source,
          sourceRef,
          correctionId,
          createdBy: actorId,
          flags: ['manual'],
          ruleConfigVersion: cfg.configVersion,
        });
        snap = fromTransition(
          transitionSession(
            snap,
            { type: 'staff_departure', departureAt, maxStayS: cfg.rule.maxStayS, source },
            { periodLocked },
          ),
          'body.departure_time',
        );
      } else if (isDayCloseDue(bd, new Date(), tz, cfg.dayCloseLocal)) {
        // A past day can never become present again (DOC-005 §18): the visit is Incomplete.
        snap = fromTransition(transitionSession(snap, { type: 'day_close' }), 'body.arrival_time');
      }
      const session = await insertSession(tx, snap, {
        studentId: req.student_id,
        centerId: req.center_id,
        arrivalEventId: arrivalId,
        departureEventId: departureId,
        enrollmentIds: facts.enrollment_ids,
      });
      const isOpen = session.state === 'open';
      return {
        session,
        outbox: isOpen ? 'attendance.session.opened' : 'attendance.session.corrected',
        live: isOpen ? 'session.opened' : 'session.updated',
        others: [],
        summary: sessionSummary(session),
      };
    },
  };
}

// BR-ATT-022 / FR-046 / VR-02 -------------------------------------------------------------------
async function planAddDeparture(ctx: PlanContext, req: Req<'add_departure'>): Promise<Plan> {
  const { row, cfg } = await lockTarget(ctx, req.session_id, req.version);
  if (row.state === 'voided') throw conflict(humanise('session_voided'), 'session_voided');
  const snap = toSnapshot(row);
  const departureAt = new Date(req.departure_time);
  const check = validateManualDeparture({
    session: { state: snap.state, arrivalAt: snap.arrivalAt, businessDate: snap.businessDate },
    departureAt,
    now: ctx.now,
    timeZone: cfg.timeZone,
    dayCloseLocal: cfg.dayCloseLocal,
    maxStayS: cfg.rule.maxStayS,
  });
  firstError(check.errors, 'body.departure_time');
  const clash = await overlappingSessions(
    ctx.tx,
    row.student_id,
    row.center_id,
    row.business_date,
    row.arrival_time,
    departureAt,
    row.session_id,
  );
  if (clash.length > 0) throw refused('overlaps_existing_session', 'body.departure_time');
  const { source, sourceRef } = sourceOf(req);
  return {
    type: 'add_departure',
    centerId: row.center_id,
    studentId: row.student_id,
    sessionId: row.session_id,
    businessDate: row.business_date,
    baseVersion: row.version,
    targetIds: [row.session_id],
    before: sessionSummary(row),
    preview: { departure_time: departureAt.toISOString() },
    source,
    sourceRef,
    needsConfirmation: false,
    cfg,
    async apply({ correctionId, periodLocked, actorId }) {
      const t = fromTransition(
        transitionSession(
          snap,
          { type: 'staff_departure', departureAt, maxStayS: cfg.rule.maxStayS, source },
          { periodLocked },
        ),
        'body.departure_time',
      );
      const departureId = newId();
      await insertEvent(ctx.tx, {
        id: departureId,
        studentId: row.student_id,
        centerId: row.center_id,
        type: 'departure',
        effectiveTime: departureAt,
        businessDate: row.business_date,
        source,
        sourceRef,
        correctionId,
        createdBy: actorId,
        flags: ['manual'],
        ruleConfigVersion: cfg.configVersion,
      });
      const session = await writeSnapshot(ctx.tx, t, {
        departureEventId: departureId,
        departureUnknown: false,
      });
      const wasOpen = row.state === 'open';
      return {
        session,
        outbox: wasOpen ? 'attendance.session.closed' : 'attendance.session.corrected',
        live: wasOpen ? 'session.closed' : 'session.updated',
        others: [],
        summary: sessionSummary(session),
      };
    },
  };
}

// BR-ATT-023 / FR-047 ---------------------------------------------------------------------------
async function planConvertRepeat(ctx: PlanContext, req: Req<'convert_repeat'>): Promise<Plan> {
  const { row, cfg } = await lockTarget(ctx, req.session_id, req.version);
  if (row.state === 'voided') throw conflict(humanise('session_voided'), 'session_voided');
  const { rows: scans } = await ctx.tx.query<{
    scan_id: string;
    student_id: string | null;
    center_id: string;
    outcome: string;
    occurred_at: Date;
    session_id: string | null;
  }>(
    `SELECT scan_id, student_id, center_id, outcome, occurred_at, session_id
       FROM raw_scan_event WHERE scan_id = $1`,
    [req.scan_id],
  );
  const scan = scans[0];
  if (!scan) throw refused('scan_not_found', 'body.scan_id');
  if (scan.student_id !== row.student_id || scan.center_id !== row.center_id) {
    throw refused('repeat_not_for_this_session', 'body.scan_id');
  }
  const used = await ctx.tx.query('SELECT 1 FROM attendance_event WHERE scan_id = $1', [
    req.scan_id,
  ]);
  if (used.rows.length > 0) throw conflict(humanise('already_converted'), 'already_converted');
  const snap = toSnapshot(row);
  const check = validateConvertRepeat({
    session: {
      id: row.session_id,
      state: snap.state,
      arrivalAt: snap.arrivalAt,
      businessDate: snap.businessDate,
    },
    repeat: { outcome: scan.outcome, occurredAt: scan.occurred_at, sessionId: scan.session_id },
    now: ctx.now,
    timeZone: cfg.timeZone,
    dayCloseLocal: cfg.dayCloseLocal,
    maxStayS: cfg.rule.maxStayS,
  });
  firstError(check.errors, 'body.scan_id');
  const departureAt = scan.occurred_at;
  const clash = await overlappingSessions(
    ctx.tx,
    row.student_id,
    row.center_id,
    row.business_date,
    row.arrival_time,
    departureAt,
    row.session_id,
  );
  if (clash.length > 0) throw refused('overlaps_existing_session', 'body.scan_id');
  return {
    type: 'convert_repeat',
    centerId: row.center_id,
    studentId: row.student_id,
    sessionId: row.session_id,
    businessDate: row.business_date,
    baseVersion: row.version,
    targetIds: [row.session_id, scan.scan_id],
    before: sessionSummary(row),
    preview: { departure_time: departureAt.toISOString(), scan_id: scan.scan_id },
    source: 'staff',
    sourceRef: null,
    needsConfirmation: false,
    cfg,
    async apply({ correctionId, periodLocked, actorId }) {
      const t = fromTransition(
        transitionSession(
          snap,
          {
            type: 'staff_departure',
            departureAt,
            maxStayS: cfg.rule.maxStayS,
            source: 'convert_repeat',
          },
          { periodLocked },
        ),
        'body.scan_id',
      );
      // The departure IS the repeat scan (its own capture time, BR-ATT-023): linked by scan_id.
      const departureId = newId();
      await insertEvent(ctx.tx, {
        id: departureId,
        studentId: row.student_id,
        centerId: row.center_id,
        type: 'departure',
        effectiveTime: departureAt,
        businessDate: row.business_date,
        source: 'scan',
        scanId: scan.scan_id,
        correctionId,
        createdBy: actorId,
        ruleConfigVersion: cfg.configVersion,
      });
      const session = await writeSnapshot(ctx.tx, t, {
        departureEventId: departureId,
        departureUnknown: false,
      });
      const wasOpen = row.state === 'open';
      return {
        session,
        outbox: wasOpen ? 'attendance.session.closed' : 'attendance.session.corrected',
        live: wasOpen ? 'session.closed' : 'session.updated',
        others: [],
        summary: sessionSummary(session),
      };
    },
  };
}

// BR-ATT-025 / FR-049: void a visit or an accidental check-out --------------------------------------
async function planVoid(ctx: PlanContext, req: Req<'void'>): Promise<Plan> {
  const { row, cfg } = await lockTarget(ctx, req.session_id, req.version);
  requireConfirmation(correctionNeedsConfirmation('void'), req.confirmed);
  const snap = toSnapshot(row);
  const base = {
    type: 'void' as const,
    centerId: row.center_id,
    studentId: row.student_id,
    sessionId: row.session_id,
    businessDate: row.business_date,
    baseVersion: row.version,
    before: sessionSummary(row),
    source: 'staff' as const,
    sourceRef: null,
    needsConfirmation: true,
    cfg,
  };
  if (req.target === 'departure') {
    if (row.state !== 'closed' || !row.departure_event_id) {
      throw conflict(humanise('no_departure'), 'no_departure');
    }
    const departureEventId = row.departure_event_id;
    const dayClosed = isDayCloseDue(row.business_date, ctx.now, cfg.timeZone, cfg.dayCloseLocal);
    if (!dayClosed) {
      const open = await openSessionsOf(ctx.tx, row.student_id, row.center_id, row.session_id);
      if (open.length > 0) throw refused('open_session_exists', 'body.session_id');
    }
    return {
      ...base,
      targetIds: [row.session_id, departureEventId],
      preview: { target: 'departure', departure_event_id: departureEventId },
      async apply({ correctionId, periodLocked }) {
        const t = fromTransition(
          transitionSession(snap, { type: 'void_departure', dayClosed }, { periodLocked }),
          'body.session_id',
        );
        await setEventStatus(ctx.tx, departureEventId, 'voided', correctionId);
        const session = await writeSnapshot(ctx.tx, t, {
          departureEventId: null,
          departureUnknown: false,
        });
        return {
          session,
          outbox: 'attendance.session.corrected',
          live: session.state === 'open' ? 'session.opened' : 'session.updated',
          others: [],
          summary: sessionSummary(session),
        };
      },
    };
  }
  if (row.state === 'voided') throw refused('invalid_transition', 'body.session_id');
  return {
    ...base,
    targetIds: [row.session_id],
    preview: { target: 'session', state: 'voided' },
    async apply({ correctionId, periodLocked }) {
      const t = fromTransition(
        transitionSession(snap, { type: 'void' }, { periodLocked }),
        'body.session_id',
      );
      // The visit's events are voided with it, so that the session can be rebuilt from events.
      for (const id of await visitEventIds(ctx.tx, row)) {
        await setEventStatus(ctx.tx, id, 'voided', correctionId);
      }
      const session = await writeSnapshot(ctx.tx, t, {
        departureEventId: row.departure_event_id,
      });
      return {
        session,
        outbox: 'attendance.session.corrected',
        live: 'session.updated',
        others: [],
        summary: sessionSummary(session),
      };
    },
  };
}

// Correction 'replace_time' (DOC-005 §15 incorrect timestamp) -----------------------------------
async function planReplaceTime(ctx: PlanContext, req: Req<'replace_time'>): Promise<Plan> {
  const { row, cfg } = await lockTarget(ctx, req.session_id, req.version);
  if (row.state === 'voided') throw conflict(humanise('session_voided'), 'session_voided');
  const snap = toSnapshot(row);
  const newArrival = req.arrival_time ? new Date(req.arrival_time) : undefined;
  const newDeparture = req.departure_time ? new Date(req.departure_time) : undefined;
  const arrivalChanged =
    newArrival !== undefined && newArrival.getTime() !== row.arrival_time.getTime();
  const departureChanged =
    newDeparture !== undefined && newDeparture.getTime() !== row.departure_time?.getTime();
  if (!arrivalChanged && !departureChanged) throw refused('no_change', 'body.arrival_time');
  if (newDeparture !== undefined && row.state !== 'closed') {
    throw refused('invalid_transition', 'body.departure_time');
  }
  for (const [t, path] of [
    [newArrival, 'body.arrival_time'],
    [newDeparture, 'body.departure_time'],
  ] as const) {
    if (t && t.getTime() > ctx.now.getTime()) throw refused('time_in_future', path);
  }
  if (
    newDeparture &&
    newDeparture.getTime() >=
      dayCloseInstant(row.business_date, cfg.timeZone, cfg.dayCloseLocal).getTime()
  ) {
    throw refused('after_day_close', 'body.departure_time');
  }
  const shift = Math.max(
    arrivalChanged ? Math.abs(newArrival.getTime() - row.arrival_time.getTime()) / 1000 : 0,
    departureChanged && row.departure_time
      ? Math.abs(newDeparture.getTime() - row.departure_time.getTime()) / 1000
      : 0,
  );
  const needsConfirmation = correctionNeedsConfirmation('replace_time', shift);
  requireConfirmation(needsConfirmation, req.confirmed);
  // Validate the transition now, so that impossible times are refused before anything is stored.
  const preview = fromTransition(
    transitionSession(snap, {
      type: 'replace_time',
      ...(arrivalChanged ? { arrivalAt: newArrival } : {}),
      ...(departureChanged ? { departureAt: newDeparture } : {}),
      maxStayS: cfg.rule.maxStayS,
      timeZone: cfg.timeZone,
    }),
    arrivalChanged ? 'body.arrival_time' : 'body.departure_time',
  );
  const clash = await overlappingSessions(
    ctx.tx,
    row.student_id,
    row.center_id,
    row.business_date,
    preview.arrivalAt,
    preview.departureAt,
    row.session_id,
  );
  if (clash.length > 0) throw refused('overlaps_existing_session', 'body.arrival_time');
  const { source, sourceRef } = sourceOf(req);
  return {
    type: 'replace_time',
    centerId: row.center_id,
    studentId: row.student_id,
    sessionId: row.session_id,
    businessDate: row.business_date,
    baseVersion: row.version,
    targetIds: [
      row.session_id,
      ...(arrivalChanged ? [row.arrival_event_id] : []),
      ...(departureChanged && row.departure_event_id ? [row.departure_event_id] : []),
    ],
    before: sessionSummary(row),
    preview: {
      arrival_time: preview.arrivalAt.toISOString(),
      departure_time: preview.departureAt ? preview.departureAt.toISOString() : null,
      shift_seconds: Math.round(shift),
    },
    source,
    sourceRef,
    needsConfirmation,
    cfg,
    async apply({ correctionId, periodLocked, actorId }) {
      const t = fromTransition(
        transitionSession(
          snap,
          {
            type: 'replace_time',
            ...(arrivalChanged ? { arrivalAt: newArrival } : {}),
            ...(departureChanged ? { departureAt: newDeparture } : {}),
            maxStayS: cfg.rule.maxStayS,
            timeZone: cfg.timeZone,
          },
          { periodLocked },
        ),
        'body.arrival_time',
      );
      let arrivalEventId: string | undefined;
      let departureEventId = row.departure_event_id;
      if (arrivalChanged) {
        arrivalEventId = newId();
        await insertEvent(ctx.tx, {
          id: arrivalEventId,
          studentId: row.student_id,
          centerId: row.center_id,
          type: 'arrival',
          effectiveTime: newArrival,
          businessDate: row.business_date,
          source,
          sourceRef,
          correctionId,
          supersedes: row.arrival_event_id,
          createdBy: actorId,
          flags: ['manual'],
          ruleConfigVersion: cfg.configVersion,
        });
        await setEventStatus(ctx.tx, row.arrival_event_id, 'superseded', correctionId);
      }
      if (departureChanged && row.departure_event_id) {
        departureEventId = newId();
        await insertEvent(ctx.tx, {
          id: departureEventId,
          studentId: row.student_id,
          centerId: row.center_id,
          type: 'departure',
          effectiveTime: newDeparture,
          businessDate: row.business_date,
          source,
          sourceRef,
          correctionId,
          supersedes: row.departure_event_id,
          createdBy: actorId,
          flags: ['manual'],
          ruleConfigVersion: cfg.configVersion,
        });
        await setEventStatus(ctx.tx, row.departure_event_id, 'superseded', correctionId);
      }
      const session = await writeSnapshot(ctx.tx, t, {
        departureEventId,
        ...(arrivalEventId ? { arrivalEventId } : {}),
      });
      return {
        session,
        outbox: 'attendance.session.corrected',
        live: 'session.updated',
        others: [],
        summary: sessionSummary(session),
      };
    },
  };
}

// BR-ATT-025 / FR-049 / TC-COR-004: move a visit to the student who was really present ------------
async function planMove(ctx: PlanContext, req: Req<'move_student'>): Promise<Plan> {
  const probe = await probeSession(ctx.tx, req.session_id);
  if (probe.student_id === req.to_student_id) throw refused('same_student', 'body.to_student_id');
  const { row, cfg } = await lockTarget(ctx, req.session_id, req.version, [req.to_student_id]);
  requireConfirmation(correctionNeedsConfirmation('move_student'), req.confirmed);
  if (row.state === 'voided') throw conflict(humanise('session_voided'), 'session_voided');
  const facts = await studentFacts(
    ctx.tx,
    req.to_student_id,
    row.center_id,
    row.business_date,
    'body.to_student_id',
  );
  const clash = await existingRecords(
    ctx.tx,
    cfg,
    req.to_student_id,
    row.business_date,
    row.arrival_time,
    row.departure_time,
  );
  if (clash.length > 0) {
    const code =
      cfg.rule.multiVisitPolicy === 'P1' ? 'existing_record' : 'overlaps_existing_session';
    throw new AppError('conflict', { code, detail: humanise(code) });
  }
  if (row.state === 'open') {
    const open = await openSessionsOf(ctx.tx, req.to_student_id, row.center_id, null);
    if (open.length > 0) throw refused('open_session_exists', 'body.to_student_id');
  }
  const snap = toSnapshot(row);
  return {
    type: 'move_student',
    centerId: row.center_id,
    studentId: row.student_id,
    sessionId: row.session_id,
    businessDate: row.business_date,
    baseVersion: row.version,
    targetIds: [row.session_id, req.to_student_id],
    before: sessionSummary(row),
    preview: { from_student_id: row.student_id, to_student_id: req.to_student_id },
    source: 'staff',
    sourceRef: null,
    needsConfirmation: true,
    cfg,
    async apply({ correctionId, periodLocked, actorId }) {
      // 1. Void the original visit and its events (link: status_correction_id).
      const voided = fromTransition(
        transitionSession(snap, { type: 'void' }, { periodLocked }),
        'body.session_id',
      );
      for (const id of await visitEventIds(ctx.tx, row)) {
        await setEventStatus(ctx.tx, id, 'voided', correctionId);
      }
      const original = await writeSnapshot(ctx.tx, voided, {
        departureEventId: row.departure_event_id,
      });
      // 2. Replacement events for the right student (supersedes -> the originals).
      const arrivalId = newId();
      await insertEvent(ctx.tx, {
        id: arrivalId,
        studentId: req.to_student_id,
        centerId: row.center_id,
        type: 'arrival',
        effectiveTime: row.arrival_time,
        businessDate: row.business_date,
        source: 'staff',
        correctionId,
        supersedes: row.arrival_event_id,
        createdBy: actorId,
        flags: ['manual'],
        ruleConfigVersion: cfg.configVersion,
      });
      let departureId: string | null = null;
      if (row.departure_event_id && row.departure_time) {
        departureId = newId();
        await insertEvent(ctx.tx, {
          id: departureId,
          studentId: req.to_student_id,
          centerId: row.center_id,
          type: 'departure',
          effectiveTime: row.departure_time,
          businessDate: row.business_date,
          source: 'staff',
          correctionId,
          supersedes: row.departure_event_id,
          createdBy: actorId,
          flags: ['manual'],
          ruleConfigVersion: cfg.configVersion,
        });
      }
      // 3. The replacement visit: same state and times, flagged corrected.
      const replacement: SessionSnapshot = {
        ...snap,
        id: newId(),
        stateBeforeVoid: null,
        flags: withFlags(snap.flags, 'corrected', periodLocked ? 'changed_after_reporting' : null),
      };
      let session = await insertSession(ctx.tx, replacement, {
        studentId: req.to_student_id,
        centerId: row.center_id,
        arrivalEventId: arrivalId,
        departureEventId: departureId,
        enrollmentIds: facts.enrollment_ids,
      });
      if (row.departure_unknown) {
        session = await writeSnapshot(ctx.tx, toSnapshot(session), {
          departureEventId: departureId,
          departureUnknown: true,
        });
      }
      return {
        session,
        outbox: 'attendance.session.corrected',
        live: session.state === 'open' ? 'session.opened' : 'session.updated',
        others: [
          { session: original, outbox: 'attendance.session.corrected', live: 'session.updated' },
        ],
        summary: { ...sessionSummary(session), voided_session_id: original.session_id },
      };
    },
  };
}

// BR-ATT-025: reverse a void (Voided -> previous state) ----------------------------------------------
async function planReopen(ctx: PlanContext, req: Req<'reopen'>): Promise<Plan> {
  const { row, cfg } = await lockTarget(ctx, req.session_id, req.version);
  if (row.state !== 'voided') throw conflict(humanise('not_voided'), 'not_voided');
  const snap = toSnapshot(row);
  let restored = fromTransition(
    transitionSession(snap, { type: 'reverse_void' }),
    'body.session_id',
  );
  const dayClosed = isDayCloseDue(row.business_date, ctx.now, cfg.timeZone, cfg.dayCloseLocal);
  if (restored.state === 'Open' && dayClosed) {
    restored = fromTransition(
      transitionSession(restored, { type: 'day_close' }),
      'body.session_id',
    );
  }
  if (restored.state === 'Open') {
    const open = await openSessionsOf(ctx.tx, row.student_id, row.center_id, row.session_id);
    if (open.length > 0) throw refused('open_session_exists', 'body.session_id');
  }
  const clash = await overlappingSessions(
    ctx.tx,
    row.student_id,
    row.center_id,
    row.business_date,
    row.arrival_time,
    restored.departureAt,
    row.session_id,
  );
  if (clash.length > 0) throw refused('overlaps_existing_session', 'body.session_id');
  const { source, sourceRef } = sourceOf(req);
  return {
    type: 'reopen',
    centerId: row.center_id,
    studentId: row.student_id,
    sessionId: row.session_id,
    businessDate: row.business_date,
    baseVersion: row.version,
    targetIds: [row.session_id],
    before: sessionSummary(row),
    preview: { state: restored.state.toLowerCase() },
    source,
    sourceRef,
    needsConfirmation: false,
    cfg,
    async apply({ correctionId, periodLocked, actorId }) {
      let t = fromTransition(
        transitionSession(snap, { type: 'reverse_void' }, { periodLocked }),
        'body.session_id',
      );
      if (
        t.state === 'Open' &&
        isDayCloseDue(row.business_date, new Date(), cfg.timeZone, cfg.dayCloseLocal)
      ) {
        t = fromTransition(transitionSession(t, { type: 'day_close' }), 'body.session_id');
      }
      // Voided events never become effective again: the restored visit gets new events that
      // supersede them (IMP-009).
      const arrivalEventId = newId();
      await insertEvent(ctx.tx, {
        id: arrivalEventId,
        studentId: row.student_id,
        centerId: row.center_id,
        type: 'arrival',
        effectiveTime: row.arrival_time,
        businessDate: row.business_date,
        source: 'staff',
        correctionId,
        supersedes: row.arrival_event_id,
        createdBy: actorId,
        flags: ['manual'],
        ruleConfigVersion: cfg.configVersion,
      });
      let departureEventId: string | null = null;
      if (t.departureAt && row.departure_event_id) {
        departureEventId = newId();
        await insertEvent(ctx.tx, {
          id: departureEventId,
          studentId: row.student_id,
          centerId: row.center_id,
          type: 'departure',
          effectiveTime: t.departureAt,
          businessDate: row.business_date,
          source: 'staff',
          correctionId,
          supersedes: row.departure_event_id,
          createdBy: actorId,
          flags: ['manual'],
          ruleConfigVersion: cfg.configVersion,
        });
      }
      const session = await writeSnapshot(ctx.tx, t, { arrivalEventId, departureEventId });
      return {
        session,
        outbox: 'attendance.session.corrected',
        live: session.state === 'open' ? 'session.opened' : 'session.updated',
        others: [],
        summary: sessionSummary(session),
      };
    },
  };
}
