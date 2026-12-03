import { z } from 'zod';
import {
  ENROLLMENT_STATUSES,
  IMPORT_BATCH_STATUSES,
  STUDENT_SOURCES,
  STUDENT_SYMBOLS,
} from './enums.ts';
import {
  boundedText,
  dateSchema,
  instantSchema,
  listResponseSchema,
  uuidSchema,
  versionSchema,
} from './common.ts';

/**
 * Student register contracts (WP-C5 / WP-C7): minimum data set (FR-057, DATA-003), duplicate check
 * (FR-058), status lifecycle (FR-059), center assignment and transfer (FR-060), program enrollments
 * (FR-061), drafts (FR-062), logical merge (FR-063), consent reference (FR-114, DATA-022) and
 * template import with dry run and reversible batches (FR-092..FR-095, DATA-015).
 *
 * Only the minimum fields exist. There is deliberately no field for photo, date of birth, address,
 * guardian contact, national ID, health, religion or fees (DATA-003, SEC-039); unknown fields are
 * rejected by the strict request schemas (API-018).
 */

/**
 * Statuses as the API reports them. 'draft' is an incomplete record (FR-062; stored as an inactive
 * row with record_state 'draft' so that it can never be scanned); 'merged' is system only.
 */
export const STUDENT_API_STATUSES = ['draft', 'active', 'inactive', 'withdrawn', 'merged'] as const;
export type StudentApiStatus = (typeof STUDENT_API_STATUSES)[number];

/** Statuses staff may set (FR-059). Merged is set only by the merge action. */
export const STUDENT_SETTABLE_STATUSES = ['active', 'inactive', 'withdrawn'] as const;
export type StudentSettableStatus = (typeof STUDENT_SETTABLE_STATUSES)[number];

/** Fields a merge may take from the merged (duplicate) record instead of the survivor. */
export const MERGE_FIELDS = [
  'display_name',
  'display_name_alt',
  'short_display_name',
  'student_number',
  'consent_reference',
] as const;
export type MergeField = (typeof MERGE_FIELDS)[number];

/** 'true' / 'false' query flag (z.coerce.boolean would treat 'false' as true). */
const queryFlag = z
  .enum(['true', 'false'])
  .transform((v) => v === 'true')
  .optional();

export const studentDisplayNameSchema = boundedText(1, 120);
export const studentShortNameSchema = boundedText(1, 20);
/** BKL/IMS number: format unknown until OQ-028; never a key (DATA-002). */
export const studentNumberSchema = boundedText(1, 32);
/** Where BKL keeps the guardian consent (form number, register page) - never a scanned copy. */
export const consentReferenceSchema = boundedText(1, 80);
/** Pick list pending BKL (OQ-013): bounded free text until then. */
export const inactiveReasonSchema = boundedText(1, 60);
const changeReasonSchema = boundedText(1, 200);

export const studentSchema = z.object({
  student_id: uuidSchema,
  display_name: z.string(),
  display_name_alt: z.string().nullable(),
  short_display_name: z.string(),
  student_number: z.string().nullable(),
  status: z.enum(STUDENT_API_STATUSES),
  inactive_reason: z.string().nullable(),
  merged_into: uuidSchema.nullable(),
  consent_reference: z.string().nullable(),
  /**
   * FR-034 personal symbol (STUDENT_SYMBOLS), shown at the station when the center's confirmation
   * mode is 'symbol'; null when none is set. Always sent by this API; optional in the schema so
   * that older clients and fixtures stay valid.
   */
  symbol: z.enum(STUDENT_SYMBOLS).nullable().optional(),
  /** Current home center (open assignment), null when none is open. */
  home_center_id: uuidSchema.nullable(),
  home_center_since: dateSchema.nullable(),
  source: z.enum(STUDENT_SOURCES),
  import_batch_id: uuidSchema.nullable(),
  created_at: instantSchema,
  updated_at: instantSchema,
  version: z.number().int(),
});
export type Student = z.infer<typeof studentSchema>;

export const enrollmentSchema = z.object({
  enrollment_id: uuidSchema,
  student_id: uuidSchema,
  program_id: uuidSchema,
  program_code: z.string(),
  center_id: uuidSchema,
  start_date: dateSchema,
  end_date: dateSchema.nullable(),
  status: z.enum(ENROLLMENT_STATUSES),
  created_at: instantSchema,
  updated_at: instantSchema,
  version: z.number().int(),
});
export type Enrollment = z.infer<typeof enrollmentSchema>;

