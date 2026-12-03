import { z } from 'zod';
import {
  DEVICE_MODES,
  DISPLAY_FAMILIES,
  SCAN_OUTCOMES,
  SCANNER_READINESS,
  STUDENT_STATUSES,
} from './enums.ts';
import { instantSchema, uuidSchema } from './common.ts';

/** Station contracts (INTEGRATION_CONTRACTS §5, DOC-015 §7, API-003, API-006). */

/** Maximum raw scan value length accepted on the wire (DOC-013 21.6 value text(64)). */
export const SCAN_VALUE_MAX_LENGTH = 64;
export const SCAN_BATCH_MAX = 100;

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
});
export type RosterResponse = z.infer<typeof rosterResponseSchema>;
