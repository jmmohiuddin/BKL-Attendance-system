import { z } from 'zod';
import { ACTOR_TYPES } from './enums.ts';
import { dateSchema, instantSchema, uuidSchema } from './common.ts';

/**
 * Audit viewer and tamper evidence (WP-C12; DOC-015 `GET /api/v1/audit-log`; FR-102..FR-104,
 * DATA-009, NFR-050, SEC-015, SEC-029). The audit log is append-only and read-only for everyone.
 * Center Leads see their own centers; HQ Administrators, Technical Administrators and Auditors see
 * every center. Only holders of `audit.export` (Auditor, HQ Administrator) may export it.
 */

export const auditLogQuerySchema = z.strictObject({
  center_id: uuidSchema.optional(),
  actor_id: uuidSchema.optional(),
  actor_type: z.enum(ACTOR_TYPES).optional(),
  /** Exact action (e.g. `correction.created`) or a prefix ending in '.' (e.g. `correction.`). */
  action: z
    .string()
    .trim()
    .regex(/^[a-z_][a-z0-9_.]{0,59}$/, 'Expected an action name or prefix')
    .optional(),
  object_type: z
    .string()
    .trim()
    .regex(/^[a-z_][a-z0-9_]{0,39}$/)
    .optional(),
  object_id: uuidSchema.optional(),
  /** Inclusive range of occurred_at (instants). */
  from: instantSchema.optional(),
  to: instantSchema.optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  cursor: z.string().min(1).max(512).optional(),
});
export type AuditLogQuery = z.infer<typeof auditLogQuerySchema>;

/** One audit entry (DATA-009): actor, action, object, before/after summary, time, device/IP, reason. */
export const auditEntrySchema = z.object({
  audit_id: uuidSchema,
  seq: z.number().int().min(1),
  occurred_at: instantSchema,
  actor_type: z.enum(ACTOR_TYPES),
  actor_id: uuidSchema.nullable(),
  /** Display name of a staff actor (never a student name). */
  actor_name: z.string().nullable(),
  action: z.string(),
  object_type: z.string(),
  object_id: uuidSchema.nullable(),
  object_ref: z.string().nullable(),
  center_id: uuidSchema.nullable(),
  /** Masked summaries: credential values, secrets and tokens are never shown (API-017, SEC-030). */
  before: z.unknown().nullable(),
  after: z.unknown().nullable(),
  reason: z.string().nullable(),
  ip_or_device: z.string().nullable(),
  request_id: z.string().nullable(),
  /** Chain hash of the row (hex), for comparing with an off-system digest. */
  hash: z.string(),
  /**
   * Hash chain of the row (migration 0160): each center has its own chain, rows without a center and
   * every row written before 0160 are in the global chain (`chain_center_id` null). `chain_seq` is the
   * row's gapless position in that chain; `seq` stays the global order.
   */
  chain_center_id: uuidSchema.nullable().optional(),
  chain_seq: z.number().int().min(1).optional(),
});
export type AuditEntry = z.infer<typeof auditEntrySchema>;

export const auditExportQuerySchema = auditLogQuerySchema
  .omit({ limit: true, cursor: true })
  .extend({ format: z.enum(['csv']).default('csv') });

/** A digest value held off-system (FR-103): compared with the chain on verification. */
export const auditAnchorSchema = z.strictObject({
  seq: z.number().int().min(1),
  hash: z.string().regex(/^[0-9a-f]{64}$/, 'Expected a 64-character hex SHA-256'),
});

export const auditVerifyBodySchema = z.strictObject({
  /** Off-system digest values to compare (e.g. copied from the daily digest log line). */
  anchors: z.array(auditAnchorSchema).max(400).optional(),
});
export type AuditVerifyBody = z.infer<typeof auditVerifyBodySchema>;

export const auditDigestSchema = z.object({
  digest_date: dateSchema,
  first_seq: z.number().int().nullable(),
  last_seq: z.number().int(),
  last_hash: z.string(),
  row_count: z.number().int(),
  verified: z.boolean(),
  verify_error: z.string().nullable(),
  created_at: instantSchema,
  exported_at: instantSchema.nullable(),
  export_ref: z.string().nullable(),
  alerted_at: instantSchema.nullable(),
  /**
   * Since migration 0160: SHA-256 over every chain head of the day (also in the off-system log line),
   * and each chain's head (center null = global chain; `last_seq` is the global seq of that row).
   */
  chains_hash: z.string().nullable().optional(),
  chains: z
    .array(
      z.object({
        center_id: uuidSchema.nullable(),
        last_seq: z.number().int(),
        chain_seq: z.number().int(),
        last_hash: z.string(),
        row_count: z.number().int(),
      }),
    )
    .optional(),
});
export type AuditDigest = z.infer<typeof auditDigestSchema>;

export const auditDigestsQuerySchema = z.strictObject({
  limit: z.coerce.number().int().min(1).max(200).default(50),
  cursor: z.string().min(1).max(512).optional(),
});

export const auditVerificationSchema = z.object({
  ok: z.boolean(),
  /** Rows whose link and content hash were checked. */
  checked: z.number().int(),
  first_seq: z.number().int().nullable(),
  last_seq: z.number().int().nullable(),
  last_hash: z.string().nullable(),
  broken_at_seq: z.number().int().nullable(),
  problem: z.string().nullable(),
  /** Stored daily digests and supplied anchors compared with the chain. */
  digests_checked: z.number().int(),
  digest_mismatches: z.array(
    z.object({
      source: z.enum(['stored_digest', 'anchor']),
      digest_date: dateSchema.nullable(),
      seq: z.number().int(),
      expected_hash: z.string(),
      actual_hash: z.string().nullable(),
      /** Chain of a per-chain digest value (null = global chain); absent for the day's global head. */
      center_id: uuidSchema.nullable().optional(),
    }),
  ),
  /** Chain of `broken_at_seq` (null = global chain or nothing broken). */
  broken_chain_center_id: uuidSchema.nullable().optional(),
  /** Every chain checked (migration 0160: one per center plus the global chain). */
  chains: z
    .array(
      z.object({
        center_id: uuidSchema.nullable(),
        rows: z.number().int(),
        first_seq: z.number().int().nullable(),
        last_seq: z.number().int().nullable(),
        first_position: z.number().int().nullable(),
        last_position: z.number().int().nullable(),
        last_hash: z.string().nullable(),
        /** Older rows (or all rows) of the chain left through the retention purge. */
        prefix_removed: z.boolean(),
      }),
    )
    .optional(),
  verified_at: instantSchema,
});
export type AuditVerification = z.infer<typeof auditVerificationSchema>;
