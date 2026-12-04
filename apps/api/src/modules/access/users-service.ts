import type { FastifyRequest } from 'fastify';
import {
  CENTER_SCOPED_ROLES,
  HQ_WIDE_ROLES,
  roleRequiresMfa,
  type CreateUserBody,
  type Role,
  type RoleAssignment,
  type RoleGrant,
  type StaffUser,
  type UpdateOwnProfileBody,
  type UpdateUserBody,
} from '@bkl/contracts';
import { endUserSessions } from '../../core/auth/session.ts';
import type { UserPrincipal } from '../../core/auth/types.ts';
import { requestActor } from '../../core/audit/context.ts';
import { writeAudit } from '../../core/audit/writer.ts';
import type { Tx } from '../../core/db/tx.ts';
import { assertVersion, conflict, notFound, unprocessable } from '../../core/errors/problem.ts';
import { decodeCursor, page } from '../../core/http/pagination.ts';
import { isGenericLogin } from './account-audit.ts';
import { hashPassword } from './password-hash.ts';
import { checkPassword, passwordFieldErrors } from './password-policy.ts';

/** Staff accounts and role assignments (FR-071, FR-072, FR-074, FR-076; DOC-013 21.9/21.10). */

interface UserRow {
  user_id: string;
  login: string;
  display_name: string;
  locale: 'bn' | 'en';
  status: 'active' | 'deactivated';
  mfa_enrolled: boolean;
  must_change_password: boolean;
  last_sign_in_at: Date | null;
  locked_until: Date | null;
  created_at: Date;
  updated_at: Date;
  version: number;
}

interface RoleRow {
  role_assignment_id: string;
  user_id: string;
  role: Role;
  center_id: string | null;
  valid_from: Date;
  valid_to: Date | null;
  granted_by: string | null;
  active: boolean;
}

const USER_COLUMNS = `u.user_id, u.login, u.display_name, u.locale, u.status, (u.mfa_enrolled_at IS NOT NULL) AS mfa_enrolled,
  u.must_change_password, u.last_sign_in_at, u.locked_until, u.created_at, u.updated_at, u.version`;

const ROLE_COLUMNS = `ra.role_assignment_id, ra.user_id, ra.role, ra.center_id, ra.valid_from, ra.valid_to, ra.granted_by,
  (ra.valid_from <= now() AND (ra.valid_to IS NULL OR ra.valid_to > now())) AS active`;

export function toRoleAssignment(r: RoleRow): RoleAssignment {
  return {
    role_assignment_id: r.role_assignment_id,
    user_id: r.user_id,
    role: r.role,
    center_id: r.center_id,
    valid_from: r.valid_from.toISOString(),
    valid_to: r.valid_to?.toISOString() ?? null,
    granted_by: r.granted_by,
    active: r.active,
  };
}

function toStaffUser(u: UserRow, roles: RoleRow[], now: Date): StaffUser {
  const active = roles.filter((r) => r.active);
  return {
    user_id: u.user_id,
    login: u.login,
    display_name: u.display_name,
    locale: u.locale,
    status: u.status,
    mfa_enrolled: u.mfa_enrolled,
    mfa_required: active.some((r) => roleRequiresMfa(r.role)),
    must_change_password: u.must_change_password,
    last_sign_in_at: u.last_sign_in_at?.toISOString() ?? null,
    locked_until: u.locked_until && u.locked_until > now ? u.locked_until.toISOString() : null,
    created_at: u.created_at.toISOString(),
    updated_at: u.updated_at.toISOString(),
    version: u.version,
    roles: roles.map(toRoleAssignment),
  };
}

/** Role assignments that are current or future (ended ones are history, available via audit). */
async function rolesFor(tx: Tx, userIds: string[]): Promise<Map<string, RoleRow[]>> {
  const map = new Map<string, RoleRow[]>();
  if (userIds.length === 0) return map;
  const { rows } = await tx.query<RoleRow>(
    `SELECT ${ROLE_COLUMNS} FROM role_assignment ra
      WHERE ra.user_id = ANY($1::uuid[]) AND (ra.valid_to IS NULL OR ra.valid_to > now())
      ORDER BY ra.valid_from, ra.role_assignment_id`,
    [userIds],
  );
  for (const r of rows) {
    const list = map.get(r.user_id) ?? [];
    list.push(r);
    map.set(r.user_id, list);
  }
  return map;
}

