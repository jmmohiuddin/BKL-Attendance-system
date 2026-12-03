import type { Locale, MfaSessionState, Permission, Role } from '@bkl/contracts';

/** An active role assignment of a staff user (valid_from <= now < valid_to). */
export interface ActiveRole {
  roleAssignmentId: string;
  role: Role;
  /** null = all centers (HQ-wide). */
  centerId: string | null;
}

export interface ActiveBreakGlass {
  grantId: string;
  centerId: string | null;
  expiresAt: Date;
}

/**
 * Effective access of a principal, derived on the server from role_assignment rows (and an active
 * break-glass grant) - never from the request (FR-072, DOC-017 §8).
 */
export interface AccessScope {
  /** Permission -> 'all' or the set of center ids where it is held. Missing = not held. */
  permissions: ReadonlyMap<Permission, 'all' | ReadonlySet<string>>;
  /** Union of centers visible to the principal (for RLS / center switcher). */
  allCenters: boolean;
  centerIds: readonly string[];
}

export interface UserPrincipal {
  kind: 'user';
  userId: string;
  login: string;
  displayName: string;
  locale: Locale;
  sessionId: string;
  mfaState: MfaSessionState;
  mfaEnrolled: boolean;
  /** True when a role or permission of this user makes MFA mandatory (FR-073). */
  mfaRequired: boolean;
  mustChangePassword: boolean;
  roles: readonly ActiveRole[];
  breakGlass: ActiveBreakGlass | null;
  access: AccessScope;
  sessionExpiresAt: Date;
  idleTimeoutSeconds: number;
  ip: string;
}

export interface DevicePrincipal {
  kind: 'device';
  deviceId: string;
  centerId: string;
  label: string;
  mode: 'keyboard_wedge' | 'web_serial';
  ip: string;
}

export type Principal = UserPrincipal | DevicePrincipal;

/**
 * Route authentication mode (route `config.auth`):
 *  - 'public'       : no principal required (health, sign-in)
 *  - 'user'         : signed-in staff with completed MFA and no pending password change (default for /api/v1)
 *  - 'user_pending' : any signed-in staff session (MFA verification/enrolment, password change, me, sign-out)
 *  - 'device'       : enrolled station bearer credential only (API-006)
 *  - 'user_or_device'
 */
export type AuthMode = 'public' | 'user' | 'user_pending' | 'device' | 'user_or_device';

declare module 'fastify' {
  interface FastifyRequest {
    principal: Principal | null;
  }
  interface FastifyContextConfig {
    auth?: AuthMode;
  }
}
