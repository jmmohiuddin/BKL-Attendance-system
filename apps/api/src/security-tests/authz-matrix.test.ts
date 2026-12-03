import { request as httpRequest } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { InjectOptions } from 'fastify';
import { v7 as uuidv7 } from 'uuid';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  IMPORT_TEMPLATE_COLUMNS,
  ROLES,
  roleHasPermission,
  type Permission,
  type Role,
} from '@bkl/contracts';
import { SESSION_COOKIE } from '../core/auth/session.ts';
import { useTestApp } from '../core/testing/app.ts';
import {
  createCenter,
  createCredential,
  createDevice,
  createStudent,
  createUser,
  getProgram,
  type TestUser,
} from '../core/testing/factories.ts';
import { routeKeys } from '../core/testing/security.ts';
import { signIn, type TestSession } from '../core/testing/session.ts';

/**
 * WP-H2 / TEST-007 / TC-SEC-001: data-driven authorization matrix (role x endpoint x own/other
 * center). Every route registered in the Fastify app must have an entry in RULES; the expected
 * status is derived from the permission matrix in packages/contracts/src/permissions.ts:
 *
 *   anonymous                      -> 401 (public routes: allowed)
 *   station credential on a staff  -> 403 (API-006, TC-SEC-003, TC-NFR-015)
 *   staff on a station-only route  -> 403
 *   role without the permission    -> 403 (FR-072 deny by default)
 *   permission held, other center  -> 404 (API-005, SEC-006: existence is not revealed)
 *   HQ-only object, center role    -> 403
 *   otherwise                      -> the route's success status (2xx unless the rule says so)
 *
 * A new route that is not listed here fails the "every route is classified" test, so new endpoints
 * cannot ship without a decision on who may call them (WP-H2 acceptance criterion 1).
 *
 * Supporting: NFR-049, NFR-055, SEC-006, API-005, API-006, FR-072, NFR-048, TC-SEC-002, TC-SEC-003,
 * TC-NFR-015, TC-NFR-021, TC-COR-005, TC-INT-008.
 */

type Side = 'own' | 'other';
type ActorKey = Role | 'station' | 'anonymous';
const ACTORS: readonly ActorKey[] = [...ROLES, 'station', 'anonymous'];
const CENTER_SCOPED: readonly Role[] = ['center_staff', 'center_lead'];
const isRole = (a: ActorKey): a is Role => a !== 'station' && a !== 'anonymous';

interface Req extends InjectOptions {
  method: NonNullable<InjectOptions['method']>;
  url: string;
  /** Use a freshly created, signed-in user with the same role (the call changes the session). */
  fresh?: boolean;
  /** Use a real HTTP connection and stop after the status line (SSE stream). */
  http?: boolean;
}

interface Rule {
  auth: 'public' | 'user' | 'user_pending' | 'device';
  /** Allowed when the role holds ANY of these permissions (user routes). */
  anyOf?: readonly Permission[];
  /**
   * center: the object/center named by the request belongs to a center -> center-scoped roles get
   *         404 for the other center.
   * hq:     the object has no center (HQ-wide) -> center-scoped holders get 403.
   * none:   not center-bound (lists are filtered, own-profile routes).
   */
  scope: 'center' | 'hq' | 'none';
  /** Success statuses (default 200/201/204). */
  ok?: readonly number[];
  /** Explicit expectation that replaces the derived one (documented per rule). */
  expect?: (actor: ActorKey, side: Side) => number | readonly number[] | 'ok';
  build: (w: World, side: Side, actor: ActorKey) => Promise<Req> | Req;
}

interface Station {
  deviceId: string;
  token: string;
}

interface CenterFx {
  id: string;
  code: string;
  station: Station;
  lead: TestSession;
  staff: TestSession;
}

interface World {
  A: CenterFx;
  B: CenterFx;
  admin: TestSession;
  adminUser: TestUser;
  c(side: Side): CenterFx;
  student(side: Side): Promise<string>;
  credential(side: Side): Promise<{ credentialId: string; studentId: string; value: string }>;
  openSession(side: Side): Promise<{ sessionId: string; version: number; studentId: string }>;
  correction(side: Side, kind: 'pending' | 'applied'): Promise<string>;
  incident(side: Side): Promise<{ id: string; version: number }>;
  privacyRequest(side: Side): Promise<{ id: string; version: number; studentId: string }>;
  importBatch(side: Side): Promise<{ id: string; version: number; content: string }>;
  exportOf(side: Side): Promise<string>;
  device(side: Side): Promise<{ id: string; version: number }>;
  freshUser(role: Role, centerId: string | null): Promise<TestUser>;
  attentionItem(side: Side): Promise<{ kind: string; subjectId: string }>;
  ownerQuery<T>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
  program(code: string): Promise<string>;
}

