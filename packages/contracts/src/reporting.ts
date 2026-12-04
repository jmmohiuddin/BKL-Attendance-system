import { z } from 'zod';
import {
  APPROVAL_STATUSES,
  ATTENDANCE_EVENT_SOURCES,
  ATTENDANCE_EVENT_STATUSES,
  ATTENDANCE_EVENT_TYPES,
  CORRECTION_REASON_CODES,
  CORRECTION_TYPES,
  PERIOD_STATES,
  SCAN_OUTCOMES,
  SESSION_FLAGS,
  SESSION_STATES,
} from './enums.ts';
import { dateSchema, instantSchema, monthSchema, uuidSchema } from './common.ts';
import { sessionSchema } from './attendance.ts';
import { SOURCE_MARKS } from './live.ts';

/**
 * Reporting contracts (WP-C13, WP-C14): attendance history and search, session evidence, the daily
 * reports (Daily Register, Unresolved Visits, Corrections Log, Rejected Scans), the monthly student
 * summary (attendance-summaries API) and safe exports (DOC-015 §6, DOC-019 §8-§14; FR-041..FR-044,
 * FR-084..FR-089, FR-115, API-019, API-020, DATA-021, DATA-024, SEC-009).
 *
 * Dates are attendance days (center-local, Asia/Dhaka by default); months are `YYYY-MM`.
 */

const limitSchema = (max: number, dflt: number) =>
  z.coerce.number().int().min(1).max(max).default(dflt);
const cursorSchema = z.string().min(1).max(512);
const booleanQuery = z
  .enum(['true', 'false'])
  .transform((v) => v === 'true')
  .optional();
/**
 * DOC-019 §12 program filter: only students enrolled in the program at the center on the record's
 * attendance day (monthly summary: at any time during the month). Applied on the server.
 */
const programFilter = uuidSchema.optional();

/** Maximum span of one history / report query in days (12 months of history, NFR-008). */
export const MAX_REPORT_RANGE_DAYS = 400;

// ---------------------------------------------------------------------------------------------
// History (FR-041..FR-044, NFR-008, UX-013)
// ---------------------------------------------------------------------------------------------

/**
 * GET /history/sessions: sessions of one center (or of every center in scope) over a date range,
 * optionally for one student or matching a search term (name in either script, student number or a
 * scanned code). `from` / `to` are inclusive attendance days; default the last 30 days.
 */
export const historyQuerySchema = z.strictObject({
  center_id: uuidSchema.optional(),
  student_id: uuidSchema.optional(),
  /** Name (either script, partial), student number or code value. */
  q: z.string().trim().min(1).max(64).optional(),
  from: dateSchema.optional(),
  to: dateSchema.optional(),
  state: z.enum(SESSION_STATES).optional(),
  source: z.enum(SOURCE_MARKS).optional(),
  flag: z.enum(SESSION_FLAGS).optional(),
  program_id: programFilter,
  limit: limitSchema(200, 50),
  cursor: cursorSchema.optional(),
});
export type HistoryQuery = z.infer<typeof historyQuerySchema>;

/** One row of attendance history: the session plus its source mark and correction count. */
export const historySessionSchema = sessionSchema.extend({
  student_number: z.string().nullable(),
  /** DOC-019 §19 source of a visit: Scanned, Manual, Corrected (plus Synced late). */
  source_mark: z.enum(SOURCE_MARKS),
  correction_count: z.number().int().min(0),
  /** Stay in seconds for Closed sessions with valid times (raw, before rounding). */
  duration_seconds: z.number().int().min(0).nullable(),
  /**
   * UX-024: the arrival or the departure was staff-assisted (same record as a self-scan, flagged
   * 'assisted'); shown next to the source mark, never as a failure.
   */
  assisted: z.boolean(),
});
export type HistorySession = z.infer<typeof historySessionSchema>;

export const historyListResponseSchema = z.object({
  from: dateSchema,
  to: dateSchema,
  items: z.array(historySessionSchema),
  next_cursor: z.string().nullable(),
});
export type HistoryListResponse = z.infer<typeof historyListResponseSchema>;

const staffRefSchema = z.object({ user_id: uuidSchema, display_name: z.string() }).nullable();

