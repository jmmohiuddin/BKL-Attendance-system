import { SETTINGS, type Locale, type Me, type MfaSessionState } from '@bkl/contracts';
import type { AppConfig } from '../../config.ts';
import {
  csrfTokenFor,
  loadActiveBreakGlass,
  loadActiveRoles,
  userRequiresMfa,
} from '../../core/auth/session.ts';
import type { UserPrincipal } from '../../core/auth/types.ts';
import type { Tx } from '../../core/db/tx.ts';
import { computeAccess, permissionList } from '../../core/rbac/authorize.ts';

/** Me payload (INTEGRATION_CONTRACTS §3): identity, roles, centers in scope, permissions, session. */

interface CenterRow {
  center_id: string;
  center_code: string;
  name: string;
  time_zone: string;
}

async function centersFor(tx: Tx, all: boolean, ids: readonly string[]): Promise<CenterRow[]> {
  // System-scope query restricted explicitly to the principal's centers (the caller may not have a
  // scoped transaction yet, e.g. right after sign-in).
  const { rows } = await tx.query<CenterRow>(
    `SELECT center_id, center_code, name, time_zone FROM center
      WHERE status = 'active' AND ($1::boolean OR center_id = ANY($2::uuid[]))
      ORDER BY center_code`,
    [all, ids],
  );
  return rows;
}

/**
 * FR-106 language of the staff interface: the user's own choice when one is saved (locale_saved);
 * otherwise the `staff_default_locale` setting of the user's center when exactly one center is in
 * scope (center-scoped roles of one center), else the global value of that setting. Resolution
 * mirrors the settings service: latest effective center row (value not null) -> latest effective
 * global row -> contract default. A malformed stored value is ignored (never trusted).
 */
export async function effectiveLocale(
  tx: Tx,
  userId: string,
  storedLocale: Locale,
  access: { allCenters: boolean; centerIds: readonly string[] },
): Promise<Locale> {
  const singleCenter =
    !access.allCenters && access.centerIds.length === 1 ? access.centerIds[0]! : null;
  const { rows } = await tx.query<{
    locale_saved: boolean;
    center_value: unknown;
    global_value: unknown;
  }>(
    `SELECT u.locale_saved,
            (SELECT c.value FROM configuration c
              WHERE c.center_id = $2 AND c.key = 'staff_default_locale' AND c.effective_from <= now()
              ORDER BY c.effective_from DESC, c.seq DESC LIMIT 1) AS center_value,
            (SELECT c.value FROM configuration c
              WHERE c.center_id IS NULL AND c.key = 'staff_default_locale' AND c.effective_from <= now()
              ORDER BY c.effective_from DESC, c.seq DESC LIMIT 1) AS global_value
       FROM staff_user u WHERE u.user_id = $1`,
    [userId, singleCenter],
  );
  const row = rows[0];
  if (!row || row.locale_saved) return storedLocale;
  const schema = SETTINGS.staff_default_locale.schema;
  for (const candidate of [row.center_value, row.global_value]) {
    if (candidate === null || candidate === undefined) continue;
    const parsed = schema.safeParse(candidate);
    if (parsed.success) return parsed.data;
  }
  return SETTINGS.staff_default_locale.default;
}

export function meFromPrincipalRows(
  config: AppConfig,
  p: Pick<
    UserPrincipal,
    | 'userId'
    | 'login'
    | 'displayName'
    | 'locale'
    | 'roles'
    | 'breakGlass'
    | 'access'
    | 'mfaEnrolled'
    | 'mfaRequired'
    | 'mfaState'
    | 'mustChangePassword'
    | 'sessionId'
    | 'sessionExpiresAt'
    | 'idleTimeoutSeconds'
  >,
  centers: CenterRow[],
): Me {
  return {
    user_id: p.userId,
    login: p.login,
    display_name: p.displayName,
    locale: p.locale,
    roles: p.roles.map((r) => ({ role: r.role, center_id: r.centerId })),
    centers: centers.map((c) => ({
      center_id: c.center_id,
      center_code: c.center_code,
      name: c.name,
      time_zone: c.time_zone,
    })),
    all_centers: p.access.allCenters,
    permissions: permissionList(p.access),
    mfa_enrolled: p.mfaEnrolled,
    mfa_required: p.mfaRequired,
    mfa_state: p.mfaState,
    must_change_password: p.mustChangePassword,
    csrf_token: csrfTokenFor(config.secrets.sessionSecret, p.sessionId),
    session_expires_at: p.sessionExpiresAt.toISOString(),
    idle_timeout_s: p.idleTimeoutSeconds,
    break_glass: p.breakGlass
      ? {
          grant_id: p.breakGlass.grantId,
          center_id: p.breakGlass.centerId,
          expires_at: p.breakGlass.expiresAt.toISOString(),
        }
      : null,
  };
}

/** Me for the current principal (GET /auth/me). */
export async function buildMe(tx: Tx, config: AppConfig, principal: UserPrincipal): Promise<Me> {
  const centers = await centersFor(tx, principal.access.allCenters, principal.access.centerIds);
  const locale = await effectiveLocale(tx, principal.userId, principal.locale, principal.access);
  return meFromPrincipalRows(config, { ...principal, locale }, centers);
}

/** Me for a session that was just created or upgraded (sign-in, MFA, password change). */
export async function buildMeForSession(
  tx: Tx,
  config: AppConfig,
  session: {
    sessionId: string;
    mfaState: MfaSessionState;
    absoluteExpiresAt: Date;
    idleTimeoutSeconds: number;
  },
  userId: string,
): Promise<Me> {
  const { rows } = await tx.query<{
    login: string;
    display_name: string;
    locale: 'bn' | 'en';
    mfa_enrolled: boolean;
    must_change_password: boolean;
  }>(
    `SELECT login, display_name, locale, (mfa_enrolled_at IS NOT NULL) AS mfa_enrolled, must_change_password
       FROM staff_user WHERE user_id = $1`,
    [userId],
  );
  const u = rows[0];
  if (!u) throw new Error('user not found while building Me');
  const roles = await loadActiveRoles(tx, userId);
  const breakGlass = roles.some((r) => r.role === 'technical_admin')
    ? await loadActiveBreakGlass(tx, userId)
    : null;
  const access = computeAccess(roles, breakGlass);
  const centers = await centersFor(tx, access.allCenters, access.centerIds);
  return meFromPrincipalRows(
    config,
    {
      userId,
      login: u.login,
      displayName: u.display_name,
      locale: await effectiveLocale(tx, userId, u.locale, access),
      roles,
      breakGlass,
      access,
      mfaEnrolled: u.mfa_enrolled,
      mfaRequired: userRequiresMfa(roles),
      mfaState: session.mfaState,
      mustChangePassword: u.must_change_password,
      sessionId: session.sessionId,
      sessionExpiresAt: session.absoluteExpiresAt,
      idleTimeoutSeconds: session.idleTimeoutSeconds,
    },
    centers,
  );
}
