import type { FastifyReply, FastifyRequest } from 'fastify';
import QRCode from 'qrcode';
import type { Me, MfaEnrolResponse, MfaSessionState, SignInResponse } from '@bkl/contracts';
import {
  SESSION_COOKIE,
  clearSessionCookie,
  createSession,
  csrfTokenFor,
  endSession,
  endUserSessions,
  loadActiveRoles,
  rotateSessionToken,
  setSessionCookie,
  userRequiresMfa,
} from '../../core/auth/session.ts';
import type { UserPrincipal } from '../../core/auth/types.ts';
import { writeAudit } from '../../core/audit/writer.ts';
import { decryptString, encryptString, sha256 } from '../../core/crypto/index.ts';
import { SYSTEM_SCOPE, withTransaction, type Tx } from '../../core/db/tx.ts';
import {
  type AppError,
  conflict,
  mfaRequired,
  rateLimited,
  unauthenticated,
  unprocessable,
} from '../../core/errors/problem.ts';
import type { AppServices } from '../../core/services.ts';
import { buildMeForSession } from './me.ts';
import { dummyVerify, hashPassword, needsRehash, verifyPassword } from './password-hash.ts';
import { checkPassword, passwordFieldErrors } from './password-policy.ts';
import { generateTotpSecret, otpauthUrl, verifyTotp } from './totp.ts';

/**
 * Staff sign-in, MFA and password change (FR-071..FR-076, SEC-010..SEC-013, T-16).
 *
 * Failure handling never reveals whether a login exists: unknown logins cost an Argon2 verification
 * and are throttled by the same per-login counter as real accounts. Results that must be persisted
 * (failed-attempt counters, lockouts, audit entries) are RETURNED from the transaction and turned into
 * errors after commit, so a rejected request still records the attempt.
 */

export const MFA_ISSUER = 'BKL Attendance';
const MFA_SECRET_AAD = (userId: string) => `staff_user.mfa_secret:${userId}`;
const GENERIC_SIGN_IN_FAILURE = 'The login or password is incorrect';

type FailureReason =
  'bad_credentials' | 'unknown_login' | 'deactivated' | 'locked' | 'throttled' | 'mfa_failed';

interface UserAuthRow {
  user_id: string;
  login: string;
  display_name: string;
  password_hash: string;
  status: 'active' | 'deactivated';
  failed_sign_in_count: number;
  last_failed_sign_in_at: Date | null;
  locked_until: Date | null;
  mfa_enrolled: boolean;
  mfa_secret_enc: Buffer | null;
  mfa_pending_secret_enc: Buffer | null;
  mfa_last_used_step: number | null;
  must_change_password: boolean;
  now: Date;
}

const USER_AUTH_COLUMNS = `user_id, login, display_name, password_hash, status, failed_sign_in_count,
  last_failed_sign_in_at, locked_until, (mfa_enrolled_at IS NOT NULL) AS mfa_enrolled, mfa_secret_enc,
  mfa_pending_secret_enc, mfa_last_used_step, must_change_password, now() AS now`;

async function lockUserRow(
  tx: Tx,
  where: 'login' | 'user_id',
  value: string,
): Promise<UserAuthRow | null> {
  const { rows } = await tx.query<UserAuthRow>(
    `SELECT ${USER_AUTH_COLUMNS} FROM staff_user WHERE ${where} = $1 FOR UPDATE`,
    [value],
  );
  return rows[0] ?? null;
}

async function recordAttempt(
  tx: Tx,
  a: {
    loginNorm: string;
    userId: string | null;
    ip: string;
    succeeded: boolean;
    reason?: FailureReason;
  },
): Promise<void> {
  await tx.query(
    `INSERT INTO login_attempt (login_norm, user_id, ip, succeeded, failure_reason) VALUES ($1, $2, $3, $4, $5)`,
    [a.loginNorm.slice(0, 64), a.userId, a.ip.slice(0, 64), a.succeeded, a.reason ?? null],
  );
}

interface LockoutSettings {
  threshold: number;
  windowMin: number;
  durationMin: number;
}

