import type { FastifyReply, FastifyRequest } from 'fastify';
import {
  roleRequiresMfa,
  type Locale,
  type MfaSessionState,
  type Role,
  type SessionEndReason,
} from '@bkl/contracts';
import type { AppConfig } from '../../config.ts';
import type { Db } from '../db/pool.ts';
import { SYSTEM_SCOPE, withTransaction, type Tx } from '../db/tx.ts';
import { constantTimeEqual, hmacSha256, randomToken, sha256 } from '../crypto/index.ts';
import { writeAudit } from '../audit/writer.ts';
import { computeAccess } from '../rbac/authorize.ts';
import { unauthenticated } from '../errors/problem.ts';
import type { SettingsService } from '../settings/service.ts';
import type { AccessScope, ActiveBreakGlass, ActiveRole, UserPrincipal } from './types.ts';

/**
 * Server-side staff sessions (IMP-006, API-007, FR-074, FR-075, SEC-007, SEC-013).
 * Cookie `bkl_sid`: random 256-bit token, HttpOnly, SameSite=Strict, Secure (https), Path=/.
 * Only SHA-256(token) is stored. Idle timeout (default 15 min) and absolute limit (default 12 h) are
 * enforced on every request; deactivated users are rejected on their next request (well within
 * the 1-minute requirement) and their sessions are ended at deactivation time.
 */

export const SESSION_COOKIE = 'bkl_sid';
/** Writes of last_seen_at are throttled to this interval (idle precision). */
const TOUCH_INTERVAL_MS = 10_000;

export function csrfTokenFor(sessionSecret: Buffer, sessionId: string): string {
  return hmacSha256(sessionSecret, `bkl:csrf:v1:${sessionId}`).toString('base64url');
}

export function verifyCsrfToken(
  sessionSecret: Buffer,
  sessionId: string,
  presented: string | undefined,
): boolean {
  if (!presented) return false;
  return constantTimeEqual(csrfTokenFor(sessionSecret, sessionId), presented);
}

export function setSessionCookie(
  reply: FastifyReply,
  config: AppConfig,
  token: string,
  expiresAt: Date,
): void {
  void reply.setCookie(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: config.secureCookies,
    sameSite: 'strict',
    path: '/',
    expires: expiresAt,
  });
}

export function clearSessionCookie(reply: FastifyReply, config: AppConfig): void {
  void reply.clearCookie(SESSION_COOKIE, {
    httpOnly: true,
    secure: config.secureCookies,
    sameSite: 'strict',
    path: '/',
  });
}

export interface NewSession {
  sessionId: string;
  token: string;
  absoluteExpiresAt: Date;
}

export async function createSession(
  tx: Tx,
  opts: {
    userId: string;
    mfaState: MfaSessionState;
    absoluteHours: number;
    ip: string;
    userAgent: string | undefined;
  },
): Promise<NewSession> {
  const token = randomToken(32);
  const { rows } = await tx.query<{ session_id: string; absolute_expires_at: Date }>(
    `INSERT INTO staff_session (token_hash, user_id, mfa_state, mfa_verified_at, absolute_expires_at, ip, user_agent)
     VALUES ($1, $2, $3, CASE WHEN $3 = 'verified' THEN now() END, now() + make_interval(hours => $4), $5, $6)
     RETURNING session_id, absolute_expires_at`,
    [
      sha256(token),
      opts.userId,
      opts.mfaState,
      opts.absoluteHours,
      opts.ip.slice(0, 64),
      opts.userAgent?.slice(0, 200) ?? null,
    ],
  );
  const r = rows[0]!;
  return { sessionId: r.session_id, token, absoluteExpiresAt: r.absolute_expires_at };
}

/** Issue a new token for an existing session (after MFA or password change: prevents fixation). */
export async function rotateSessionToken(tx: Tx, sessionId: string): Promise<string> {
  const token = randomToken(32);
  await tx.query(
    'UPDATE staff_session SET token_hash = $2, last_seen_at = now() WHERE session_id = $1',
    [sessionId, sha256(token)],
  );
  return token;
}