/** Attendance event evidence (DOC-013 21.13): voided and superseded events stay visible (FR-043). */
export const evidenceEventSchema = z.object({
  attendance_event_id: uuidSchema,
  type: z.enum(ATTENDANCE_EVENT_TYPES),
  effective_time: instantSchema,
  business_date: dateSchema,
  recorded_at: instantSchema,
  source: z.enum(ATTENDANCE_EVENT_SOURCES),
  source_ref: z.string().nullable(),
  status: z.enum(ATTENDANCE_EVENT_STATUSES),
  status_changed_at: instantSchema.nullable(),
  scan_id: uuidSchema.nullable(),
  correction_id: uuidSchema.nullable(),
  status_correction_id: uuidSchema.nullable(),
  supersedes: uuidSchema.nullable(),
  created_by: staffRefSchema,
  flags: z.array(z.string()),
});
export type EvidenceEvent = z.infer<typeof evidenceEventSchema>;

/** Original raw scan (masked value only, API-017). */
export const evidenceScanSchema = z.object({
  scan_id: uuidSchema,
  device_id: uuidSchema,
  device_label: z.string().nullable(),
  occurred_at: instantSchema,
  received_at: instantSchema,
  recorded_at: instantSchema,
  sequence: z.number().int().min(0),
  outcome: z.enum(SCAN_OUTCOMES),
  reason: z.string().nullable(),
  value_masked: z.string(),
  offline: z.boolean(),
  flags: z.array(z.string()),
  /** Outcome after an offline-sync replay (BR-ATT-032), when it differs. */
  reinterpreted_as: z.enum(SCAN_OUTCOMES).nullable(),
});
export type EvidenceScan = z.infer<typeof evidenceScanSchema>;

/** A correction with before/after values, actor, time, reason and approval (FR-043, FR-086). */
export const correctionLogItemSchema = z.object({
  correction_id: uuidSchema,
  center_id: uuidSchema,
  created_at: instantSchema,
  type: z.enum(CORRECTION_TYPES),
  student_id: uuidSchema.nullable(),
  student_display_name: z.string().nullable(),
  session_id: uuidSchema.nullable(),
  business_date: dateSchema.nullable(),
  before: z.record(z.string(), z.unknown()),
  after: z.record(z.string(), z.unknown()),
  reason_code: z.enum(CORRECTION_REASON_CODES),
  note: z.string().nullable(),
  source: z.enum(['staff', 'paper']),
  source_ref: z.string().nullable(),
  actor: staffRefSchema,
  approval_status: z.enum(APPROVAL_STATUSES),
  approver: staffRefSchema,
  decided_at: instantSchema.nullable(),
  self_approval: z.boolean(),
  /** State of the reporting period when the correction was made (changed-after-reporting). */
  period_state: z.enum(PERIOD_STATES),
  period_month: monthSchema.nullable(),
  /** When the change reached the attendance records (null while pending or rejected). */
  applied_at: instantSchema.nullable(),
  /** The earlier correction this one reverses (undo / reversal), if any. */
  reverses: uuidSchema.nullable(),
});
export type CorrectionLogItem = z.infer<typeof correctionLogItemSchema>;

/** GET /history/sessions/{id}: a session with its original evidence beside every correction. */
export const sessionEvidenceSchema = z.object({
  session: historySessionSchema,
  events: z.array(evidenceEventSchema),
  scans: z.array(evidenceScanSchema),
  corrections: z.array(correctionLogItemSchema),
  reinterpretations: z.array(
    z.object({
      scan_id: uuidSchema,
      previous_outcome: z.string(),
      new_outcome: z.string(),
      previous_event_id: uuidSchema.nullable(),
      new_event_id: uuidSchema.nullable(),
      created_at: instantSchema,
    }),
  ),
});
export type SessionEvidence = z.infer<typeof sessionEvidenceSchema>;

/** GET /history/corrections: the Corrections tab of History (FR-044). */
export const correctionsQuerySchema = z.strictObject({
  center_id: uuidSchema,
  /** Inclusive local dates of when the correction was made. Default: last 30 days. */
  from: dateSchema.optional(),
  to: dateSchema.optional(),
  student_id: uuidSchema.optional(),
  approval_status: z.enum(APPROVAL_STATUSES).optional(),
  program_id: programFilter,
  limit: limitSchema(200, 50),
  cursor: cursorSchema.optional(),
});
export type CorrectionsQuery = z.infer<typeof correctionsQuerySchema>;

export const correctionsListResponseSchema = z.object({
  center_id: uuidSchema,
  from: dateSchema,
  to: dateSchema,
  items: z.array(correctionLogItemSchema),
  next_cursor: z.string().nullable(),
});
export type CorrectionsListResponse = z.infer<typeof correctionsListResponseSchema>;

/** Activity log kinds (FR-044): every scan, rejected scans only, or station (device) events. */
export const HISTORY_ACTIVITY_KINDS = ['scan', 'rejected_scan', 'device_event'] as const;
export type HistoryActivityKind = (typeof HISTORY_ACTIVITY_KINDS)[number];

