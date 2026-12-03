import { z } from 'zod';
import { CREDENTIAL_KINDS, CREDENTIAL_STATES } from './enums.ts';
import { boundedText, instantSchema, uuidSchema, versionSchema } from './common.ts';
import { STUDENT_API_STATUSES } from './students.ts';

/**
 * Scan credential contracts (WP-C6): link a code to a student (FR-064), states and uniqueness for all
 * time (FR-065, DATA-004), revoke / replace with a reason (FR-066), several codes per student
 * (FR-067) and opaque generated cards (FR-068, SEC-005).
 *
 * Values are never returned in full except (a) once, in the response that generated an opaque card
 * (so it can be printed) and (b) to holders of `credentials.reveal` who explicitly ask (audited).
 * Lists show `value_masked` (last 3 characters, API-017).
 */

/** Why a credential was assigned to its student (DOC-013 21.7 plus system moves). */
export const CREDENTIAL_ASSIGNMENT_REASONS_ALL = [
  'issued',
  'lost',
  'damaged',
  'replaced',
  'transferred',
  'merged',
] as const;

/** Revocation reasons (FR-066: Lost, Damaged, Replaced; plus administrative ones). */
export const CREDENTIAL_REVOKE_REASONS = [
  'lost',
  'damaged',
  'replaced',
  'withdrawn',
  'issued_in_error',
  'other',
] as const;
export type CredentialRevokeReason = (typeof CREDENTIAL_REVOKE_REASONS)[number];

/** Reasons accepted by the replace flow (FR-066). */
export const CREDENTIAL_REPLACE_REASONS = ['lost', 'damaged', 'replaced'] as const;
export type CredentialReplaceReason = (typeof CREDENTIAL_REPLACE_REASONS)[number];

/** Target states of the generic state change (revocation has its own endpoint). */
export const CREDENTIAL_STATE_TARGETS = ['active', 'suspended', 'retired'] as const;

/** How the value reached the staff app: scanned in staff mode (scanner prefix/suffix present) or typed. */
export const CREDENTIAL_INPUT_MODES = ['scanned', 'typed'] as const;

/** Raw value as captured (before prefix/suffix stripping); domain MAX_SCAN_VALUE_LENGTH. */
const rawValueSchema = z
  .string()
  .min(1)
  .max(256)
  .refine((v) => !/[\u0000-\u001f\u007f-\u009f]/.test(v), 'Control characters are not allowed');

export const credentialAssignmentSchema = z.object({
  assignment_id: uuidSchema,
  student_id: uuidSchema,
  center_id: uuidSchema,
  valid_from: instantSchema,
  valid_to: instantSchema.nullable(),
  reason: z.enum(CREDENTIAL_ASSIGNMENT_REASONS_ALL).nullable(),
});
export type CredentialAssignment = z.infer<typeof credentialAssignmentSchema>;

export const credentialSchema = z.object({
  credential_id: uuidSchema,
  student_id: uuidSchema,
  kind: z.enum(CREDENTIAL_KINDS),
  status: z.enum(CREDENTIAL_STATES),
  status_reason: z.string().nullable(),
  status_changed_at: instantSchema,
  /** Last 3 characters only, e.g. '•••001'. */
  value_masked: z.string(),
  /** Full value: only right after generation, or when revealed by a permitted user. */
  value: z.string().optional(),
  /** Center of the current (or last) assignment: the roster this code belongs to. */
  center_id: uuidSchema,
  assignments: z.array(credentialAssignmentSchema),
  created_at: instantSchema,
  updated_at: instantSchema,
  version: z.number().int(),
});
export type Credential = z.infer<typeof credentialSchema>;

export const credentialsListQuerySchema = z.strictObject({
  /** Ask for full values (requires credentials.reveal; audited). */
  reveal: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

export const linkCredentialBodySchema = z
  .strictObject({
    kind: z.enum(CREDENTIAL_KINDS).default('worksheet_code'),
    /** Scanned or typed value (validated against the center's scan pattern, FR-003/FR-064). */
    value: rawValueSchema.optional(),
    input: z.enum(CREDENTIAL_INPUT_MODES).default('scanned'),
    /** Generate an opaque random card value instead (FR-068). */
    generate: z.boolean().default(false),
    /** false keeps the code Registered (e.g. a card printed but not yet handed over). */
    activate: z.boolean().default(true),
  })
  .refine((b) => (b.value !== undefined) !== b.generate, {
    message: 'Give either a value or generate: true',
    path: ['value'],
  });
export type LinkCredentialBody = z.infer<typeof linkCredentialBodySchema>;

export const revokeCredentialBodySchema = z.strictObject({
  version: versionSchema.optional(),
  reason: z.enum(CREDENTIAL_REVOKE_REASONS),
  note: boundedText(1, 160).optional(),
});
export type RevokeCredentialBody = z.infer<typeof revokeCredentialBodySchema>;

export const changeCredentialStateBodySchema = z.strictObject({
  version: versionSchema.optional(),
  state: z.enum(CREDENTIAL_STATE_TARGETS),
  reason: boundedText(1, 200),
});
export type ChangeCredentialStateBody = z.infer<typeof changeCredentialStateBodySchema>;

export const replaceCredentialBodySchema = z
  .strictObject({
    version: versionSchema.optional(),
    reason: z.enum(CREDENTIAL_REPLACE_REASONS),
    kind: z.enum(CREDENTIAL_KINDS).optional(),
    value: rawValueSchema.optional(),
    input: z.enum(CREDENTIAL_INPUT_MODES).default('scanned'),
    generate: z.boolean().default(false),
  })
  .refine((b) => (b.value !== undefined) !== b.generate, {
    message: 'Give either a value or generate: true',
    path: ['value'],
  });
export type ReplaceCredentialBody = z.infer<typeof replaceCredentialBodySchema>;

export const replaceCredentialResponseSchema = z.object({
  revoked: credentialSchema,
  issued: credentialSchema,
});

export const credentialIdParamsSchema = z.strictObject({ id: uuidSchema });

/** Investigate a code (UX-023 'investigate unknown code'); POST so the value never sits in a URL. */
export const credentialLookupBodySchema = z.strictObject({
  center_id: uuidSchema,
  value: rawValueSchema,
  input: z.enum(CREDENTIAL_INPUT_MODES).default('scanned'),
});
export type CredentialLookupBody = z.infer<typeof credentialLookupBodySchema>;

export const credentialLookupResponseSchema = z.object({
  /** 'invalid' = fails the center's scan pattern (FR-003); 'unknown' = no such code. */
  result: z.enum(['invalid', 'unknown', 'found']),
  invalid_reason: z.string().nullable(),
  credential: z
    .object({
      credential_id: uuidSchema,
      kind: z.enum(CREDENTIAL_KINDS),
      status: z.enum(CREDENTIAL_STATES),
      value_masked: z.string(),
    })
    .nullable(),
  /** The owner, only when the caller may see that student (FR-066: authorized staff only). */
  student: z
    .object({
      student_id: uuidSchema,
      display_name: z.string(),
      short_display_name: z.string(),
      status: z.enum(STUDENT_API_STATUSES),
      home_center_id: uuidSchema.nullable(),
    })
    .nullable(),
  /** True when the code belongs to a student outside the caller's scope (no details given). */
  owner_outside_scope: z.boolean(),
});
export type CredentialLookupResponse = z.infer<typeof credentialLookupResponseSchema>;
