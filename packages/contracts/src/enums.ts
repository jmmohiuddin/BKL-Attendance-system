/**
 * Shared enumerations (DOC-013 §21, DOC-005, DOC-015 §7). Values are the wire / database spelling
 * (snake_case, lower case). Every list is "open" in the API-009 sense: clients must tolerate new
 * values added within /api/v1.
 */

const values = <T extends readonly [string, ...string[]]>(v: T): T => v;

/** DOC-013 21.10 role_assignment.role; DOC-017 §9. The Scanning Station is a device principal, not a role row. */
export const ROLES = values([
  'center_staff',
  'center_lead',
  'hq_viewer',
  'hq_admin',
  'technical_admin',
  'auditor',
] as const);
export type Role = (typeof ROLES)[number];

/** Roles that are always HQ-wide (center_id must be null). */
export const HQ_WIDE_ROLES = values(['hq_admin', 'technical_admin', 'auditor'] as const);
/** Roles that must always carry a center_id. */
export const CENTER_SCOPED_ROLES = values(['center_staff', 'center_lead'] as const);
/** hq_viewer may be granted for specific centers or for all centers (center_id null). */

export const CENTER_STATUSES = values(['active', 'inactive'] as const);
export type CenterStatus = (typeof CENTER_STATUSES)[number];

export const STAFF_USER_STATUSES = values(['active', 'deactivated'] as const);
export type StaffUserStatus = (typeof STAFF_USER_STATUSES)[number];

export const LOCALES = values(['bn', 'en'] as const);
export type Locale = (typeof LOCALES)[number];

/** DOC-013 21.3 student.status. 'merged' is system only. */
export const STUDENT_STATUSES = values(['active', 'inactive', 'withdrawn', 'merged'] as const);
export type StudentStatus = (typeof STUDENT_STATUSES)[number];

export const STUDENT_SOURCES = values(['manual', 'import'] as const);
export type StudentSource = (typeof STUDENT_SOURCES)[number];

export const ENROLLMENT_STATUSES = values(['active', 'ended'] as const);
export type EnrollmentStatus = (typeof ENROLLMENT_STATUSES)[number];

/** DOC-013 21.6 / DOC-013 §7 credential lifecycle (FR-065). */
export const CREDENTIAL_STATES = values([
  'registered',
  'active',
  'suspended',
  'revoked',
  'retired',
] as const);
export type CredentialState = (typeof CREDENTIAL_STATES)[number];

/** Allowed credential state moves: Registered->Active, Active<->Suspended, Active/Suspended->Revoked, Active->Retired. */
export const CREDENTIAL_TRANSITIONS: Readonly<Record<CredentialState, readonly CredentialState[]>> =
  {
    registered: ['active'],
    active: ['suspended', 'revoked', 'retired'],
    suspended: ['active', 'revoked'],
    revoked: [],
    retired: [],
  };

export const CREDENTIAL_KINDS = values(['worksheet_code', 'student_card'] as const);
export type CredentialKind = (typeof CREDENTIAL_KINDS)[number];

export const CREDENTIAL_ASSIGNMENT_REASONS = values([
  'issued',
  'lost',
  'damaged',
  'replaced',
] as const);
export type CredentialAssignmentReason = (typeof CREDENTIAL_ASSIGNMENT_REASONS)[number];

/** DOC-013 21.11 device.mode (IMP-020). */
export const DEVICE_MODES = values(['keyboard_wedge', 'web_serial'] as const);
export type DeviceMode = (typeof DEVICE_MODES)[number];

export const DEVICE_STATUSES = values(['pending', 'active', 'revoked'] as const);
export type DeviceStatus = (typeof DEVICE_STATUSES)[number];

/** BR-ATT-020 scanner readiness states. */
export const SCANNER_READINESS = values([
  'ready',
  'not_detected',
  'not_ready',
  'unknown',
  'degraded',
] as const);
export type ScannerReadiness = (typeof SCANNER_READINESS)[number];

/** DOC-013 21.12 raw_scan_event.outcome / DOC-015 §7 / INTEGRATION_CONTRACTS §5. */
export const SCAN_OUTCOMES = values([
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
] as const);
export type ScanOutcome = (typeof SCAN_OUTCOMES)[number];

