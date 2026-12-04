/**
 * Shared vocabulary of the attendance domain (DOC-005, DOC-013 §21.12-21.16).
 *
 * Everything in this package is pure: no I/O, no clock reads, no randomness.
 * Instants are accepted as `InstantInput` (Date, ISO-8601 string with offset, or epoch
 * milliseconds) and returned as `Date` objects.
 */

/** Any representation of an instant accepted by the domain functions. */
export type InstantInput = Date | string | number;

/** Calendar date in the center's time zone, `YYYY-MM-DD`. */
export type BusinessDate = string;

/** Reporting month, `YYYY-MM`. */
export type YearMonth = string;

/** Default center time zone (BR-ATT-029: Asia/Dhaka, UTC+6, no daylight saving). */
export const DEFAULT_TIME_ZONE = 'Asia/Dhaka';

// ---------------------------------------------------------------------------------------------
// Scan outcomes and child feedback (BR-ATT-001..011, BR-ATT-016, BR-ATT-035, FR-013, FR-031)
// ---------------------------------------------------------------------------------------------

/** Every outcome a raw scan event can carry (DOC-013 21.12 `raw_scan_event.outcome`). */
export const SCAN_OUTCOMES = [
  'arrival',
  'departure',
  'ignored_repeat',
  'unknown',
  'revoked',
  'inactive',
  'other_center',
  'checked_out_today',
  'suppressed',
  'error',
] as const;
export type ScanOutcome = (typeof SCAN_OUTCOMES)[number];

/** Outcomes the server-side interpretation engine can produce (suppressed/error are capture-side). */
export type InterpretedOutcome = Exclude<ScanOutcome, 'suppressed' | 'error'>;

/** The four child feedback families (BR-ATT-035, FR-031) plus the station-local 'not_saved'. */
export const DISPLAY_FAMILIES = ['youre_in', 'goodbye', 'already_done', 'ask_teacher'] as const;
export type DisplayFamily = (typeof DISPLAY_FAMILIES)[number];
export type StationDisplayFamily = DisplayFamily | 'not_saved';

/** What the attendance service must do with the session as a result of a scan. */
export type ScanAction =
  /** Insert an arrival attendance_event and open a new session. */
  | 'open'
  /** Insert a departure attendance_event and close `targetSessionId`. */
  | 'close'
  /**
   * Multi-visit policy P3 only: the re-entry is merged into the closed visit
   * `targetSessionId` (its departure event is superseded, the session is Open again and the
   * gap between the old departure and this re-entry is subtracted from the stay).
   */
  | 'reopen'
  /** No attendance event (rejections and ignored repeats). */
  | 'none';

/** Staff-facing reason attached to a scan interpretation (never shown to the child). */
export const SCAN_REASONS = [
  'arrival_accepted',
  'departure_accepted',
  're_entry_merged',
  'repeat_within_arrival_guard',
  'repeat_within_departure_guard',
  'out_of_order_scan',
  'invalid_identifier',
  'unknown_code',
  'ambiguous_credential',
  'credential_not_active',
  'credential_suspended',
  'credential_revoked',
  'credential_retired',
  'student_inactive',
  'student_withdrawn',
  'student_merged',
  // FR-062: a Draft (incomplete) record is never scannable; staff see 'Record incomplete'.
  'student_record_incomplete',
  'student_not_found',
  'other_center',
  'no_active_enrollment',
  'consent_missing',
  'checked_out_today',
] as const;
export type ScanReason = (typeof SCAN_REASONS)[number];

// ---------------------------------------------------------------------------------------------
// Reference-data states (DOC-013 21.3, 21.6)
// ---------------------------------------------------------------------------------------------

export const CREDENTIAL_STATUSES = [
  'Registered',
  'Active',
  'Suspended',
  'Revoked',
  'Retired',
] as const;
export type CredentialStatus = (typeof CREDENTIAL_STATUSES)[number];

export const STUDENT_STATUSES = ['Active', 'Inactive', 'Withdrawn', 'Merged'] as const;
export type StudentStatus = (typeof STUDENT_STATUSES)[number];

// ---------------------------------------------------------------------------------------------
// Sessions (DOC-005 §17, DOC-013 21.14)
// ---------------------------------------------------------------------------------------------

export const SESSION_STATES = ['Open', 'Closed', 'Incomplete', 'Voided'] as const;
export type SessionState = (typeof SESSION_STATES)[number];

/**
 * Session flags. The first five are the persisted flags of DOC-013 21.14; `needs_review` is the
 * Needs review flag of DOC-005 §2; the remaining values are the review reasons that explain why a
 * session needs review (Track 9 §12 "Needs review: long stay, negative or implausible duration,
 * clock discrepancy, guest, sync conflict, Incomplete").
 */
