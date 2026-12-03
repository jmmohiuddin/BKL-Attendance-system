import { z } from 'zod';
import { LOCALES, MFA_SESSION_STATES, ROLES, STAFF_USER_STATUSES } from './enums.ts';
import { PERMISSION_KEYS } from './permissions.ts';
import { boundedText, instantSchema, timeZoneSchema, uuidSchema, versionSchema } from './common.ts';

/** Staff authentication and access contracts (INTEGRATION_CONTRACTS §3, FR-071..FR-077). */

export const PASSWORD_MAX_LENGTH = 128;
/** FR-076 / NIST SP 800-63B-4: 15+ characters when password-only, 8+ when the account uses MFA. */
export const PASSWORD_MIN_LENGTH_WITHOUT_MFA = 15;
export const PASSWORD_MIN_LENGTH_WITH_MFA = 8;

export const loginSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3)
  .max(64)
  .regex(/^[a-z0-9][a-z0-9._@-]*$/, 'Use letters, digits, dot, underscore, hyphen or @');

/** Passwords are never trimmed or transformed (paste and password managers allowed). */
export const passwordSchema = z.string().min(1).max(PASSWORD_MAX_LENGTH);

export const signInBodySchema = z.strictObject({
  login: z.string().min(1).max(64),
  password: passwordSchema,
});
export type SignInBody = z.infer<typeof signInBodySchema>;

export const meRoleSchema = z.object({
  role: z.enum(ROLES),
  center_id: uuidSchema.nullable(),
});

export const meCenterSchema = z.object({
  center_id: uuidSchema,
  center_code: z.string(),
  name: z.string(),
  time_zone: timeZoneSchema,
});

export const breakGlassSummarySchema = z.object({
  grant_id: uuidSchema,
  center_id: uuidSchema.nullable(),
  expires_at: instantSchema,
});

export const meSchema = z.object({
  user_id: uuidSchema,
  login: z.string(),
  display_name: z.string(),
  locale: z.enum(LOCALES),
  roles: z.array(meRoleSchema),
  centers: z.array(meCenterSchema),
  /** True when the user's scope covers every center (HQ-wide role). */
  all_centers: z.boolean(),
  permissions: z.array(z.enum(PERMISSION_KEYS as [string, ...string[]])),
  mfa_enrolled: z.boolean(),
  mfa_required: z.boolean(),
  /** 'pending_*' sessions may only complete MFA, change the password or sign out. */
  mfa_state: z.enum(MFA_SESSION_STATES),
  /** Set after an administrator created the account or reset the password (FR-076). */
  must_change_password: z.boolean(),
  csrf_token: z.string(),
  session_expires_at: instantSchema,
  idle_timeout_s: z.number().int(),
  break_glass: breakGlassSummarySchema.nullable(),
});
export type Me = z.infer<typeof meSchema>;

export const signInResponseSchema = z.object({
  status: z.enum(['ok', 'mfa_required', 'mfa_enrolment_required']),
  /** CSRF token of the new session (needed for the MFA and password requests that follow). */
  csrf_token: z.string(),
  user: meSchema.optional(),
});
export type SignInResponse = z.infer<typeof signInResponseSchema>;

export const mfaCodeSchema = z
  .string()
  .trim()
  .regex(/^\d{6}$/, 'Enter the 6-digit code');

export const mfaVerifyBodySchema = z.strictObject({ code: mfaCodeSchema });
export type MfaVerifyBody = z.infer<typeof mfaVerifyBodySchema>;

export const mfaVerifyResponseSchema = z.object({ status: z.literal('ok'), user: meSchema });

export const mfaEnrolBodySchema = z.strictObject({});
export const mfaEnrolResponseSchema = z.object({
  otpauth_url: z.string(),
  qr_svg: z.string(),
  secret: z.string(),
});
export type MfaEnrolResponse = z.infer<typeof mfaEnrolResponseSchema>;

export const mfaEnrolConfirmBodySchema = z.strictObject({ code: mfaCodeSchema });

/**
 * PATCH /users/me: the signed-in user's own preferences (FR-106 language "remembered per user").
 * Any signed-in user may change these for themselves; no permission is required.
 */
export const updateOwnProfileBodySchema = z.strictObject({
  locale: z.enum(LOCALES),
});
export type UpdateOwnProfileBody = z.infer<typeof updateOwnProfileBodySchema>;

export const passwordChangeBodySchema = z.strictObject({
  current_password: passwordSchema,
  new_password: passwordSchema,
});
export type PasswordChangeBody = z.infer<typeof passwordChangeBodySchema>;

// ---------------------------------------------------------------------------------------------
// Users and role assignments (GET/POST /users, PATCH /users/{id}, POST /users/{id}/roles)
// ---------------------------------------------------------------------------------------------