/** Station result families (DOC-010). 'not_saved' is station-local only and never returned by the server. */
export const DISPLAY_FAMILIES = values([
  'youre_in',
  'goodbye',
  'already_done',
  'ask_teacher',
] as const);
export type DisplayFamily = (typeof DISPLAY_FAMILIES)[number];
export const STATION_LOCAL_FAMILIES = values(['not_saved'] as const);

/** Outcome -> family mapping used by the server response and by provisional offline feedback. */
export const OUTCOME_FAMILY: Readonly<Record<ScanOutcome, DisplayFamily>> = {
  arrival: 'youre_in',
  departure: 'goodbye',
  ignored_repeat: 'already_done',
  unknown: 'ask_teacher',
  revoked: 'ask_teacher',
  inactive: 'ask_teacher',
  other_center: 'ask_teacher',
  checked_out_today: 'ask_teacher',
  suppressed: 'already_done',
  error: 'ask_teacher',
};

export const ATTENDANCE_EVENT_TYPES = values(['arrival', 'departure'] as const);
export type AttendanceEventType = (typeof ATTENDANCE_EVENT_TYPES)[number];

export const ATTENDANCE_EVENT_SOURCES = values(['scan', 'staff', 'paper', 'system'] as const);
export type AttendanceEventSource = (typeof ATTENDANCE_EVENT_SOURCES)[number];

export const ATTENDANCE_EVENT_STATUSES = values(['effective', 'voided', 'superseded'] as const);
export type AttendanceEventStatus = (typeof ATTENDANCE_EVENT_STATUSES)[number];

export const ATTENDANCE_EVENT_FLAGS = values([
  'manual',
  'assisted',
  'late_sync',
  'clock_offset',
] as const);
export type AttendanceEventFlag = (typeof ATTENDANCE_EVENT_FLAGS)[number];

/** DOC-013 21.14 attendance_session.state. */
export const SESSION_STATES = values(['open', 'closed', 'incomplete', 'voided'] as const);
export type SessionState = (typeof SESSION_STATES)[number];

/**
 * Session flags. Must stay a superset of `SESSION_FLAGS` in `@bkl/domain` (the rules engine sets the
 * review reasons below); `apps/api/src/core/seams.test.ts` fails when the two lists drift.
 */
export const SESSION_FLAGS = values([
  'corrected',
  'manual',
  'late_sync',
  'presence_uncertain',
  'changed_after_reporting',
  'needs_review',
  'second_visit',
  'clock_offset',
  // Review reasons set by the rules engine (Track 9 §12, DOC-005 §2).
  'invalid_times',
  'long_stay',
  'departure_not_recorded',
  're_entry_merged',
  'sync_conflict',
  'out_of_order',
  // BR-ATT-004 / FR-017: guest visit recorded by staff when visiting_allowed is on (OQ-019).
  'guest',
] as const);
export type SessionFlag = (typeof SESSION_FLAGS)[number];

/** BR-ATT-011 multiple-visit policies. */
export const MULTI_VISIT_POLICIES = values(['P1', 'P2', 'P3', 'P4'] as const);
export type MultiVisitPolicy = (typeof MULTI_VISIT_POLICIES)[number];

/** DOC-013 21.15 correction.type. */
export const CORRECTION_TYPES = values([
  'add_arrival',
  'add_departure',
  'void',
  'replace_time',
  'move_student',
  'convert_repeat',
  'reopen',
] as const);
export type CorrectionType = (typeof CORRECTION_TYPES)[number];

/** DOC-013 21.15 correction.reason_code (list per OQ-015, provisional). */
export const CORRECTION_REASON_CODES = values([
  'missed_scan',
  'forgot_sheet',
  'scanner_down',
  'wrong_sheet_used',
  'duplicate_scan',
  'staff_error',
  'paper_fallback',
  'other',
] as const);
export type CorrectionReasonCode = (typeof CORRECTION_REASON_CODES)[number];

