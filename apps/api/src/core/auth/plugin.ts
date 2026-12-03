import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { AppConfig } from '../../config.ts';
import { setSecurityEventLogger } from '../audit/security-events.ts';
import type { Db } from '../db/pool.ts';
import { AppError, forbidden, mfaRequired, unauthenticated } from '../errors/problem.ts';
import type { SettingsService } from '../settings/service.ts';
import { authenticateDevice, bearerToken } from './device.ts';
import { SESSION_COOKIE, authenticateSession, verifyCsrfToken } from './session.ts';
import type { AuthMode, Principal } from './types.ts';

/**
 * Authentication hook (onRequest). Resolves the principal from the session cookie or the station
 * bearer credential and enforces the route's auth mode (route `config.auth`; default 'user' for
 * /api/v1 routes, 'public' elsewhere). Also enforces CSRF on state-changing staff requests
 * (X-CSRF-Token must equal Me.csrf_token; SameSite=Strict cookies are the first layer, SEC-008).
 */

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export interface AuthDeps {
  db: Db;
  config: AppConfig;
  settings: SettingsService;
}

function routeMode(request: FastifyRequest): AuthMode {
  const configured = request.routeOptions.config?.auth;
  if (configured) return configured;
  const url = request.routeOptions.url ?? request.url;
  return url.startsWith('/api/v1/') ? 'user' : 'public';
}

async function resolvePrincipal(
  request: FastifyRequest,
  deps: AuthDeps,
): Promise<Principal | null> {
  const bearer = bearerToken(request);
  if (bearer) return authenticateDevice(request, bearer, deps.db);
  if (request.headers.authorization) throw unauthenticated('malformed_authorization');
  const cookie = request.cookies[SESSION_COOKIE];
  if (cookie) return authenticateSession(request, cookie, deps);
  return null;
}

export function registerAuth(app: FastifyInstance, deps: AuthDeps): void {
  app.decorateRequest('principal', null);
  // Security event log (SEC-028): audit entries of security actions are copied to this logger.
  setSecurityEventLogger(app.log);

  app.addHook('onRequest', async (request) => {
    const mode = routeMode(request);
    if (mode === 'public') {
      // Best effort: a valid principal is still useful (rate-limit keys, docs access). A staff
      // session that has not completed MFA or a required password change is NOT a principal here:
      // otherwise a password alone would open public routes that check a permission (metrics, API
      // docs in production), bypassing the second factor (ASVS V6 / SEC-011).
      try {
        const principal = await resolvePrincipal(request, deps);
        request.principal =
          principal?.kind === 'user' &&
          (principal.mfaState === 'pending_verification' ||
            principal.mfaState === 'pending_enrolment' ||
            principal.mustChangePassword)
            ? null
            : principal;
      } catch {
        request.principal = null;
      }
      return;
    }

    const principal = await resolvePrincipal(request, deps);
    if (!principal) throw unauthenticated('no_credentials');
    request.principal = principal;

    if (principal.kind === 'device') {
      if (mode === 'device' || mode === 'user_or_device') return;
      throw forbidden('Station credentials cannot call staff endpoints', 'device_not_allowed');
    }

    if (mode === 'device')
      throw forbidden('This endpoint is for enrolled stations only', 'user_not_allowed');

    if (!SAFE_METHODS.has(request.method)) {
      const header = request.headers['x-csrf-token'];
      const presented = Array.isArray(header) ? header[0] : header;
      if (!verifyCsrfToken(deps.config.secrets.sessionSecret, principal.sessionId, presented)) {
        throw new AppError('forbidden', { detail: 'Missing or invalid CSRF token', code: 'csrf' });
      }
    }

    if (mode === 'user_pending') return;
    if (principal.mfaState === 'pending_verification')
      throw mfaRequired('mfa_verification_required');
    if (principal.mfaState === 'pending_enrolment') throw mfaRequired('mfa_enrolment_required');
    if (principal.mustChangePassword) {
      throw forbidden('The password must be changed before continuing', 'password_change_required');
    }
  });
}
