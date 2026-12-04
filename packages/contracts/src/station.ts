import { z } from 'zod';
import {
  DEVICE_MODES,
  DISPLAY_FAMILIES,
  SCAN_OUTCOMES,
  SCANNER_READINESS,
  STUDENT_STATUSES,
  STUDENT_SYMBOLS,
} from './enums.ts';
import { instantSchema, uuidSchema } from './common.ts';

/** Station contracts (INTEGRATION_CONTRACTS §5, DOC-015 §7, API-003, API-006). */

/** Maximum raw scan value length accepted on the wire (DOC-013 21.6 value text(64)). */
export const SCAN_VALUE_MAX_LENGTH = 64;
export const SCAN_BATCH_MAX = 100;
/** Largest per-scan clock offset magnitude accepted (stored in a PostgreSQL integer column). */
export const SCAN_CLOCK_OFFSET_LIMIT_S = 2_147_483_647;

export const scanEnvelopeSchema = z.strictObject({
  /** UUIDv7 created at capture; equals the Idempotency-Key. */
  event_id: uuidSchema,
  station_id: uuidSchema,
  occurred_at: instantSchema,
  sequence: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
  value: z
    .string()
    .min(1)
    .max(SCAN_VALUE_MAX_LENGTH)

    .refine((v) => !/[\u0000-\u001f\u007f]/.test(v), 'Control characters are not allowed'),
  /** True when the scan was captured while the station was offline and is being synced late. */
  offline: z.boolean().optional(),
  /**
   * Outcome the station showed provisionally while offline (FR-098); informational only, except
   * `suppressed`: a read the station's capture-side debounce suppressed (BR-ATT-016), sent only so
   * that it is in the scan ledger (FR-013). The server logs it as `suppressed` and never interprets it.
   */
  provisional_outcome: z.enum(SCAN_OUTCOMES).optional(),
  /**
   * UX-024: a staff member helped the student scan (assisted path at the station). The scan is
   * interpreted exactly like a self-scan; the resulting record is flagged 'assisted'. Not part of
   * the scan's identity (a re-send with the same event_id is the same scan).
   */
  assisted: z.boolean().optional(),
  /**
   * FR-028 / BR-ATT-031 (KI-27), additive and optional: the station's estimate, at capture, of its
   * own clock minus server time in whole seconds. The station takes `clock_offset_s` from its last
   * heartbeat response and corrects it when the wall clock moved BACK compared with the monotonic
   * clock since that heartbeat, so a clock set back while offline is visible here. Forward moves
   * are not applied (the monotonic clock can pause while the device sleeps); a clock that runs
   * ahead is caught by the future-capture rule and the next heartbeat. `null` = the
   * station cannot estimate it (restarted since the last heartbeat). The server flags the scan when
   * the offset is above `clock_tolerance_s` and never rewrites the capture time. Not part of the
   * scan's identity (a re-send with the same event_id is the same scan).
   */
  clock_offset_s: z
    .number()
    .int()
    .min(-SCAN_CLOCK_OFFSET_LIMIT_S)
    .max(SCAN_CLOCK_OFFSET_LIMIT_S)
    .nullable()
    .optional(),
});
export type ScanEnvelope = z.infer<typeof scanEnvelopeSchema>;

export const scanBatchSchema = z.strictObject({
  batch: z.array(scanEnvelopeSchema).min(1).max(SCAN_BATCH_MAX),
});
export type ScanBatch = z.infer<typeof scanBatchSchema>;

export const scanRequestSchema = z.union([scanEnvelopeSchema, scanBatchSchema]);
export type ScanRequest = z.infer<typeof scanRequestSchema>;