export const roleAssignmentSchema = z.object({
  role_assignment_id: uuidSchema,
  user_id: uuidSchema,
  role: z.enum(ROLES),
  center_id: uuidSchema.nullable(),
  valid_from: instantSchema,
  valid_to: instantSchema.nullable(),
  granted_by: uuidSchema.nullable(),
  active: z.boolean(),
});
export type RoleAssignment = z.infer<typeof roleAssignmentSchema>;

export const staffUserSchema = z.object({
  user_id: uuidSchema,
  login: z.string(),
  display_name: z.string(),
  locale: z.enum(LOCALES),
  status: z.enum(STAFF_USER_STATUSES),
  mfa_enrolled: z.boolean(),
  mfa_required: z.boolean(),
  must_change_password: z.boolean(),
  last_sign_in_at: instantSchema.nullable(),
  locked_until: instantSchema.nullable(),
  created_at: instantSchema,
  updated_at: instantSchema,
  version: z.number().int(),
  roles: z.array(roleAssignmentSchema),
});
export type StaffUser = z.infer<typeof staffUserSchema>;

export const usersListQuerySchema = z.strictObject({
  limit: z.coerce.number().int().min(1).max(200).default(50),
  cursor: z.string().min(1).max(512).optional(),
  status: z.enum(STAFF_USER_STATUSES).optional(),
  center_id: uuidSchema.optional(),
  role: z.enum(ROLES).optional(),
  q: z.string().trim().min(1).max(64).optional(),
});

export const roleGrantSchema = z.strictObject({
  role: z.enum(ROLES),
  center_id: uuidSchema.nullable().default(null),
  valid_from: instantSchema.optional(),
  valid_to: instantSchema.nullable().optional(),
});
export type RoleGrant = z.infer<typeof roleGrantSchema>;

export const createUserBodySchema = z.strictObject({
  login: loginSchema,
  display_name: boundedText(1, 120),
  locale: z.enum(LOCALES).default('bn'),
  /** Initial password chosen by the administrator; the user must change it at first sign-in. */
  initial_password: passwordSchema,
  roles: z.array(roleGrantSchema).max(20).default([]),
});
export type CreateUserBody = z.infer<typeof createUserBodySchema>;

export const updateUserBodySchema = z.strictObject({
  version: versionSchema.optional(),
  display_name: boundedText(1, 120).optional(),
  locale: z.enum(LOCALES).optional(),
  status: z.enum(STAFF_USER_STATUSES).optional(),
  /** Administrator password reset; forces a change at next sign-in and ends sessions. */
  reset_password: passwordSchema.optional(),
  /** Clears MFA enrolment (lost device); user re-enrols at next sign-in. */
  reset_mfa: z.literal(true).optional(),
  /** Clears a temporary lockout. */
  unlock: z.literal(true).optional(),
  reason: boundedText(3, 200).optional(),
});
export type UpdateUserBody = z.infer<typeof updateUserBodySchema>;

export const addRolesBodySchema = z.strictObject({
  roles: z.array(roleGrantSchema).min(1).max(20),
  reason: boundedText(3, 200).optional(),
});

export const endRoleBodySchema = z.strictObject({
  reason: boundedText(3, 200).optional(),
});

export const roleAssignmentParamsSchema = z.strictObject({
  id: uuidSchema,
  assignmentId: uuidSchema,
});

// ---------------------------------------------------------------------------------------------
// Break-glass (FR-077)
// ---------------------------------------------------------------------------------------------

export const breakGlassCreateBodySchema = z.strictObject({
  reason: boundedText(10, 500),
  ticket_ref: boundedText(1, 64).optional(),
  /** null = all centers; prefer a single center. */
  center_id: uuidSchema.nullable().default(null),
  duration_min: z.number().int().min(5).max(240).default(60),
});
export type BreakGlassCreateBody = z.infer<typeof breakGlassCreateBodySchema>;

export const breakGlassGrantSchema = z.object({
  grant_id: uuidSchema,
  user_id: uuidSchema,
  user_login: z.string(),
  center_id: uuidSchema.nullable(),
  reason: z.string(),
  ticket_ref: z.string().nullable(),
  granted_at: instantSchema,
  expires_at: instantSchema,
  ended_at: instantSchema.nullable(),
  ended_by: uuidSchema.nullable(),
  active: z.boolean(),
});
export type BreakGlassGrant = z.infer<typeof breakGlassGrantSchema>;

export const breakGlassListQuerySchema = z.strictObject({
  limit: z.coerce.number().int().min(1).max(200).default(50),
  cursor: z.string().min(1).max(512).optional(),
  active: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});