export const historyActivityQuerySchema = z.strictObject({
  center_id: uuidSchema,
  from: dateSchema.optional(),
  to: dateSchema.optional(),
  kind: z.enum(HISTORY_ACTIVITY_KINDS).optional(),
  limit: limitSchema(200, 50),
  cursor: cursorSchema.optional(),
});
export type HistoryActivityQuery = z.infer<typeof historyActivityQuerySchema>;

export const historyActivityItemSchema = z.object({
  activity_id: z.string(),
  kind: z.enum(['scan', 'device_event']),
  at: instantSchema,
  device_id: uuidSchema,
  device_label: z.string().nullable(),
  /** Scans: the outcome; device events: the station event (enrolled, revoked, stale, ...). */
  event: z.string(),
  rejected: z.boolean(),
  reason: z.string().nullable(),
  value_masked: z.string().nullable(),
  student_id: uuidSchema.nullable(),
  short_display_name: z.string().nullable(),
  readiness: z.string().nullable(),
  /** UX-024: a scan made with staff help at the station (always false for station events). */
  assisted: z.boolean(),
});
export type HistoryActivityItem = z.infer<typeof historyActivityItemSchema>;

export const historyActivityResponseSchema = z.object({
  center_id: uuidSchema,
  from: dateSchema,
  to: dateSchema,
  items: z.array(historyActivityItemSchema),
  next_cursor: z.string().nullable(),
});
export type HistoryActivityResponse = z.infer<typeof historyActivityResponseSchema>;

// ---------------------------------------------------------------------------------------------
// Daily reports (FR-084..FR-087)
// ---------------------------------------------------------------------------------------------

export const dailyRegisterQuerySchema = z.strictObject({
  center_id: uuidSchema,
  /** Attendance day; default today at the center. */
  date: dateSchema.optional(),
  program_id: programFilter,
  limit: limitSchema(200, 200),
  cursor: cursorSchema.optional(),
});
export type DailyRegisterQuery = z.infer<typeof dailyRegisterQuerySchema>;

/** Day totals: visits and unique students are separate figures (FR-084, M02, M04). */
export const dailyRegisterTotalsSchema = z.object({
  visits: z.number().int().min(0),
  unique_students: z.number().int().min(0),
  open: z.number().int().min(0),
  closed: z.number().int().min(0),
  incomplete: z.number().int().min(0),
  voided: z.number().int().min(0),
  unresolved: z.number().int().min(0),
  /** Closed sessions with valid times: raw seconds summed, rounded down once (BR-ATT-012). */
  total_minutes: z.number().int().min(0),
  /** Visits by source mark (Scanned / Manual / Corrected / Synced late). */
  by_source: z.record(z.enum(SOURCE_MARKS), z.number().int().min(0)),
  /** UX-024: visits with a staff-assisted arrival or departure (counted, not a failure). */
  assisted: z.number().int().min(0),
});
export type DailyRegisterTotals = z.infer<typeof dailyRegisterTotalsSchema>;

export const dailyRegisterResponseSchema = z.object({
  center_id: uuidSchema,
  business_date: dateSchema,
  /** The program filter applied (DOC-019 §12), null for all programs. */
  program_id: uuidSchema.nullable(),
  generated_at: instantSchema,
  /** True while unresolved visits remain for the day (DOC-019 §9). */
  provisional: z.boolean(),
  totals: dailyRegisterTotalsSchema,
  items: z.array(historySessionSchema),
  next_cursor: z.string().nullable(),
});
export type DailyRegisterResponse = z.infer<typeof dailyRegisterResponseSchema>;

export const unresolvedReportQuerySchema = z.strictObject({
  center_id: uuidSchema,
  program_id: programFilter,
  limit: limitSchema(200, 50),
  cursor: cursorSchema.optional(),
});
export type UnresolvedReportQuery = z.infer<typeof unresolvedReportQuerySchema>;

export const unresolvedReportItemSchema = historySessionSchema.extend({
  /** Whole attendance days between the visit's day and today at the center. */
  age_days: z.number().int().min(0),
  /** Whole hours since the arrival. */
  age_hours: z.number().int().min(0),
  /** Why the visit needs review: the review flags, or 'departure_not_recorded' for Incomplete. */
  reasons: z.array(z.string()),
});
export type UnresolvedReportItem = z.infer<typeof unresolvedReportItemSchema>;