export const SESSION_FLAGS = [
  'corrected',
  'manual',
  'late_sync',
  'presence_uncertain',
  'changed_after_reporting',
  'needs_review',
  'invalid_times',
  'long_stay',
  'clock_offset',
  'departure_not_recorded',
  'second_visit',
  're_entry_merged',
  'sync_conflict',
  'out_of_order',
  // BR-ATT-004 / FR-017: a guest visit of another center's student, recorded by staff (visiting_allowed).
  'guest',
] as const;
export type SessionFlag = (typeof SESSION_FLAGS)[number];

/** Flags stored on an attendance_event (DOC-013 21.13). */
export const ATTENDANCE_EVENT_FLAGS = ['manual', 'assisted', 'late_sync', 'clock_offset'] as const;
export type AttendanceEventFlag = (typeof ATTENDANCE_EVENT_FLAGS)[number];

/** A gap removed from a merged (policy P3) visit: from the superseded departure to the re-entry. */
export interface SessionGap {
  readonly from: Date;
  readonly to: Date;
}

/** The domain view of one attendance session. */
export interface SessionSnapshot {
  readonly id: string;
  readonly state: SessionState;
  /** Asia/Dhaka (center-local) date of the arrival (BR-ATT-030). */
  readonly businessDate: BusinessDate;
  readonly arrivalAt: Date;
  readonly departureAt: Date | null;
  readonly flags: readonly SessionFlag[];
  /** Re-entry gaps merged into this visit (policy P3); empty otherwise. */
  readonly gaps: readonly SessionGap[];
  /** Instant of the latest P3 re-entry; the arrival guard runs from here after a merge. */
  readonly lastReentryAt: Date | null;
  /** Stay in whole seconds, only for Closed sessions with valid times; null otherwise. */
  readonly durationSeconds: number | null;
  /** The state a Voided session had before the void, used by void reversal (BR-ATT-025). */
  readonly stateBeforeVoid: Exclude<SessionState, 'Voided'> | null;
}

// ---------------------------------------------------------------------------------------------
// Multi-visit policy and rule configuration (BR-ATT-007, 010, 011, 014, 015, 016, 031)
// ---------------------------------------------------------------------------------------------

export const MULTI_VISIT_POLICIES = ['P1', 'P2', 'P3', 'P4'] as const;
export type MultiVisitPolicy = (typeof MULTI_VISIT_POLICIES)[number];

/**
 * Per-center rule parameters. All values are provisional defaults until BKL answers OQ-006 /
 * OQ-018 (IMP-019): they are configuration, never code constants.
 */
export interface RuleConfig {
  /** BR-ATT-007: scans less than this many seconds after the arrival are ignored repeats. */
  readonly arrivalGuardS: number;
  /** BR-ATT-010: scans less than this many seconds after a departure are ignored repeats. */
  readonly departureGuardS: number;
  /** BR-ATT-011: multiple-visit policy. */
  readonly multiVisitPolicy: MultiVisitPolicy;
  /** BR-ATT-011 P3: a re-entry less than this many seconds after the departure is merged. */
  readonly reentryGapS: number;
  /** BR-ATT-008: a closed stay longer than this is flagged Needs review (long_stay). */
  readonly maxStayS: number;
  /** BR-ATT-006/014, FR-026: an Open session at least this old shows 'Presence uncertain'. */
  readonly longStayS: number;
  /** BR-ATT-031: device/server clock difference above this many seconds flags the event. */
  readonly clockToleranceS: number;
}

/** Child-facing display decision for one scan (BR-ATT-035, FR-032). */
export interface DisplayDecision {
  readonly family: DisplayFamily;
  /** True only for arrival and departure: the approved short display name may be shown. */
  readonly showName: boolean;
}

// ---------------------------------------------------------------------------------------------
// Roles and corrections (DOC-013 21.10, 21.15; BR-ATT-021..027)
// ---------------------------------------------------------------------------------------------

export const ROLES = [
  'center_staff',
  'center_lead',
  'hq_viewer',
  'hq_admin',
  'technical_admin',
  'auditor',
] as const;
export type Role = (typeof ROLES)[number];

export const CORRECTION_TYPES = [
  'add_arrival',
  'add_departure',
  'void',
  'replace_time',
  'move_student',
  'convert_repeat',
  'reopen',
] as const;
export type CorrectionType = (typeof CORRECTION_TYPES)[number];

/** Fixed reason list (DOC-013 21.15, provisional per OQ-015). */
export const CORRECTION_REASON_CODES = [
  'missed_scan',
  'forgot_sheet',
  'scanner_down',
  'wrong_sheet_used',
  'duplicate_scan',
  'staff_error',
  // Paper back-entry after a station outage (DOC-013 21.15 CHECK list, contracts CORRECTION_REASON_CODES).
  'paper_fallback',
  'other',
] as const;
export type CorrectionReasonCode = (typeof CORRECTION_REASON_CODES)[number];
