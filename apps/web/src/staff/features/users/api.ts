import {
  breakGlassGrantSchema,
  roleAssignmentSchema,
  staffUserSchema,
  type BreakGlassGrant,
  type CreateUserBody,
  type RoleAssignment,
  type RoleGrant,
  type StaffUser,
  type UpdateUserBody,
} from '@bkl/contracts';
import { api } from '../../../shared/api/index.ts';

/** Staff accounts, role assignments and break-glass (FR-071..FR-077, INTEGRATION_CONTRACTS §3). */

const path = (id: string) => `/users/${encodeURIComponent(id)}`;

export const usersApi = {
  get(id: string, signal?: AbortSignal): Promise<StaffUser> {
    return api.get(path(id), { schema: staffUserSchema, signal });
  },
  create(body: CreateUserBody): Promise<StaffUser> {
    return api.post('/users', body, { schema: staffUserSchema });
  },
  update(id: string, body: UpdateUserBody): Promise<StaffUser> {
    return api.patch(path(id), body, { schema: staffUserSchema });
  },
  addRoles(id: string, roles: RoleGrant[], reason?: string): Promise<StaffUser> {
    return api.post(
      `${path(id)}/roles`,
      { roles, ...(reason ? { reason } : {}) },
      { schema: staffUserSchema },
    );
  },
  endRole(id: string, assignmentId: string, reason?: string): Promise<RoleAssignment> {
    return api.delete(`${path(id)}/roles/${encodeURIComponent(assignmentId)}`, {
      body: reason ? { reason } : {},
      schema: roleAssignmentSchema,
    });
  },
};

export const breakGlassApi = {
  create(body: {
    reason: string;
    ticket_ref?: string;
    center_id: string | null;
    duration_min: number;
  }): Promise<BreakGlassGrant> {
    return api.post('/break-glass', body, { schema: breakGlassGrantSchema });
  },
  revoke(id: string, reason?: string): Promise<BreakGlassGrant> {
    return api.post(`/break-glass/${encodeURIComponent(id)}/revocation`, reason ? { reason } : {}, {
      schema: breakGlassGrantSchema,
    });
  },
};

/** 'YYYY-MM-DD' (Asia/Dhaka business date, UTC+06:00 all year) -> instant at the start of that day. */
export function startOfDay(date: string): string {
  return `${date}T00:00:00+06:00`;
}

/** 'YYYY-MM-DD' -> last second of that day (role valid until the end of the chosen day). */
export function endOfDay(date: string): string {
  return `${date}T23:59:59+06:00`;
}