async function lockoutSettings(
  services: AppServices,
): Promise<LockoutSettings & { ipLimit: number }> {
  const g = (await services.settings.global()).values;
  return {
    threshold: g.lockout_threshold,
    windowMin: g.lockout_window_min,
    durationMin: g.lockout_duration_min,
    ipLimit: g.ip_failure_limit,
  };
}

/**
 * Count a failed credential check for an existing user; locks the account when the threshold is
 * reached within the window. Returns the lock expiry when this failure locked the account.
 */
async function registerUserFailure(
  tx: Tx,
  request: FastifyRequest,
  user: UserAuthRow,
  s: LockoutSettings,
): Promise<Date | null> {
  const windowStart = user.now.getTime() - s.windowMin * 60_000;
  const inWindow =
    user.last_failed_sign_in_at !== null && user.last_failed_sign_in_at.getTime() > windowStart;
  const count = (inWindow ? user.failed_sign_in_count : 0) + 1;
  if (count >= s.threshold) {
    const { rows } = await tx.query<{ locked_until: Date }>(
      `UPDATE staff_user SET failed_sign_in_count = 0, last_failed_sign_in_at = now(),
              locked_until = now() + make_interval(mins => $2)
        WHERE user_id = $1 RETURNING locked_until`,
      [user.user_id, s.durationMin],
    );
    await writeAudit(tx, {
      actorType: 'system',
      actorId: null,
      action: 'auth.account_locked',
      objectType: 'staff_user',
      objectId: user.user_id,
      after: { failed_attempts: count, locked_until: rows[0]!.locked_until.toISOString() },
      ipOrDevice: request.ip,
      requestId: String(request.id),
    });
    return rows[0]!.locked_until;
  }
  await tx.query(
    `UPDATE staff_user SET failed_sign_in_count = $2, last_failed_sign_in_at = now() WHERE user_id = $1`,
    [user.user_id, count],
  );
  return null;
}

function lockedError(retryAfterSeconds: number): AppError {
  return rateLimited(retryAfterSeconds, 'account_locked');
}

type Outcome<T> = { ok: true; value: T } | { ok: false; error: AppError };

function initialMfaState(mfaEnrolled: boolean, mfaRequired: boolean): MfaSessionState {
  if (mfaEnrolled) return 'pending_verification';
  if (mfaRequired) return 'pending_enrolment';
  return 'not_required';
}

