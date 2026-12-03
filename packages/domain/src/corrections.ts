/**
 * Correction authority and validity (BR-ATT-021..027; FR-045..052; VR-01..VR-04;
 * DOC-003 §15 and DOC-017 role matrices; DOC-005 §15 correction catalogue).
 */
import {
  businessDate as toBusinessDate,
  dayCloseInstant,
  durationSeconds,
  recordAge,
  toDate,
  toEpochMs,
  type RecordAge,
} from './time.ts';
import {
  CORRECTION_REASON_CODES,
  DEFAULT_TIME_ZONE,
  type BusinessDate,
  type CorrectionReasonCode,
  type CorrectionType,
  type InstantInput,
  type Role,
  type SessionFlag,
  type SessionState,
} from './types.ts';

// =============================================================================================
// Authority (BR-ATT-026, BR-ATT-027, FR-050, FR-051)
// =============================================================================================

export interface AuthorityInput {
  readonly actorRole: Role;
  readonly correctionType: CorrectionType;
  /** Attendance day of the record being corrected (or created). */
  readonly recordDate: BusinessDate;
  /** Center-local today. */
  readonly today: BusinessDate;
  /** BR-ATT-027: the record's reporting month is locked. */
  readonly periodLocked: boolean;
  /** BR-ATT-026: the center has a single staff member (self-approval with reason allowed). */
  readonly singleStaffCenter?: boolean;
}

export type ApprovalReason =
  /** Center Staff may only propose edits beyond adding today's missing arrivals/departures. */
  | 'propose_only'
  /** Center Lead changes older than the previous month need HQ approval. */
  | 'older_than_previous_month'
  /** The record's month is locked (BR-ATT-027). */
  | 'period_locked'
  /** Initiated by an HQ Administrator: approved by a different HQ Administrator. */
  | 'hq_initiated';

export type ForbiddenReason = 'role_cannot_correct' | 'record_too_old' | 'future_record';

export type AuthorityDecision =
  | {
      readonly decision: 'allowed';
      readonly age: RecordAge;
      /** Flags to add to the affected session. */
      readonly flags: readonly SessionFlag[];
    }
  | {
      readonly decision: 'needs_approval';
      readonly age: RecordAge;
      readonly reason: ApprovalReason;
      /** Roles that may approve; the approver must always be a different person. */
      readonly approverRoles: readonly Role[];
      /** Single-staff center: the actor may approve their own correction with a reason. */
      readonly selfApprovalAllowed: boolean;
      readonly flags: readonly SessionFlag[];
    }
  | { readonly decision: 'forbidden'; readonly age: RecordAge; readonly reason: ForbiddenReason };

const STAFF_DIRECT_TYPES: readonly CorrectionType[] = [
  'add_arrival',
  'add_departure',
  'convert_repeat',
];
const CENTER_ROLES: readonly Role[] = ['center_staff', 'center_lead'];

/**
 * BR-ATT-026 matrix (provisional, OQ-015):
 *
 * | Role         | today, add/convert | today other, current & previous month | older            |
 * |--------------|--------------------|----------------------------------------|------------------|
 * | center_staff | allowed            | propose -> center_lead approval        | forbidden        |
 * | center_lead  | allowed            | allowed                                | hq_admin approval|
 * | hq_admin     | hq_admin approval (different person) at any age                                 |
 * | others       | forbidden                                                                       |
 *
 * BR-ATT-027: any correction to a locked month needs approval (center_lead or hq_admin, never
 * the actor) and is flagged `changed_after_reporting`. A single-staff center may self-approve
 * where a center-level approver would otherwise be required (never for HQ-only approvals).
 */
export function correctionAuthority(input: AuthorityInput): AuthorityDecision {
  const age = recordAge(input.recordDate, input.today);
  if (age === 'future') return { decision: 'forbidden', age, reason: 'future_record' };
  const role = input.actorRole;
  if (role !== 'center_staff' && role !== 'center_lead' && role !== 'hq_admin') {
    return { decision: 'forbidden', age, reason: 'role_cannot_correct' };
  }

  const lockFlags: SessionFlag[] = input.periodLocked ? ['changed_after_reporting'] : [];
  const needs = (reason: ApprovalReason, approverRoles: readonly Role[]): AuthorityDecision => ({
    decision: 'needs_approval',
    age,
    reason,
    approverRoles,
    selfApprovalAllowed:
      (input.singleStaffCenter ?? false) &&
      CENTER_ROLES.includes(role) &&
      approverRoles.includes(role),
    flags: lockFlags,
  });

  if (role === 'hq_admin')
    return needs(input.periodLocked ? 'period_locked' : 'hq_initiated', ['hq_admin']);

  if (role === 'center_staff') {
    if (age === 'older') return { decision: 'forbidden', age, reason: 'record_too_old' };
    if (
      age === 'today' &&
      STAFF_DIRECT_TYPES.includes(input.correctionType) &&
      !input.periodLocked
    ) {
      return { decision: 'allowed', age, flags: [] };
    }
    return needs(input.periodLocked ? 'period_locked' : 'propose_only', ['center_lead']);
  }

  // center_lead
  if (age === 'older') return needs('older_than_previous_month', ['hq_admin']);
  if (input.periodLocked) return needs('period_locked', ['center_lead', 'hq_admin']);
  return { decision: 'allowed', age, flags: [] };
}

