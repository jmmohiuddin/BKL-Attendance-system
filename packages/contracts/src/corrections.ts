import { z } from 'zod';
import {
  APPROVAL_STATUSES,
  CORRECTION_REASON_CODES,
  CORRECTION_TYPES,
  PERIOD_STATES,
  ROLES,
} from './enums.ts';
import {
  boundedText,
  dateSchema,
  instantSchema,
  monthSchema,
  uuidSchema,
  versionSchema,
} from './common.ts';

/**
 * Corrections, approvals, reporting periods and paper back-entry (WP-C10/C11; DOC-015 §6
 * `POST /corrections`, `GET /corrections?status=pending`, `POST /corrections/{id}/approval|rejection`,
 * reporting periods; FR-045..FR-053, FR-090, FR-101, FR-105, BR-ATT-021..027, DATA-008, VR-01..VR-04).
 *
 * Every correction is a NEW record linked to what it changes; originals are voided or superseded,
 * never updated (BR-ATT-024, NFR-028).
 */

/** Where the corrected information comes from (paper = fallback sheet, needs its incident number). */
export const CORRECTION_SOURCES = ['staff', 'paper'] as const;
export type CorrectionSource = (typeof CORRECTION_SOURCES)[number];

/** VR-04 reason fields shared by every correction request. */
const reasonFields = {
  reason_code: z.enum(CORRECTION_REASON_CODES),
  /** 10-200 characters; required for reason 'other'. */
  note: boundedText(10, 200).optional(),
  source: z.enum(CORRECTION_SOURCES).optional(),
  /** Paper sheet incident number (required for source 'paper'). */
  source_ref: boundedText(1, 40).optional(),
};

/** FR-052: high-impact changes (move, void, time shift > 60 min) need an explicit confirmation. */
const confirmedField = { confirmed: z.boolean().optional() };

export const addArrivalRequestSchema = z.strictObject({
  type: z.literal('add_arrival'),
  center_id: uuidSchema,
  student_id: uuidSchema,
  arrival_time: instantSchema,
  /** Optional departure of the same visit (paper back-entry or a whole missed visit). */
  departure_time: instantSchema.optional(),
  /** Attendance day the staff member means; must equal the local date of the arrival (VR-01). */
  business_date: dateSchema.optional(),
  /**
   * UX-024 / TC-UX-007: staff helped the student check in (assisted path). The arrival is recorded
   * like any other check-in and flagged 'assisted'; it is never treated as a failure.
   */
  assisted: z.boolean().optional(),
  ...reasonFields,
});

export const addDepartureRequestSchema = z.strictObject({
  type: z.literal('add_departure'),
  session_id: uuidSchema,
  departure_time: instantSchema,
  version: versionSchema,
  ...reasonFields,
});

export const convertRepeatRequestSchema = z.strictObject({
  type: z.literal('convert_repeat'),
  session_id: uuidSchema,
  /** The ignored-repeat scan whose capture time becomes the departure (BR-ATT-023). */
  scan_id: uuidSchema,
  version: versionSchema,
  ...reasonFields,
});

export const VOID_TARGETS = ['session', 'departure'] as const;
export type VoidTarget = (typeof VOID_TARGETS)[number];

export const voidRequestSchema = z.strictObject({
  type: z.literal('void'),
  session_id: uuidSchema,
  /** 'session' voids the whole visit; 'departure' voids an accidental check-out (BR-ATT-025). */
  target: z.enum(VOID_TARGETS).default('session'),
  version: versionSchema,
  ...confirmedField,
  ...reasonFields,
});

export const replaceTimeRequestSchema = z.strictObject({
  type: z.literal('replace_time'),
  session_id: uuidSchema,
  arrival_time: instantSchema.optional(),
  departure_time: instantSchema.optional(),
  version: versionSchema,
  ...confirmedField,
  ...reasonFields,
});

export const moveStudentRequestSchema = z.strictObject({
  type: z.literal('move_student'),
  session_id: uuidSchema,
  /** The student who was really present (sibling's worksheet, TC-COR-004). */
  to_student_id: uuidSchema,
  version: versionSchema,
  ...confirmedField,
  ...reasonFields,
});

