import { z } from 'zod';
import { DEVICE_MODES, DEVICE_STATUSES, SCANNER_READINESS } from './enums.ts';
import { boundedText, instantSchema, uuidSchema, versionSchema } from './common.ts';

/**
 * Device (scanning station) administration and status contracts (WP-C8): enrolment by one-time
 * pairing code (FR-078, IMP-007), device list with status, last seen, app version and clock offset
 * (FR-083, DATA-017), rename / revoke / replace / re-pair, and the honest readiness view
 * (FR-079..FR-082, BR-ATT-020, DOC-016 §9). Station-side bodies (heartbeat, roster, redeeming the
 * pairing code) live in station.ts.
 */

/** DATA-017 device type. Phase one has scanning stations only (companion agent deferred, WP-HI3). */
export const DEVICE_TYPES = ['scanning_station'] as const;
export type DeviceType = (typeof DEVICE_TYPES)[number];

/**
 * Network connection of a station as staff see it (FR-079, NFR-017, TC-FR-010), from the age of its
 * last heartbeat: `not_connected` once no heartbeat arrived within `station_stale_after_s`.
 */
export const STATION_CONNECTIONS = ['online', 'not_connected', 'never_seen'] as const;
export type StationConnection = (typeof STATION_CONNECTIONS)[number];

/**
 * Honest scanner status (DOC-016 §9 readiness ladder, FR-080, BR-ATT-020, Track 25 C6):
 *  - unknown       : no current evidence (station not connected or nothing reported yet)
 *  - receiving     : "Scan input: ready to receive", shown with the last scan time (keyboard mode)
 *  - verified      : test card scanned within the configured window (FR-081)
 *  - degraded      : rising unknown / malformed input
 *  - not_ready     : scan input not ready (keyboard focus lost)
 *  - not_detected  : the station reports no scanner input path
 *  - connected / disconnected : Web Serial mode ONLY - keyboard mode never reports 'connected'.
 */
export const SCANNER_STATUSES = [
  'unknown',
  'receiving',
  'verified',
  'degraded',
  'not_ready',
  'not_detected',
  'connected',
  'disconnected',
] as const;
export type ScannerStatus = (typeof SCANNER_STATUSES)[number];

/** Why a station credential was revoked (retire = taken out of service). */
export const DEVICE_REVOKE_REASONS = [
  'retired',
  'lost',
  'stolen',
  'compromised',
  'replaced',
  'other',
] as const;
export type DeviceRevokeReason = (typeof DEVICE_REVOKE_REASONS)[number];

/** One-time pairing code: 12 digits shown as 1234-5678-9012, valid for PAIRING_CODE_TTL_MIN. */
export const PAIRING_CODE_DIGITS = 12;
export const PAIRING_CODE_TTL_MIN = 30;

export const deviceSchema = z.object({
  device_id: uuidSchema,
  center_id: uuidSchema,
  device_type: z.enum(DEVICE_TYPES),
  label: z.string(),
  mode: z.enum(DEVICE_MODES),
  status: z.enum(DEVICE_STATUSES),
  registered_at: instantSchema.nullable(),
  enrolled_by: uuidSchema.nullable(),
  revoked_at: instantSchema.nullable(),
  revoke_reason: z.string().nullable(),
  /** A one-time pairing code is outstanding (enrolment or re-pairing). */
  pairing_pending: z.boolean(),
  pairing_expires_at: instantSchema.nullable(),
  /** Set on a revoked station that was replaced (the new station). */
  replaced_by: uuidSchema.nullable(),
  // --- From the last heartbeat (FR-079, DATA-017) ---
  last_seen_at: instantSchema.nullable(),
  /** Device clock minus server clock in seconds at the last heartbeat (FR-083, BR-ATT-031). */
  last_clock_offset_s: z.number().int().nullable(),
  app_version: z.string().nullable(),
  queue_depth: z.number().int().min(0).nullable(),
  oldest_queued_at: instantSchema.nullable(),
  persistence_granted: z.boolean().nullable(),
  storage_usage_bytes: z.number().int().min(0).nullable(),
  storage_quota_bytes: z.number().int().min(0).nullable(),
  scanner_mode: z.enum(DEVICE_MODES).nullable(),
  scanner_readiness: z.enum(SCANNER_READINESS).nullable(),
  /** Last scan the station saw (station report) or the server received, whichever is later. */
  last_scan_at: instantSchema.nullable(),
  // --- Computed at read time ---
  connection: z.enum(STATION_CONNECTIONS),
  scanner_status: z.enum(SCANNER_STATUSES),
  /** Last test-card verification (FR-081), whether or not it is still within the window. */
  test_card_verified_at: instantSchema.nullable(),
  created_at: instantSchema,
  updated_at: instantSchema,
  version: z.number().int().min(1),
});
export type Device = z.infer<typeof deviceSchema>;