export interface ApprovalInput {
  readonly actorId: string;
  readonly approverId: string;
  readonly approverRole: Role;
  readonly approverRoles: readonly Role[];
  readonly selfApprovalAllowed: boolean;
  /** Required when self-approving (listed on the HQ report). */
  readonly selfApprovalNote?: string | null;
}

export type ApprovalCheck =
  | { readonly ok: true; readonly selfApproved: boolean; readonly listOnHqReport: boolean }
  | {
      readonly ok: false;
      readonly error:
        'approver_role_not_allowed' | 'approver_is_actor' | 'self_approval_reason_required';
    };

/** BR-ATT-026 / DOC-013 21.15: approver differs from actor, except single-staff self-approval. */
export function checkApproval(input: ApprovalInput): ApprovalCheck {
  if (!input.approverRoles.includes(input.approverRole))
    return { ok: false, error: 'approver_role_not_allowed' };
  if (input.approverId !== input.actorId)
    return { ok: true, selfApproved: false, listOnHqReport: false };
  if (!input.selfApprovalAllowed) return { ok: false, error: 'approver_is_actor' };
  const note = input.selfApprovalNote?.trim() ?? '';
  if (note.length < NOTE_MIN_LENGTH) return { ok: false, error: 'self_approval_reason_required' };
  return { ok: true, selfApproved: true, listOnHqReport: true };
}

// =============================================================================================
// Reason and note (BR-ATT-024, VR-04, DOC-013 21.15)
// =============================================================================================

export const NOTE_MIN_LENGTH = 10;
export const NOTE_MAX_LENGTH = 200;

export type ReasonError =
  | 'reason_required'
  | 'unknown_reason'
  | 'note_required_for_other'
  | 'note_too_short'
  | 'note_too_long';

/**
 * VR-04: a reason code from the fixed list is mandatory; a note is required for 'other';
 * any note given must be 10-200 characters.
 */
export function validateCorrectionReason(input: {
  readonly reasonCode: string | null | undefined;
  readonly note?: string | null;
}): ReasonError[] {
  const errors: ReasonError[] = [];
  if (input.reasonCode === null || input.reasonCode === undefined || input.reasonCode === '') {
    errors.push('reason_required');
  } else if (!(CORRECTION_REASON_CODES as readonly string[]).includes(input.reasonCode)) {
    errors.push('unknown_reason');
  }
  const note = input.note?.trim() ?? '';
  const length = [...note].length;
  if (length === 0) {
    if ((input.reasonCode as CorrectionReasonCode | undefined) === 'other')
      errors.push('note_required_for_other');
  } else if (length < NOTE_MIN_LENGTH) {
    errors.push('note_too_short');
  } else if (length > NOTE_MAX_LENGTH) {
    errors.push('note_too_long');
  }
  return errors;
}

// =============================================================================================
// Manual arrival / departure / convert repeat (BR-ATT-021, 022, 023; VR-01..VR-03)
// =============================================================================================

export type ManualTimeError =
  | 'time_in_future'
  | 'outside_attendance_day'
  | 'open_session_exists'
  | 'session_not_open_or_incomplete'
  | 'departure_not_after_arrival'
  | 'after_day_close'
  | 'not_an_ignored_repeat'
  | 'repeat_not_for_this_session';

export type ManualTimeWarning = 'long_stay';

export interface ManualTimeCheck<T> {
  readonly ok: boolean;
  readonly errors: readonly ManualTimeError[];
  readonly warnings: readonly ManualTimeWarning[];
  /** The validated value (only when ok). */
  readonly value: T | null;
}

/**
 * BR-ATT-021 / VR-01 / VR-03: a manual arrival cannot be in the future, must fall within the
 * attendance day being recorded, and no Open session may exist for the student at the center.
 */