export const reopenRequestSchema = z.strictObject({
  type: z.literal('reopen'),
  /** A voided session to restore to its state before the void (BR-ATT-025 reversal). */
  session_id: uuidSchema,
  version: versionSchema,
  ...reasonFields,
});

function refineReason(
  b: { reason_code: string; note?: string | undefined; source?: string; source_ref?: string },
  ctx: z.RefinementCtx,
): void {
  if (b.reason_code === 'other' && !b.note) {
    ctx.addIssue({ code: 'custom', path: ['note'], message: 'A note is required for Other' });
  }
  if (b.source === 'paper' && !b.source_ref) {
    ctx.addIssue({
      code: 'custom',
      path: ['source_ref'],
      message: 'A paper source needs its incident number',
    });
  }
}

export const correctionRequestSchema = z
  .discriminatedUnion('type', [
    addArrivalRequestSchema,
    addDepartureRequestSchema,
    convertRepeatRequestSchema,
    voidRequestSchema,
    replaceTimeRequestSchema,
    moveStudentRequestSchema,
    reopenRequestSchema,
  ])
  .superRefine((b, ctx) => {
    refineReason(b, ctx);
    if (b.type === 'replace_time' && !b.arrival_time && !b.departure_time) {
      ctx.addIssue({
        code: 'custom',
        path: ['arrival_time'],
        message: 'Give the new arrival time, the new departure time or both',
      });
    }
  });
export type CorrectionRequest = z.infer<typeof correctionRequestSchema>;

/** Approval details of a correction (DOC-013 21.15 approval_status / approver_id / approved_at). */
export const correctionApprovalSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  approver_id: uuidSchema,
  approver_name: z.string().nullable(),
  decided_at: instantSchema,
  self_approval: z.boolean(),
  note: z.string().nullable(),
});

export const correctionApplicationSchema = z.object({
  /** Session holding the result (a new session for add_arrival and move_student). */
  session_id: uuidSchema,
  session_version: z.number().int(),
  /** Lock state of the record's month when the change was applied (FR-090). */
  period_state: z.enum(PERIOD_STATES),
  applied_at: instantSchema,
  applied_by: uuidSchema,
});

/** Correction record (DATA-008): type, reason, note, actor, approval, before/after, links. */
export const correctionSchema = z.object({
  correction_id: uuidSchema,
  center_id: uuidSchema,
  type: z.enum(CORRECTION_TYPES),
  student_id: uuidSchema.nullable(),
  session_id: uuidSchema.nullable(),
  business_date: dateSchema.nullable(),
  target_ids: z.array(uuidSchema),
  before: z.record(z.string(), z.unknown()),
  after: z.record(z.string(), z.unknown()),
  reason_code: z.enum(CORRECTION_REASON_CODES),
  note: z.string().nullable(),
  source: z.enum(CORRECTION_SOURCES),
  source_ref: z.string().nullable(),
  actor_id: uuidSchema,
  actor_name: z.string().nullable(),
  created_at: instantSchema,
  /** not_required | pending | approved | rejected (DOC-013 21.15). */
  approval_status: z.enum(APPROVAL_STATUSES),
  /** Why approval is needed (BR-ATT-026/027), null when it was not. */
  approval_reason: z
    .enum(['propose_only', 'older_than_previous_month', 'period_locked', 'hq_initiated'])
    .nullable(),
  approver_roles: z.array(z.enum(ROLES)),
  self_approval_allowed: z.boolean(),
  approval: correctionApprovalSchema.nullable(),
  /** Lock state of the record's month when the correction was requested. */
  period_state: z.enum(PERIOD_STATES),
  period_month: monthSchema.nullable(),
  /** The change reached a locked month (flagged 'changed after reporting', BR-ATT-027). */
  changed_after_reporting: z.boolean(),
  application: correctionApplicationSchema.nullable(),
  /** This correction reverses another one (BR-ATT-025 reversal or FR-052 undo). */
  reverses: uuidSchema.nullable(),
  /** The applied or pending correction that reverses this one, if any. */
  reversed_by: uuidSchema.nullable(),
  /** FR-052: the actor may undo this routine correction until this instant. */
  undo_until: instantSchema.nullable(),
});
export type Correction = z.infer<typeof correctionSchema>;