const OK_DEFAULT = [200, 201, 204] as const;
const ISO = () => new Date().toISOString();
const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
const dhakaDate = (d = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(d);
const thisMonth = () => dhakaDate().slice(0, 7);
const lastMonth = () => {
  const [y, m] = thisMonth().split('-').map(Number) as [number, number];
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
};
let uniq = 0;
const u = (p: string) => `${p}${Date.now().toString(36)}${(++uniq).toString(36)}`;

/** Expected status of one cell, derived from the permission matrix. */
function expected(rule: Rule, actor: ActorKey, side: Side): readonly number[] {
  const ok = rule.ok ?? OK_DEFAULT;
  if (rule.expect) {
    const e = rule.expect(actor, side);
    return e === 'ok' ? ok : typeof e === 'number' ? [e] : e;
  }
  if (rule.auth === 'public') return ok;
  if (actor === 'anonymous') return [401];
  if (actor === 'station') {
    if (rule.auth !== 'device') return [403];
    return side === 'own' ? ok : [403];
  }
  if (rule.auth === 'device') return [403];
  const centerScoped = CENTER_SCOPED.includes(actor);
  if (rule.anyOf && !rule.anyOf.some((p) => roleHasPermission(actor, p))) {
    // An object outside the caller's centers may be reported as not found before the permission is
    // looked at (RLS hides it): both answers deny without revealing the object.
    return rule.scope === 'center' && centerScoped && side === 'other' ? [403, 404] : [403];
  }
  if (rule.scope === 'hq' && centerScoped) return [403];
  if (rule.scope === 'center' && centerScoped && side === 'other') return [404];
  return ok;
}

const holds = (role: ActorKey, ...perms: Permission[]) =>
  isRole(role) && perms.some((p) => roleHasPermission(role, p));

/** Shorthands for rules. */
const staffRoute = (
  anyOf: readonly Permission[],
  scope: Rule['scope'],
  build: Rule['build'],
  extra: Partial<Rule> = {},
): Rule => ({ auth: 'user', anyOf, scope, build, ...extra });

const get = (url: string): Req => ({ method: 'GET', url });
const post = (url: string, payload: unknown = {}): Req => ({
  method: 'POST',
  url,
  payload: payload as InjectOptions['payload'],
});
const patch = (url: string, payload: unknown): Req => ({
  method: 'PATCH',
  url,
  payload: payload as InjectOptions['payload'],
});

function importCsv(centerCode: string): string {
  const row: Record<string, string> = {
    center_code: centerCode,
    name_english: `Matrix ${u('n').replace(/[0-9]/g, 'x')}`,
    display_name: 'Kid',
    program_math_start: dhakaDate(),
    status: 'Active',
  };
  return [
    IMPORT_TEMPLATE_COLUMNS.join(','),
    IMPORT_TEMPLATE_COLUMNS.map((c) => row[c] ?? '').join(','),
  ].join('\n');
}

/**
 * The expectation table: one entry per "METHOD path" registered in the app (HEAD routes that
 * Fastify adds for every GET are covered by their GET). Builders create fresh objects where the call
 * changes state, so the order of the matrix does not matter.
 */
const RULES: Record<string, Rule> = {
  // ---- Platform (public) ----------------------------------------------------------------------
  'GET /health': { auth: 'public', scope: 'none', build: () => get('/health') },
  'GET /ready': { auth: 'public', scope: 'none', build: () => get('/ready') },
  'GET /api/v1/ops/version': {
    auth: 'public',
    scope: 'none',
    build: () => get('/api/v1/ops/version'),
  },
  'GET /api/v1/ops/ready': { auth: 'public', scope: 'none', build: () => get('/api/v1/ops/ready') },
  // API docs are open outside production only (production: ops.read, see security suite).
  'GET /api/docs': {
    auth: 'public',
    scope: 'none',
    ok: [200, 302],
    build: () => get('/api/docs'),
  },
  'GET /api/docs/': { auth: 'public', scope: 'none', build: () => get('/api/docs/') },
  'GET /api/docs/static/index.html': {
    auth: 'public',
    scope: 'none',
    ok: [302],
    build: () => get('/api/docs/static/index.html'),
  },
  'GET /api/docs/static/swagger-initializer.js': {
    auth: 'public',
    scope: 'none',
    build: () => get('/api/docs/static/swagger-initializer.js'),
  },
  'GET /api/docs/*': {
    auth: 'public',
    scope: 'none',
    build: () => get('/api/docs/static/swagger-ui.css'),
  },
  'GET /api/docs/json': { auth: 'public', scope: 'none', build: () => get('/api/docs/json') },
  'GET /api/docs/yaml': { auth: 'public', scope: 'none', build: () => get('/api/docs/yaml') },
  // Prometheus: scrape token or ops.read; no principal -> 401.
  'GET /api/v1/ops/metrics': {
    auth: 'user',
    anyOf: ['ops.read'],
    scope: 'none',
    build: () => get('/api/v1/ops/metrics'),
  },

  // ---- Auth -------------------------------------------------------------------------------------
  // Sign-in is public: a correct login succeeds for anybody (it creates a new session).
  'POST /api/v1/auth/sign-in': {
    auth: 'public',
    scope: 'none',
    build: async (w) => {
      const user = await w.freshUser('center_staff', w.A.id);
      // fresh: signing in ends the session whose cookie is presented (fixation defence).
      return {
        ...post('/api/v1/auth/sign-in', { login: user.login, password: user.password }),
        fresh: true,
      };
    },
  },
  // MFA steps on a session that already completed MFA: 409 (nothing pending). Auth passes.
  'POST /api/v1/auth/mfa/verify': {
    auth: 'user_pending',
    scope: 'none',
    ok: [409],
    expect: (a) => (a === 'anonymous' ? 401 : a === 'station' ? 403 : 'ok'),
    build: () => ({ ...post('/api/v1/auth/mfa/verify', { code: '000000' }), fresh: true }),
  },
  'POST /api/v1/auth/mfa/enrol': {
    auth: 'user_pending',
    scope: 'none',
    ok: [409],
    expect: (a) => (a === 'anonymous' ? 401 : a === 'station' ? 403 : 'ok'),
    build: () => ({ ...post('/api/v1/auth/mfa/enrol', {}), fresh: true }),
  },
  'POST /api/v1/auth/mfa/enrol/confirm': {
    auth: 'user_pending',
    scope: 'none',
    ok: [409],
    expect: (a) => (a === 'anonymous' ? 401 : a === 'station' ? 403 : 'ok'),
    build: () => ({ ...post('/api/v1/auth/mfa/enrol/confirm', { code: '000000' }), fresh: true }),
  },
  'POST /api/v1/auth/sign-out': {
    auth: 'user_pending',
    scope: 'none',
    expect: (a) => (a === 'anonymous' ? 401 : a === 'station' ? 403 : 'ok'),
    build: () => ({ method: 'POST', url: '/api/v1/auth/sign-out', fresh: true }),
  },
  'GET /api/v1/auth/me': {
    auth: 'user_pending',
    scope: 'none',
    expect: (a) => (a === 'anonymous' ? 401 : a === 'station' ? 403 : 'ok'),
    build: () => get('/api/v1/auth/me'),
  },
  'POST /api/v1/auth/password': {
    auth: 'user_pending',
    scope: 'none',
    expect: (a) => (a === 'anonymous' ? 401 : a === 'station' ? 403 : 'ok'),
    build: () => ({
      ...post('/api/v1/auth/password', {
        current_password: 'Velvet-Harbor-Orbit-42',
        new_password: `Quiet lantern meadow ${u('')}`,
      }),
      fresh: true,
    }),
  },

  // ---- Users and break-glass (HQ objects) -------------------------------------------------------
  'GET /api/v1/users': staffRoute(['users.read'], 'none', () => get('/api/v1/users')),
  // NFR-046 account audit: HQ-wide, users.read for all centers.
  'GET /api/v1/users/account-audit': staffRoute(['users.read'], 'hq', () =>
    get('/api/v1/users/account-audit'),
  ),
  'POST /api/v1/users': staffRoute(['users.manage'], 'hq', (w, side) =>
    post('/api/v1/users', {
      login: u('matrix.new.'),
      display_name: 'Matrix New',
      initial_password: 'Copper kettle horizon 51',
      roles: [{ role: 'center_staff', center_id: w.c(side).id }],
    }),
  ),
  'GET /api/v1/users/:id': staffRoute(['users.read'], 'none', async (w, side) => {
    const target = await w.freshUser('center_staff', w.c(side).id);
    return get(`/api/v1/users/${target.userId}`);
  }),
  'PATCH /api/v1/users/:id': staffRoute(['users.manage'], 'hq', async (w, side) => {
    const target = await w.freshUser('center_staff', w.c(side).id);
    return patch(`/api/v1/users/${target.userId}`, { display_name: 'Renamed Person' });
  }),
  'PATCH /api/v1/users/me': {
    auth: 'user_pending',
    scope: 'none',
    expect: (a) => (a === 'anonymous' ? 401 : a === 'station' ? 403 : 'ok'),
    build: () => patch('/api/v1/users/me', { locale: 'en' }),
  },
  'POST /api/v1/users/:id/roles': staffRoute(['users.manage'], 'hq', async (w, side) => {
    const target = await w.freshUser('center_staff', w.c(side === 'own' ? 'other' : 'own').id);
    return post(`/api/v1/users/${target.userId}/roles`, {
      roles: [{ role: 'center_staff', center_id: w.c(side).id }],
      reason: 'Matrix role grant',
    });
  }),
  'DELETE /api/v1/users/:id/roles/:assignmentId': staffRoute(
    ['users.manage'],
    'hq',
    async (w, side) => {
      const target = await w.freshUser('center_staff', w.c(side).id);
      const { rows } = await w.ownerQuery<{ role_assignment_id: string }>(
        'SELECT role_assignment_id FROM role_assignment WHERE user_id = $1',
        [target.userId],
      );
      return {
        method: 'DELETE',
        url: `/api/v1/users/${target.userId}/roles/${rows[0]!.role_assignment_id}`,
        payload: { reason: 'Matrix role end' },
      };
    },
  ),
  'POST /api/v1/break-glass': staffRoute(['break_glass.activate'], 'none', (w, side) => ({
    ...post('/api/v1/break-glass', {
      reason: 'Matrix break-glass activation test',
      center_id: w.c(side).id,
      duration_min: 30,
    }),
    fresh: true,
  })),
  'GET /api/v1/break-glass': staffRoute(
    ['break_glass.review', 'break_glass.activate'],
    'none',
    () => get('/api/v1/break-glass'),
  ),
  // Grant of another technical administrator: HQ admin (users.manage) may end it; a reviewer sees it
  // but may not end it (403); everybody else is told it does not exist (404).
  'POST /api/v1/break-glass/:id/revocation': {
    auth: 'user',
    scope: 'none',
    expect: (a) =>
      a === 'anonymous'
        ? 401
        : a === 'station'
          ? 403
          : holds(a, 'users.manage')
            ? 'ok'
            : holds(a, 'break_glass.review')
              ? 403
              : 404,
    build: async (w, side) => {
      const owner = await w.freshUser('technical_admin', null);
      const { rows } = await w.ownerQuery<{ grant_id: string }>(
        `INSERT INTO break_glass_grant (user_id, center_id, reason, expires_at)
         VALUES ($1, $2, 'Matrix grant for revocation', now() + interval '30 minutes') RETURNING grant_id`,
        [owner.userId, w.c(side).id],
      );
      return post(`/api/v1/break-glass/${rows[0]!.grant_id}/revocation`, {
        reason: 'Matrix revocation',
      });
    },
  },

  // ---- Centers, programs, settings ------------------------------------------------------------
  'GET /api/v1/centers': staffRoute(['centers.read'], 'none', () => get('/api/v1/centers')),
  'POST /api/v1/centers': staffRoute(['centers.manage'], 'hq', () =>
    post('/api/v1/centers', {
      center_code: u('M').toUpperCase().slice(0, 12),
      name: 'Matrix center',
      time_zone: 'Asia/Dhaka',
    }),
  ),
  'GET /api/v1/centers/:id': staffRoute(['centers.read'], 'center', (w, side) =>
    get(`/api/v1/centers/${w.c(side).id}`),
  ),
  'PATCH /api/v1/centers/:id': staffRoute(['centers.manage'], 'center', (w, side) =>
    patch(`/api/v1/centers/${w.c(side).id}`, { name: `Center ${w.c(side).code}` }),
  ),
  'GET /api/v1/programs': staffRoute(['centers.read'], 'none', () => get('/api/v1/programs')),
  'GET /api/v1/centers/:id/settings': staffRoute(['settings.read'], 'center', (w, side) =>
    get(`/api/v1/centers/${w.c(side).id}/settings`),
  ),
  // long_stay_min is lead-editable (settings.write_limited); HQ holds settings.write.
  'PATCH /api/v1/centers/:id/settings': staffRoute(
    ['settings.write', 'settings.write_limited'],
    'center',
    (w, side) =>
      patch(`/api/v1/centers/${w.c(side).id}/settings`, {
        values: { long_stay_min: 180 },
        reason: 'Matrix settings check',
      }),
  ),
  'GET /api/v1/settings/global': staffRoute(['settings.read'], 'none', () =>
    get('/api/v1/settings/global'),
  ),
  // break_glass_max_min is an HQ key (settings.write at all centers).
  'PATCH /api/v1/settings/global': staffRoute(['settings.write'], 'hq', () =>
    patch('/api/v1/settings/global', {
      values: { break_glass_max_min: 240 },
      reason: 'Matrix settings check',
    }),
  ),

  // ---- Students and import ------------------------------------------------------------------------
  'GET /api/v1/students': staffRoute(['students.read'], 'center', (w, side) =>
    get(`/api/v1/students?center_id=${w.c(side).id}`),
  ),
  'POST /api/v1/students': staffRoute(['students.write'], 'center', async (w, side) =>
    post('/api/v1/students', {
      display_name: `Matrix Pupil ${u('').replace(/[0-9]/g, 'q')}`,
      short_display_name: 'Pupil',
      center_id: w.c(side).id,
      programs: [{ program_id: await w.program('MATH'), start_date: dhakaDate() }],
      confirm_not_duplicate: true,
    }),
  ),
  'GET /api/v1/students/duplicates': staffRoute(['students.read'], 'center', (w, side) =>
    get(`/api/v1/students/duplicates?name=Someone&center_id=${w.c(side).id}`),
  ),
  'GET /api/v1/students/counts': staffRoute(['students.read'], 'center', (w, side) =>
    get(`/api/v1/students/counts?center_id=${w.c(side).id}`),
  ),
  'GET /api/v1/students/:id': staffRoute(['students.read'], 'center', async (w, side) =>
    get(`/api/v1/students/${await w.student(side)}`),
  ),
  'PATCH /api/v1/students/:id': staffRoute(['students.write'], 'center', async (w, side) =>
    patch(`/api/v1/students/${await w.student(side)}`, {
      version: 1,
      short_display_name: 'Renamed',
    }),
  ),
  'GET /api/v1/students/:id/assignments': staffRoute(['students.read'], 'center', async (w, side) =>
    get(`/api/v1/students/${await w.student(side)}/assignments`),
  ),
  'GET /api/v1/students/:id/enrollments': staffRoute(['students.read'], 'center', async (w, side) =>
    get(`/api/v1/students/${await w.student(side)}/enrollments`),
  ),
  'POST /api/v1/students/:id/enrollments': staffRoute(
    ['students.write'],
    'center',
    async (w, side) =>
      post(`/api/v1/students/${await w.student(side)}/enrollments`, {
        program_id: await w.program('ENGLISH'),
        start_date: dhakaDate(),
      }),
  ),
  'PATCH /api/v1/students/:id/enrollments/:enrollmentId': staffRoute(
    ['students.write'],
    'center',
    async (w, side) => {
      const studentId = await w.student(side);
      const { rows } = await w.ownerQuery<{ enrollment_id: string }>(
        'SELECT enrollment_id FROM program_enrollment WHERE student_id = $1',
        [studentId],
      );
      return patch(`/api/v1/students/${studentId}/enrollments/${rows[0]!.enrollment_id}`, {
        end_date: dhakaDate(),
      });
    },
  ),
  // Transfer needs students.transfer at BOTH centers: only HQ.
  'POST /api/v1/students/:id/transfer': staffRoute(
    ['students.transfer'],
    'center',
    async (w, side) =>
      post(`/api/v1/students/${await w.student(side)}/transfer`, {
        to_center_id: w.c(side === 'own' ? 'other' : 'own').id,
        effective_date: dhakaDate(),
        reason: 'Matrix transfer check',
      }),
  ),
  'POST /api/v1/students/:id/merge': staffRoute(['students.merge'], 'center', async (w, side) =>
    post(`/api/v1/students/${await w.student(side)}/merge`, {
      merged_student_id: await w.student(side),
      reason: 'Matrix merge check',
    }),
  ),
  'GET /api/v1/imports': staffRoute(['students.import'], 'none', () => get('/api/v1/imports')),
  'POST /api/v1/imports': staffRoute(['students.import'], 'none', (w, side) =>
    post('/api/v1/imports', {
      file_name: 'matrix.csv',
      content_base64: Buffer.from(importCsv(w.c(side).code)).toString('base64'),
    }),
  ),
  'GET /api/v1/imports/:id': staffRoute(['students.import'], 'center', async (w, side) =>
    get(`/api/v1/imports/${(await w.importBatch(side)).id}`),
  ),
  'POST /api/v1/imports/:id/commit': staffRoute(['students.import'], 'center', async (w, side) => {
    const b = await w.importBatch(side);
    return post(`/api/v1/imports/${b.id}/commit`, {
      version: b.version,
      content_base64: Buffer.from(b.content).toString('base64'),
    });
  }),
  // Reversal of a dry-run batch that was never committed: 409 for whoever may reverse.
  'POST /api/v1/imports/:id/reversal': staffRoute(
    ['students.import'],
    'center',
    async (w, side) => {
      const b = await w.importBatch(side);
      return post(`/api/v1/imports/${b.id}/reversal`, {
        version: b.version,
        reason: 'Matrix reversal check',
      });
    },
    { ok: [409] },
  ),

  // ---- Credentials ---------------------------------------------------------------------------------
  'GET /api/v1/students/:id/credentials': staffRoute(
    ['credentials.read'],
    'center',
    async (w, side) => get(`/api/v1/students/${(await w.credential(side)).studentId}/credentials`),
  ),
  'POST /api/v1/students/:id/credentials': staffRoute(
    ['credentials.manage'],
    'center',
    async (w, side) =>
      post(`/api/v1/students/${await w.student(side)}/credentials`, { generate: true }),
  ),
  'POST /api/v1/credentials/:id/revocation': staffRoute(
    ['credentials.manage'],
    'center',
    async (w, side) =>
      post(`/api/v1/credentials/${(await w.credential(side)).credentialId}/revocation`, {
        reason: 'lost',
      }),
  ),
  'POST /api/v1/credentials/:id/state': staffRoute(
    ['credentials.manage'],
    'center',
    async (w, side) =>
      post(`/api/v1/credentials/${(await w.credential(side)).credentialId}/state`, {
        state: 'suspended',
        reason: 'Matrix suspension',
      }),
  ),
  'POST /api/v1/credentials/:id/replacement': staffRoute(
    ['credentials.manage'],
    'center',
    async (w, side) =>
      post(`/api/v1/credentials/${(await w.credential(side)).credentialId}/replacement`, {
        reason: 'damaged',
        generate: true,
      }),
  ),
  'POST /api/v1/credentials/lookup': staffRoute(['credentials.read'], 'center', async (w, side) =>
    post('/api/v1/credentials/lookup', {
      center_id: w.c(side).id,
      value: (await w.credential(side)).value,
      input: 'typed',
    }),
  ),

  // ---- Devices and stations ------------------------------------------------------------------------
  'POST /api/v1/devices/enrolment': staffRoute(['devices.enrol'], 'center', (w, side) =>
    post('/api/v1/devices/enrolment', { center_id: w.c(side).id, label: u('Matrix station ') }),
  ),
  'POST /api/v1/devices/enrolment/redeem': {
    auth: 'public',
    scope: 'none',
    build: async (w, side) => {
      const r = await w.admin.request(
        post('/api/v1/devices/enrolment', { center_id: w.c(side).id, label: u('Matrix redeem ') }),
      );
      return post('/api/v1/devices/enrolment/redeem', {
        pairing_code: r.json<{ pairing_code: string }>().pairing_code,
        app_version: '1.0.0',
      });
    },
  },
  'GET /api/v1/devices': staffRoute(['devices.read'], 'center', (w, side) =>
    get(`/api/v1/devices?center_id=${w.c(side).id}`),
  ),
  'GET /api/v1/devices/:id': staffRoute(['devices.read'], 'center', async (w, side) =>
    get(`/api/v1/devices/${(await w.device(side)).id}`),
  ),
  'PATCH /api/v1/devices/:id': staffRoute(['devices.manage'], 'center', async (w, side) => {
    const d = await w.device(side);
    return patch(`/api/v1/devices/${d.id}`, { version: d.version, label: u('Renamed ') });
  }),
  'POST /api/v1/devices/:id/revocation': staffRoute(
    ['devices.revoke'],
    'center',
    async (w, side) => {
      const d = await w.device(side);
      return post(`/api/v1/devices/${d.id}/revocation`, { version: d.version, reason: 'retired' });
    },
  ),
  'POST /api/v1/devices/:id/replacement': staffRoute(
    ['devices.enrol'],
    'center',
    async (w, side) => {
      const d = await w.device(side);
      return post(`/api/v1/devices/${d.id}/replacement`, { version: d.version });
    },
  ),
  'POST /api/v1/devices/:id/pairing-code': staffRoute(
    ['devices.enrol'],
    'center',
    async (w, side) => {
      const d = await w.device(side);
      return post(`/api/v1/devices/${d.id}/pairing-code`, { version: d.version });
    },
  ),
  'GET /api/v1/devices/:id/status-log': staffRoute(['devices.read'], 'center', async (w, side) =>
    get(`/api/v1/devices/${(await w.device(side)).id}/status-log`),
  ),
  'GET /api/v1/centers/:id/stations': staffRoute(['stations.status'], 'center', (w, side) =>
    get(`/api/v1/centers/${w.c(side).id}/stations`),
  ),
  'POST /api/v1/devices/:id/heartbeat': {
    auth: 'device',
    scope: 'center',
    build: (w, side) =>
      post(`/api/v1/devices/${w.c(side).station.deviceId}/heartbeat`, {
        app_version: '1.0.0',
        queue_depth: 0,
        persistence_granted: true,
        scanner_mode: 'keyboard_wedge',
        readiness: 'ready',
        device_time: ISO(),
      }),
  },
  'GET /api/v1/devices/:id/roster': {
    auth: 'device',
    scope: 'center',
    build: (w, side) => get(`/api/v1/devices/${w.c(side).station.deviceId}/roster`),
  },
  'POST /api/v1/scans': {
    auth: 'device',
    scope: 'center',
    build: async (w, side) => {
      const cred = await w.credential('own');
      const eventId = uuidv7();
      return {
        ...post('/api/v1/scans', {
          event_id: eventId,
          station_id: w.c(side).station.deviceId,
          occurred_at: ISO(),
          sequence: ++uniq,
          value: cred.value,
        }),
        headers: { 'idempotency-key': eventId },
      };
    },
  },

  // ---- Attendance ------------------------------------------------------------------------------------
  'GET /api/v1/centers/:id/present': staffRoute(['today.view'], 'center', (w, side) =>
    get(`/api/v1/centers/${w.c(side).id}/present`),
  ),
  'GET /api/v1/centers/:id/sessions': staffRoute(['attendance.read'], 'center', (w, side) =>
    get(`/api/v1/centers/${w.c(side).id}/sessions`),
  ),
  'GET /api/v1/sessions/:id': staffRoute(['attendance.read'], 'center', async (w, side) =>
    get(`/api/v1/sessions/${(await w.openSession(side)).sessionId}`),
  ),
  'GET /api/v1/centers/:id/unresolved-visits': staffRoute(
    ['attendance.day_close'],
    'center',
    (w, side) => get(`/api/v1/centers/${w.c(side).id}/unresolved-visits`),
  ),
  'POST /api/v1/sessions/:id/resolution': staffRoute(
    ['attendance.day_close'],
    'center',
    async (w, side) => {
      const s = await w.openSession(side);
      return post(`/api/v1/sessions/${s.sessionId}/resolution`, {
        resolution: 'departure_unknown',
        reason_code: 'missed_scan',
        version: s.version,
      });
    },
    // Roles without correction authority (HQ administrator) get 409 approval_required: the
    // authorization check passed, the corrections workflow decides.
    { ok: [200, 409] },
  ),
  'GET /api/v1/centers/:id/scans': staffRoute(['attendance.read'], 'center', (w, side) =>
    get(`/api/v1/centers/${w.c(side).id}/scans`),
  ),
  'GET /api/v1/centers/:id/test-card': staffRoute(['devices.manage'], 'center', async (w, side) => {
    await w.admin.request(post(`/api/v1/centers/${w.c(side).id}/test-card`, {}));
    return get(`/api/v1/centers/${w.c(side).id}/test-card`);
  }),
  'POST /api/v1/centers/:id/test-card': staffRoute(['devices.manage'], 'center', (w, side) =>
    post(`/api/v1/centers/${w.c(side).id}/test-card`, {}),
  ),
  'GET /api/v1/centers/:id/integrity-checks': staffRoute(['ops.read'], 'center', (w, side) =>
    get(`/api/v1/centers/${w.c(side).id}/integrity-checks`),
  ),

  // ---- Live ---------------------------------------------------------------------------------------------
  'GET /api/v1/centers/:id/stream': staffRoute(['today.view'], 'center', (w, side) => ({
    ...get(`/api/v1/centers/${w.c(side).id}/stream`),
    http: true,
  })),
  'GET /api/v1/centers/:id/today': staffRoute(['today.view'], 'center', (w, side) =>
    get(`/api/v1/centers/${w.c(side).id}/today`),
  ),
  'GET /api/v1/centers/:id/activity': staffRoute(['today.view'], 'center', (w, side) =>
    get(`/api/v1/centers/${w.c(side).id}/activity`),
  ),
  'GET /api/v1/centers/:id/attention': staffRoute(['today.view'], 'center', (w, side) =>
    get(`/api/v1/centers/${w.c(side).id}/attention`),
  ),
  'POST /api/v1/centers/:id/attention/:kind/:subject_id/acknowledgement': staffRoute(
    ['today.view'],
    'center',
    async (w, side) => {
      const item = await w.attentionItem(side);
      return post(
        `/api/v1/centers/${w.c(side).id}/attention/${item.kind}/${item.subjectId}/acknowledgement`,
        { note: 'Matrix ack' },
      );
    },
  ),
  'POST /api/v1/centers/:id/attention/:kind/:subject_id/resolution': staffRoute(
    ['today.view'],
    'center',
    async (w, side) => {
      const item = await w.attentionItem(side);
      return post(
        `/api/v1/centers/${w.c(side).id}/attention/${item.kind}/${item.subjectId}/resolution`,
        { note: 'Matrix resolve' },
      );
    },
  ),

  // ---- Corrections, periods, paper back-entry ----------------------------------------------------------
  'POST /api/v1/corrections': staffRoute(
    ['corrections.create', 'corrections.propose', 'attendance.manual_entry'],
    'center',
    async (w, side) =>
      post('/api/v1/corrections', {
        type: 'add_arrival',
        center_id: w.c(side).id,
        student_id: await w.student(side),
        arrival_time: hoursAgo(2),
        reason_code: 'missed_scan',
      }),
  ),
  'GET /api/v1/corrections': staffRoute(
    ['attendance.read', 'corrections.approve', 'reports.read'],
    'center',
    (w, side) => get(`/api/v1/corrections?center_id=${w.c(side).id}`),
  ),
  'GET /api/v1/corrections/:id': staffRoute(
    ['attendance.read', 'corrections.approve', 'reports.read'],
    'center',
    async (w, side) => get(`/api/v1/corrections/${await w.correction(side, 'pending')}`),
  ),
  'POST /api/v1/corrections/:id/approval': staffRoute(
    ['corrections.approve'],
    'center',
    async (w, side) =>
      post(`/api/v1/corrections/${await w.correction(side, 'pending')}/approval`, {
        note: 'Matrix approval note',
      }),
    {
      // BR-ATT-026: approval authority depends on the age of the record; a recent proposal is
      // approved at the center, the HQ administrator approves older changes only.
      expect: (a, side) =>
        a === 'anonymous'
          ? 401
          : a === 'station'
            ? 403
            : a === 'hq_admin'
              ? 403
              : !holds(a, 'corrections.approve')
                ? CENTER_SCOPED.includes(a) && side === 'other'
                  ? [403, 404]
                  : 403
                : CENTER_SCOPED.includes(a) && side === 'other'
                  ? 404
                  : 'ok',
    },
  ),
  'POST /api/v1/corrections/:id/rejection': staffRoute(
    ['corrections.approve'],
    'center',
    async (w, side) =>
      post(`/api/v1/corrections/${await w.correction(side, 'pending')}/rejection`, {
        note: 'Matrix rejection note',
      }),
    {
      // BR-ATT-026: approval authority depends on the age of the record; a recent proposal is
      // approved at the center, the HQ administrator approves older changes only.
      expect: (a, side) =>
        a === 'anonymous'
          ? 401
          : a === 'station'
            ? 403
            : a === 'hq_admin'
              ? 403
              : !holds(a, 'corrections.approve')
                ? CENTER_SCOPED.includes(a) && side === 'other'
                  ? [403, 404]
                  : 403
                : CENTER_SCOPED.includes(a) && side === 'other'
                  ? 404
                  : 'ok',
    },
  ),
  'POST /api/v1/corrections/:id/reversal': staffRoute(
    ['corrections.create', 'corrections.propose', 'attendance.manual_entry'],
    'center',
    async (w, side) =>
      post(`/api/v1/corrections/${await w.correction(side, 'applied')}/reversal`, {
        reason_code: 'staff_error',
        confirmed: true,
        version: 1,
      }),
  ),
  // Undo is reserved to the person who made the correction (a center lead fixture), FR-052.
  'POST /api/v1/corrections/:id/undo': staffRoute(
    ['corrections.create', 'corrections.propose', 'attendance.manual_entry'],
    'center',
    async (w, side) => post(`/api/v1/corrections/${await w.correction(side, 'applied')}/undo`, {}),
    { ok: [403] },
  ),
  'GET /api/v1/reporting-periods': staffRoute(['periods.read'], 'center', (w, side) =>
    get(`/api/v1/reporting-periods?center_id=${w.c(side).id}`),
  ),
  'POST /api/v1/centers/:id/reporting-periods/:month/lock': staffRoute(
    ['periods.lock'],
    'center',
    async (w, side) => {
      const month = lastMonth();
      const { rows } = await w.ownerQuery<{ version: number }>(
        `SELECT version FROM reporting_period WHERE center_id = $1 AND month = $2`,
        [w.c(side).id, month],
      );
      return post(`/api/v1/centers/${w.c(side).id}/reporting-periods/${month}/lock`, {
        version: rows[0]?.version ?? 1,
      });
    },
    { ok: [200, 409] },
  ),
  'POST /api/v1/centers/:id/reporting-periods/:month/unlock': staffRoute(
    ['periods.lock'],
    'center',
    (w, side) =>
      post(`/api/v1/centers/${w.c(side).id}/reporting-periods/${lastMonth()}/unlock`, {
        version: 1,
        note: 'Matrix unlock check',
      }),
    { ok: [200, 403, 409] },
  ),
  'GET /api/v1/reporting-periods/changes': staffRoute(['reports.read'], 'center', (w, side) =>
    get(`/api/v1/reporting-periods/changes?center_id=${w.c(side).id}&month=${thisMonth()}`),
  ),
  'POST /api/v1/centers/:id/paper-incidents': staffRoute(
    ['corrections.create', 'corrections.propose', 'attendance.manual_entry'],
    'center',
    (w, side) =>
      post(`/api/v1/centers/${w.c(side).id}/paper-incidents`, {
        incident_ref: u('PI-'),
        business_date: dhakaDate(),
      }),
  ),
  'GET /api/v1/centers/:id/paper-incidents': staffRoute(
    [
      'corrections.create',
      'corrections.propose',
      'attendance.manual_entry',
      'attendance.read',
      'corrections.approve',
      'reports.read',
    ],
    'center',
    (w, side) => get(`/api/v1/centers/${w.c(side).id}/paper-incidents`),
  ),
  'GET /api/v1/paper-incidents/:id': staffRoute(
    [
      'corrections.create',
      'corrections.propose',
      'attendance.manual_entry',
      'attendance.read',
      'corrections.approve',
      'reports.read',
    ],
    'center',
    async (w, side) => get(`/api/v1/paper-incidents/${(await w.incident(side)).id}`),
  ),
  'POST /api/v1/paper-incidents/:id/entries': staffRoute(
    ['corrections.create', 'corrections.propose', 'attendance.manual_entry'],
    'center',
    async (w, side) =>
      post(`/api/v1/paper-incidents/${(await w.incident(side)).id}/entries`, {
        rows: [{ row_ref: '1', student_id: await w.student(side), arrival_time: hoursAgo(1) }],
        dry_run: true,
      }),
  ),
  'POST /api/v1/paper-incidents/:id/closure': staffRoute(
    ['corrections.create', 'corrections.propose', 'attendance.manual_entry'],
    'center',
    async (w, side) => {
      const i = await w.incident(side);
      return post(`/api/v1/paper-incidents/${i.id}/closure`, { version: i.version });
    },
  ),

  // ---- History, reports, summaries, exports ---------------------------------------------------------
  'GET /api/v1/history/sessions': staffRoute(['attendance.read'], 'center', (w, side) =>
    get(`/api/v1/history/sessions?center_id=${w.c(side).id}`),
  ),
  'GET /api/v1/history/sessions/:id': staffRoute(['attendance.read'], 'center', async (w, side) =>
    get(`/api/v1/history/sessions/${(await w.openSession(side)).sessionId}`),
  ),
  'GET /api/v1/history/corrections': staffRoute(['attendance.read'], 'center', (w, side) =>
    get(`/api/v1/history/corrections?center_id=${w.c(side).id}`),
  ),
  'GET /api/v1/history/activity': staffRoute(['attendance.read'], 'center', (w, side) =>
    get(`/api/v1/history/activity?center_id=${w.c(side).id}`),
  ),
  'GET /api/v1/reports/daily-register': staffRoute(['reports.daily'], 'center', (w, side) =>
    get(`/api/v1/reports/daily-register?center_id=${w.c(side).id}`),
  ),
  'GET /api/v1/reports/unresolved-visits': staffRoute(['reports.read'], 'center', (w, side) =>
    get(`/api/v1/reports/unresolved-visits?center_id=${w.c(side).id}`),
  ),
  'GET /api/v1/reports/corrections-log': staffRoute(['reports.read'], 'center', (w, side) =>
    get(`/api/v1/reports/corrections-log?center_id=${w.c(side).id}`),
  ),
  'GET /api/v1/reports/rejected-scans': staffRoute(['reports.read'], 'center', (w, side) =>
    get(`/api/v1/reports/rejected-scans?center_id=${w.c(side).id}`),
  ),
  'GET /api/v1/attendance-summaries': staffRoute(['reports.read'], 'center', (w, side) =>
    get(`/api/v1/attendance-summaries?center_id=${w.c(side).id}&month=${lastMonth()}`),
  ),
  'POST /api/v1/attendance-summaries/regeneration': staffRoute(
    ['periods.lock'],
    'center',
    (w, side) =>
      post('/api/v1/attendance-summaries/regeneration', {
        center_id: w.c(side).id,
        month: lastMonth(),
      }),
  ),
  // Export needs exports.create AND the report permission (reports.daily for the daily register).
  'POST /api/v1/exports': {
    auth: 'user',
    scope: 'center',
    expect: (a, side) => {
      if (a === 'anonymous') return 401;
      if (a === 'station') return 403;
      if (!holds(a, 'exports.create') || !holds(a, 'reports.daily')) return 403;
      return CENTER_SCOPED.includes(a) && side === 'other' ? 404 : 'ok';
    },
    build: (w, side) =>
      post('/api/v1/exports', {
        center_id: w.c(side).id,
        report: 'daily_register',
        date: dhakaDate(),
        format: 'csv',
      }),
  },
  'GET /api/v1/exports': staffRoute(['exports.create'], 'none', () => get('/api/v1/exports')),
  // Exports are personal: another user's export is not found even for an HQ exporter.
  'GET /api/v1/exports/:id': {
    auth: 'user',
    scope: 'center',
    expect: (a) =>
      a === 'anonymous' ? 401 : a === 'station' ? 403 : holds(a, 'exports.create') ? 404 : 403,
    build: async (w, side) => get(`/api/v1/exports/${await w.exportOf(side)}`),
  },
  'GET /api/v1/exports/:id/file': {
    auth: 'user',
    scope: 'center',
    expect: (a) =>
      a === 'anonymous' ? 401 : a === 'station' ? 403 : holds(a, 'exports.create') ? 404 : 403,
    build: async (w, side) => get(`/api/v1/exports/${await w.exportOf(side)}/file`),
  },

  // ---- Audit -----------------------------------------------------------------------------------------
  'GET /api/v1/audit-log': staffRoute(['audit.read'], 'center', (w, side) =>
    get(`/api/v1/audit-log?center_id=${w.c(side).id}`),
  ),
  'GET /api/v1/audit-log/export': staffRoute(['audit.export'], 'center', (w, side) =>
    get(`/api/v1/audit-log/export?center_id=${w.c(side).id}`),
  ),
  'POST /api/v1/audit-log/verification': staffRoute(['audit.verify'], 'hq', () =>
    post('/api/v1/audit-log/verification', {}),
  ),
  'GET /api/v1/audit-log/digests': staffRoute(['audit.verify'], 'hq', () =>
    get('/api/v1/audit-log/digests'),
  ),

  // ---- Privacy ---------------------------------------------------------------------------------------
  'POST /api/v1/privacy-requests': staffRoute(['privacy.manage'], 'center', async (w, side) =>
    post('/api/v1/privacy-requests', {
      student_id: await w.student(side),
      type: 'access',
      requester: 'guardian',
      request_reference: u('DSR-'),
    }),
  ),
  'GET /api/v1/privacy-requests': staffRoute(['privacy.manage'], 'center', (w, side) =>
    get(`/api/v1/privacy-requests?center_id=${w.c(side).id}`),
  ),
  'GET /api/v1/privacy-requests/:id': staffRoute(['privacy.manage'], 'center', async (w, side) =>
    get(`/api/v1/privacy-requests/${(await w.privacyRequest(side)).id}`),
  ),
  'POST /api/v1/privacy-requests/:id/access-export': staffRoute(
    ['privacy.manage'],
    'center',
    async (w, side) =>
      post(`/api/v1/privacy-requests/${(await w.privacyRequest(side)).id}/access-export`),
  ),
  'POST /api/v1/privacy-requests/:id/completion': staffRoute(
    ['privacy.manage'],
    'center',
    async (w, side) => {
      const p = await w.privacyRequest(side);
      return post(`/api/v1/privacy-requests/${p.id}/completion`, {
        outcome: 'no_change',
        outcome_note: 'Matrix completion',
        version: p.version,
      });
    },
    { ok: [200, 409] },
  ),
  'POST /api/v1/privacy-requests/:id/rejection': staffRoute(
    ['privacy.manage'],
    'center',
    async (w, side) => {
      const p = await w.privacyRequest(side);
      return post(`/api/v1/privacy-requests/${p.id}/rejection`, {
        outcome_note: 'Matrix rejection',
        version: p.version,
      });
    },
  ),
  // Anonymisation is only possible for an erasure request; an access request answers 409/422.
  'POST /api/v1/privacy-requests/:id/anonymisation': staffRoute(
    ['privacy.manage'],
    'center',
    async (w, side) => {
      const p = await w.privacyRequest(side);
      return post(`/api/v1/privacy-requests/${p.id}/anonymisation`, {
        counsel_reference: 'Matrix counsel',
        confirm_student_id: p.studentId,
        version: p.version,
      });
    },
    { ok: [409, 422] },
  ),
  'GET /api/v1/privacy/consent-report': staffRoute(['students.read'], 'center', (w, side) =>
    get(`/api/v1/privacy/consent-report?center_id=${w.c(side).id}`),
  ),
  // Retention reports: privacy.manage or ops.read; starting a run: privacy.manage or ops.manage.
  'GET /api/v1/privacy/retention-policies': staffRoute(['privacy.manage', 'ops.read'], 'none', () =>
    get('/api/v1/privacy/retention-policies'),
  ),
  'GET /api/v1/privacy/retention-runs': staffRoute(['privacy.manage', 'ops.read'], 'none', () =>
    get('/api/v1/privacy/retention-runs'),
  ),
  'POST /api/v1/privacy/retention-runs': staffRoute(
    ['privacy.manage', 'ops.manage'],
    'hq',
    () => post('/api/v1/privacy/retention-runs', { mode: 'report' }),
    { ok: [202] },
  ),

  // ---- Operations ------------------------------------------------------------------------------------
  'GET /api/v1/ops/status': staffRoute(['ops.read'], 'none', () => get('/api/v1/ops/status')),
  'GET /api/v1/ops/fleet': staffRoute(['stations.status'], 'center', (w, side) =>
    get(`/api/v1/ops/fleet?center_id=${w.c(side).id}`),
  ),
  'GET /api/v1/ops/latency': staffRoute(['ops.read'], 'center', (w, side) =>
    get(`/api/v1/ops/latency?center_id=${w.c(side).id}`),
  ),
  'GET /api/v1/ops/availability': staffRoute(['ops.read'], 'center', (w, side) =>
    get(`/api/v1/ops/availability?from=${dhakaDate()}&to=${dhakaDate()}&center_id=${w.c(side).id}`),
  ),
};

describe('WP-H2 TEST-007 TC-SEC-001 authorization matrix (role x endpoint x own/other center)', () => {
  const ctx = useTestApp();
  const actors = {} as Record<Role, { user: TestUser; session: TestSession }>;
  let w: World;
  let port = 0;
  const results: Array<{ key: string; actor: ActorKey; side: Side; status: number; want: string }> =
    [];

  const homeCenter = (role: Role, A: string): string | null =>
    CENTER_SCOPED.includes(role) ? A : null;

  beforeAll(async () => {
    const db = ctx.ownerDb;
    const mkCenter = async (code: string): Promise<CenterFx> => {
      const c = await createCenter(db, { code });
      const dev = await createDevice(db, { centerId: c.centerId, label: `Station ${code}` });
      const lead = await createUser(db, ctx.config, {
        roles: [{ role: 'center_lead', centerId: c.centerId }],
        mfa: true,
      });
      const staff = await createUser(db, ctx.config, {
        roles: [{ role: 'center_staff', centerId: c.centerId }],
        mfa: true,
      });
      return {
        id: c.centerId,
        code: c.code,
        station: { deviceId: dev.deviceId, token: dev.token! },
        lead: await signIn(ctx.app, db, lead),
        staff: await signIn(ctx.app, db, staff),
      };
    };
    const A = await mkCenter('MATRIXA');
    const B = await mkCenter('MATRIXB');
    const adminUser = await createUser(db, ctx.config, {
      roles: [{ role: 'hq_admin', centerId: null }],
      mfa: true,
    });
    const admin = await signIn(ctx.app, db, adminUser);
    const programs = new Map<string, string>();

    for (const role of ROLES) {
      const user = await createUser(db, ctx.config, {
        roles: [{ role, centerId: homeCenter(role, A.id) }],
        mfa: true,
      });
      actors[role] = { user, session: await signIn(ctx.app, db, user) };
    }

    const c = (side: Side) => (side === 'own' ? A : B);
    const student = async (side: Side) =>
      (
        await createStudent(db, {
          centerId: c(side).id,
          createdBy: adminUser.userId,
          displayName: `Pupil ${u('x').replace(/[0-9]/g, 'z')}`,
        })
      ).studentId;
    const credential = async (side: Side) => {
      const studentId = await student(side);
      const cr = await createCredential(db, ctx.config, {
        studentId,
        centerId: c(side).id,
        createdBy: adminUser.userId,
      });
      return { ...cr, studentId };
    };
    const scan = async (side: Side, value: string) => {
      const eventId = uuidv7();
      const r = await ctx.app.inject({
        method: 'POST',
        url: '/api/v1/scans',
        headers: {
          authorization: `Bearer ${c(side).station.token}`,
          'idempotency-key': eventId,
        },
        payload: {
          event_id: eventId,
          station_id: c(side).station.deviceId,
          occurred_at: ISO(),
          sequence: ++uniq,
          value,
        },
      });
      if (r.statusCode !== 200) throw new Error(`scan failed ${r.statusCode} ${r.body}`);
    };
    const correctionFx = async (side: Side, kind: 'pending' | 'applied') => {
      const by = kind === 'pending' ? c(side).staff : c(side).lead;
      const r = await by.request(
        post('/api/v1/corrections', {
          type: 'add_arrival',
          center_id: c(side).id,
          student_id: await student(side),
          // Two days back: Center Staff can only propose (pending), a Center Lead applies it.
          arrival_time: hoursAgo(48),
          reason_code: 'missed_scan',
        }),
      );
      if (r.statusCode !== 201) throw new Error(`correction fixture ${r.statusCode} ${r.body}`);
      return r.json<{ correction_id: string }>().correction_id;
    };

    w = {
      A,
      B,
      admin,
      adminUser,
      c,
      student,
      credential,
      ownerQuery: <T>(sql: string, params: unknown[] = []) =>
        db.query<T & Record<string, unknown>>(sql, params) as Promise<{ rows: T[] }>,
      program: async (code: string) => {
        if (!programs.has(code)) programs.set(code, await getProgram(db, code));
        return programs.get(code)!;
      },
      openSession: async (side) => {
        const cr = await credential(side);
        await scan(side, cr.value);
        const { rows } = await db.query<{ session_id: string; version: number }>(
          `SELECT session_id, version FROM attendance_session WHERE student_id = $1`,
          [cr.studentId],
        );
        if (!rows[0]) throw new Error('no session after scan');
        return { sessionId: rows[0].session_id, version: rows[0].version, studentId: cr.studentId };
      },
      correction: correctionFx,
      incident: async (side) => {
        const r = await c(side).lead.request(
          post(`/api/v1/centers/${c(side).id}/paper-incidents`, {
            incident_ref: u('PI-'),
            business_date: dhakaDate(),
          }),
        );
        if (r.statusCode !== 201) throw new Error(`incident fixture ${r.statusCode} ${r.body}`);
        const b = r.json<{ incident_id: string; version: number }>();
        return { id: b.incident_id, version: b.version };
      },
      privacyRequest: async (side) => {
        const studentId = await student(side);
        const r = await admin.request(
          post('/api/v1/privacy-requests', {
            student_id: studentId,
            type: 'access',
            requester: 'guardian',
            request_reference: u('DSR-'),
          }),
        );
        if (r.statusCode !== 201) throw new Error(`privacy fixture ${r.statusCode} ${r.body}`);
        const b = r.json<{ request_id: string; version: number }>();
        return { id: b.request_id, version: b.version, studentId };
      },
      importBatch: async (side) => {
        const content = importCsv(c(side).code);
        const r = await admin.request(
          post('/api/v1/imports', {
            file_name: 'matrix.csv',
            content_base64: Buffer.from(content).toString('base64'),
          }),
        );
        if (r.statusCode !== 201 && r.statusCode !== 200)
          throw new Error(`import fixture ${r.statusCode} ${r.body}`);
        const b = r.json<{ batch_id: string; version: number }>();
        return { id: b.batch_id, version: b.version, content };
      },
      exportOf: async (side) => {
        const r = await c(side).lead.request(
          post('/api/v1/exports', {
            center_id: c(side).id,
            report: 'daily_register',
            date: dhakaDate(),
            format: 'csv',
          }),
        );
        if (r.statusCode !== 201) throw new Error(`export fixture ${r.statusCode} ${r.body}`);
        return r.json<{ export_id: string }>().export_id;
      },
      device: async (side) => {
        const d = await createDevice(db, { centerId: c(side).id, label: u('Matrix fixture ') });
        return { id: d.deviceId, version: 1 };
      },
      freshUser: (role, centerId) =>
        createUser(db, ctx.config, { roles: [{ role, centerId }], mfa: true }),
      attentionItem: async (side) => {
        // A station-reported assistance request (FR-011) is an attention item staff may act on.
        const subjectId = uuidv7();
        await db.query(
          `INSERT INTO attention_item (center_id, kind, source, subject_id, device_id)
           VALUES ($1, 'assistance', 'station_event', $2, $3)`,
          [c(side).id, subjectId, c(side).station.deviceId],
        );
        return { kind: 'assistance', subjectId };
      },
    };

    await ctx.app.services.live.start();
    await ctx.app.listen({ port: 0, host: '127.0.0.1' });
    port = (ctx.app.server.address() as AddressInfo).port;
  });

  afterAll(async () => {
    await ctx.app.services.live.stop();
  });

  /** Status line of a real HTTP request (SSE: the connection is dropped after the headers). */
  function httpStatus(url: string, headers: Record<string, string>): Promise<number> {
    return new Promise((resolve, reject) => {
      const req = httpRequest(
        { host: '127.0.0.1', port, path: url, method: 'GET', headers },
        (res) => {
          resolve(res.statusCode ?? 0);
          res.destroy();
          req.destroy();
        },
      );
      req.on('error', (e) => (e.message.includes('socket hang up') ? undefined : reject(e)));
      req.end();
    });
  }

  async function call(
    actor: ActorKey,
    side: Side,
    req: Req,
  ): Promise<{ status: number; code: string }> {
    const { fresh, http, ...opts } = req;
    const headers: Record<string, string> = { ...(opts.headers as Record<string, string>) };
    if (actor === 'station') headers.authorization = `Bearer ${w.A.station.token}`;
    if (isRole(actor)) {
      let session = actors[actor].session;
      if (fresh) {
        const user = await w.freshUser(actor, homeCenter(actor, w.A.id));
        session = await signIn(ctx.app, ctx.ownerDb, user);
      }
      headers.cookie = `${SESSION_COOKIE}=${session.cookie}`;
      if (opts.method !== 'GET') headers['x-csrf-token'] = session.csrf;
    }
    void side;
    if (http) return { status: await httpStatus(opts.url, headers), code: '' };
    const res = await ctx.app.inject({ ...opts, headers });
    let code = '';
    if (res.statusCode >= 400 && /json/.test(String(res.headers['content-type']))) {
      code = String(res.json<{ code?: string }>().code ?? '');
    }
    return { status: res.statusCode, code };
  }

  it('every registered route is classified in the expectation table (new routes fail CI)', () => {
    const registered = routeKeys(ctx.app.printRoutes({ commonPrefix: false }));
    const missing = registered.filter((k) => !(k in RULES));
    const stale = Object.keys(RULES).filter((k) => !registered.includes(k));
    expect(missing, 'routes without an authorization rule').toEqual([]);
    expect(stale, 'rules for routes that no longer exist').toEqual([]);
    expect(registered.length).toBeGreaterThan(100);
  });

  for (const key of Object.keys(RULES)) {
    it(`TC-SEC-001 ${key}`, async () => {
      const rule = RULES[key]!;
      const failures: string[] = [];
      for (const actor of ACTORS) {
        for (const side of ['own', 'other'] as const) {
          const want = expected(rule, actor, side);
          const req = await rule.build(w, side, actor);
          const { status, code } = await call(actor, side, req);
          results.push({ key, actor, side, status, want: want.join('|') });
          if (!want.includes(status)) {
            failures.push(`${actor}/${side}: got ${status} ${code}, want ${want.join('|')}`);
          }
        }
      }
      expect(failures, key).toEqual([]);
    });
  }

  it('NFR-049 zero unexpected allows across the matrix', () => {
    const unexpectedAllows = results.filter(
      (r) => r.status < 400 && !r.want.split('|').some((s) => Number(s) < 400),
    );
    expect(unexpectedAllows).toEqual([]);
  });
});
