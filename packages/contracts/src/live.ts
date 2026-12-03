import { z } from 'zod';
import {
  ATTENDANCE_EVENT_STATUSES,
  FRESHNESS_STATES,
  SCAN_OUTCOMES,
  type FreshnessState,
} from './enums.ts';
import { dateSchema, instantSchema, uuidSchema } from './common.ts';
import { presentItemSchema } from './attendance.ts';
import { deviceSchema } from './devices.ts';

/**
 * Live presence contracts (WP-C9): the Today screen (FR-036: status strip, Needs attention, In the
 * center now, Recent activity), the arrivals and departures feed (FR-039), the needs-attention queue
 * (FR-040) and freshness (FR-038, NFR-021). Live updates arrive over SSE
 * (`GET /centers/{id}/stream`, INTEGRATION_CONTRACTS §6); screens refetch these resources on events.
 */

/**
 * Freshness thresholds in seconds since the last update received (TC-STF-002, DOC-009 W10):
 * Live <= 10 s, Delayed ('Updating') <= 30 s, Stale ('Not updated since') <= 120 s, Offline beyond
 * (red banner after 2 min). Proposed values (NFR-021, awaiting BKL approval).
 */
export const FRESHNESS_THRESHOLDS_S = { live: 10, delayed: 30, stale: 120 } as const;

/** Freshness state for the age (seconds) of the last update; null age = never updated = offline. */
export function freshnessOf(ageSeconds: number | null): FreshnessState {
  if (ageSeconds === null || !Number.isFinite(ageSeconds)) return 'offline';
  const age = Math.max(0, ageSeconds);
  if (age <= FRESHNESS_THRESHOLDS_S.live) return 'live';
  if (age <= FRESHNESS_THRESHOLDS_S.delayed) return 'delayed';
  if (age <= FRESHNESS_THRESHOLDS_S.stale) return 'stale';
  return 'offline';
}

/** Polling fallback interval when SSE is unavailable (API-010). */
export const LIVE_POLL_FALLBACK_S = 5;
/** Server heartbeat on the SSE stream (INTEGRATION_CONTRACTS §6). */
export const LIVE_HEARTBEAT_S = 15;

/**
 * Needs-attention kinds (FR-040). Three sources:
 *  - station watch (conditions, cleared automatically when the station recovers):
 *    station_offline, silence (FR-082), unsent (FR-100), station_storage, scanner_not_ready;
 *  - station events reported in the heartbeat: assistance (FR-011), not_saved (FR-035),
 *    storage_failed (TC-RES-012);
 *  - the attendance ledger of the day: unknown_code, rejected_scan, ignored_repeat,
 *    event_id_conflict (FR-024), long_stay (FR-026), unresolved_visit (FR-055/056);
 *  - the corrections ledger: pending_approval (FR-040, FR-050), a correction waiting for a
 *    decision (subject = correction_id); it leaves the queue when it is approved or rejected.
 */
export const ATTENTION_KINDS = [
  'station_offline',
  'silence',
  'unsent',
  'station_storage',
  'scanner_not_ready',
  'assistance',
  'not_saved',
  'storage_failed',
  'unknown_code',
  'rejected_scan',
  'ignored_repeat',
  'event_id_conflict',
  'long_stay',
  'unresolved_visit',
  'pending_approval',
] as const;
export type AttentionKind = (typeof ATTENTION_KINDS)[number];

/** Kinds raised by the station watch: they clear by themselves and cannot be dismissed. */
export const STATION_CONDITION_KINDS = [
  'station_offline',
  'silence',
  'unsent',
  'station_storage',
  'scanner_not_ready',
] as const satisfies readonly AttentionKind[];
export const STATION_EVENT_KINDS = [
  'assistance',
  'not_saved',
  'storage_failed',
] as const satisfies readonly AttentionKind[];

export const ATTENTION_STATUSES = ['open', 'acknowledged', 'resolved'] as const;
export type AttentionStatus = (typeof ATTENTION_STATUSES)[number];

