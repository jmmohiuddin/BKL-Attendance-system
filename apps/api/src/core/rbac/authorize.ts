import type { FastifyRequest } from 'fastify';
import {
  BREAK_GLASS_PERMISSIONS,
  PERMISSIONS,
  ROLE_PERMISSIONS,
  type Permission,
} from '@bkl/contracts';
import { forbidden, mfaRequired, notFound, unauthenticated } from '../errors/problem.ts';
import type { TxScope } from '../db/tx.ts';
import { emitSecurityEvent } from '../audit/security-events.ts';
import type {
  AccessScope,
  ActiveBreakGlass,
  ActiveRole,
  DevicePrincipal,
  Principal,
  UserPrincipal,
} from '../auth/types.ts';

/**
 * Authorization helpers for every module (FR-072, API-005, SEC-006). Deny by default; scope comes from
 * role assignments; an object in a center outside the caller's scope is reported as 404 (not 403) so
 * that its existence is not revealed (DOC-015 §10).
 */

export function computeAccess(
  roles: readonly ActiveRole[],
  breakGlass: ActiveBreakGlass | null,
): AccessScope {
  const perms = new Map<Permission, 'all' | Set<string>>();
  const grant = (perm: Permission, centerId: string | null) => {
    const cur = perms.get(perm);
    if (cur === 'all') return;
    if (centerId === null) {
      perms.set(perm, 'all');
      return;
    }
    if (cur) cur.add(centerId);
    else perms.set(perm, new Set([centerId]));
  };
  let allCenters = false;
  const centers = new Set<string>();
  for (const r of roles) {
    for (const p of ROLE_PERMISSIONS[r.role]) grant(p, r.centerId);
    if (r.centerId === null) allCenters = true;
    else centers.add(r.centerId);
  }
  if (breakGlass && roles.some((r) => r.role === 'technical_admin')) {
    for (const p of BREAK_GLASS_PERMISSIONS) grant(p, breakGlass.centerId);
    if (breakGlass.centerId === null) allCenters = true;
    else centers.add(breakGlass.centerId);
  }
  return { permissions: perms, allCenters, centerIds: [...centers].sort() };
}

export function permissionList(access: AccessScope): Permission[] {
  return [...access.permissions.keys()].sort();
}

/** 'all', a list of center ids, or [] when the permission is not held. */
export function permissionCenters(principal: UserPrincipal, perm: Permission): 'all' | string[] {
  const p = principal.access.permissions.get(perm);
  if (!p) return [];
  return p === 'all' ? 'all' : [...p];
}

export function hasPermission(
  principal: Principal | null,
  perm: Permission,
  centerId?: string,
): boolean {
  if (!principal || principal.kind !== 'user') return false;
  const p = principal.access.permissions.get(perm);
  if (!p) return false;
  if (centerId === undefined || p === 'all') return true;
  return p.has(centerId);
}

export function requireUser(request: FastifyRequest): UserPrincipal {
  const p = request.principal;
  if (!p) throw unauthenticated();
  if (p.kind !== 'user')
    throw forbidden('Station credentials cannot call staff endpoints', 'device_not_allowed');
  return p;
}

export function requireDevice(request: FastifyRequest): DevicePrincipal {
  const p = request.principal;
  if (!p) throw unauthenticated();
  if (p.kind !== 'device')
    throw forbidden('This endpoint is for enrolled stations only', 'user_not_allowed');
  return p;
}

export interface PermissionOptions {
  /** Center the object belongs to; out-of-scope -> 404. */
  centerId?: string | null;
}

/**
 * Security event for a request that named a center outside the caller's scope (SEC-028: "access
 * denied for another center" alerts on any occurrence; possible ID probing, T-01). The client still
 * gets a plain 404.
 */
function crossCenterDenied(
  request: FastifyRequest | null,
  user: UserPrincipal,
  perm: Permission,
  centerId: string,
): void {
  emitSecurityEvent(
    {
      action: 'access.cross_center_denied',
      actorType: 'user',
      actorId: user.userId,
      centerId,
      permission: perm,
      requestId: request ? String(request.id) : null,
    },
    request ? request.log : undefined,
  );
}

/**
 * Check a permission for the current request. Throws:
 *  - 401 unauthenticated when there is no principal
 *  - 403 forbidden for station credentials or when the permission is not held at all
 *  - 404 not-found when the permission is held but not for the requested center
 *  - 401 mfa-required when the permission needs a verified second factor in this session
 */
export function requirePermission(
  request: FastifyRequest,
  perm: Permission,
  opts: PermissionOptions = {},
): UserPrincipal {
  const user = requireUser(request);
  const scope = user.access.permissions.get(perm);
  if (!scope) throw forbidden(undefined, 'missing_permission');
  if (
    opts.centerId !== undefined &&
    opts.centerId !== null &&
    scope !== 'all' &&
    !scope.has(opts.centerId)
  ) {
    crossCenterDenied(request, user, perm, opts.centerId);
    throw notFound();
  }
  if (opts.centerId === null && scope !== 'all') {
    // HQ-wide object (no center) requires an all-centers grant.
    throw forbidden(undefined, 'hq_scope_required');
  }
  if (PERMISSIONS[perm].requiresMfa && user.mfaState !== 'verified') {
    throw mfaRequired('mfa_step_up_required');
  }
  return user;
}

/**
 * Centers to filter a list by for `perm`, optionally narrowed to a requested center (center switcher,
 * FR-070). A requested center outside scope -> 404.
 */
export function scopedCenters(
  user: UserPrincipal,
  perm: Permission,
  requestedCenterId?: string,
): { all: boolean; centerIds: string[] } {
  const scope = user.access.permissions.get(perm);
  if (!scope) throw forbidden(undefined, 'missing_permission');
  if (requestedCenterId) {
    if (scope !== 'all' && !scope.has(requestedCenterId)) {
      crossCenterDenied(null, user, perm, requestedCenterId);
      throw notFound();
    }
    return { all: false, centerIds: [requestedCenterId] };
  }
  return scope === 'all' ? { all: true, centerIds: [] } : { all: false, centerIds: [...scope] };
}

/** Transaction (RLS) scope for a principal. */
export function txScopeForPrincipal(principal: Principal | null, requestId?: string): TxScope {
  if (!principal) return { allCenters: false, centerIds: [], actor: 'anonymous', requestId };
  if (principal.kind === 'device') {
    return {
      allCenters: false,
      centerIds: [principal.centerId],
      actor: `device:${principal.deviceId}`,
      requestId,
    };
  }
  return {
    allCenters: principal.access.allCenters,
    centerIds: principal.access.centerIds,
    actor: `user:${principal.userId}`,
    requestId,
  };
}

/** Transaction scope for the current request. */
export function txScope(request: FastifyRequest): TxScope {
  return txScopeForPrincipal(request.principal, String(request.id));
}