async function now(tx: Tx): Promise<Date> {
  const { rows } = await tx.query<{ now: Date }>('SELECT now() AS now');
  return rows[0]!.now;
}

export interface ListUsersQuery {
  limit: number;
  cursor?: string | undefined;
  status?: 'active' | 'deactivated' | undefined;
  center_id?: string | undefined;
  role?: Role | undefined;
  q?: string | undefined;
}

/**
 * List users. `scope` restricts the list to users holding a role in the given centers (callers
 * without an all-centers grant).
 */
export async function listUsers(
  tx: Tx,
  query: ListUsersQuery,
  scope: { all: boolean; centerIds: string[] },
): Promise<{ items: StaffUser[]; next_cursor: string | null }> {
  const cursor = decodeCursor(query.cursor);
  const params: unknown[] = [];
  const where: string[] = [];
  const p = (v: unknown) => {
    params.push(v);
    return `$${params.length}`;
  };
  if (query.status) where.push(`u.status = ${p(query.status)}`);
  if (query.q) {
    const like = `%${query.q.toLowerCase().replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    where.push(`(u.login LIKE ${p(like)} OR lower(u.display_name) LIKE ${p(like)})`);
  }
  if (query.role || query.center_id || !scope.all) {
    const conds = [
      'ra.user_id = u.user_id',
      'ra.valid_from <= now()',
      '(ra.valid_to IS NULL OR ra.valid_to > now())',
    ];
    if (query.role) conds.push(`ra.role = ${p(query.role)}`);
    if (query.center_id) conds.push(`ra.center_id = ${p(query.center_id)}`);
    if (!scope.all) conds.push(`ra.center_id = ANY(${p(scope.centerIds)}::uuid[])`);
    where.push(`EXISTS (SELECT 1 FROM role_assignment ra WHERE ${conds.join(' AND ')})`);
  }
  if (cursor) where.push(`(u.login, u.user_id) > (${p(String(cursor.k))}, ${p(cursor.id)}::uuid)`);
  const sql = `SELECT ${USER_COLUMNS} FROM staff_user u
    ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
    ORDER BY u.login, u.user_id LIMIT ${p(query.limit + 1)}`;
  const { rows } = await tx.query<UserRow>(sql, params);
  const result = page(rows, query.limit, (r) => ({ k: r.login, id: r.user_id }));
  const roles = await rolesFor(
    tx,
    result.items.map((u) => u.user_id),
  );
  const t = await now(tx);
  return {
    items: result.items.map((u) => toStaffUser(u, roles.get(u.user_id) ?? [], t)),
    next_cursor: result.next_cursor,
  };
}

export async function getUser(
  tx: Tx,
  userId: string,
  forUpdate = false,
): Promise<StaffUser | null> {
  const { rows } = await tx.query<UserRow>(
    `SELECT ${USER_COLUMNS} FROM staff_user u WHERE u.user_id = $1 ${forUpdate ? 'FOR UPDATE' : ''}`,
    [userId],
  );
  const u = rows[0];
  if (!u) return null;
  const roles = await rolesFor(tx, [userId]);
  return toStaffUser(u, roles.get(userId) ?? [], await now(tx));
}

/** True when a non-all-centers caller may see the user (shares a center). */
export async function userVisibleInCenters(
  tx: Tx,
  userId: string,
  centerIds: string[],
): Promise<boolean> {
  const { rows } = await tx.query(
    `SELECT 1 FROM role_assignment ra
      WHERE ra.user_id = $1 AND ra.center_id = ANY($2::uuid[])
        AND ra.valid_from <= now() AND (ra.valid_to IS NULL OR ra.valid_to > now())
      LIMIT 1`,
    [userId, centerIds],
  );
  return rows.length > 0;
}

function grantErrors(
  grants: RoleGrant[],
  index0 = 0,
): { path: string; message: string; code?: string }[] {
  const errors: { path: string; message: string; code?: string }[] = [];
  grants.forEach((g, i) => {
    const at = `roles.${i + index0}`;
    if ((CENTER_SCOPED_ROLES as readonly string[]).includes(g.role) && !g.center_id) {
      errors.push({
        path: `${at}.center_id`,
        message: 'This role needs a center',
        code: 'center_required',
      });
    }
    if ((HQ_WIDE_ROLES as readonly string[]).includes(g.role) && g.center_id) {
      errors.push({
        path: `${at}.center_id`,
        message: 'This role applies to all centers',
        code: 'center_not_allowed',
      });
    }
    if (g.valid_to && g.valid_from && new Date(g.valid_to) <= new Date(g.valid_from)) {
      errors.push({
        path: `${at}.valid_to`,
        message: 'Must be after valid_from',
        code: 'invalid_range',
      });
    }
    if (g.valid_to && !g.valid_from && new Date(g.valid_to) <= new Date()) {
      errors.push({
        path: `${at}.valid_to`,
        message: 'Must be in the future',
        code: 'invalid_range',
      });
    }
  });
  return errors;
}

async function insertGrants(
  tx: Tx,
  request: FastifyRequest,
  actor: UserPrincipal | null,
  userId: string,
  grants: RoleGrant[],
  reason: string | undefined,
): Promise<RoleRow[]> {
  const errors = grantErrors(grants);
  const centerIds = [...new Set(grants.map((g) => g.center_id).filter((c): c is string => !!c))];
  if (centerIds.length > 0) {
    const { rows } = await tx.query<{ center_id: string }>(
      `SELECT center_id FROM center WHERE center_id = ANY($1::uuid[]) AND status = 'active'`,
      [centerIds],
    );
    const found = new Set(rows.map((r) => r.center_id));
    grants.forEach((g, i) => {
      if (g.center_id && !found.has(g.center_id)) {
        errors.push({
          path: `roles.${i}.center_id`,
          message: 'Unknown or inactive center',
          code: 'unknown_center',
        });
      }
    });
  }
  if (errors.length > 0) throw unprocessable('Invalid role assignment', errors, 'invalid_role');

  const out: RoleRow[] = [];
  for (const g of grants) {
    const { rows } = await tx.query<RoleRow>(
      `INSERT INTO role_assignment AS ra (user_id, role, center_id, valid_from, valid_to, granted_by)
       VALUES ($1, $2, $3, coalesce($4::timestamptz, now()), $5, $6)
       RETURNING ${ROLE_COLUMNS}`,
      [
        userId,
        g.role,
        g.center_id,
        g.valid_from ?? null,
        g.valid_to ?? null,
        actor?.userId ?? null,
      ],
    );
    const row = rows[0]!;
    out.push(row);
    await writeAudit(tx, {
      ...requestActor(request),
      action: 'user.role_granted',
      objectType: 'role_assignment',
      objectId: row.role_assignment_id,
      centerId: row.center_id,
      after: {
        user_id: userId,
        role: row.role,
        center_id: row.center_id,
        valid_from: row.valid_from.toISOString(),
        valid_to: row.valid_to?.toISOString() ?? null,
      },
      reason: reason ?? null,
    });
  }
  return out;
}

async function anyRoleRequiresMfa(
  tx: Tx,
  userId: string,
  extra: RoleGrant[] = [],
): Promise<boolean> {
  if (extra.some((g) => roleRequiresMfa(g.role))) return true;
  const { rows } = await tx.query<{ role: Role }>(
    `SELECT role FROM role_assignment WHERE user_id = $1 AND (valid_to IS NULL OR valid_to > now())`,
    [userId],
  );
  return rows.some((r) => roleRequiresMfa(r.role));
}

export async function createUser(
  tx: Tx,
  request: FastifyRequest,
  actor: UserPrincipal | null,
  body: CreateUserBody,
): Promise<StaffUser> {
  // FR-071: every account belongs to one named person; a generic login ("admin", "center1",
  // "hq-staff") is refused at creation. Logins cannot be renamed, so this is the only entry point.
  if (isGenericLogin(body.login)) {
    throw unprocessable(
      'The login must name the person (individual accounts only)',
      [
        {
          path: 'login',
          message: 'A generic login such as admin or center1 is not allowed',
          code: 'generic_login',
        },
      ],
      'generic_login',
    );
  }
  const violations = checkPassword(body.initial_password, {
    login: body.login,
    displayName: body.display_name,
    mfa: body.roles.some((g) => roleRequiresMfa(g.role)),
  });
  if (violations.length > 0) {
    throw unprocessable(
      'The initial password does not meet the password policy',
      passwordFieldErrors('initial_password', violations),
      'password_policy',
    );
  }
  const errors = grantErrors(body.roles);
  if (errors.length > 0) throw unprocessable('Invalid role assignment', errors, 'invalid_role');
  const exists = await tx.query('SELECT 1 FROM staff_user WHERE login = $1', [body.login]);
  if (exists.rows.length > 0)
    throw conflict('A user with this login already exists', 'login_taken');

  const passwordHash = await hashPassword(body.initial_password);
  const { rows } = await tx.query<{ user_id: string }>(
    `INSERT INTO staff_user (login, display_name, locale, password_hash, must_change_password, created_by)
     VALUES ($1, $2, $3, $4, true, $5) RETURNING user_id`,
    [body.login, body.display_name, body.locale, passwordHash, actor?.userId ?? null],
  );
  const userId = rows[0]!.user_id;
  await writeAudit(tx, {
    ...requestActor(request),
    action: 'user.created',
    objectType: 'staff_user',
    objectId: userId,
    after: {
      login: body.login,
      locale: body.locale,
      roles: body.roles.map((r) => ({ role: r.role, center_id: r.center_id })),
    },
  });
  await insertGrants(tx, request, actor, userId, body.roles, undefined);
  const user = await getUser(tx, userId);
  return user!;
}

export async function updateUser(
  tx: Tx,
  request: FastifyRequest,
  actor: UserPrincipal,
  userId: string,
  body: UpdateUserBody,
): Promise<StaffUser> {
  const current = await getUser(tx, userId, true);
  if (!current) throw notFound();
  assertVersion(body.version, current.version);

  const sets: string[] = [];
  const params: unknown[] = [userId];
  const set = (col: string, v: unknown) => {
    params.push(v);
    sets.push(`${col} = $${params.length}`);
  };
  const before: Record<string, unknown> = {};
  const after: Record<string, unknown> = {};
  let endReason: 'user_deactivated' | 'admin_revoked' | 'mfa_reset' | null = null;

  if (body.display_name !== undefined && body.display_name !== current.display_name) {
    set('display_name', body.display_name);
    before.display_name_changed = true;
    after.display_name_changed = true;
  }
  if (body.locale !== undefined) {
    // FR-106: an explicit language on the account replaces the center default, also when it equals
    // the stored value of an account that still follows the default (locale_saved = false).
    const saved =
      (
        await tx.query<{ locale_saved: boolean }>(
          'SELECT locale_saved FROM staff_user WHERE user_id = $1',
          [userId],
        )
      ).rows[0]?.locale_saved ?? true;
    if (body.locale !== current.locale || !saved) {
      set('locale', body.locale);
      sets.push('locale_saved = true');
      before.locale = current.locale;
      after.locale = body.locale;
      if (!saved) {
        before.locale_saved = false;
        after.locale_saved = true;
      }
    }
  }
  if (body.status !== undefined && body.status !== current.status) {
    if (body.status === 'deactivated' && userId === actor.userId) {
      throw conflict('You cannot deactivate your own account', 'cannot_deactivate_self');
    }
    set('status', body.status);
    if (body.status === 'deactivated') {
      sets.push('deactivated_at = now()');
      set('deactivated_by', actor.userId);
      endReason = 'user_deactivated';
    } else {
      sets.push('deactivated_at = NULL', 'deactivated_by = NULL');
    }
    before.status = current.status;
    after.status = body.status;
  }
  if (body.reset_password !== undefined) {
    const violations = checkPassword(body.reset_password, {
      login: current.login,
      displayName: current.display_name,
      mfa: current.mfa_enrolled || (await anyRoleRequiresMfa(tx, userId)),
    });
    if (violations.length > 0) {
      throw unprocessable(
        'The password does not meet the password policy',
        passwordFieldErrors('reset_password', violations),
        'password_policy',
      );
    }
    set('password_hash', await hashPassword(body.reset_password));
    sets.push('password_changed_at = now()', 'must_change_password = true');
    after.password_reset = true;
    endReason ??= 'admin_revoked';
  }
  if (body.reset_mfa) {
    sets.push(
      'mfa_secret_enc = NULL',
      'mfa_enrolled_at = NULL',
      'mfa_pending_secret_enc = NULL',
      'mfa_last_used_step = NULL',
    );
    after.mfa_reset = true;
    endReason ??= 'mfa_reset';
  }
  if (body.unlock) {
    sets.push('locked_until = NULL', 'failed_sign_in_count = 0', 'last_failed_sign_in_at = NULL');
    after.unlocked = true;
  }

  if (sets.length > 0) {
    await tx.query(`UPDATE staff_user SET ${sets.join(', ')} WHERE user_id = $1`, params);
  }
  let sessionsEnded = 0;
  if (endReason) sessionsEnded = await endUserSessions(tx, userId, endReason);
  if (endReason === 'user_deactivated') {
    // Deactivation also ends any active break-glass grant.
    await tx.query(
      `UPDATE break_glass_grant SET ended_at = now(), ended_by = $2
        WHERE user_id = $1 AND ended_at IS NULL AND expires_at > now()`,
      [userId, actor.userId],
    );
  }
  if (sets.length > 0 || endReason) {
    await writeAudit(tx, {
      ...requestActor(request),
      action:
        body.status === 'deactivated' && current.status !== 'deactivated'
          ? 'user.deactivated'
          : 'user.updated',
      objectType: 'staff_user',
      objectId: userId,
      before,
      after: { ...after, sessions_ended: sessionsEnded },
      reason: body.reason ?? null,
    });
  }
  return (await getUser(tx, userId))!;
}

export async function addRoles(
  tx: Tx,
  request: FastifyRequest,
  actor: UserPrincipal,
  userId: string,
  grants: RoleGrant[],
  reason: string | undefined,
): Promise<StaffUser> {
  const user = await getUser(tx, userId, true);
  if (!user) throw notFound();
  if (user.status !== 'active') throw conflict('The account is deactivated', 'user_deactivated');
  await insertGrants(tx, request, actor, userId, grants, reason);
  // Permissions are recomputed on every request; a newly required second factor applies at the next
  // sign-in (existing sessions keep their state until then).
  return (await getUser(tx, userId))!;
}

export async function endRole(
  tx: Tx,
  request: FastifyRequest,
  actor: UserPrincipal,
  userId: string,
  assignmentId: string,
  reason: string | undefined,
): Promise<RoleAssignment> {
  const { rows } = await tx.query<RoleRow>(
    `SELECT ${ROLE_COLUMNS} FROM role_assignment ra
      WHERE ra.role_assignment_id = $1 AND ra.user_id = $2 FOR UPDATE`,
    [assignmentId, userId],
  );
  const current = rows[0];
  if (!current) throw notFound();
  if (current.valid_to && current.valid_to <= new Date()) {
    throw conflict('The role assignment has already ended', 'role_already_ended');
  }
  if (userId === actor.userId && current.role === 'hq_admin') {
    throw conflict('You cannot remove your own administrator role', 'cannot_remove_own_admin');
  }
  // A future assignment is ended at its start (valid_to must stay after valid_from).
  const { rows: updated } = await tx.query<RoleRow>(
    `UPDATE role_assignment ra SET valid_to = greatest(now(), ra.valid_from + interval '1 microsecond'),
            ended_by = $2, end_reason = $3
      WHERE ra.role_assignment_id = $1
      RETURNING ${ROLE_COLUMNS}`,
    [assignmentId, actor.userId, reason ?? null],
  );
  const row = updated[0]!;
  const ended = await endUserSessions(tx, userId, 'role_changed');
  await writeAudit(tx, {
    ...requestActor(request),
    action: 'user.role_ended',
    objectType: 'role_assignment',
    objectId: assignmentId,
    centerId: row.center_id,
    before: { valid_to: current.valid_to?.toISOString() ?? null },
    after: {
      user_id: userId,
      role: row.role,
      valid_to: row.valid_to?.toISOString() ?? null,
      sessions_ended: ended,
    },
    reason: reason ?? null,
  });
  return toRoleAssignment(row);
}

/**
 * The signed-in user's own preferences (PATCH /users/me, FR-106). Audited like every other change
 * (DOC-015 §17); a request that changes nothing writes nothing.
 */
export async function updateOwnProfile(
  tx: Tx,
  request: FastifyRequest,
  userId: string,
  body: UpdateOwnProfileBody,
): Promise<void> {
  const { rows } = await tx.query<{ locale: string; locale_saved: boolean }>(
    `SELECT locale, locale_saved FROM staff_user WHERE user_id = $1 FOR UPDATE`,
    [userId],
  );
  const current = rows[0];
  if (!current) throw notFound('User not found');
  // A user who never chose a language follows the center default (FR-106): choosing the stored
  // value explicitly is still a change, because it stops following the default.
  if (current.locale === body.locale && current.locale_saved) return;
  await tx.query(`UPDATE staff_user SET locale = $2, locale_saved = true WHERE user_id = $1`, [
    userId,
    body.locale,
  ]);
  await writeAudit(tx, {
    ...requestActor(request),
    action: 'user.locale_changed',
    objectType: 'staff_user',
    objectId: userId,
    before: { locale: current.locale, locale_saved: current.locale_saved },
    after: { locale: body.locale, locale_saved: true },
  });
}