export const centerAssignmentSchema = z.object({
  assignment_id: uuidSchema,
  center_id: uuidSchema,
  valid_from: dateSchema,
  valid_to: dateSchema.nullable(),
  reason: z.string().nullable(),
  created_at: instantSchema,
});
export type CenterAssignment = z.infer<typeof centerAssignmentSchema>;

/** What still stops the student from being checked in by scan (BR-ATT-001/003/004, FR-114). */
export const SCAN_READINESS_ISSUES = [
  'not_active',
  'no_home_center',
  'no_active_enrollment',
  'no_active_credential',
  'consent_missing',
] as const;
export type ScanReadinessIssue = (typeof SCAN_READINESS_ISSUES)[number];

export const studentDetailSchema = studentSchema.extend({
  enrollments: z.array(enrollmentSchema),
  assignments: z.array(centerAssignmentSchema),
  /** Records merged into this one (their events keep their own student IDs, FR-063). */
  merged_from: z.array(uuidSchema),
  scan_readiness: z.object({
    ready: z.boolean(),
    issues: z.array(z.enum(SCAN_READINESS_ISSUES)),
  }),
});
export type StudentDetail = z.infer<typeof studentDetailSchema>;

export const studentsListQuerySchema = z.strictObject({
  limit: z.coerce.number().int().min(1).max(200).default(50),
  cursor: z.string().min(1).max(512).optional(),
  center_id: uuidSchema.optional(),
  status: z.enum(STUDENT_API_STATUSES).optional(),
  program_id: uuidSchema.optional(),
  /** Name (either script, partial), BKL/IMS number or code value (UX-013). */
  q: z.string().trim().min(1).max(120).optional(),
  /** Include students whose assignment to the center has ended (history stays with the center). */
  include_former: queryFlag,
  /** Only students without a consent reference (DOC-046 §9 consent reconciliation, FR-114). */
  consent_missing: queryFlag,
});
export type StudentsListQuery = z.infer<typeof studentsListQuerySchema>;
export const studentsListResponseSchema = listResponseSchema(studentSchema);

const programStartSchema = z.strictObject({
  program_id: uuidSchema,
  start_date: dateSchema,
});

export const createStudentBodySchema = z
  .strictObject({
    display_name: studentDisplayNameSchema,
    display_name_alt: studentDisplayNameSchema.optional(),
    short_display_name: studentShortNameSchema,
    student_number: studentNumberSchema.optional(),
    consent_reference: consentReferenceSchema.optional(),
    /** FR-034: personal symbol; must be in the `allowed_student_symbols` setting. */
    symbol: z.enum(STUDENT_SYMBOLS).optional(),
    center_id: uuidSchema,
    /** Home-center assignment start; defaults to today at the center. */
    assigned_from: dateSchema.optional(),
    programs: z.array(programStartSchema).max(8).default([]),
    /** Save an incomplete record as a draft (FR-062). */
    draft: z.boolean().default(false),
    status: z.enum(['active', 'inactive']).default('active'),
    inactive_reason: inactiveReasonSchema.optional(),
    /** Staff confirmed 'different student' after the duplicate warning (FR-058). */
    confirm_not_duplicate: z.boolean().default(false),
  })
  .refine((b) => new Set(b.programs.map((p) => p.program_id)).size === b.programs.length, {
    message: 'A program may be listed once',
    path: ['programs'],
  });
export type CreateStudentBody = z.infer<typeof createStudentBodySchema>;

export const updateStudentBodySchema = z.strictObject({
  version: versionSchema.optional(),
  display_name: studentDisplayNameSchema.optional(),
  display_name_alt: studentDisplayNameSchema.nullable().optional(),
  short_display_name: studentShortNameSchema.optional(),
  student_number: studentNumberSchema.nullable().optional(),
  consent_reference: consentReferenceSchema.nullable().optional(),
  /** FR-034: personal symbol (null removes it); a new value must be in `allowed_student_symbols`. */
  symbol: z.enum(STUDENT_SYMBOLS).nullable().optional(),
  status: z.enum(STUDENT_SETTABLE_STATUSES).optional(),
  inactive_reason: inactiveReasonSchema.optional(),
  /** Reason recorded in the audit trail for a status change. */
  reason: changeReasonSchema.optional(),
  confirm_not_duplicate: z.boolean().default(false),
});
export type UpdateStudentBody = z.infer<typeof updateStudentBodySchema>;

export const duplicateCheckQuerySchema = z.strictObject({
  name: z.string().trim().min(2).max(120),
  name_alt: z.string().trim().min(2).max(120).optional(),
  student_number: z.string().trim().min(1).max(32).optional(),
  center_id: uuidSchema,
  exclude_student_id: uuidSchema.optional(),
});
export type DuplicateCheckQuery = z.infer<typeof duplicateCheckQuerySchema>;