export async function endSession(
  tx: Tx,
  sessionId: string,
  reason: SessionEndReason,
): Promise<void> {
  await tx.query(
    `UPDATE staff_session SET ended_at = now(), end_reason = $2 WHERE session_id = $1 AND ended_at IS NULL`,
    [sessionId, reason],
  );
}

/** End every active session of a user (deactivation, password reset, MFA reset, role change). */
export async function endUserSessions(
  tx: Tx,
  userId: string,
  reason: SessionEndReason,
  exceptSessionId?: string,
): Promise<number> {
  const r = await tx.query(
    `UPDATE staff_session SET ended_at = now(), end_reason = $2
      WHERE user_id = $1 AND ended_at IS NULL AND ($3::uuid IS NULL OR session_id <> $3::uuid)`,
    [userId, reason, exceptSessionId ?? null],
  );
  return r.rowCount ?? 0;
}

interface SessionRow {
  session_id: string;
  user_id: string;
  mfa_state: MfaSessionState;
  created_at: Date;
  last_seen_at: Date;
  absolute_expires_at: Date;
  ended_at: Date | null;
  end_reason: SessionEndReason | null;
  login: string;
  display_name: string;
  locale: Locale;
  status: 'active' | 'deactivated';
  mfa_enrolled: boolean;
  must_change_password: boolean;
  now: Date;
}

export async function loadActiveRoles(
  tx: Pick<Tx, 'query'>,
  userId: string,
): Promise<ActiveRole[]> {
  const { rows } = await tx.query<{
    role_assignment_id: string;
    role: Role;
    center_id: string | null;
  }>(
    `SELECT ra.role_assignment_id, ra.role, ra.center_id
       FROM role_assignment ra
       LEFT JOIN center c ON c.center_id = ra.center_id
      WHERE ra.user_id = $1
        AND ra.valid_from <= now() AND (ra.valid_to IS NULL OR ra.valid_to > now())
        AND (ra.center_id IS NULL OR c.status = 'active')
      ORDER BY ra.role, ra.center_id NULLS FIRST`,
    [userId],
  );
  return rows.map((r) => ({
    roleAssignmentId: r.role_assignment_id,
    role: r.role,
    centerId: r.center_id,
  }));
}

export async function loadActiveBreakGlass(
  tx: Pick<Tx, 'query'>,
  userId: string,
): Promise<ActiveBreakGlass | null> {
  const { rows } = await tx.query<{ grant_id: string; center_id: string | null; expires_at: Date }>(
    `SELECT grant_id, center_id, expires_at FROM break_glass_grant
      WHERE user_id = $1 AND ended_at IS NULL AND granted_at <= now() AND expires_at > now()
      ORDER BY expires_at DESC LIMIT 1`,
    [userId],
  );
  const r = rows[0];
  return r ? { grantId: r.grant_id, centerId: r.center_id, expiresAt: r.expires_at } : null;
}

export function userRequiresMfa(roles: readonly ActiveRole[]): boolean {
  return roles.some((r) => roleRequiresMfa(r.role));
}

export interface SessionValidationDeps {
  db: Db;
  config: AppConfig;
  settings: SettingsService;
}

/**
 * Validate the session cookie and build the user principal. Throws 401 (code session_ended,
 * idle_timeout, absolute_timeout, user_deactivated) when the session is not usable; ended sessions
 * are recorded in the audit log.
 */