export const correctionListQuerySchema = z.strictObject({
  center_id: uuidSchema.optional(),
  status: z.enum(APPROVAL_STATUSES).optional(),
  student_id: uuidSchema.optional(),
  session_id: uuidSchema.optional(),
  type: z.enum(CORRECTION_TYPES).optional(),
  /** Attendance day (business_date) of the corrected record, inclusive range. */
  from: dateSchema.optional(),
  to: dateSchema.optional(),
  /** BR-ATT-026: single-staff self-approvals (listed on the HQ report). */
  self_approved: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  /** FR-090: corrections applied to a locked month. */
  changed_after_reporting: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  cursor: z.string().min(1).max(512).optional(),
});
export type CorrectionListQuery = z.infer<typeof correctionListQuerySchema>;

export const approvalBodySchema = z.strictObject({
  /** Required (3-200) for a single-staff self-approval (BR-ATT-026). */
  note: boundedText(3, 200).optional(),
});
export type ApprovalBody = z.infer<typeof approvalBodySchema>;

export const rejectionBodySchema = z.strictObject({
  note: boundedText(3, 200),
});
export type RejectionBody = z.infer<typeof rejectionBodySchema>;

/** BR-ATT-025 / FR-049: reverse an applied correction (a new correction restoring the prior state). */
export const reversalBodySchema = z
  .strictObject({
    reason_code: z.enum(CORRECTION_REASON_CODES),
    note: boundedText(10, 200).optional(),
    confirmed: z.boolean().optional(),
    /** Version of the corrected session the staff member saw (FR-053). */
    version: versionSchema,
  })
  .superRefine((b, ctx) => {
    if (b.reason_code === 'other' && !b.note) {
      ctx.addIssue({ code: 'custom', path: ['note'], message: 'A note is required for Other' });
    }
  });
export type ReversalBody = z.infer<typeof reversalBodySchema>;

// ---------------------------------------------------------------------------------------------
// Reporting periods (FR-051, FR-090, BR-ATT-027)
// ---------------------------------------------------------------------------------------------

export const reportingPeriodSchema = z.object({
  /** Null for a month that was never locked (implicitly open). */
  period_id: uuidSchema.nullable(),
  center_id: uuidSchema,
  month: monthSchema,
  state: z.enum(PERIOD_STATES),
  locked_by: uuidSchema.nullable(),
  locked_at: instantSchema.nullable(),
  unlocked_by: uuidSchema.nullable(),
  unlocked_at: instantSchema.nullable(),
  /** FR-051 reminder: the month has ended, is not locked and the reminder day has passed. */
  lock_due: z.boolean(),
  /** Applied corrections to this month while it was locked (FR-090). */
  changed_after_reporting: z.number().int().min(0),
  /** Version for optimistic locking (1 for a never-locked month). */
  version: z.number().int().min(1),
});
export type ReportingPeriod = z.infer<typeof reportingPeriodSchema>;

export const reportingPeriodsQuerySchema = z.strictObject({
  center_id: uuidSchema,
  from: monthSchema.optional(),
  to: monthSchema.optional(),
});

export const periodMonthParamSchema = z.strictObject({ id: uuidSchema, month: monthSchema });

export const periodLockBodySchema = z.strictObject({
  version: versionSchema,
  note: boundedText(3, 200).optional(),
});
export const periodUnlockBodySchema = z.strictObject({
  version: versionSchema,
  /** Why the month is reopened (audited). */
  note: boundedText(10, 200),
});

export const changedAfterReportingQuerySchema = z.strictObject({
  center_id: uuidSchema,
  month: monthSchema,
  limit: z.coerce.number().int().min(1).max(200).default(50),
  cursor: z.string().min(1).max(512).optional(),
});

/**
 * One row of the changed-after-reporting report (FR-090, TC-COR-006): the correction plus who it is
 * about. The student's name and number are given only to callers who may read attendance at the
 * center (`attendance.read`); otherwise both are null and the row keeps the student_id only.
 */
export const changedAfterReportingItemSchema = correctionSchema.extend({
  student_display_name: z.string().nullable(),
  student_number: z.string().nullable(),
});
export type ChangedAfterReportingItem = z.infer<typeof changedAfterReportingItemSchema>;

export const changedAfterReportingResponseSchema = z.object({
  items: z.array(changedAfterReportingItemSchema),
  next_cursor: z.string().nullable(),
});
export type ChangedAfterReportingResponse = z.infer<typeof changedAfterReportingResponseSchema>;