export const duplicateCandidateSchema = z.object({
  student_id: uuidSchema,
  display_name: z.string(),
  display_name_alt: z.string().nullable(),
  short_display_name: z.string(),
  status: z.enum(STUDENT_API_STATUSES),
  home_center_id: uuidSchema.nullable(),
  same_center: z.boolean(),
  matched_on: z.array(z.enum(['name', 'student_number'])),
  score: z.number(),
});
export type DuplicateCandidate = z.infer<typeof duplicateCandidateSchema>;
export const duplicateCheckResponseSchema = z.object({
  items: z.array(duplicateCandidateSchema),
});

export const transferStudentBodySchema = z.strictObject({
  version: versionSchema.optional(),
  to_center_id: uuidSchema,
  effective_date: dateSchema,
  reason: boundedText(1, 80),
  /** End the active enrollments at the old center and start the same programs at the new one. */
  move_enrollments: z.boolean().default(true),
});
export type TransferStudentBody = z.infer<typeof transferStudentBodySchema>;

export const createEnrollmentBodySchema = z.strictObject({
  program_id: uuidSchema,
  start_date: dateSchema,
});
export type CreateEnrollmentBody = z.infer<typeof createEnrollmentBodySchema>;

export const endEnrollmentBodySchema = z.strictObject({
  version: versionSchema.optional(),
  end_date: dateSchema,
});
export type EndEnrollmentBody = z.infer<typeof endEnrollmentBodySchema>;

export const studentIdParamsSchema = z.strictObject({ id: uuidSchema });
export const enrollmentParamsSchema = z.strictObject({ id: uuidSchema, enrollmentId: uuidSchema });

export const mergeStudentsBodySchema = z
  .strictObject({
    /** The duplicate record that becomes 'merged into' the survivor (path id). */
    merged_student_id: uuidSchema,
    survivor_version: versionSchema.optional(),
    merged_version: versionSchema.optional(),
    take_from_merged: z.array(z.enum(MERGE_FIELDS)).max(MERGE_FIELDS.length).default([]),
    reason: changeReasonSchema,
  })
  .refine((b) => new Set(b.take_from_merged).size === b.take_from_merged.length, {
    message: 'A field may be listed once',
    path: ['take_from_merged'],
  });
export type MergeStudentsBody = z.infer<typeof mergeStudentsBodySchema>;

export const mergeResultSchema = z.object({
  survivor: studentDetailSchema,
  merged_student_id: uuidSchema,
  moved_enrollments: z.number().int(),
  ended_enrollments: z.number().int(),
  moved_credentials: z.number().int(),
});
export type MergeResult = z.infer<typeof mergeResultSchema>;

export const studentCountsQuerySchema = z.strictObject({ center_id: uuidSchema.optional() });
export const studentCountsSchema = z.object({
  center_id: uuidSchema.nullable(),
  active: z.number().int(),
  inactive: z.number().int(),
  withdrawn: z.number().int(),
  /** 'Incomplete records' on the Today screen (FR-062). */
  draft: z.number().int(),
});
export type StudentCounts = z.infer<typeof studentCountsSchema>;

// -------------------------------------------------------------------------------------------------
// Import (FR-092..FR-095, DATA-015, DOC-046)
// -------------------------------------------------------------------------------------------------

/** Template columns (DOC-046 §4), in template order. */
export const IMPORT_TEMPLATE_COLUMNS = [
  'center_code',
  'bkl_student_number',
  'name_bangla',
  'name_english',
  'display_name',
  'program_math_start',
  'program_english_start',
  'status',
  'consent_reference',
  'code_value',
] as const;
export type ImportTemplateColumn = (typeof IMPORT_TEMPLATE_COLUMNS)[number];

/** Upper bounds of one import file (decoded size and data rows). */
export const IMPORT_MAX_FILE_BYTES = 5 * 1024 * 1024;
export const IMPORT_MAX_ROWS = 10_000;
/** Rows returned as preview by a dry run (FR-093: at least 500). */
export const IMPORT_PREVIEW_ROWS = 500;

export const IMPORT_ROW_OUTCOMES = [
  'ok',
  'error',
  'duplicate',
  'imported',
  'rejected',
  'removed',
  'kept',
] as const;
export type ImportRowOutcome = (typeof IMPORT_ROW_OUTCOMES)[number];

