import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import {
  changeCredentialStateBodySchema,
  credentialIdParamsSchema,
  credentialLookupBodySchema,
  credentialLookupResponseSchema,
  credentialSchema,
  credentialsListQuerySchema,
  linkCredentialBodySchema,
  replaceCredentialBodySchema,
  replaceCredentialResponseSchema,
  revokeCredentialBodySchema,
  studentIdParamsSchema,
} from '@bkl/contracts';
import { withTransaction } from '../../core/db/tx.ts';
import { requirePermission, txScope } from '../../core/rbac/authorize.ts';
import { expectedVersion } from '../students/common.ts';
import {
  changeCredentialState,
  linkCredential,
  listStudentCredentials,
  lookupCredential,
  replaceCredential,
  revokeCredential,
} from './service.ts';

/** /students/{id}/credentials and /credentials/* (DOC-015 §6; FR-064..FR-068). */
export function credentialRoutes(app: FastifyInstance): void {
  const r = app.withTypeProvider<ZodTypeProvider>();
  const { db, config, settings } = app.services;
  const deps = { config, settings };

  r.get(
    '/students/:id/credentials',
    {
      schema: {
        tags: ['credentials'],
        summary: 'Codes of a student with assignment history (masked unless revealed)',
        params: studentIdParamsSchema,
        querystring: credentialsListQuerySchema,
        response: { 200: z.object({ items: z.array(credentialSchema) }) },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'credentials.read');
      const reveal = request.query.reveal === true;
      if (reveal) requirePermission(request, 'credentials.reveal');
      const items = await withTransaction(db, txScope(request), (tx) =>
        listStudentCredentials(tx, deps, request, user, request.params.id, reveal),
      );
      return { items };
    },
  );

  r.post(
    '/students/:id/credentials',
    {
      schema: {
        tags: ['credentials'],
        summary: 'Link a scanned, typed or generated code to a student',
        params: studentIdParamsSchema,
        body: linkCredentialBodySchema,
        response: { 201: credentialSchema },
      },
    },
    async (request, reply) => {
      const user = requirePermission(request, 'credentials.manage');
      const c = await withTransaction(db, txScope(request), (tx) =>
        linkCredential(tx, deps, request, user, request.params.id, request.body),
      );
      return reply.code(201).send(c);
    },
  );

  r.post(
    '/credentials/:id/revocation',
    {
      schema: {
        tags: ['credentials'],
        summary: 'Revoke a code with a reason (blocked immediately)',
        params: credentialIdParamsSchema,
        body: revokeCredentialBodySchema,
        response: { 200: credentialSchema },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'credentials.manage');
      const version = expectedVersion(request, request.body.version, false);
      return withTransaction(db, txScope(request), (tx) =>
        revokeCredential(tx, request, user, request.params.id, request.body, version),
      );
    },
  );

  r.post(
    '/credentials/:id/state',
    {
      schema: {
        tags: ['credentials'],
        summary: 'Activate, suspend, reactivate or retire a code',
        params: credentialIdParamsSchema,
        body: changeCredentialStateBodySchema,
        response: { 200: credentialSchema },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'credentials.manage');
      const version = expectedVersion(request, request.body.version, false);
      return withTransaction(db, txScope(request), (tx) =>
        changeCredentialState(tx, request, user, request.params.id, request.body, version),
      );
    },
  );

  r.post(
    '/credentials/:id/replacement',
    {
      schema: {
        tags: ['credentials'],
        summary: 'Replace a code: revoke it and issue a new one to the same student',
        params: credentialIdParamsSchema,
        body: replaceCredentialBodySchema,
        response: { 201: replaceCredentialResponseSchema },
      },
    },
    async (request, reply) => {
      const user = requirePermission(request, 'credentials.manage');
      const version = expectedVersion(request, request.body.version, false);
      const result = await withTransaction(db, txScope(request), (tx) =>
        replaceCredential(tx, deps, request, user, request.params.id, request.body, version),
      );
      return reply.code(201).send(result);
    },
  );

  r.post(
    '/credentials/lookup',
    {
      schema: {
        tags: ['credentials'],
        summary: 'Investigate a code: format, existence and owner (authorized staff only)',
        body: credentialLookupBodySchema,
        response: { 200: credentialLookupResponseSchema },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'credentials.read', {
        centerId: request.body.center_id,
      });
      return withTransaction(
        db,
        txScope(request),
        (tx) => lookupCredential(tx, deps, user, request.body),
        { readOnly: true },
      );
    },
  );
}
