import { z } from 'zod';
import { ATTENDANCE_EVENT_SOURCES, OUTBOX_EVENT_TYPES, SESSION_STATES } from './enums.ts';
import { dateSchema, instantSchema, uuidSchema } from './common.ts';

/**
 * Dormant integration readiness (WP-B2): the versioned event contract written to the outbox
 * (FR-112, API-015, API-016, DOC-015 §16) and the design-only integration scopes (API-014, phase P2).
 *
 * Phase one exposes NO integration endpoint, client, credential, webhook, change feed or delivery job
 * (FR-111, API-013, NFR-032): outbox rows are written in the attendance transaction and stay
 * undelivered (delivered_at null, DOC-013 21.22). The JSON Schema published in
 * docs/integration/events.md is generated from `attendanceEventV1Schema`; a test keeps them equal.
 */

export const ATTENDANCE_EVENT_SCHEMA_VERSION = 'attendance.event.v1';

/** attendance.event.v1: one row per session opened / closed / corrected (IDs and times only). */
export const attendanceEventV1Schema = z.strictObject({
  schema_version: z.literal(ATTENDANCE_EVENT_SCHEMA_VERSION),
  /** Unique event id (= outbox_id); consumers de-duplicate on it. */
  event_id: uuidSchema,
  event_type: z.enum(OUTBOX_EVENT_TYPES),
  student_id: uuidSchema,
  center_id: uuidSchema,
  session_id: uuidSchema,
  business_date: dateSchema,
  state: z.enum(SESSION_STATES),
  arrival_time: instantSchema,
  departure_time: instantSchema.nullable(),
  /** Seconds; null unless the session is closed (BR-ATT-029). */
  duration_seconds: z.number().int().positive().nullable(),
  occurred_at: instantSchema,
  recorded_at: instantSchema,
  source: z.enum(ATTENDANCE_EVENT_SOURCES),
  device_id: uuidSchema.nullable(),
  /** Session version after the change; a consumer keeps the highest revision per session. */
  revision: z.number().int().min(1),
  /** Event id this one replaces (corrections), else null. */
  supersedes: uuidSchema.nullable(),
});
export type AttendanceEventV1 = z.infer<typeof attendanceEventV1Schema>;

/** Schema versions carried by events and files (API-015). */
export const SCHEMA_VERSIONS = {
  attendanceEvent: ATTENDANCE_EVENT_SCHEMA_VERSION,
  attendanceSummary: 'attendance.summary.v1',
  export: 'export.v1',
  privacyAccessExport: 'privacy.access_export.v1',
} as const;

/**
 * API-014 (phase P2, deferred): integration scopes DESIGNED but never issued in phase one. No scope
 * may create or change attendance events. There is no table, endpoint or permission that grants them.
 */
export const DORMANT_INTEGRATION_SCOPES = [
  'students:read',
  'students:write',
  'identifiers:write',
  'attendance:read',
  'attendance.summary:read',
  'centers:read',
] as const;
export type DormantIntegrationScope = (typeof DORMANT_INTEGRATION_SCOPES)[number];

/** External identifier mapping (FR-110, DATA-014): designed, empty and unexposed in phase one. */
export const externalIdentifierSchema = z.object({
  ext_id: uuidSchema,
  system: z.string().min(1).max(32),
  external_value: z.string().min(1).max(64),
  student_id: uuidSchema,
  valid_from: dateSchema,
  valid_to: dateSchema.nullable(),
  verified_by: uuidSchema,
  verified_at: instantSchema,
  superseded_by: uuidSchema.nullable(),
});
export type ExternalIdentifier = z.infer<typeof externalIdentifierSchema>;
