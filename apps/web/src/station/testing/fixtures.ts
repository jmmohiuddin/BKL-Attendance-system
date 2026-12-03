import type { Me, ScanOutcome, ScanResult } from '@bkl/contracts';
import { createUuidV7Generator } from '../core/uuid.ts';
import type { OutboxRecord } from '../storage/types.ts';

/** Test-only builders for station records and server answers. */

export const STATION_ID = '0190a7c2-0000-7000-8000-00000000a001';
export const CENTER_ID = '0190a7c2-0000-7000-8000-00000000c001';
export const STUDENT_ID = '0190a7c2-0000-7000-8000-00000000d001';

const gen = createUuidV7Generator();

export function outboxRecord(
  overrides: Partial<OutboxRecord> & { at?: number } = {},
): OutboxRecord {
  const at = overrides.at ?? Date.parse('2026-12-03T04:00:00.000Z');
  const occurred = new Date(at).toISOString();
  const { at: _at, ...rest } = overrides;
  return {
    event_id: gen(at),
    station_id: STATION_ID,
    center_id: CENTER_ID,
    occurred_at: occurred,
    sequence: 1,
    value: 'BKL-0042',
    state: 'pending',
    provisional_outcome: 'arrival',
    server_outcome: null,
    student_id: STUDENT_ID,
    offline: false,
    created_at: occurred,
    sent_at: null,
    attempts: 0,
    last_error: null,
    readiness_check: false,
    ...rest,
  };
}

export function scanResult(eventId: string, outcome: ScanOutcome = 'arrival'): ScanResult {
  const family =
    outcome === 'arrival'
      ? 'youre_in'
      : outcome === 'departure'
        ? 'goodbye'
        : outcome === 'ignored_repeat' || outcome === 'suppressed'
          ? 'already_done'
          : 'ask_teacher';
  return {
    event_id: eventId,
    outcome,
    display: { family },
    recorded_at: '2026-12-03T04:00:00.500Z',
  };
}

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

export function problem(
  status: number,
  slug: string,
  extra: Record<string, unknown> = {},
): Response {
  return new Response(
    JSON.stringify({
      type: `https://bkl.example/problems/${slug}`,
      title: slug,
      status,
      ...extra,
    }),
    { status, headers: { 'Content-Type': 'application/problem+json' } },
  );
}

/** A signed-in staff member as GET /auth/me returns it (test-only). */
export function staffMe(overrides: Partial<Me> = {}): Me {
  return {
    user_id: '0190a7c2-0000-7000-8000-00000000e001',
    login: 'teacher.one',
    display_name: 'Nasrin Akter',
    locale: 'bn',
    roles: [{ role: 'center_staff', center_id: CENTER_ID }],
    centers: [
      { center_id: CENTER_ID, center_code: 'DHK-01', name: 'Mirpur', time_zone: 'Asia/Dhaka' },
    ],
    all_centers: false,
    permissions: ['centers.read', 'today.view', 'stations.status', 'devices.read'],
    mfa_enrolled: false,
    mfa_required: false,
    mfa_state: 'not_required',
    must_change_password: false,
    csrf_token: 'csrf-token-of-staff-0001',
    session_expires_at: '2026-12-03T12:00:00.000Z',
    idle_timeout_s: 1800,
    break_glass: null,
    ...overrides,
  };
}

export interface StaffAuthServer {
  /** Accounts by login: password, the `me` after sign-in, and an optional 6-digit code. */
  readonly accounts: Map<string, { password: string; me: Me; mfaCode?: string }>;
  /** CSRF tokens presented to POST /auth/sign-out. */
  readonly signOuts: string[];
  /** The `me` returned by GET /auth/me (a session left in the browser), or null for 401. */
  lingering: Me | null;
  locked: boolean;
  /** Pending MFA: csrf -> account login. */
  readonly pending: Map<string, string>;
}

export function staffAuthServer(): StaffAuthServer {
  return { accounts: new Map(), signOuts: [], lingering: null, locked: false, pending: new Map() };
}

/** Answers /api/v1/auth/* like the API (test-only); null when the URL is not an auth route. */
export function answerStaffAuth(
  server: StaffAuthServer,
  url: string,
  init: RequestInit | undefined,
): Response | null {
  const path = url.replace(/^.*\/api\/v1/, '');
  if (!path.startsWith('/auth/')) return null;
  const headers = (init?.headers ?? {}) as Record<string, string>;
  const body =
    typeof init?.body === 'string' ? (JSON.parse(init.body) as Record<string, string>) : {};
  if (path === '/auth/sign-in') {
    if (server.locked) {
      return new Response(
        JSON.stringify({
          type: 'https://bkl.example/problems/rate-limited',
          title: 'x',
          status: 429,
        }),
        {
          status: 429,
          headers: { 'Content-Type': 'application/problem+json', 'Retry-After': '300' },
        },
      );
    }
    const account = server.accounts.get(body.login ?? '');
    if (!account || account.password !== body.password) return problem(401, 'unauthenticated');
    if (account.mfaCode) {
      const csrf = `pending-${body.login}`;
      server.pending.set(csrf, body.login ?? '');
      return json({ status: 'mfa_required', csrf_token: csrf });
    }
    return json({ status: 'ok', csrf_token: account.me.csrf_token, user: account.me });
  }
  if (path === '/auth/mfa/verify') {
    const login = server.pending.get(headers['X-CSRF-Token'] ?? '');
    const account = login === undefined ? undefined : server.accounts.get(login);
    if (!account || account.mfaCode !== body.code) return problem(401, 'unauthenticated');
    return json({ status: 'ok', user: account.me });
  }
  if (path === '/auth/sign-out') {
    server.signOuts.push(headers['X-CSRF-Token'] ?? '');
    return new Response(null, { status: 204 });
  }
  if (path === '/auth/me') {
    return server.lingering ? json(server.lingering) : problem(401, 'unauthenticated');
  }
  return problem(404, 'not-found');
}