export const unresolvedReportResponseSchema = z.object({
  center_id: uuidSchema,
  generated_at: instantSchema,
  total: z.number().int().min(0),
  items: z.array(unresolvedReportItemSchema),
  next_cursor: z.string().nullable(),
});
export type UnresolvedReportResponse = z.infer<typeof unresolvedReportResponseSchema>;

/** Outcomes listed by the Rejected Scans report (FR-087). */
export const REJECTED_SCAN_OUTCOMES = ['unknown', 'revoked', 'inactive', 'other_center'] as const;
export type RejectedScanOutcome = (typeof REJECTED_SCAN_OUTCOMES)[number];

export const rejectedScansQuerySchema = z.strictObject({
  center_id: uuidSchema,
  from: dateSchema.optional(),
  to: dateSchema.optional(),
  outcome: z.enum(REJECTED_SCAN_OUTCOMES).optional(),
  limit: limitSchema(200, 50),
  cursor: cursorSchema.optional(),
});
export type RejectedScansQuery = z.infer<typeof rejectedScansQuerySchema>;

export const rejectedScanItemSchema = z.object({
  scan_id: uuidSchema,
  occurred_at: instantSchema,
  received_at: instantSchema,
  device_id: uuidSchema,
  device_label: z.string().nullable(),
  outcome: z.enum(REJECTED_SCAN_OUTCOMES),
  reason: z.string().nullable(),
  value_masked: z.string(),
  offline: z.boolean(),
});
export type RejectedScanItem = z.infer<typeof rejectedScanItemSchema>;

export const rejectedScansResponseSchema = z.object({
  center_id: uuidSchema,
  from: dateSchema,
  to: dateSchema,
  counts: z.record(z.enum(REJECTED_SCAN_OUTCOMES), z.number().int().min(0)),
  items: z.array(rejectedScanItemSchema),
  next_cursor: z.string().nullable(),
});
export type RejectedScansResponse = z.infer<typeof rejectedScansResponseSchema>;

export const correctionsLogQuerySchema = correctionsQuerySchema;
export type CorrectionsLogQuery = CorrectionsQuery;

// ---------------------------------------------------------------------------------------------
// Monthly student summary (FR-088, FR-115, API-019, DATA-024, BR-ATT-036)
// ---------------------------------------------------------------------------------------------

export const MONTHLY_SUMMARY_SCHEMA_VERSION = 'attendance.summary.v1';

export const attendanceSummaryQuerySchema = z.strictObject({
  center_id: uuidSchema,
  month: monthSchema,
  /** Read a specific stored revision (no regeneration). Default: the current revision. */
  revision: z.coerce.number().int().min(1).optional(),
  program_id: programFilter,
  limit: limitSchema(200, 200),
  cursor: cursorSchema.optional(),
});
export type AttendanceSummaryQuery = z.infer<typeof attendanceSummaryQuerySchema>;

export const attendanceSummaryItemSchema = z.object({
  student_id: uuidSchema,
  display_name: z.string(),
  student_number: z.string().nullable(),
  /** BR-ATT-036 attended days (Incomplete visits count per the configured rule, OQ-020). */
  attended_days: z.number().int().min(0),
  /** Non-voided sessions (visits). */
  sessions: z.number().int().min(0),
  /** Closed sessions with valid times: raw seconds summed then rounded down once. */
  total_minutes: z.number().int().min(0),
  total_seconds: z.number().int().min(0),
  unresolved: z.number().int().min(0),
  provisional: z.boolean(),
});
export type AttendanceSummaryItem = z.infer<typeof attendanceSummaryItemSchema>;

export const SUMMARY_STATUSES = ['provisional', 'final'] as const;
export type SummaryStatus = (typeof SUMMARY_STATUSES)[number];

export const attendanceSummaryResponseSchema = z.object({
  schema_version: z.literal(MONTHLY_SUMMARY_SCHEMA_VERSION),
  center_id: uuidSchema,
  month: monthSchema,
  revision: z.number().int().min(1),
  generated_at: instantSchema,
  /** Current revision of the month (higher than `revision` when an older one was requested). */
  latest_revision: z.number().int().min(1),
  /**
   * 'provisional' while unresolved items remain or the month has not ended yet; otherwise 'final'
   * (FR-088, DOC-019 §9). The period lock is reported separately in `period_state`.
   */
  status: z.enum(SUMMARY_STATUSES),
  provisional: z.boolean(),
  period_state: z.enum(PERIOD_STATES),
  count_incomplete_as_attended: z.boolean(),
  /**
   * The program filter applied (DOC-019 §12), null for all programs. With a filter, `totals` cover
   * the filtered students only; `status` and `revision` stay those of the whole center month.
   */
  program_id: uuidSchema.nullable(),
  totals: z.object({
    students: z.number().int().min(0),
    sessions: z.number().int().min(0),
    total_minutes: z.number().int().min(0),
    unresolved: z.number().int().min(0),
  }),
  items: z.array(attendanceSummaryItemSchema),
  next_cursor: z.string().nullable(),
});
export type AttendanceSummaryResponse = z.infer<typeof attendanceSummaryResponseSchema>;

