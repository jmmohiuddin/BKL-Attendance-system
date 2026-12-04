import { z } from 'zod';
import {
  ATTENDANCE_EVENT_SOURCES,
  CORRECTION_REASON_CODES,
  SCAN_OUTCOMES,
  SESSION_FLAGS,
  SESSION_STATES,
} from './enums.ts';
import { boundedText, dateSchema, instantSchema, uuidSchema, versionSchema } from './common.ts';

/**
 * Attendance contracts (WP-C1..C4): sessions, present list, unresolved visits, raw scan log, reserved
 * test card and daily integrity checks (DOC-015 §6-7, FR-013..FR-026, FR-054..FR-056, NFR-029, OPS-021).
 * Station scan submission lives in station.ts (POST /api/v1/scans).
 */

/** One side of a session (DOC-015 §7 `arrival {time, source}`). */
export const sessionEdgeSchema = z.object({
  event_id: uuidSchema,
  time: instantSchema,
  source: z.enum(ATTENDANCE_EVENT_SOURCES),
});
export type SessionEdge = z.infer<typeof sessionEdgeSchema>;

/**
 * Session resource (DOC-015 §7). `duration_minutes` is whole minutes rounded down and only present for
 * Closed sessions with valid times (BR-ATT-012/013); `so_far_min` is the elapsed time of an Open session.
 */
export const sessionSchema = z.object({
  session_id: uuidSchema,
  student_id: uuidSchema,
  center_id: uuidSchema,
  business_date: dateSchema,
  display_name: z.string(),
  short_display_name: z.string(),
  arrival: sessionEdgeSchema,
  departure: sessionEdgeSchema.nullable(),
  state: z.enum(SESSION_STATES),
  flags: z.array(z.enum(SESSION_FLAGS)),
  duration_minutes: z.number().int().min(0).nullable(),
  so_far_min: z.number().int().min(0).nullable(),
  /** FR-056: staff marked the departure as unknown (Incomplete, no duration). */
  departure_unknown: z.boolean(),
  /** BR-ATT-014 / FR-026: Open past the long-stay threshold (computed at read time). */
  presence_uncertain: z.boolean(),
  /** BR-ATT-011 P3 re-entry gaps merged into this visit. */
  gaps: z.array(z.object({ from: instantSchema, to: instantSchema })),
  version: z.number().int().min(1),
  updated_at: instantSchema,
});
export type Session = z.infer<typeof sessionSchema>;

export const centerIdParamSchema = z.strictObject({ id: uuidSchema });

export const sessionsQuerySchema = z.strictObject({
  /** Attendance day (center-local). Defaults to today at the center. */
  date: dateSchema.optional(),
  state: z.enum(SESSION_STATES).optional(),
  student_id: uuidSchema.optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  cursor: z.string().min(1).max(512).optional(),
});
export type SessionsQuery = z.infer<typeof sessionsQuerySchema>;

/** Present list row (DOC-015 §21 example; FR-037, BR-ATT-006). */
export const presentItemSchema = z.object({
  session_id: uuidSchema,
  student_id: uuidSchema,
  display_name: z.string(),
  short_display_name: z.string(),
  arrived_at: instantSchema,
  so_far_min: z.number().int().min(0),
  source: z.enum(ATTENDANCE_EVENT_SOURCES),
  flags: z.array(z.enum(SESSION_FLAGS)),
  presence_uncertain: z.boolean(),
  version: z.number().int().min(1),
});
export type PresentItem = z.infer<typeof presentItemSchema>;

export const presentListResponseSchema = z.object({
  center_id: uuidSchema,
  business_date: dateSchema,
  count: z.number().int().min(0),
  items: z.array(presentItemSchema),
  updated_at: instantSchema,
});
export type PresentListResponse = z.infer<typeof presentListResponseSchema>;

export const unresolvedQuerySchema = z.strictObject({
  limit: z.coerce.number().int().min(1).max(200).default(50),
  cursor: z.string().min(1).max(512).optional(),
});

/**
 * FR-056 resolutions of an unresolved visit. `confirm` clears Needs review on a Closed or Incomplete
 * visit that staff checked and found correct (e.g. a long stay or a sync conflict).
 * `leave_for_review` (FR-055 close the day) is staff's recorded decision to leave a child who is
 * still in the center for the review queue: the visit stays Open, is flagged Needs review now, and
 * the day close later makes it Incomplete; nothing about its times changes.
 */