export async function authenticateSession(
  request: FastifyRequest,
  token: string,
  deps: SessionValidationDeps,
): Promise<UserPrincipal> {
  const global = await deps.settings.global();
  const idleMin = global.values.session_idle_timeout_min;
  const tokenHash = sha256(token);

  const outcome = await withTransaction(
    deps.db,
    SYSTEM_SCOPE,
    async (tx): Promise<{ ok: true; principal: UserPrincipal } | { ok: false; code: string }> => {
      const { rows } = await tx.query<SessionRow>(
        `SELECT s.session_id, s.user_id, s.mfa_state, s.created_at, s.last_seen_at, s.absolute_expires_at,
              s.ended_at, s.end_reason, u.login, u.display_name, u.locale, u.status,
              (u.mfa_enrolled_at IS NOT NULL) AS mfa_enrolled, u.must_change_password, now() AS now
         FROM staff_session s
         JOIN staff_user u ON u.user_id = s.user_id
        WHERE s.token_hash = $1
        FOR UPDATE OF s`,
        [tokenHash],
      );
      const s = rows[0];
      if (!s) return { ok: false, code: 'session_unknown' };
      if (s.ended_at) {
        return {
          ok: false,
          code:
            s.end_reason === 'idle_timeout' || s.end_reason === 'absolute_timeout'
              ? s.end_reason
              : 'session_ended',
        };
      }

      let endReason: SessionEndReason | null = null;
      if (s.status !== 'active') endReason = 'user_deactivated';
      else if (s.now >= s.absolute_expires_at) endReason = 'absolute_timeout';
      else if (s.now.getTime() - s.last_seen_at.getTime() >= idleMin * 60_000)
        endReason = 'idle_timeout';
      if (endReason) {
        await endSession(tx, s.session_id, endReason);
        await writeAudit(tx, {
          actorType: 'system',
          actorId: null,
          action: 'auth.session_ended',
          objectType: 'staff_session',
          objectId: s.session_id,
          after: { user_id: s.user_id, reason: endReason },
          ipOrDevice: request.ip,
          requestId: String(request.id),
        });
        // Returned (not thrown) so that the session end and its audit entry are committed.
        return { ok: false, code: endReason };
      }

      if (s.now.getTime() - s.last_seen_at.getTime() >= TOUCH_INTERVAL_MS) {
        await tx.query('UPDATE staff_session SET last_seen_at = now() WHERE session_id = $1', [
          s.session_id,
        ]);
      }
      const roles = await loadActiveRoles(tx, s.user_id);
      const breakGlass = roles.some((r) => r.role === 'technical_admin')
        ? await loadActiveBreakGlass(tx, s.user_id)
        : null;
      const access = computeAccess(roles, breakGlass);
      const principal: UserPrincipal = {
        kind: 'user',
        userId: s.user_id,
        login: s.login,
        displayName: s.display_name,
        locale: s.locale,
        sessionId: s.session_id,
        mfaState: s.mfa_state,
        mfaEnrolled: s.mfa_enrolled,
        mfaRequired: userRequiresMfa(roles),
        mustChangePassword: s.must_change_password,
        roles,
        breakGlass,
        access,
        sessionExpiresAt: s.absolute_expires_at,
        idleTimeoutSeconds: idleMin * 60,
        ip: request.ip,
      };
      return { ok: true, principal };
    },
  );
  if (!outcome.ok) throw unauthenticated(outcome.code);
  return outcome.principal;
}

/**
 * Read-only re-check of the session behind a long-lived connection (SSE live stream, SEC-008 /
 * FR-074 / FR-075, DOC-040 AC-S5 and AC-S8). Unlike authenticateSession it neither touches
 * last_seen_at (an open stream must not keep an unattended session alive) nor ends the session (the
 * next REST request does that and audits it). Returns false when the session has ended, has passed
 * its idle or absolute limit, the user is deactivated, or `stillAllowed` no longer holds for the
 * principal's current roles and break-glass grant.
 */
export async function sessionStillAuthorised(
  db: Db,
  principal: Pick<UserPrincipal, 'sessionId' | 'userId' | 'idleTimeoutSeconds'>,
  stillAllowed: (access: AccessScope) => boolean,
): Promise<boolean> {
  return withTransaction(
    db,
    SYSTEM_SCOPE,
    async (tx) => {
      const { rows } = await tx.query<{ ok: boolean }>(
        `SELECT (s.ended_at IS NULL AND u.status = 'active' AND now() < s.absolute_expires_at
                 AND now() - s.last_seen_at < make_interval(secs => $2)) AS ok
           FROM staff_session s JOIN staff_user u ON u.user_id = s.user_id
          WHERE s.session_id = $1 AND s.user_id = $3`,
        [principal.sessionId, principal.idleTimeoutSeconds, principal.userId],
      );
      if (!rows[0]?.ok) return false;
      const roles = await loadActiveRoles(tx, principal.userId);
      const breakGlass = roles.some((r) => r.role === 'technical_admin')
        ? await loadActiveBreakGlass(tx, principal.userId)
        : null;
      return stillAllowed(computeAccess(roles, breakGlass));
    },
    { readOnly: true },
  );
}
