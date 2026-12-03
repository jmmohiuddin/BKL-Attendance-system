import { z } from 'zod';
import { dateSchema, instantSchema, uuidSchema } from './common.ts';

/**
 * Operations contracts (WP-C16): detailed readiness including the job scheduler, fleet view,
 * per-center scan latency (NFR-108) and capture availability (NFR-020). None of them carries personal
 * data: stations, centers, counts and timings only (NFR-102 external checks may call /api/v1/ops/ready).
 */

export const OPS_COMPONENT_STATUSES = ['ok', 'degraded', 'failed'] as const;
export type OpsComponentStatus = (typeof OPS_COMPONENT_STATUSES)[number];

export const opsComponentSchema = z.object({
  name: z.string(),
  status: z.enum(OPS_COMPONENT_STATUSES),
  detail: z.string().nullable(),
});

/** Public readiness probe (no personal data, no internal detail beyond component state). */
export const opsReadySchema = z.object({
  status: z.enum(['ready', 'degraded', 'not_ready']),
  checked_at: instantSchema,
  components: z.array(opsComponentSchema),
});
export type OpsReady = z.infer<typeof opsReadySchema>;

export const opsJobScheduleSchema = z.object({
  schedule: z.string(),
  job: z.string(),
  every_seconds: z.number().int().nullable(),
  last_enqueued_at: instantSchema.nullable(),
  last_succeeded_at: instantSchema.nullable(),
  /** No occurrence enqueued within twice the interval while jobs are enabled. */
  late: z.boolean(),
});

export const opsStatusSchema = z.object({
  status: z.enum(['ready', 'degraded', 'not_ready']),
  checked_at: instantSchema,
  version: z.string(),
  commit: z.string().nullable(),
  schema_version: z.string().nullable(),
  components: z.array(opsComponentSchema),
  jobs: z.object({
    enabled: z.boolean(),
    registered: z.array(z.string()),
    queued: z.number().int(),
    due: z.number().int(),
    running: z.number().int(),
    failed_retrying: z.number().int(),
    dead_last_24h: z.number().int(),
    oldest_due_lag_s: z.number().nullable(),
    schedules: z.array(opsJobScheduleSchema),
  }),
  database: z.object({
    pool_total: z.number().int(),
    pool_idle: z.number().int(),
    pool_waiting: z.number().int(),
  }),
  outbox: z.object({
    /** Phase one never delivers (API-016): the backlog is informational. */
    undelivered: z.number().int(),
    oldest_created_at: instantSchema.nullable(),
    delivery_enabled: z.literal(false),
  }),
  stations: z.object({ active: z.number().int(), not_connected: z.number().int() }),
});
export type OpsStatus = z.infer<typeof opsStatusSchema>;

// --- Fleet view (FR-083 support, NFR-020, WP-I4) -----------------------------------------------------

export const fleetQuerySchema = z.strictObject({
  center_id: uuidSchema.optional(),
  include_revoked: z.enum(['true', 'false']).optional(),
});

export const fleetStationSchema = z.object({
  device_id: uuidSchema,
  center_id: uuidSchema,
  center_code: z.string(),
  label: z.string(),
  status: z.enum(['pending', 'active', 'revoked']),
  connection: z.enum(['online', 'not_connected', 'never_seen']),
  last_heartbeat_at: instantSchema.nullable(),
  heartbeat_age_s: z.number().int().nullable(),
  app_version: z.string().nullable(),
  queue_depth: z.number().int().nullable(),
  oldest_queued_at: instantSchema.nullable(),
  persistence_granted: z.boolean().nullable(),
  scanner_mode: z.string().nullable(),
  scanner_readiness: z.string().nullable(),
  last_scan_at: instantSchema.nullable(),
  clock_offset_s: z.number().int().nullable(),
  /**
   * Additive (NFR-094): the reported app version against `station_min_version`. 'outdated' stations
   * cannot submit scans until they update; 'unknown' = no or no semantic version reported.
   */
  version_status: z.enum(['supported', 'outdated', 'unknown']).optional(),
});
export type FleetStation = z.infer<typeof fleetStationSchema>;

export const fleetResponseSchema = z.object({
  generated_at: instantSchema,
  stale_after_s: z.number().int(),
  /** Additive (NFR-094): the minimum supported station version (setting `station_min_version`). */
  min_supported_version: z.string().optional(),
  summary: z.object({
    stations: z.number().int(),
    online: z.number().int(),
    not_connected: z.number().int(),
    never_seen: z.number().int(),
    queued_scans: z.number().int(),
    /** Additive (NFR-094): active stations below the minimum supported version. */
    outdated: z.number().int().optional(),
    versions: z.array(z.object({ app_version: z.string().nullable(), stations: z.number().int() })),
  }),
  items: z.array(fleetStationSchema),
});
export type FleetResponse = z.infer<typeof fleetResponseSchema>;

// --- Latency histograms per center (NFR-108, TC-NFR-054) ---------------------------------------------

/** Upper bounds (seconds) of the capture-to-record latency histogram buckets. */
export const LATENCY_BUCKETS_S = [0.25, 0.5, 1, 2, 5, 10, 30] as const;

export const latencyQuerySchema = z.strictObject({
  /** Local business date (center time zone); default today. */
  date: dateSchema.optional(),
  center_id: uuidSchema.optional(),
});

export const latencyCenterSchema = z.object({
  center_id: uuidSchema,
  center_code: z.string(),
  date: dateSchema,
  scans: z.number().int(),
  p50_ms: z.number().nullable(),
  p95_ms: z.number().nullable(),
  p99_ms: z.number().nullable(),
  max_ms: z.number().nullable(),
  /** Cumulative counts: scans with latency <= le seconds ('+Inf' = all). */
  buckets: z.array(z.object({ le: z.string(), count: z.number().int() })),
});

export const latencyResponseSchema = z.object({
  measure: z.literal('capture_to_record_online_scans'),
  items: z.array(latencyCenterSchema),
});
export type LatencyResponse = z.infer<typeof latencyResponseSchema>;

// --- Capture availability per center (NFR-020, TC-NFR-005) --------------------------------------------

export const availabilityQuerySchema = z.strictObject({
  from: dateSchema,
  to: dateSchema,
  center_id: uuidSchema.optional(),
});

export const availabilityCenterSchema = z.object({
  center_id: uuidSchema,
  center_code: z.string(),
  /** 'class_hours' when configured for the center, else the daily span of station activity (OQ-017). */
  basis: z.enum(['class_hours', 'station_activity']),
  operating_seconds: z.number().int(),
  capture_seconds: z.number().int(),
  availability_pct: z.number().nullable(),
  /** NFR-020 target (provisional): >= 99%. */
  target_pct: z.number(),
  target_met: z.boolean().nullable(),
  days: z.array(
    z.object({
      date: dateSchema,
      operating_seconds: z.number().int(),
      capture_seconds: z.number().int(),
      availability_pct: z.number().nullable(),
    }),
  ),
});

export const availabilityResponseSchema = z.object({
  from: dateSchema,
  to: dateSchema,
  items: z.array(availabilityCenterSchema),
});
export type AvailabilityResponse = z.infer<typeof availabilityResponseSchema>;
