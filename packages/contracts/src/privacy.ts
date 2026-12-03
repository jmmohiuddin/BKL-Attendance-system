import { z } from 'zod';
import { boundedText, dateSchema, instantSchema, uuidSchema, versionSchema } from './common.ts';

/**
 * Privacy operations (WP-C15): data-subject requests (FR-113, SEC-037, NFR-061), the per-student
 * access export, anonymisation on approved erasure (DOC-014 §13, DOC-017 §17), the consent-reference
 * data check (FR-114, NFR-057) and retention runs (DATA-019, NFR-060, NFR-109, OPS-027, BR-ATT-034).
 *
 * Rectification requests are carried out through the existing student, credential and correction
 * endpoints (DOC-014 §12); the request log records receipt, due date and outcome.
 */

export const PRIVACY_REQUEST_TYPES = ['access', 'rectification', 'erasure'] as const;
export type PrivacyRequestType = (typeof PRIVACY_REQUEST_TYPES)[number];

export const PRIVACY_REQUEST_STATUSES = ['open', 'completed', 'rejected'] as const;
export type PrivacyRequestStatus = (typeof PRIVACY_REQUEST_STATUSES)[number];

/** Who made the request (a relationship, never contact data - DOC-017 §4). */
export const PRIVACY_REQUESTERS = ['guardian', 'student', 'authority', 'other'] as const;
export type PrivacyRequester = (typeof PRIVACY_REQUESTERS)[number];

export const PRIVACY_REQUEST_OUTCOMES = [
  'exported',
  'rectified',
  'anonymised',
  'no_change',
  'rejected',
] as const;
export type PrivacyRequestOutcome = (typeof PRIVACY_REQUEST_OUTCOMES)[number];

/** Outcomes staff may record when completing a request (anonymised only through the anonymisation). */
export const PRIVACY_COMPLETION_OUTCOMES = ['exported', 'rectified', 'no_change'] as const;

export const privacyRequestSchema = z.object({
  request_id: uuidSchema,
  student_id: uuidSchema,
  center_id: uuidSchema,
  type: z.enum(PRIVACY_REQUEST_TYPES),
  status: z.enum(PRIVACY_REQUEST_STATUSES),
  requester: z.enum(PRIVACY_REQUESTERS),
  request_reference: z.string(),
  received_at: instantSchema,
  due_at: instantSchema,
  /** True while open after the due date (NFR-061 request log). */
  overdue: z.boolean(),
  note: z.string().nullable(),
  counsel_reference: z.string().nullable(),
  outcome: z.enum(PRIVACY_REQUEST_OUTCOMES).nullable(),
  outcome_note: z.string().nullable(),
  last_exported_at: instantSchema.nullable(),
  export_count: z.number().int(),
  closed_at: instantSchema.nullable(),
  closed_by: uuidSchema.nullable(),
  created_by: uuidSchema,
  created_at: instantSchema,
  version: z.number().int(),
});
export type PrivacyRequest = z.infer<typeof privacyRequestSchema>;

export const createPrivacyRequestBodySchema = z.strictObject({
  student_id: uuidSchema,
  type: z.enum(PRIVACY_REQUEST_TYPES),
  requester: z.enum(PRIVACY_REQUESTERS),
  /** Where BKL keeps the original request (letter, form or ticket number). */
  request_reference: boundedText(1, 80),
  /** When BKL received the request; defaults to now. Never in the future. */
  received_at: instantSchema.optional(),
  note: boundedText(3, 500).optional(),
});
export type CreatePrivacyRequestBody = z.infer<typeof createPrivacyRequestBodySchema>;

export const privacyRequestListQuerySchema = z.strictObject({
  status: z.enum(PRIVACY_REQUEST_STATUSES).optional(),
  type: z.enum(PRIVACY_REQUEST_TYPES).optional(),
  student_id: uuidSchema.optional(),
  center_id: uuidSchema.optional(),
  overdue: z.enum(['true', 'false']).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  cursor: z.string().min(1).max(512).optional(),
});
export type PrivacyRequestListQuery = z.infer<typeof privacyRequestListQuerySchema>;

export const completePrivacyRequestBodySchema = z.strictObject({
  outcome: z.enum(PRIVACY_COMPLETION_OUTCOMES),
  outcome_note: boundedText(3, 500).optional(),
  version: versionSchema,
});
export type CompletePrivacyRequestBody = z.infer<typeof completePrivacyRequestBodySchema>;

export const rejectPrivacyRequestBodySchema = z.strictObject({
  /** Written reasons are kept when a request is refused (DOC-050 §13). */
  outcome_note: boundedText(3, 500),
  version: versionSchema,
});
export type RejectPrivacyRequestBody = z.infer<typeof rejectPrivacyRequestBodySchema>;

export const anonymiseBodySchema = z.strictObject({
  /** Reference to counsel's / BKL's approval of the erasure (FR-113 "where erasure is approved"). */
  counsel_reference: boundedText(1, 80),
  /** Repeat the student id as a deliberate confirmation of an irreversible change. */
  confirm_student_id: uuidSchema,
  version: versionSchema,
});
export type AnonymiseBody = z.infer<typeof anonymiseBodySchema>;