/** The one-click route to the fix (FR-040); the staff app maps each to a screen or action. */
export const ATTENTION_FIXES = [
  'check_station',
  'scan_test_card',
  'check_unsent',
  'check_storage',
  'check_scanner',
  'help_student',
  'review_scan',
  'convert_repeat',
  'check_out',
  'resolve_visit',
  /** Open the correction approvals page (pending_approval). */
  'review_approval',
] as const;
export type AttentionFix = (typeof ATTENTION_FIXES)[number];

export const attentionItemSchema = z.object({
  /** Stable key `<kind>:<subject_id>`; the subject is a device, scan, session or station event. */
  item_key: z.string(),
  kind: z.enum(ATTENTION_KINDS),
  subject_id: uuidSchema,
  status: z.enum(ATTENTION_STATUSES),
  raised_at: instantSchema,
  device_id: uuidSchema.nullable(),
  session_id: uuidSchema.nullable(),
  scan_id: uuidSchema.nullable(),
  student_id: uuidSchema.nullable(),
  display_name: z.string().nullable(),
  short_display_name: z.string().nullable(),
  /** Masked code (last 3 characters only, API-017). */
  value_masked: z.string().nullable(),
  outcome: z.enum(SCAN_OUTCOMES).nullable(),
  /** Counts, thresholds and instants only (no names or codes). */
  detail: z.record(z.string(), z.unknown()),
  fix: z.enum(ATTENTION_FIXES),
  /**
   * False for station conditions (they clear when fixed), unresolved visits (resolve the visit) and
   * pending approvals (approve or reject the correction).
   */
  can_dismiss: z.boolean(),
  acknowledged_at: instantSchema.nullable(),
  acknowledged_by: uuidSchema.nullable(),
  resolved_at: instantSchema.nullable(),
});
export type AttentionItem = z.infer<typeof attentionItemSchema>;

export const attentionQuerySchema = z.strictObject({
  kind: z.enum(ATTENTION_KINDS).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  cursor: z.string().min(1).max(512).optional(),
});
export type AttentionQuery = z.infer<typeof attentionQuerySchema>;

export const attentionListResponseSchema = z.object({
  center_id: uuidSchema,
  business_date: dateSchema,
  /** Oldest first (DOC-008 Today zone 2). */
  items: z.array(attentionItemSchema),
  next_cursor: z.string().nullable(),
  /** Open + acknowledged items in the queue (all pages). */
  count: z.number().int().min(0),
  counts: z.record(z.string(), z.number().int().min(0)),
});
export type AttentionListResponse = z.infer<typeof attentionListResponseSchema>;

export const attentionItemParamSchema = z.strictObject({
  id: uuidSchema,
  kind: z.enum(ATTENTION_KINDS),
  subject_id: uuidSchema,
});

export const attentionActionBodySchema = z
  .strictObject({
    note: z
      .string()
      .trim()
      .min(3)
      .max(200)
      .refine((s) => !/[\u0000-\u001f\u007f]/.test(s), 'Control characters are not allowed')
      .optional(),
  })
  .optional();
export type AttentionActionBody = z.infer<typeof attentionActionBodySchema>;

/** FR-039 source mark of a feed row. */
export const SOURCE_MARKS = ['scanned', 'manual', 'corrected', 'synced_late'] as const;
export type SourceMark = (typeof SOURCE_MARKS)[number];

export const ACTIVITY_KINDS = ['arrival', 'departure', 'rejected', 'ignored_repeat'] as const;
export type ActivityKind = (typeof ACTIVITY_KINDS)[number];

/**
 * One row of the arrivals and departures feed (FR-039, DOC-019: time, student, outcome, source).
 * Rejected scans and ignored repeats appear for staff only, with the masked value.
 */