export async function signIn(
  services: AppServices,
  request: FastifyRequest,
  reply: FastifyReply,
  body: { login: string; password: string },
): Promise<SignInResponse> {
  const { db, config } = services;
  const loginNorm = body.login.trim().toLowerCase().slice(0, 64);
  const ip = request.ip;
  const s = await lockoutSettings(services);
  const idleMin = await services.settings.globalValue('session_idle_timeout_min');
  const absoluteHours = await services.settings.globalValue('session_absolute_timeout_h');
  const previousToken = request.cookies[SESSION_COOKIE];

  const outcome = await withTransaction<
    Outcome<{ token: string; expires: Date; response: SignInResponse }>
  >(db, { ...SYSTEM_SCOPE, actor: 'anonymous', requestId: String(request.id) }, async (tx) => {
    const fail = async (
      userId: string | null,
      reason: FailureReason,
      error: AppError,
      audit = true,
    ) => {
      await recordAttempt(tx, { loginNorm, userId, ip, succeeded: false, reason });
      if (audit) {
        await writeAudit(tx, {
          actorType: 'system',
          actorId: null,
          action: 'auth.sign_in_failed',
          objectType: 'staff_user',
          objectId: userId,
          objectRef: userId ? null : 'unknown',
          after: { reason },
          ipOrDevice: ip,
          requestId: String(request.id),
        });
      }
      return { ok: false as const, error };
    };

    // Per-address throttle (T-16): too many failures from one address in the window.
    const ipFailures = await tx.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM login_attempt
          WHERE ip = $1 AND NOT succeeded AND attempted_at > now() - make_interval(mins => $2)`,
      [ip.slice(0, 64), s.windowMin],
    );
    if ((ipFailures.rows[0]?.n ?? 0) >= s.ipLimit) {
      return fail(null, 'throttled', rateLimited(s.windowMin * 60, 'throttled'), false);
    }

    const user = await lockUserRow(tx, 'login', loginNorm);
    if (!user) {
      // Unknown login: same cost and the same lockout behaviour as a real account.
      const recent = await tx.query<{ n: number }>(
        `SELECT count(*)::int AS n FROM login_attempt
            WHERE login_norm = $1 AND NOT succeeded AND attempted_at > now() - make_interval(mins => $2)`,
        [loginNorm, s.windowMin],
      );
      if ((recent.rows[0]?.n ?? 0) >= s.threshold) {
        return fail(null, 'locked', lockedError(s.durationMin * 60));
      }
      await dummyVerify(body.password);
      return fail(
        null,
        'unknown_login',
        unauthenticated('invalid_credentials', GENERIC_SIGN_IN_FAILURE),
      );
    }

    if (user.locked_until && user.locked_until > user.now) {
      const retry = (user.locked_until.getTime() - user.now.getTime()) / 1000;
      return fail(user.user_id, 'locked', lockedError(retry));
    }

    const valid = await verifyPassword(user.password_hash, body.password);
    if (!valid) {
      await registerUserFailure(tx, request, user, s);
      return fail(
        user.user_id,
        'bad_credentials',
        unauthenticated('invalid_credentials', GENERIC_SIGN_IN_FAILURE),
      );
    }
    if (user.status !== 'active') {
      return fail(
        user.user_id,
        'deactivated',
        unauthenticated('invalid_credentials', GENERIC_SIGN_IN_FAILURE),
      );
    }

    // Success.
    const rehash = needsRehash(user.password_hash) ? await hashPassword(body.password) : null;
    await tx.query(
      `UPDATE staff_user SET failed_sign_in_count = 0, last_failed_sign_in_at = NULL, locked_until = NULL,
                last_sign_in_at = now(), password_hash = coalesce($2, password_hash)
          WHERE user_id = $1`,
      [user.user_id, rehash],
    );
    if (previousToken) {
      await tx.query(
        `UPDATE staff_session SET ended_at = now(), end_reason = 'sign_out'
            WHERE token_hash = $1 AND ended_at IS NULL`,
        [sha256(previousToken)],
      );
    }
    const roles = await loadActiveRoles(tx, user.user_id);
    const mfaState = initialMfaState(user.mfa_enrolled, userRequiresMfa(roles));
    const session = await createSession(tx, {
      userId: user.user_id,
      mfaState,
      absoluteHours,
      ip,
      userAgent: request.headers['user-agent'],
    });
    await recordAttempt(tx, { loginNorm, userId: user.user_id, ip, succeeded: true });
    await writeAudit(tx, {
      actorType: 'user',
      actorId: user.user_id,
      action: 'auth.sign_in',
      objectType: 'staff_session',
      objectId: session.sessionId,
      after: { mfa_state: mfaState },
      ipOrDevice: ip,
      requestId: String(request.id),
    });

    const csrf = csrfTokenFor(config.secrets.sessionSecret, session.sessionId);
    let response: SignInResponse;
    if (mfaState === 'pending_verification')
      response = { status: 'mfa_required', csrf_token: csrf };
    else if (mfaState === 'pending_enrolment')
      response = { status: 'mfa_enrolment_required', csrf_token: csrf };
    else {
      const me = await buildMeForSession(
        tx,
        config,
        {
          sessionId: session.sessionId,
          mfaState,
          absoluteExpiresAt: session.absoluteExpiresAt,
          idleTimeoutSeconds: idleMin * 60,
        },
        user.user_id,
      );
      response = { status: 'ok', csrf_token: csrf, user: me };
    }
    return {
      ok: true,
      value: { token: session.token, expires: session.absoluteExpiresAt, response },
    };
  });

  if (!outcome.ok) throw outcome.error;
  setSessionCookie(reply, config, outcome.value.token, outcome.value.expires);
  return outcome.value.response;
}

export async function signOut(
  services: AppServices,
  request: FastifyRequest,
  reply: FastifyReply,
  user: UserPrincipal,
) {
  await withTransaction(services.db, SYSTEM_SCOPE, async (tx) => {
    await endSession(tx, user.sessionId, 'sign_out');
    await writeAudit(tx, {
      actorType: 'user',
      actorId: user.userId,
      action: 'auth.sign_out',
      objectType: 'staff_session',
      objectId: user.sessionId,
      ipOrDevice: request.ip,
      requestId: String(request.id),
    });
  });
  clearSessionCookie(reply, services.config);
}

/** Mark the session MFA-verified, rotate its token (fixation defence) and return the new Me. */
async function completeMfa(
  services: AppServices,
  tx: Tx,
  user: UserPrincipal,
): Promise<{ token: string; me: Me }> {
  await tx.query(
    `UPDATE staff_session SET mfa_state = 'verified', mfa_verified_at = now() WHERE session_id = $1`,
    [user.sessionId],
  );
  const token = await rotateSessionToken(tx, user.sessionId);
  const me = await buildMeForSession(
    tx,
    services.config,
    {
      sessionId: user.sessionId,
      mfaState: 'verified',
      absoluteExpiresAt: user.sessionExpiresAt,
      idleTimeoutSeconds: user.idleTimeoutSeconds,
    },
    user.userId,
  );
  return { token, me };
}

function invalidCode(): AppError {
  return unprocessable(
    'The code is not valid',
    [{ path: 'code', message: 'The code is not valid', code: 'mfa_code_invalid' }],
    'mfa_code_invalid',
  );
}

export async function verifyMfa(
  services: AppServices,
  request: FastifyRequest,
  reply: FastifyReply,
  user: UserPrincipal,
  code: string,
): Promise<Me> {
  if (user.mfaState === 'pending_enrolment') throw mfaRequired('mfa_enrolment_required');
  if (user.mfaState !== 'pending_verification')
    throw conflict('Second factor already verified', 'mfa_not_pending');
  const s = await lockoutSettings(services);

  const outcome = await withTransaction<Outcome<{ token: string; me: Me }>>(
    services.db,
    SYSTEM_SCOPE,
    async (tx) => {
      const row = await lockUserRow(tx, 'user_id', user.userId);
      if (!row?.mfa_secret_enc) return { ok: false, error: mfaRequired('mfa_enrolment_required') };
      if (row.locked_until && row.locked_until > row.now) {
        await recordAttempt(tx, {
          loginNorm: row.login,
          userId: row.user_id,
          ip: request.ip,
          succeeded: false,
          reason: 'locked',
        });
        return {
          ok: false,
          error: lockedError((row.locked_until.getTime() - row.now.getTime()) / 1000),
        };
      }
      const secret = decryptString(
        services.config.secrets.dataEncryptionKey,
        row.mfa_secret_enc,
        MFA_SECRET_AAD(row.user_id),
      );
      const step = verifyTotp(secret, code, row.mfa_last_used_step);
      if (step === null) {
        const locked = await registerUserFailure(tx, request, row, s);
        await recordAttempt(tx, {
          loginNorm: row.login,
          userId: row.user_id,
          ip: request.ip,
          succeeded: false,
          reason: 'mfa_failed',
        });
        await writeAudit(tx, {
          actorType: 'user',
          actorId: row.user_id,
          action: 'auth.mfa_failed',
          objectType: 'staff_session',
          objectId: user.sessionId,
          ipOrDevice: request.ip,
          requestId: String(request.id),
        });
        if (locked) {
          await endSession(tx, user.sessionId, 'admin_revoked');
          return { ok: false, error: lockedError((locked.getTime() - Date.now()) / 1000) };
        }
        return { ok: false, error: invalidCode() };
      }
      await tx.query(
        `UPDATE staff_user SET mfa_last_used_step = $2, failed_sign_in_count = 0, last_failed_sign_in_at = NULL
        WHERE user_id = $1`,
        [row.user_id, step],
      );
      const done = await completeMfa(services, tx, user);
      await writeAudit(tx, {
        actorType: 'user',
        actorId: row.user_id,
        action: 'auth.mfa_verified',
        objectType: 'staff_session',
        objectId: user.sessionId,
        ipOrDevice: request.ip,
        requestId: String(request.id),
      });
      return { ok: true, value: done };
    },
  );
  if (!outcome.ok) throw outcome.error;
  setSessionCookie(reply, services.config, outcome.value.token, user.sessionExpiresAt);
  return outcome.value.me;
}

export async function startMfaEnrolment(
  services: AppServices,
  request: FastifyRequest,
  user: UserPrincipal,
): Promise<MfaEnrolResponse> {
  if (user.mfaState === 'pending_verification') throw mfaRequired('mfa_verification_required');
  if (user.mfaEnrolled)
    throw conflict('A second factor is already enrolled', 'mfa_already_enrolled');
  const secret = generateTotpSecret();
  const url = otpauthUrl(MFA_ISSUER, user.login, secret);
  await withTransaction(services.db, SYSTEM_SCOPE, async (tx) => {
    await tx.query(`UPDATE staff_user SET mfa_pending_secret_enc = $2 WHERE user_id = $1`, [
      user.userId,
      encryptString(services.config.secrets.dataEncryptionKey, secret, MFA_SECRET_AAD(user.userId)),
    ]);
    await writeAudit(tx, {
      actorType: 'user',
      actorId: user.userId,
      action: 'auth.mfa_enrolment_started',
      objectType: 'staff_user',
      objectId: user.userId,
      ipOrDevice: request.ip,
      requestId: String(request.id),
    });
  });
  const qrSvg = await QRCode.toString(url, { type: 'svg', errorCorrectionLevel: 'M', margin: 2 });
  return { otpauth_url: url, qr_svg: qrSvg, secret };
}

export async function confirmMfaEnrolment(
  services: AppServices,
  request: FastifyRequest,
  reply: FastifyReply,
  user: UserPrincipal,
  code: string,
): Promise<Me> {
  if (user.mfaState === 'pending_verification') throw mfaRequired('mfa_verification_required');
  const s = await lockoutSettings(services);
  const outcome = await withTransaction<Outcome<{ token: string; me: Me }>>(
    services.db,
    SYSTEM_SCOPE,
    async (tx) => {
      const row = await lockUserRow(tx, 'user_id', user.userId);
      if (!row) return { ok: false, error: unauthenticated() };
      if (row.mfa_enrolled)
        return {
          ok: false,
          error: conflict('A second factor is already enrolled', 'mfa_already_enrolled'),
        };
      if (!row.mfa_pending_secret_enc) {
        return {
          ok: false,
          error: conflict('Start the enrolment first', 'mfa_enrolment_not_started'),
        };
      }
      if (row.locked_until && row.locked_until > row.now) {
        return {
          ok: false,
          error: lockedError((row.locked_until.getTime() - row.now.getTime()) / 1000),
        };
      }
      const secret = decryptString(
        services.config.secrets.dataEncryptionKey,
        row.mfa_pending_secret_enc,
        MFA_SECRET_AAD(row.user_id),
      );
      const step = verifyTotp(secret, code, null);
      if (step === null) {
        const locked = await registerUserFailure(tx, request, row, s);
        await recordAttempt(tx, {
          loginNorm: row.login,
          userId: row.user_id,
          ip: request.ip,
          succeeded: false,
          reason: 'mfa_failed',
        });
        if (locked)
          return { ok: false, error: lockedError((locked.getTime() - Date.now()) / 1000) };
        return { ok: false, error: invalidCode() };
      }
      await tx.query(
        `UPDATE staff_user SET mfa_secret_enc = mfa_pending_secret_enc, mfa_pending_secret_enc = NULL,
              mfa_enrolled_at = now(), mfa_last_used_step = $2, failed_sign_in_count = 0,
              last_failed_sign_in_at = NULL
        WHERE user_id = $1`,
        [row.user_id, step],
      );
      // Any other session of this user predates the new factor.
      await endUserSessions(tx, row.user_id, 'mfa_reset', user.sessionId);
      const done = await completeMfa(services, tx, user);
      await writeAudit(tx, {
        actorType: 'user',
        actorId: row.user_id,
        action: 'auth.mfa_enrolled',
        objectType: 'staff_user',
        objectId: row.user_id,
        ipOrDevice: request.ip,
        requestId: String(request.id),
      });
      return { ok: true, value: done };
    },
  );
  if (!outcome.ok) throw outcome.error;
  setSessionCookie(reply, services.config, outcome.value.token, user.sessionExpiresAt);
  return outcome.value.me;
}

export async function changePassword(
  services: AppServices,
  request: FastifyRequest,
  reply: FastifyReply,
  user: UserPrincipal,
  body: { current_password: string; new_password: string },
): Promise<Me> {
  if (user.mfaState === 'pending_verification') throw mfaRequired('mfa_verification_required');
  if (user.mfaState === 'pending_enrolment') throw mfaRequired('mfa_enrolment_required');
  const s = await lockoutSettings(services);

  const outcome = await withTransaction<Outcome<{ token: string; me: Me }>>(
    services.db,
    SYSTEM_SCOPE,
    async (tx) => {
      const row = await lockUserRow(tx, 'user_id', user.userId);
      if (!row) return { ok: false, error: unauthenticated() };
      if (row.locked_until && row.locked_until > row.now) {
        return {
          ok: false,
          error: lockedError((row.locked_until.getTime() - row.now.getTime()) / 1000),
        };
      }
      if (!(await verifyPassword(row.password_hash, body.current_password))) {
        const locked = await registerUserFailure(tx, request, row, s);
        await writeAudit(tx, {
          actorType: 'user',
          actorId: row.user_id,
          action: 'auth.password_change_failed',
          objectType: 'staff_user',
          objectId: row.user_id,
          after: { reason: 'current_password_invalid' },
          ipOrDevice: request.ip,
          requestId: String(request.id),
        });
        if (locked) {
          await endSession(tx, user.sessionId, 'admin_revoked');
          return { ok: false, error: lockedError((locked.getTime() - Date.now()) / 1000) };
        }
        return {
          ok: false,
          error: unprocessable(
            'The current password is incorrect',
            [
              {
                path: 'current_password',
                message: 'The current password is incorrect',
                code: 'current_password_invalid',
              },
            ],
            'current_password_invalid',
          ),
        };
      }
      const violations = checkPassword(body.new_password, {
        login: row.login,
        displayName: row.display_name,
        mfa: row.mfa_enrolled || user.mfaRequired,
        currentPassword: body.current_password,
      });
      if (violations.length > 0) {
        return {
          ok: false,
          error: unprocessable(
            'The new password does not meet the password policy',
            passwordFieldErrors('new_password', violations),
            'password_policy',
          ),
        };
      }
      const newHash = await hashPassword(body.new_password);
      await tx.query(
        `UPDATE staff_user SET password_hash = $2, password_changed_at = now(), must_change_password = false,
              failed_sign_in_count = 0, last_failed_sign_in_at = NULL
        WHERE user_id = $1`,
        [row.user_id, newHash],
      );
      const ended = await endUserSessions(tx, row.user_id, 'password_changed', user.sessionId);
      const token = await rotateSessionToken(tx, user.sessionId);
      await writeAudit(tx, {
        actorType: 'user',
        actorId: row.user_id,
        action: 'auth.password_changed',
        objectType: 'staff_user',
        objectId: row.user_id,
        after: { other_sessions_ended: ended, was_required: row.must_change_password },
        ipOrDevice: request.ip,
        requestId: String(request.id),
      });
      const me = await buildMeForSession(
        tx,
        services.config,
        {
          sessionId: user.sessionId,
          mfaState: user.mfaState,
          absoluteExpiresAt: user.sessionExpiresAt,
          idleTimeoutSeconds: user.idleTimeoutSeconds,
        },
        row.user_id,
      );
      return { ok: true, value: { token, me } };
    },
  );
  if (!outcome.ok) throw outcome.error;
  setSessionCookie(reply, services.config, outcome.value.token, user.sessionExpiresAt);
  return outcome.value.me;
}