export const anonymisationResultSchema = z.object({
  request: privacyRequestSchema,
  student_id: uuidSchema,
  anonymised_at: instantSchema,
  revoked_credentials: z.number().int(),
  ended_credential_assignments: z.number().int(),
  ended_enrollments: z.number().int(),
  /** Attendance rows kept under the internal id (aggregate integrity, DOC-014 §13). */
  kept_attendance_events: z.number().int(),
  kept_sessions: z.number().int(),
});
export type AnonymisationResult = z.infer<typeof anonymisationResultSchema>;

// --- Access export bundle (FR-113 access request; DOC-050 §13 "record, visits and corrections") ----

export const ACCESS_EXPORT_SCHEMA_VERSION = 'privacy.access_export.v1';

const looseRecord = z.record(z.string(), z.unknown());

export const accessExportSchema = z.object({
  schema_version: z.literal(ACCESS_EXPORT_SCHEMA_VERSION),
  generated_at: instantSchema,
  request_id: uuidSchema,
  student: looseRecord,
  center_assignments: z.array(looseRecord),
  enrollments: z.array(looseRecord),
  credentials: z.array(looseRecord),
  sessions: z.array(looseRecord),
  attendance_events: z.array(looseRecord),
  scans: z.array(looseRecord),
  corrections: z.array(looseRecord),
  monthly_summaries: z.array(looseRecord),
  external_identifiers: z.array(looseRecord),
  privacy_requests: z.array(looseRecord),
  record_history: z.array(looseRecord),
});
export type AccessExport = z.infer<typeof accessExportSchema>;

// --- Consent-reference data check (FR-114, NFR-057, TC-NFR-022) ------------------------------------

export const consentReportQuerySchema = z.strictObject({ center_id: uuidSchema.optional() });

export const consentReportCenterSchema = z.object({
  center_id: uuidSchema,
  center_code: z.string(),
  active_students: z.number().int(),
  missing_consent_reference: z.number().int(),
  /** Active students without a consent reference who still hold a usable code. Target 0 (NFR-057). */
  scannable_without_consent: z.number().int(),
});

export const consentReportSchema = z.object({
  generated_at: instantSchema,
  consent_gate: z.boolean(),
  /** NFR-057 target: zero scannable students without consent reference (only binding with the gate on). */
  target_met: z.boolean(),
  centers: z.array(consentReportCenterSchema),
});
export type ConsentReport = z.infer<typeof consentReportSchema>;

// --- Retention (DATA-019, NFR-060, NFR-109, OPS-027, BR-ATT-034) --------------------------------

/**
 * Retention policies the privacy module runs. `core_*` policies are executed by the core housekeeping
 * jobs (core.live_feed_purge, core.idempotency_expiry, core.session_cleanup, core.login_attempt_purge)
 * and are only reported here.
 */
export const RETENTION_POLICIES = [
  'rejected_scans',
  'audit_events',
  'station_status_log',
  'export_log',
  'attendance_archive',
] as const;
export type RetentionPolicy = (typeof RETENTION_POLICIES)[number];

export const RETENTION_MODES = ['purge', 'report'] as const;
export type RetentionMode = (typeof RETENTION_MODES)[number];

export const retentionPolicySchema = z.object({
  policy: z.string(),
  data: z.string(),
  setting_key: z.string().nullable(),
  period: z.number().int().nullable(),
  unit: z.enum(['hours', 'days', 'years']).nullable(),
  /** 'purge' deletes, 'report' only counts (purge disabled, or the step awaits a BKL decision). */
  mode: z.enum(RETENTION_MODES),
  executed_by: z.enum(['privacy.retention', 'core.housekeeping']),
  provisional: z.boolean(),
  note: z.string(),
});

export const retentionPoliciesResponseSchema = z.object({
  purge_enabled: z.boolean(),
  policies: z.array(retentionPolicySchema),
  last_runs: z.array(
    z.object({
      job: z.string(),
      status: z.string(),
      finished_at: instantSchema.nullable(),
      result: z.unknown(),
    }),
  ),
});
export type RetentionPoliciesResponse = z.infer<typeof retentionPoliciesResponseSchema>;

export const retentionRunSchema = z.object({
  run_id: uuidSchema,
  policy: z.string(),
  cutoff: instantSchema,
  rows_affected: z.number().int(),
  status: z.enum(['running', 'succeeded', 'failed']),
  detail: z.unknown(),
  started_at: instantSchema,
  finished_at: instantSchema.nullable(),
});
export type RetentionRun = z.infer<typeof retentionRunSchema>;

export const retentionRunListQuerySchema = z.strictObject({
  policy: z.enum(RETENTION_POLICIES).optional(),
  from: dateSchema.optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  cursor: z.string().min(1).max(512).optional(),
});

export const startRetentionRunBodySchema = z.strictObject({
  /** 'report' counts only, even when purging is enabled. Default: the configured mode. */
  mode: z.enum(RETENTION_MODES).optional(),
});

export const retentionRunStartedSchema = z.object({
  job_id: z.number().int().nullable(),
  mode: z.enum(RETENTION_MODES),
  queued: z.boolean(),
});