export const scanDisplaySchema = z.object({
  family: z.enum(DISPLAY_FAMILIES),
  short_name: z.string().max(20).optional(),
  /**
   * FR-034: the student's personal symbol (STUDENT_SYMBOLS code), present only on arrival and
   * departure when the center's confirmation mode is 'symbol' and the student has one. The station
   * shows the matching picture; without it the station shows the generic confirmation.
   */
  symbol: z.enum(STUDENT_SYMBOLS).optional(),
});

/** Response for one scan: outcome and child-screen display content only (no times, IDs or durations). */
export const scanResultSchema = z.object({
  event_id: uuidSchema,
  outcome: z.enum(SCAN_OUTCOMES),
  display: scanDisplaySchema,
  recorded_at: instantSchema,
  /**
   * FR-010 / FR-081: the value was the center's reserved test card. A readiness check was logged for
   * the station and no attendance was created; the station shows its readiness as verified.
   */
  readiness_check: z.literal(true).optional(),
});
export type ScanResult = z.infer<typeof scanResultSchema>;

export const scanBatchResultSchema = z.object({
  results: z.array(
    z.union([
      scanResultSchema,
      z.object({
        event_id: uuidSchema,
        error: z.object({ type: z.string(), status: z.number().int(), title: z.string() }),
      }),
    ]),
  ),
});
export type ScanBatchResult = z.infer<typeof scanBatchResultSchema>;

export const heartbeatBodySchema = z.strictObject({
  app_version: z.string().min(1).max(40),
  queue_depth: z.number().int().min(0),
  oldest_queued_at: instantSchema.nullable().optional(),
  persistence_granted: z.boolean(),
  storage_estimate: z
    .strictObject({ usage: z.number().min(0), quota: z.number().min(0) })
    .nullable()
    .optional(),
  scanner_mode: z.enum(DEVICE_MODES),
  readiness: z.enum(SCANNER_READINESS),
  last_scan_at: instantSchema.nullable().optional(),
  device_time: instantSchema,
  /**
   * Additive (WP-D1/D2/D3): station-side events since the last acknowledged heartbeat, oldest first
   * (at most STATION_EVENTS_MAX). The station sends a heartbeat at once when one of the alerting
   * types occurs, so staff can be alerted within seconds (FR-011, FR-035, NFR-071, BR-ATT-019,
   * NFR-091). Contains no names, codes or values.
   */
  station_events: z
    .array(z.lazy(() => stationEventSchema))
    .max(50)
    .optional(),
  /** Additive: when readiness was last verified by the reserved test card (FR-081). */
  verified_at: instantSchema.nullable().optional(),
});
export type HeartbeatBody = z.infer<typeof heartbeatBodySchema>;

export const heartbeatResponseSchema = z.object({
  server_time: instantSchema,
  clock_offset_s: z.number().int(),
  config_version: z.number().int(),
  roster_version: z.number().int(),
  /** Station-relevant configuration (SETTINGS entries with station: true). */
  settings: z.record(z.string(), z.unknown()),
});
export type HeartbeatResponse = z.infer<typeof heartbeatResponseSchema>;

export const rosterQuerySchema = z.strictObject({
  since_version: z.coerce.number().int().min(0).optional(),
});

export const rosterItemSchema = z.object({
  /** Hex HMAC-SHA256 of the normalised value with the per-center roster salt (not the storage pepper). */
  value_hash: z.string(),
  student_id: uuidSchema,
  short_display_name: z.string(),
  status: z.enum(STUDENT_STATUSES),
  /**
   * Additive (FR-034): the student's personal symbol, or null when none is set, so that an offline
   * station can confirm in 'symbol' mode. Absent from servers older than this field.
   */
  symbol: z.enum(STUDENT_SYMBOLS).nullable().optional(),
});
export type RosterItem = z.infer<typeof rosterItemSchema>;