export const attendanceSummaryRegenerationBodySchema = z.strictObject({
  center_id: uuidSchema,
  month: monthSchema,
});
export type AttendanceSummaryRegenerationBody = z.infer<
  typeof attendanceSummaryRegenerationBodySchema
>;

export const attendanceSummaryRevisionSchema = z.object({
  schema_version: z.literal(MONTHLY_SUMMARY_SCHEMA_VERSION),
  center_id: uuidSchema,
  month: monthSchema,
  revision: z.number().int().min(1),
  generated_at: instantSchema,
  /** False when the stored revision already matched the records (no new revision written). */
  changed: z.boolean(),
  students: z.number().int().min(0),
  unresolved: z.number().int().min(0),
});
export type AttendanceSummaryRevision = z.infer<typeof attendanceSummaryRevisionSchema>;

// ---------------------------------------------------------------------------------------------
// Exports (FR-089, API-020, DATA-021, SEC-009, IMP-017)
// ---------------------------------------------------------------------------------------------

export const EXPORT_REPORTS = [
  'daily_register',
  'unresolved_visits',
  'corrections_log',
  'rejected_scans',
  'monthly_summary',
  /** FR-090: approved changes to a locked month (`/reporting-periods/changes`). */
  'changed_after_reporting',
] as const;
export type ExportReport = (typeof EXPORT_REPORTS)[number];

export const EXPORT_FORMATS = ['csv', 'xlsx'] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];

export const EXPORT_SCHEMA_VERSION = 'export.v1';

const exportBase = { center_id: uuidSchema, format: z.enum(EXPORT_FORMATS).default('csv') };

export const exportRequestSchema = z.discriminatedUnion('report', [
  z.strictObject({
    ...exportBase,
    report: z.literal('daily_register'),
    date: dateSchema,
    program_id: programFilter,
  }),
  z.strictObject({
    ...exportBase,
    report: z.literal('unresolved_visits'),
    program_id: programFilter,
  }),
  z.strictObject({
    ...exportBase,
    report: z.literal('corrections_log'),
    from: dateSchema,
    to: dateSchema,
    program_id: programFilter,
  }),
  z.strictObject({
    ...exportBase,
    report: z.literal('rejected_scans'),
    from: dateSchema,
    to: dateSchema,
    outcome: z.enum(REJECTED_SCAN_OUTCOMES).optional(),
  }),
  z.strictObject({
    ...exportBase,
    report: z.literal('monthly_summary'),
    month: monthSchema,
    program_id: programFilter,
  }),
  z.strictObject({
    ...exportBase,
    report: z.literal('changed_after_reporting'),
    month: monthSchema,
  }),
]);
export type ExportRequest = z.infer<typeof exportRequestSchema>;

export const exportSchema = z.object({
  export_id: uuidSchema,
  report: z.enum(EXPORT_REPORTS),
  center_id: uuidSchema,
  format: z.enum(EXPORT_FORMATS),
  schema_version: z.string(),
  filters: z.record(z.string(), z.unknown()),
  file_name: z.string(),
  row_count: z.number().int().min(0),
  provisional: z.boolean(),
  created_at: instantSchema,
  expires_at: instantSchema,
  expired: z.boolean(),
  download_count: z.number().int().min(0),
  /** Relative download path while the file is available; null once expired or purged. */
  download_url: z.string().nullable(),
  /**
   * FR-115 / DOC-051, monthly_summary exports only (absent for other reports): the month's current
   * revision, and true when it is newer than the revision this file was exported from (a late
   * correction regenerated the month after the export: "Changed after export").
   */
  latest_revision: z.number().int().min(1).nullable().optional(),
  changed_after_export: z.boolean().optional(),
});
export type ExportResource = z.infer<typeof exportSchema>;

export const exportsListQuerySchema = z.strictObject({
  include_expired: booleanQuery,
  limit: limitSchema(200, 50),
  cursor: cursorSchema.optional(),
});
export type ExportsListQuery = z.infer<typeof exportsListQuerySchema>;

export const exportsListResponseSchema = z.object({
  items: z.array(exportSchema),
  next_cursor: z.string().nullable(),
});
export type ExportsListResponse = z.infer<typeof exportsListResponseSchema>;