export const activityItemSchema = z.object({
  /** attendance_event_id for arrivals/departures, scan_id for rejected scans and repeats. */
  activity_id: uuidSchema,
  kind: z.enum(ACTIVITY_KINDS),
  at: instantSchema,
  recorded_at: instantSchema,
  student_id: uuidSchema.nullable(),
  display_name: z.string().nullable(),
  short_display_name: z.string().nullable(),
  outcome: z.enum(SCAN_OUTCOMES).nullable(),
  reason: z.string().nullable(),
  value_masked: z.string().nullable(),
  source_mark: z.enum(SOURCE_MARKS),
  /** effective | voided | superseded for attendance events; null for scans. */
  event_status: z.enum(ATTENDANCE_EVENT_STATUSES).nullable(),
  session_id: uuidSchema.nullable(),
  /** Departure rows of a Closed session: whole minutes rounded down (BR-ATT-012). */
  duration_min: z.number().int().min(0).nullable(),
  /** Corrected rows link to their correction (TC-FR-005). */
  correction_id: uuidSchema.nullable(),
  device_id: uuidSchema.nullable(),
  /**
   * UX-024: a staff-assisted check-in or check-out (staff helped at the station, or a manual
   * arrival recorded as assisted). Same record as a self-scan; shown as a source mark, never as a
   * failure.
   */
  assisted: z.boolean(),
});
export type ActivityItem = z.infer<typeof activityItemSchema>;

export const activityQuerySchema = z.strictObject({
  /** Attendance day (center-local); defaults to today. */
  date: dateSchema.optional(),
  include_rejected: z
    .enum(['true', 'false'])
    .default('true')
    .transform((v) => v === 'true'),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  cursor: z.string().min(1).max(512).optional(),
});
export type ActivityQuery = z.infer<typeof activityQuerySchema>;

export const activityListResponseSchema = z.object({
  center_id: uuidSchema,
  business_date: dateSchema,
  /** Newest first. */
  items: z.array(activityItemSchema),
  next_cursor: z.string().nullable(),
});
export type ActivityListResponse = z.infer<typeof activityListResponseSchema>;

/** Overall station state shown first in the status strip (worst station wins). */
export const STRIP_STATION_STATES = ['ok', 'attention', 'not_connected', 'no_station'] as const;

export const todayStatusStripSchema = z.object({
  station_state: z.enum(STRIP_STATION_STATES),
  stations: z.array(deviceSchema),
  /** Scans saved on stations and not yet sent (FR-100 "Saved on station, waiting to send (n)"). */
  unsent_count: z.number().int().min(0),
  present_count: z.number().int().min(0),
  attention_count: z.number().int().min(0),
  /** Freshness of the station data: age of the newest heartbeat of a non-revoked station. */
  stations_freshness: z.enum(FRESHNESS_STATES),
  /**
   * FR-062 "incomplete records": draft student records whose home center is this center. Drafts
   * cannot be scanned until they are completed. Always sent by this API; optional in the schema so
   * that older clients and fixtures stay valid.
   */
  incomplete_records_count: z.number().int().min(0).optional(),
});

/**
 * GET /centers/{id}/today: the four zones in fixed order (FR-036). `last_event_id` is the live feed
 * position the snapshot covers: open the stream with `?last_event_id=` (or Last-Event-ID) to receive
 * every later event without a gap (TC-INT-004).
 */
export const todayResponseSchema = z.object({
  center_id: uuidSchema,
  business_date: dateSchema,
  server_time: instantSchema,
  last_event_id: z.number().int().min(0),
  status_strip: todayStatusStripSchema,
  needs_attention: z.object({
    items: z.array(attentionItemSchema),
    count: z.number().int().min(0),
    next_cursor: z.string().nullable(),
  }),
  in_center_now: z.object({
    count: z.number().int().min(0),
    items: z.array(presentItemSchema),
  }),
  recent_activity: z.object({
    items: z.array(activityItemSchema),
    next_cursor: z.string().nullable(),
  }),
});
export type TodayResponse = z.infer<typeof todayResponseSchema>;

export const streamQuerySchema = z.strictObject({
  /** Alternative to the Last-Event-ID header for clients that cannot set headers (EventSource). */
  last_event_id: z
    .string()
    .regex(/^\d{1,18}$/)
    .optional(),
});
