import {
  meSchema,
  mfaVerifyResponseSchema,
  signInResponseSchema,
  type Me,
  type Permission,
} from '@bkl/contracts';
import { problemFromResponse } from '../../shared/api/errors.ts';
import { STATION_API_BASE } from './stationApi.ts';

/**
 * Staff sign-in for station staff mode (FR-012, TC-CHD-010, SEC-002).
 *
 * The station itself runs under its device credential only (stationApi.ts, `credentials: 'omit'`).
 * Staff mode is reached only through a real staff sign-in (POST /auth/sign-in, then
 * POST /auth/mfa/verify when the account uses a second factor). The session is held in memory by
 * the controller only (the CSRF token, never in storage); the server's HttpOnly session cookie is
 * ended with POST /auth/sign-out when staff mode closes (staff exit or automatic idle exit), and a
 * session left over from a crash or reload is ended when the station starts.
 *
 * These calls send the staff cookie (`credentials: 'same-origin'`) and never the device credential.
 * Passwords and codes are never logged or stored.
 */

/** Permission a staff member needs to open the station settings (staff mode S11). */
export const STATION_STAFF_PERMISSION: Permission = 'stations.status';
/** Permission needed to remove (de-enrol) the station from staff mode (DATA-023). */
export const STATION_REMOVE_PERMISSION: Permission = 'devices.revoke';

export type StaffSignInOutcome =
  | { readonly kind: 'ok'; readonly me: Me }
  /** Password accepted; the account needs its 6-digit code (session limited until verified). */
  | { readonly kind: 'mfa'; readonly csrf: string }
  /** The role needs MFA but the account has none yet: set it up in the staff app first. */
  | { readonly kind: 'mfa_enrolment_required'; readonly csrf: string }
  | { readonly kind: 'invalid' }
  | { readonly kind: 'locked'; readonly retryAfterS: number | null }
  | { readonly kind: 'network' }
  | { readonly kind: 'server' };

export type StaffMfaOutcome =
  | { readonly kind: 'ok'; readonly me: Me }
  | { readonly kind: 'invalid' }
  | { readonly kind: 'locked'; readonly retryAfterS: number | null }
  | { readonly kind: 'network' }
  | { readonly kind: 'server' };

export interface StaffAuthOptions {
  readonly baseUrl?: string;
  readonly fetchImpl?: typeof fetch;
}

export class StaffAuthClient {
  private readonly base: string;
  private readonly fetchImpl: typeof fetch;

  constructor(options: StaffAuthOptions = {}) {
    this.base = options.baseUrl ?? STATION_API_BASE;
    this.fetchImpl = options.fetchImpl ?? ((...args) => globalThis.fetch(...args));
  }

  async signIn(login: string, password: string): Promise<StaffSignInOutcome> {
    const res = await this.send('POST', '/auth/sign-in', { login, password }, null);
    if (res === null) return { kind: 'network' };
    if (!res.ok) return this.failure(res);
    const parsed = signInResponseSchema.safeParse(await res.json().catch(() => null));
    if (!parsed.success) return { kind: 'server' };
    const body = parsed.data;
    if (body.status === 'mfa_required') return { kind: 'mfa', csrf: body.csrf_token };
    if (body.status === 'mfa_enrolment_required') {
      return { kind: 'mfa_enrolment_required', csrf: body.csrf_token };
    }
    if (!body.user) return { kind: 'server' };
    return { kind: 'ok', me: body.user };
  }

  async verifyMfa(code: string, csrf: string): Promise<StaffMfaOutcome> {
    const res = await this.send('POST', '/auth/mfa/verify', { code }, csrf);
    if (res === null) return { kind: 'network' };
    if (!res.ok) return this.failure(res);
    const parsed = mfaVerifyResponseSchema.safeParse(await res.json().catch(() => null));
    if (!parsed.success) return { kind: 'server' };
    return { kind: 'ok', me: parsed.data.user };
  }

  /** Ends the staff session; best effort (the server also ends idle sessions by itself). */
  async signOut(csrf: string): Promise<boolean> {
    const res = await this.send('POST', '/auth/sign-out', undefined, csrf, true);
    return res !== null && (res.ok || res.status === 401);
  }

  /**
   * Ends a staff session left in this browser (station restarted or reloaded while staff mode was
   * open). Returns true when one was found and ended.
   */
  async endLingeringSession(): Promise<boolean> {
    const res = await this.send('GET', '/auth/me', undefined, null);
    if (res === null || !res.ok) return false;
    const parsed = meSchema.safeParse(await res.json().catch(() => null));
    if (!parsed.success) return false;
    return this.signOut(parsed.data.csrf_token);
  }

  private async failure(
    res: Response,
  ): Promise<
    | { readonly kind: 'invalid' }
    | { readonly kind: 'locked'; readonly retryAfterS: number | null }
    | { readonly kind: 'server' }
  > {
    const problem = await problemFromResponse(res);
    if (res.status === 429) return { kind: 'locked', retryAfterS: problem.retryAfterS ?? null };
    if (res.status === 400 || res.status === 401 || res.status === 403 || res.status === 422) {
      return { kind: 'invalid' };
    }
    return { kind: 'server' };
  }

  private async send(
    method: 'GET' | 'POST',
    path: string,
    body: unknown,
    csrf: string | null,
    keepalive = false,
  ): Promise<Response | null> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (csrf !== null) headers['X-CSRF-Token'] = csrf;
    try {
      return await this.fetchImpl(`${this.base}${path}`, {
        method,
        headers,
        body: body === undefined ? null : JSON.stringify(body),
        credentials: 'same-origin',
        cache: 'no-store',
        redirect: 'error',
        keepalive,
      });
    } catch {
      return null;
    }
  }
}

/** True when this staff member may open the settings of a station of `centerId`. */
export function mayOpenStation(me: Me, centerId: string): boolean {
  const inScope = me.all_centers || me.centers.some((c) => c.center_id === centerId);
  return inScope && me.permissions.includes(STATION_STAFF_PERMISSION);
}