export const deviceIdParamSchema = z.strictObject({ id: uuidSchema });

export const devicesListQuerySchema = z.strictObject({
  center_id: uuidSchema.optional(),
  status: z.enum(DEVICE_STATUSES).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  cursor: z.string().min(1).max(512).optional(),
});
export type DevicesListQuery = z.infer<typeof devicesListQuerySchema>;

/** POST /devices/enrolment (FR-078): creates a pending station and its one-time pairing code. */
export const deviceEnrolmentBodySchema = z.strictObject({
  center_id: uuidSchema,
  label: boundedText(1, 40),
  mode: z.enum(DEVICE_MODES).default('keyboard_wedge'),
});
export type DeviceEnrolmentBody = z.infer<typeof deviceEnrolmentBodySchema>;

/** The pairing code is shown exactly once; only its SHA-256 is stored. */
export const devicePairingCodeResponseSchema = z.object({
  device: deviceSchema,
  pairing_code: z.string(),
  pairing_expires_at: instantSchema,
});
export type DevicePairingCodeResponse = z.infer<typeof devicePairingCodeResponseSchema>;

/** PATCH /devices/{id} (FR-083): rename or change the scanner mode. */
export const deviceUpdateBodySchema = z
  .strictObject({
    version: versionSchema.optional(),
    label: boundedText(1, 40).optional(),
    mode: z.enum(DEVICE_MODES).optional(),
  })
  .refine((b) => b.label !== undefined || b.mode !== undefined, {
    message: 'Nothing to change',
    path: ['label'],
  });
export type DeviceUpdateBody = z.infer<typeof deviceUpdateBodySchema>;

/** POST /devices/{id}/revocation (FR-078, FR-083): the credential stops working on the next request. */
export const deviceRevocationBodySchema = z
  .strictObject({
    version: versionSchema.optional(),
    reason: z.enum(DEVICE_REVOKE_REASONS),
    note: boundedText(3, 160).optional(),
  })
  .refine((b) => b.reason !== 'other' || b.note !== undefined, {
    message: 'A note is required for Other',
    path: ['note'],
  });
export type DeviceRevocationBody = z.infer<typeof deviceRevocationBodySchema>;

/** POST /devices/{id}/replacement: revoke this station and enrol its replacement (WP-HI2). */
export const deviceReplacementBodySchema = z.strictObject({
  version: versionSchema.optional(),
  label: boundedText(1, 40).optional(),
  mode: z.enum(DEVICE_MODES).optional(),
  note: boundedText(3, 160).optional(),
});
export type DeviceReplacementBody = z.infer<typeof deviceReplacementBodySchema>;

export const deviceReplacementResponseSchema = z.object({
  revoked: deviceSchema,
  replacement: deviceSchema,
  pairing_code: z.string(),
  pairing_expires_at: instantSchema,
});
export type DeviceReplacementResponse = z.infer<typeof deviceReplacementResponseSchema>;

/**
 * POST /devices/{id}/pairing-code: a new one-time code for a pending station whose code expired, or
 * for an active station that must be paired again (new PC, browser data cleared, credential
 * rotation). An active station keeps working until the new code is redeemed; redeeming it replaces
 * the credential at once.
 */
export const devicePairingCodeBodySchema = z
  .strictObject({ version: versionSchema.optional() })
  .optional();

/** Station status history entry (diagnostics; no student data). */
export const STATION_LOG_EVENTS = [
  'heartbeat',
  'readiness_changed',
  'stale',
  'recovered',
  'enrolled',
  'revoked',
  'self_test',
  'station_event',
  // FR-013: a re-sent scan already in the ledger was dropped (BR-ATT-017); detail has the scan ID.
  'duplicate_dropped',
] as const;

export const stationStatusLogItemSchema = z.object({
  id: z.number().int(),
  device_id: uuidSchema,
  event: z.enum(STATION_LOG_EVENTS),
  readiness: z.string().nullable(),
  queue_depth: z.number().int().nullable(),
  persistence_granted: z.boolean().nullable(),
  clock_offset_s: z.number().int().nullable(),
  app_version: z.string().nullable(),
  detail: z.record(z.string(), z.unknown()).nullable(),
  at: instantSchema,
});
export type StationStatusLogItem = z.infer<typeof stationStatusLogItemSchema>;

export const stationStatusLogQuerySchema = z.strictObject({
  event: z.enum(STATION_LOG_EVENTS).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  cursor: z.string().min(1).max(512).optional(),
});

/** Station strip of a center (status strip, W21): every non-revoked station plus the unsent total. */
export const centerStationsResponseSchema = z.object({
  center_id: uuidSchema,
  server_time: instantSchema,
  items: z.array(deviceSchema),
  /** Sum of the queue depths reported by connected and recently connected stations (FR-100). */
  unsent_count: z.number().int().min(0),
});
export type CenterStationsResponse = z.infer<typeof centerStationsResponseSchema>;