export const rosterResponseSchema = z.object({
  version: z.number().int(),
  center_id: uuidSchema,
  /** True when `items` is the complete roster (otherwise the station keeps its copy). */
  full: z.boolean(),
  items: z.array(rosterItemSchema),
  hash_salt_id: z.string(),
  /** Base64 roster salt; delivered only to the enrolled station of this center. */
  hash_salt: z.string(),
  /**
   * Additive (WP-D2): on a delta (`full: false`), value hashes that are no longer scannable at this
   * center (code revoked or moved, student no longer assigned). The station deletes them. A server
   * that cannot express removals should answer with `full: true`.
   */
  removed: z.array(z.string()).optional(),
});
export type RosterResponse = z.infer<typeof rosterResponseSchema>;

// ---- Station-side events carried by the heartbeat (additive, WP-D1/D2/D3) ----------------------

/**
 * - `assistance_required`: FR-011 - same code asked for a teacher twice in 60 s, or several failures.
 * - `not_saved`: FR-035 - a scan could not be saved (child told "Not saved - ask your teacher").
 * - `restarted`: BR-ATT-019 - the station started again; `detail.down_from` is the last moment it
 *   was known to be running (the downtime period is down_from .. at).
 * - `persistence_refused`: NFR-091 - persistent storage refused or a private window detected.
 * - `storage_failed`: NFR-013 / TC-RES-012 - the durable queue could not be written (e.g. full).
 * - `partial_frame`: FR-002 - partial scanner input discarded (length only, never characters).
 * - `focus_lost`: FR-009 - scan input not ready because the page lost keyboard focus.
 * - `scanner_disconnected` / `scanner_connected`: HW-017 - Web Serial mode only.
 * - `sync_conflict`: FR-024 - the server refused a resend because the event ID had other content.
 */
export const STATION_EVENT_TYPES = [
  'assistance_required',
  'not_saved',
  'restarted',
  'persistence_refused',
  'storage_failed',
  'partial_frame',
  'focus_lost',
  'scanner_disconnected',
  'scanner_connected',
  'sync_conflict',
] as const;
export type StationEventType = (typeof STATION_EVENT_TYPES)[number];
export const STATION_EVENTS_MAX = 50;

export const stationEventSchema = z.strictObject({
  type: z.enum(STATION_EVENT_TYPES),
  at: instantSchema,
  /** Counts, reasons and instants only (never names, codes or scanned values). */
  detail: z.record(z.string(), z.union([z.string().max(64), z.number(), z.boolean()])).optional(),
});
export type StationEvent = z.infer<typeof stationEventSchema>;

// ---- Station enrolment by one-time pairing code (FR-078, IMP-007; additive, WP-D3) ---------------

/**
 * The station redeems the one-time pairing code that a Center Lead / HQ Administrator created with
 * `POST /api/v1/devices/enrolment` (DOC-015 §8, DOC-027 "Enrol a scanning station"). Public route
 * (the pairing code is the credential); the response carries the device bearer credential exactly
 * once. Path relative to /api/v1. Proposed by the station work package; the devices work package
 * owns the route.
 */
export const STATION_ENROLMENT_REDEEM_PATH = '/devices/enrolment/redeem';

export const stationEnrolmentRedeemBodySchema = z.strictObject({
  pairing_code: z
    .string()
    .trim()
    .min(4)
    .max(32)
    .regex(/^[A-Za-z0-9-]+$/, 'Letters, digits and hyphens only'),
  app_version: z.string().min(1).max(40),
  user_agent: z.string().max(400).optional(),
});
export type StationEnrolmentRedeemBody = z.infer<typeof stationEnrolmentRedeemBodySchema>;

export const stationEnrolmentRedeemResponseSchema = z.object({
  device_id: uuidSchema,
  center_id: uuidSchema,
  label: z.string(),
  /** Device bearer credential (IMP-007), shown once; the station keeps it only in IndexedDB. */
  credential: z.string().min(16),
  mode: z.enum(DEVICE_MODES).optional(),
});
export type StationEnrolmentRedeemResponse = z.infer<typeof stationEnrolmentRedeemResponseSchema>;