export const SESSION_RESOLUTIONS = [
  'departure_known',
  'departure_unknown',
  'void',
  'confirm',
  'leave_for_review',
] as const;
export type SessionResolution = (typeof SESSION_RESOLUTIONS)[number];

export const sessionResolutionBodySchema = z
  .strictObject({
    resolution: z.enum(SESSION_RESOLUTIONS),
    /** departure_known: the known departure time (never guessed, BR-ATT-015). */
    departure_time: instantSchema.optional(),
    /** departure_known: where the time comes from (staff observation or the paper register). */
    source: z.enum(['staff', 'paper']).optional(),
    /** Paper register reference / incident number (required for source paper). */
    source_ref: boundedText(1, 40).optional(),
    reason_code: z.enum(CORRECTION_REASON_CODES),
    note: boundedText(10, 200).optional(),
    /** Optimistic lock (FR-053): the session version the staff member saw. */
    version: versionSchema,
  })
  .superRefine((b, ctx) => {
    if (b.resolution === 'departure_known' && !b.departure_time) {
      ctx.addIssue({
        code: 'custom',
        path: ['departure_time'],
        message: 'A known departure needs its time',
      });
    }
    if (b.resolution !== 'departure_known' && b.departure_time) {
      ctx.addIssue({
        code: 'custom',
        path: ['departure_time'],
        message: 'Only a known departure carries a time',
      });
    }
    if (b.source === 'paper' && !b.source_ref) {
      ctx.addIssue({
        code: 'custom',
        path: ['source_ref'],
        message: 'A paper source needs its reference',
      });
    }
    if (b.reason_code === 'other' && !b.note) {
      ctx.addIssue({ code: 'custom', path: ['note'], message: 'A note is required for Other' });
    }
  });
export type SessionResolutionBody = z.infer<typeof sessionResolutionBodySchema>;

/** Raw scan log row for staff (FR-013, BR-ATT-034): masked value only, staff-facing reason. */
export const scanLogItemSchema = z.object({
  scan_id: uuidSchema,
  device_id: uuidSchema,
  occurred_at: instantSchema,
  received_at: instantSchema,
  sequence: z.number().int().min(0),
  outcome: z.enum(SCAN_OUTCOMES),
  reason: z.string().nullable(),
  value_masked: z.string(),
  student_id: uuidSchema.nullable(),
  short_display_name: z.string().nullable(),
  offline: z.boolean(),
  provisional_outcome: z.enum(SCAN_OUTCOMES).nullable(),
  flags: z.array(z.string()),
  /** Offline-sync replay gave this scan a different outcome later (BR-ATT-032). */
  reinterpreted_as: z.enum(SCAN_OUTCOMES).nullable(),
});
export type ScanLogItem = z.infer<typeof scanLogItemSchema>;

export const scanLogQuerySchema = z.strictObject({
  date: dateSchema.optional(),
  outcome: z.enum(SCAN_OUTCOMES).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  cursor: z.string().min(1).max(512).optional(),
});

/** Reserved test card of a center (FR-010, HW-016). The value is shown for printing only. */
export const testCardSchema = z.object({
  center_id: uuidSchema,
  value: z.string(),
  value_masked: z.string(),
  created_at: instantSchema,
});
export type TestCard = z.infer<typeof testCardSchema>;

export const INTEGRITY_CHECK_KINDS = ['station_reconciliation', 'session_rebuild'] as const;

/** Daily integrity check result (NFR-029, OPS-021). `detail` holds counts and ids only. */
export const integrityCheckSchema = z.object({
  check_id: uuidSchema,
  center_id: uuidSchema,
  business_date: dateSchema,
  kind: z.enum(INTEGRITY_CHECK_KINDS),
  status: z.enum(['ok', 'mismatch']),
  detail: z.record(z.string(), z.unknown()),
  checked_at: instantSchema,
});
export type IntegrityCheck = z.infer<typeof integrityCheckSchema>;

export const integrityQuerySchema = z.strictObject({
  date: dateSchema.optional(),
});
