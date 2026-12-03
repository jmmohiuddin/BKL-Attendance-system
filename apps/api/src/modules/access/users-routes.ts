import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import {
  accountAuditQuerySchema,
  accountAuditResponseSchema,
  addRolesBodySchema,
  createUserBodySchema,
  endRoleBodySchema,
  idParamSchema,
  listResponseSchema,
  meSchema,
  roleAssignmentParamsSchema,
  roleAssignmentSchema,
  staffUserSchema,
  updateOwnProfileBodySchema,
  updateUserBodySchema,
  usersListQuerySchema,
} from '@bkl/contracts';
import { withTransaction } from '../../core/db/tx.ts';
import { notFound } from '../../core/errors/problem.ts';
import {
  requirePermission,
  requireUser,
  scopedCenters,
  txScope,
} from '../../core/rbac/authorize.ts';
import { accountAudit } from './account-audit.ts';
import { buildMe } from './me.ts';
import {
  addRoles,
  createUser,
  endRole,
  getUser,
  listUsers,
  updateOwnProfile,
  updateUser,
  userVisibleInCenters,
} from './users-service.ts';

/** /users routes (INTEGRATION_CONTRACTS §3; HQ administrators). */
export function usersRoutes(app: FastifyInstance): void {
  const r = app.withTypeProvider<ZodTypeProvider>();
  const { db } = app.services;

  r.get(
    '/users',
    {
      schema: {
        tags: ['users'],
        summary: 'List staff accounts',
        querystring: usersListQuerySchema,
        response: { 200: listResponseSchema(staffUserSchema) },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'users.read');
      const scope = scopedCenters(user, 'users.read', request.query.center_id);
      return withTransaction(db, txScope(request), (tx) => listUsers(tx, request.query, scope), {
        readOnly: true,
      });
    },
  );

  r.get(
    '/users/account-audit',
    {
      schema: {
        tags: ['users'],
        summary: 'Staff account audit: roles, MFA state and last sign-in of every account',
        description:
          'NFR-046 / TC-NFR-014: periodic review that every HQ, administrator and support account is ' +
          'a named, individual account with MFA. scope=privileged (default) lists accounts holding ' +
          'hq_viewer, hq_admin, technical_admin or auditor; scope=all lists every account. Needs ' +
          'users.read for all centers.',
        querystring: accountAuditQuerySchema,
        response: { 200: accountAuditResponseSchema },
      },
    },
    async (request) => {
      requirePermission(request, 'users.read', { centerId: null });
      return withTransaction(db, txScope(request), (tx) => accountAudit(tx, request.query), {
        readOnly: true,
      });
    },
  );

  r.get(
    '/users/:id',
    {
      schema: {
        tags: ['users'],
        summary: 'Get a staff account with its role assignments',
        params: idParamSchema,
        response: { 200: staffUserSchema },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'users.read');
      const scope = scopedCenters(user, 'users.read');
      return withTransaction(
        db,
        txScope(request),
        async (tx) => {
          if (!scope.all && !(await userVisibleInCenters(tx, request.params.id, scope.centerIds)))
            throw notFound();
          const found = await getUser(tx, request.params.id);
          if (!found) throw notFound();
          return found;
        },
        { readOnly: true },
      );
    },
  );

  r.post(
    '/users',
    {
      schema: {
        tags: ['users'],
        summary: 'Create a staff account',
        description: 'The initial password must be changed at first sign-in.',
        body: createUserBodySchema,
        response: { 201: staffUserSchema },
      },
    },
    async (request, reply) => {
      const actor = requirePermission(request, 'users.manage', { centerId: null });
      const created = await withTransaction(db, txScope(request), (tx) =>
        createUser(tx, request, actor, request.body),
      );
      return reply.code(201).header('location', `/api/v1/users/${created.user_id}`).send(created);
    },
  );

  r.patch(
    '/users/me',
    {
      // Allowed while sign-in steps are pending: the language chosen on the sign-in page is saved
      // to the profile as soon as a session exists (FR-106).
      config: { auth: 'user_pending' },
      schema: {
        tags: ['users'],
        summary: "Change the signed-in user's own preferences (language)",
        description:
          'FR-106: the interface language is remembered per user. Returns the updated Me.',
        body: updateOwnProfileBodySchema,
        response: { 200: meSchema },
      },
    },
    async (request) => {
      const user = requireUser(request);
      return withTransaction(db, txScope(request), async (tx) => {
        await updateOwnProfile(tx, request, user.userId, request.body);
        // The principal was loaded before this change; reflect the new preference in the reply.
        return buildMe(tx, app.services.config, { ...user, locale: request.body.locale });
      });
    },
  );

  r.patch(
    '/users/:id',
    {
      schema: {
        tags: ['users'],
        summary: 'Update, deactivate, unlock or reset a staff account',
        description:
          'Deactivation and password/MFA resets end every session of the user immediately. Send `version` ' +
          'for optimistic locking.',
        params: idParamSchema,
        body: updateUserBodySchema,
        response: { 200: staffUserSchema },
      },
    },
    async (request) => {
      const actor = requirePermission(request, 'users.manage', { centerId: null });
      return withTransaction(db, txScope(request), (tx) =>
        updateUser(tx, request, actor, request.params.id, request.body),
      );
    },
  );

  r.post(
    '/users/:id/roles',
    {
      schema: {
        tags: ['users'],
        summary: 'Grant roles (effective-dated, center-scoped)',
        params: idParamSchema,
        body: addRolesBodySchema,
        response: { 200: staffUserSchema },
      },
    },
    async (request) => {
      const actor = requirePermission(request, 'users.manage', { centerId: null });
      return withTransaction(db, txScope(request), (tx) =>
        addRoles(tx, request, actor, request.params.id, request.body.roles, request.body.reason),
      );
    },
  );

  r.delete(
    '/users/:id/roles/:assignmentId',
    {
      schema: {
        tags: ['users'],
        summary: 'End a role assignment (end-dated, never deleted)',
        params: roleAssignmentParamsSchema,
        body: endRoleBodySchema.nullish(),
        response: { 200: roleAssignmentSchema },
      },
    },
    async (request) => {
      const actor = requirePermission(request, 'users.manage', { centerId: null });
      return withTransaction(db, txScope(request), (tx) =>
        endRole(
          tx,
          request,
          actor,
          request.params.id,
          request.params.assignmentId,
          request.body?.reason,
        ),
      );
    },
  );
}