export const importRowIssueSchema = z.object({
  field: z.string(),
  code: z.string(),
  message: z.string(),
});
export type ImportRowIssue = z.infer<typeof importRowIssueSchema>;

/** Row-level result stored with the batch: row numbers, codes and IDs only (no names, no codes). */
export const importRowReportSchema = z.object({
  /** 1-based data row number (header excluded); the spreadsheet line is row + 1. */
  row: z.number().int(),
  outcome: z.enum(IMPORT_ROW_OUTCOMES),
  issues: z.array(importRowIssueSchema),
  /** Existing students this row may duplicate (FR-058; never merged automatically). */
  duplicate_of: z.array(uuidSchema),
  /** Other rows of the same file that look like the same student. */
  duplicate_rows: z.array(z.number().int()),
  student_id: uuidSchema.nullable(),
});
export type ImportRowReport = z.infer<typeof importRowReportSchema>;

/** Preview of a parsed row, returned only to the uploader in the dry-run response. */
export const importRowPreviewSchema = z.object({
  row: z.number().int(),
  center_code: z.string().nullable(),
  display_name: z.string().nullable(),
  display_name_alt: z.string().nullable(),
  short_display_name: z.string().nullable(),
  status: z.string().nullable(),
  programs: z.array(z.string()),
  has_student_number: z.boolean(),
  has_consent_reference: z.boolean(),
  code_masked: z.string().nullable(),
});
export type ImportRowPreview = z.infer<typeof importRowPreviewSchema>;

export const importBatchSchema = z.object({
  batch_id: uuidSchema,
  center_id: uuidSchema.nullable(),
  file_name: z.string(),
  /** SHA-256 of the uploaded bytes, hex. */
  file_sha256: z.string(),
  format: z.enum(['csv', 'xlsx']).nullable(),
  rows_total: z.number().int(),
  rows_ok: z.number().int(),
  rows_error: z.number().int(),
  rows_duplicate: z.number().int(),
  status: z.enum(IMPORT_BATCH_STATUSES),
  /** True while the batch is committed and not yet reversed (DATA-015 reversible flag). */
  reversible: z.boolean(),
  created_by: uuidSchema,
  created_at: instantSchema,
  committed_by: uuidSchema.nullable(),
  committed_at: instantSchema.nullable(),
  reversed_by: uuidSchema.nullable(),
  reversed_at: instantSchema.nullable(),
  version: z.number().int(),
  rows: z.array(importRowReportSchema),
});
export type ImportBatch = z.infer<typeof importBatchSchema>;
export const importBatchSummarySchema = importBatchSchema.omit({ rows: true });
export type ImportBatchSummary = z.infer<typeof importBatchSummarySchema>;

export const importDryRunResponseSchema = importBatchSchema.extend({
  preview: z.array(importRowPreviewSchema),
});
export type ImportDryRunResponse = z.infer<typeof importDryRunResponseSchema>;

/** base64 of at most IMPORT_MAX_FILE_BYTES (4/3 expansion plus padding). */
const fileContentSchema = z
  .string()
  .min(4)
  .max(Math.ceil((IMPORT_MAX_FILE_BYTES * 4) / 3) + 4)
  .regex(/^[A-Za-z0-9+/]+={0,2}$/, 'Expected base64');

export const createImportBodySchema = z.strictObject({
  file_name: boundedText(1, 255).refine(
    (n) => /\.(csv|xlsx)$/i.test(n),
    'Only .xlsx and CSV UTF-8 files are accepted',
  ),
  content_base64: fileContentSchema,
});
export type CreateImportBody = z.infer<typeof createImportBodySchema>;

export const commitImportBodySchema = z.strictObject({
  version: versionSchema.optional(),
  /** The same file again (verified against the dry-run hash; files are never stored). */
  content_base64: fileContentSchema,
  /** Rows flagged as possible duplicates that staff confirmed are different students. */
  confirm_rows: z.array(z.number().int().min(1)).max(IMPORT_MAX_ROWS).default([]),
});
export type CommitImportBody = z.infer<typeof commitImportBodySchema>;

export const reverseImportBodySchema = z.strictObject({
  version: versionSchema.optional(),
  reason: changeReasonSchema,
});
export type ReverseImportBody = z.infer<typeof reverseImportBodySchema>;

export const importsListQuerySchema = z.strictObject({
  limit: z.coerce.number().int().min(1).max(200).default(50),
  cursor: z.string().min(1).max(512).optional(),
  status: z.enum(IMPORT_BATCH_STATUSES).optional(),
});
export const importsListResponseSchema = listResponseSchema(importBatchSummarySchema);