export const APPROVAL_STATUSES = values([
  'not_required',
  'pending',
  'approved',
  'rejected',
] as const);
export type ApprovalStatus = (typeof APPROVAL_STATUSES)[number];

export const APPROVAL_DECISIONS = values(['approved', 'rejected'] as const);
export type ApprovalDecision = (typeof APPROVAL_DECISIONS)[number];

export const PERIOD_STATES = values(['open', 'locked'] as const);
export type PeriodState = (typeof PERIOD_STATES)[number];

export const ACTOR_TYPES = values(['user', 'device', 'system'] as const);
export type ActorType = (typeof ACTOR_TYPES)[number];

export const IMPORT_BATCH_STATUSES = values(['dry_run', 'committed', 'reversed'] as const);
export type ImportBatchStatus = (typeof IMPORT_BATCH_STATUSES)[number];

export const CONFIRMATION_MODES = values(['generic', 'symbol', 'short_name'] as const);
export type ConfirmationMode = (typeof CONFIRMATION_MODES)[number];

/**
 * Personal symbols (FR-034 confirmation mode 'symbol', OQ-021). A fixed, documented set of literal,
 * everyday pictures a young child recognises (DOC-007 / DOC-052 §11: literal pictures, culturally
 * neutral, "for example a mango or a boat"). Deliberately excluded: religious, political, national
 * or flag symbols, animals with religious significance, letters, digits and colours alone (colour is
 * never the only cue, UX-008). PROVISIONAL until reviewed by Bangladeshi educators (DOC-052 §11);
 * HQ narrows the usable set with the `allowed_student_symbols` setting. A symbol identifies nothing
 * on its own: several students may share one (it is a confirmation cue, not a credential). Codes
 * are stable wire/database values; the station maps each code to its picture.
 */
export const STUDENT_SYMBOLS = values([
  'mango',
  'jackfruit',
  'banana',
  'pineapple',
  'boat',
  'fish',
  'water_lily',
  'sun',
  'tree',
  'leaf',
  'bird',
  'duck',
  'butterfly',
  'elephant',
  'rabbit',
  'cat',
  'kite',
  'ball',
  'umbrella',
  'house',
] as const);
export type StudentSymbol = (typeof STUDENT_SYMBOLS)[number];

export const LANGUAGE_ORDERS = values(['bn,en', 'en,bn', 'bn', 'en'] as const);
export type LanguageOrder = (typeof LANGUAGE_ORDERS)[number];

/** Freshness of live data on staff screens (NFR-021). */
export const FRESHNESS_STATES = values(['live', 'delayed', 'stale', 'offline'] as const);
export type FreshnessState = (typeof FRESHNESS_STATES)[number];

/** Live feed (SSE) event types, INTEGRATION_CONTRACTS §6. */
export const LIVE_EVENT_TYPES = values([
  'scan',
  'session.opened',
  'session.closed',
  'session.updated',
  'station.status',
  'attention.changed',
  'heartbeat',
] as const);
export type LiveEventType = (typeof LIVE_EVENT_TYPES)[number];

/** MFA state of a staff session. */
export const MFA_SESSION_STATES = values([
  'not_required',
  'pending_verification',
  'pending_enrolment',
  'verified',
] as const);
export type MfaSessionState = (typeof MFA_SESSION_STATES)[number];

/** Why a staff session ended (FR-074, FR-075). */
export const SESSION_END_REASONS = values([
  'sign_out',
  'idle_timeout',
  'absolute_timeout',
  'user_deactivated',
  'password_changed',
  'mfa_reset',
  'role_changed',
  'admin_revoked',
] as const);
export type SessionEndReason = (typeof SESSION_END_REASONS)[number];

/** Outbox schema (API-015/API-016). */
export const OUTBOX_EVENT_TYPES = values([
  'attendance.session.opened',
  'attendance.session.closed',
  'attendance.session.corrected',
] as const);
export type OutboxEventType = (typeof OUTBOX_EVENT_TYPES)[number];

export const JOB_STATUSES = values(['queued', 'running', 'succeeded', 'failed', 'dead'] as const);
export type JobStatus = (typeof JOB_STATUSES)[number];