export function validateManualArrival(input: {
  readonly arrivalAt: InstantInput;
  readonly now: InstantInput;
  readonly attendanceDate: BusinessDate;
  readonly hasOpenSession: boolean;
  readonly timeZone?: string;
}): ManualTimeCheck<{ arrivalAt: Date; businessDate: BusinessDate }> {
  const tz = input.timeZone ?? DEFAULT_TIME_ZONE;
  const arrivalAt = toDate(input.arrivalAt);
  const errors: ManualTimeError[] = [];
  if (arrivalAt.getTime() > toEpochMs(input.now)) errors.push('time_in_future');
  if (toBusinessDate(arrivalAt, tz) !== input.attendanceDate) errors.push('outside_attendance_day');
  if (input.hasOpenSession) errors.push('open_session_exists');
  return {
    ok: errors.length === 0,
    errors,
    warnings: [],
    value: errors.length === 0 ? { arrivalAt, businessDate: input.attendanceDate } : null,
  };
}

export interface DepartureTarget {
  readonly state: SessionState;
  readonly arrivalAt: InstantInput;
  readonly businessDate: BusinessDate;
}

function checkDeparture(
  session: DepartureTarget,
  departureAt: Date,
  now: InstantInput,
  tz: string,
  dayCloseLocal: string,
  maxStayS: number | undefined,
  errors: ManualTimeError[],
  warnings: ManualTimeWarning[],
): void {
  if (session.state !== 'Open' && session.state !== 'Incomplete')
    errors.push('session_not_open_or_incomplete');
  if (departureAt.getTime() > toEpochMs(now)) errors.push('time_in_future');
  if (departureAt.getTime() <= toEpochMs(session.arrivalAt))
    errors.push('departure_not_after_arrival');
  // Sessions never cross their attendance day (DOC-005 §18).
  if (departureAt.getTime() >= dayCloseInstant(session.businessDate, tz, dayCloseLocal).getTime()) {
    errors.push('after_day_close');
  }
  if (maxStayS !== undefined && durationSeconds(session.arrivalAt, departureAt) > maxStayS) {
    warnings.push('long_stay');
  }
}

/**
 * BR-ATT-022 / VR-02: a manual departure applies to an Open or Incomplete session, must be later
 * than the arrival, not in the future and not after the session's day close.
 */
export function validateManualDeparture(input: {
  readonly session: DepartureTarget;
  readonly departureAt: InstantInput;
  readonly now: InstantInput;
  readonly timeZone?: string;
  readonly dayCloseLocal?: string;
  readonly maxStayS?: number;
}): ManualTimeCheck<{ departureAt: Date }> {
  const departureAt = toDate(input.departureAt);
  const errors: ManualTimeError[] = [];
  const warnings: ManualTimeWarning[] = [];
  checkDeparture(
    input.session,
    departureAt,
    input.now,
    input.timeZone ?? DEFAULT_TIME_ZONE,
    input.dayCloseLocal ?? '00:00',
    input.maxStayS,
    errors,
    warnings,
  );
  return {
    ok: errors.length === 0,
    errors,
    warnings,
    value: errors.length === 0 ? { departureAt } : null,
  };
}

/**
 * BR-ATT-023 / FR-047: an ignored repeat (inside the arrival guard of this session) is converted
 * into the departure using the repeat's own capture time, so no time is guessed.
 */
export function validateConvertRepeat(input: {
  readonly session: DepartureTarget & { readonly id: string };
  readonly repeat: {
    readonly outcome: string;
    readonly occurredAt: InstantInput;
    /** Session the repeat was interpreted against (the open session at the time). */
    readonly sessionId: string | null;
  };
  readonly now: InstantInput;
  readonly timeZone?: string;
  readonly dayCloseLocal?: string;
  readonly maxStayS?: number;
}): ManualTimeCheck<{ departureAt: Date }> {
  const errors: ManualTimeError[] = [];
  const warnings: ManualTimeWarning[] = [];
  if (input.repeat.outcome !== 'ignored_repeat') errors.push('not_an_ignored_repeat');
  if (input.repeat.sessionId !== input.session.id) errors.push('repeat_not_for_this_session');
  const departureAt = toDate(input.repeat.occurredAt);
  checkDeparture(
    input.session,
    departureAt,
    input.now,
    input.timeZone ?? DEFAULT_TIME_ZONE,
    input.dayCloseLocal ?? '00:00',
    input.maxStayS,
    errors,
    warnings,
  );
  return {
    ok: errors.length === 0,
    errors,
    warnings,
    value: errors.length === 0 ? { departureAt } : null,
  };
}

/**
 * FR-052: moving to another student, voiding and shifting a time by more than 60 minutes need an
 * explicit confirmation; other routine corrections offer a 10-second undo instead.
 */
export function correctionNeedsConfirmation(type: CorrectionType, timeShiftSeconds = 0): boolean {
  if (type === 'move_student' || type === 'void') return true;
  return Math.abs(timeShiftSeconds) > 3600;
}
