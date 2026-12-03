import { z } from 'zod';
import { ROLES, STAFF_USER_STATUSES } from './enums.ts';
import { instantSchema, uuidSchema } from './common.ts';

/**
 * Staff account audit (NFR-046, TC-NFR-014; FR-071 named accounts, FR-073 MFA): the periodic review
 * HQ runs to confirm that every HQ, administrator and support account is an individual, named
 * account with MFA. GET /api/v1/users/account-audit, permission `users.read` for all centers.
 *
 * Privileged roles are the HQ-wide and support roles (hq_viewer, hq_admin, technical_admin, auditor);
 * `scope=all` widens the review to every account. No password hashes, MFA secrets or session data
 * are ever part of the report.
 */

/** Roles NFR-046 covers: HQ, administrator and support (technical) accounts, plus the auditor. */
export const ACCOUNT_AUDIT_PRIVILEGED_ROLES = [
  'hq_viewer',
  'hq_admin',
  'technical_admin',
  'auditor',
] as const;

/** Findings an account can raise in the review (empty list = compliant). */
export const ACCOUNT_AUDIT_FINDINGS = [
  /** A role of the account requires MFA (FR-073) and none is enrolled. */
  'mfa_missing',
  /** The account holds a privileged role but has no MFA, even where the role does not demand it. */
  'privileged_without_mfa',
  /** Active account that has never signed in (unused accounts should be deactivated). */
  'never_signed_in',
  /** Active account whose last sign-in is older than `dormant_days`. */
  'dormant',
  /** The initial or reset password has not been changed yet. */
  'password_change_pending',
  /** The login looks like a shared or generic account (FR-071: individual accounts only). */
  'generic_login',
] as const;
export type AccountAuditFinding = (typeof ACCOUNT_AUDIT_FINDINGS)[number];

/** Logins that look shared or generic (FR-071): checked as whole words of the login. */
export const GENERIC_LOGIN_WORDS = [
  'admin',
  'administrator',
  'root',
  'test',
  'demo',
  'guest',
  'user',
  'staff',
  'support',
  'shared',
  'office',
  'center',
  'centre',
  'hq',
  'it',
  'helpdesk',
  'teacher',
  'reception',
  'default',
  'temp',
] as const;

const queryFlag = z
  .enum(['true', 'false'])
  .transform((v) => v === 'true')
  .optional();

export const accountAuditQuerySchema = z.strictObject({
  /** 'privileged' (default): accounts holding an HQ/admin/support role; 'all': every account. */
  scope: z.enum(['privileged', 'all']).default('privileged'),
  /** Include deactivated accounts (they cannot sign in; default false). */
  include_deactivated: queryFlag,
  /** Days without a sign-in after which an active account is reported as dormant. */
  dormant_days: z.coerce.number().int().min(7).max(730).default(90),
});
export type AccountAuditQuery = z.infer<typeof accountAuditQuerySchema>;

export const accountAuditItemSchema = z.object({
  user_id: uuidSchema,
  login: z.string(),
  display_name: z.string(),
  status: z.enum(STAFF_USER_STATUSES),
  /** Current role assignments (center_id null = all centers). */
  roles: z.array(z.object({ role: z.enum(ROLES), center_id: uuidSchema.nullable() })),
  privileged: z.boolean(),
  mfa_required: z.boolean(),
  mfa_enrolled: z.boolean(),
  mfa_enrolled_at: instantSchema.nullable(),
  last_sign_in_at: instantSchema.nullable(),
  password_changed_at: instantSchema,
  must_change_password: z.boolean(),
  created_at: instantSchema,
  findings: z.array(z.enum(ACCOUNT_AUDIT_FINDINGS)),
});
export type AccountAuditItem = z.infer<typeof accountAuditItemSchema>;

export const accountAuditResponseSchema = z.object({
  generated_at: instantSchema,
  scope: z.enum(['privileged', 'all']),
  dormant_days: z.number().int(),
  summary: z.object({
    accounts: z.number().int().min(0),
    /** Accounts that must use MFA (FR-073). */
    mfa_required: z.number().int().min(0),
    /** Accounts with MFA enrolled. */
    mfa_enrolled: z.number().int().min(0),
    /** NFR-046 target: 100% of privileged accounts named and with MFA. */
    compliant: z.number().int().min(0),
    with_findings: z.number().int().min(0),
  }),
  items: z.array(accountAuditItemSchema),
});
export type AccountAuditResponse = z.infer<typeof accountAuditResponseSchema>;