// ---------------------------------------------------------------------------------------------
// Paper fallback back-entry (FR-105, OPS-016)
// ---------------------------------------------------------------------------------------------

export const incidentRefSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9][A-Za-z0-9._/-]{0,39}$/, 'Incident number: letters, digits, . _ / -');

export const paperIncidentSchema = z.object({
  incident_id: uuidSchema,
  center_id: uuidSchema,
  incident_ref: z.string(),
  business_date: dateSchema,
  status: z.enum(['open', 'closed']),
  note: z.string().nullable(),
  opened_by: uuidSchema,
  opened_at: instantSchema,
  closed_by: uuidSchema.nullable(),
  closed_at: instantSchema.nullable(),
  /** Corrections back-entered from this sheet. */
  entered_rows: z.number().int().min(0),
  /** Rows whose existing record was kept. */
  kept_rows: z.number().int().min(0),
  version: z.number().int().min(1),
});
export type PaperIncident = z.infer<typeof paperIncidentSchema>;

export const paperIncidentCreateSchema = z.strictObject({
  incident_ref: incidentRefSchema,
  business_date: dateSchema,
  note: boundedText(3, 200).optional(),
});

export const paperIncidentsQuerySchema = z.strictObject({
  status: z.enum(['open', 'closed']).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  cursor: z.string().min(1).max(512).optional(),
});

export const paperIncidentCloseSchema = z.strictObject({ version: versionSchema });

/**
 * What to do with a sheet row that matches an existing record (FR-105: "asks to keep or correct; it
 * never silently creates a second record"):
 *  - keep    : the existing record stands, the row is recorded as reconciled;
 *  - correct : the existing session takes the sheet's times (missing departure added, or times
 *              replaced) as a correction with source paper.
 */
export const PAPER_ROW_DECISIONS = ['keep', 'correct'] as const;

export const paperRowSchema = z.strictObject({
  /** Row number or label on the paper sheet (unique within the incident). */
  row_ref: boundedText(1, 20),
  student_id: uuidSchema,
  arrival_time: instantSchema,
  departure_time: instantSchema.optional(),
  decision: z.enum(PAPER_ROW_DECISIONS).optional(),
  /** The existing session the decision refers to (from the earlier keep-or-correct prompt). */
  existing_session_id: uuidSchema.optional(),
  /** Version of the existing session (required with decision 'correct'). */
  version: versionSchema.optional(),
});
export type PaperRow = z.infer<typeof paperRowSchema>;

export const paperEntriesBodySchema = z.strictObject({
  rows: z.array(paperRowSchema).min(1).max(100),
  /** Check every row and report what would happen without saving anything. */
  dry_run: z.boolean().optional(),
  reason_code: z.enum(CORRECTION_REASON_CODES).default('paper_fallback'),
  note: boundedText(10, 200).optional(),
});
export type PaperEntriesBody = z.infer<typeof paperEntriesBodySchema>;

export const PAPER_ROW_OUTCOMES = [
  'would_create',
  'created',
  'needs_decision',
  'kept',
  'corrected',
  'pending_approval',
  'already_entered',
  'rejected',
] as const;
export type PaperRowOutcome = (typeof PAPER_ROW_OUTCOMES)[number];

export const paperRowResultSchema = z.object({
  row_ref: z.string(),
  outcome: z.enum(PAPER_ROW_OUTCOMES),
  correction_ids: z.array(uuidSchema),
  session_id: uuidSchema.nullable(),
  /** The existing record the row matches (keep-or-correct prompt). */
  existing_session: z
    .object({
      session_id: uuidSchema,
      state: z.string(),
      arrival_time: instantSchema,
      departure_time: instantSchema.nullable(),
      version: z.number().int(),
    })
    .nullable(),
  errors: z.array(z.object({ code: z.string(), message: z.string() })),
});
export type PaperRowResult = z.infer<typeof paperRowResultSchema>;

export const paperEntriesResultSchema = z.object({
  incident_id: uuidSchema,
  dry_run: z.boolean(),
  results: z.array(paperRowResultSchema),
});
export type PaperEntriesResult = z.infer<typeof paperEntriesResultSchema>;
