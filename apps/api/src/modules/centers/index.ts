import type { FastifyInstance, FastifyPluginAsync } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import {
  centerSchema,
  centerSettingsResponseSchema,
  centersListQuerySchema,
  createCenterBodySchema,
  idParamSchema,
  listResponseSchema,
  programSchema,
  settingEntrySchema,
  updateCenterBodySchema,
  updateCenterSettingsBodySchema,
  updateGlobalSettingsBodySchema,
} from '@bkl/contracts';
import { withTransaction } from '../../core/db/tx.ts';
import { notFound } from '../../core/errors/problem.ts';
import {
  requirePermission,
  requireUser,
  scopedCenters,
  txScope,
} from '../../core/rbac/authorize.ts';
import type { ModuleDefinition } from '../registry.ts';
import {
  changeSettings,
  createCenter,
  getCenter,
  globalSettingsResponse,
  listCenters,
  listPrograms,
  settingsResponse,
  updateCenter,
} from './service.ts';

/** Module 'centers': centers, programs and settings (FR-069, FR-034). */

const globalSettingsResponseSchema = z.object({
  config_version: z.number().int(),
  settings: z.array(settingEntrySchema),
});

function routes(app: FastifyInstance): void {
  const r = app.withTypeProvider<ZodTypeProvider>();
  const { db, settings } = app.services;

  r.get(
    '/centers',
    {
      schema: {
        tags: ['centers'],
        summary: 'List centers in scope',
        querystring: centersListQuerySchema,
        response: { 200: listResponseSchema(centerSchema) },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'centers.read');
      const scope = scopedCenters(user, 'centers.read');
      return withTransaction(db, txScope(request), (tx) => listCenters(tx, request.query, scope), {
        readOnly: true,
      });
    },
  );

  r.get(
    '/centers/:id',
    {
      schema: {
        tags: ['centers'],
        summary: 'Get a center',
        params: idParamSchema,
        response: { 200: centerSchema },
      },
    },
    async (request) => {
      requirePermission(request, 'centers.read', { centerId: request.params.id });
      const c = await withTransaction(
        db,
        txScope(request),
        (tx) => getCenter(tx, request.params.id),
        {
          readOnly: true,
        },
      );
      if (!c) throw notFound();
      return c;
    },
  );

  r.post(
    '/centers',
    {
      schema: {
        tags: ['centers'],
        summary: 'Create a center (HQ administrator)',
        body: createCenterBodySchema,
        response: { 201: centerSchema },
      },
    },
    async (request, reply) => {
      requirePermission(request, 'centers.manage', { centerId: null });
      const c = await withTransaction(db, txScope(request), (tx) =>
        createCenter(tx, request, request.body),
      );
      return reply.code(201).header('location', `/api/v1/centers/${c.center_id}`).send(c);
    },
  );

  r.patch(
    '/centers/:id',
    {
      schema: {
        tags: ['centers'],
        summary: 'Update a center (HQ administrator)',
        params: idParamSchema,
        body: updateCenterBodySchema,
        response: { 200: centerSchema },
      },
    },
    async (request) => {
      requirePermission(request, 'centers.manage', { centerId: request.params.id });
      return withTransaction(db, txScope(request), (tx) =>
        updateCenter(tx, request, request.params.id, request.body),
      );
    },
  );

  r.get(
    '/programs',
    {
      schema: {
        tags: ['centers'],
        summary: 'List programs',
        response: { 200: z.object({ items: z.array(programSchema) }) },
      },
    },
    async (request) => {
      requirePermission(request, 'centers.read');
      const items = await withTransaction(db, txScope(request), (tx) => listPrograms(tx), {
        readOnly: true,
      });
      return { items };
    },
  );

  r.get(
    '/centers/:id/settings',
    {
      schema: {
        tags: ['centers'],
        summary: 'Effective settings of a center (with origin, version and editability)',
        params: idParamSchema,
        response: { 200: centerSettingsResponseSchema },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'settings.read', { centerId: request.params.id });
      return withTransaction(
        db,
        txScope(request),
        async (tx) => {
          if (!(await getCenter(tx, request.params.id))) throw notFound();
          return settingsResponse(
            user,
            request.params.id,
            await settings.resolve(tx, request.params.id),
          );
        },
        { readOnly: true },
      );
    },
  );

  r.patch(
    '/centers/:id/settings',
    {
      schema: {
        tags: ['centers'],
        summary: 'Change center settings (versioned; Center Lead within HQ limits)',
        params: idParamSchema,
        body: updateCenterSettingsBodySchema,
        response: { 200: centerSettingsResponseSchema },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'settings.read', { centerId: request.params.id });
      return withTransaction(db, txScope(request), async (tx) => {
        if (!(await getCenter(tx, request.params.id))) throw notFound();
        const resolved = await changeSettings(
          tx,
          request,
          user,
          settings,
          request.params.id,
          request.body,
        );
        return settingsResponse(user, request.params.id, resolved);
      });
    },
  );

  r.get(
    '/settings/global',
    {
      schema: {
        tags: ['centers'],
        summary: 'Global setting defaults',
        response: { 200: globalSettingsResponseSchema },
      },
    },
    async (request) => {
      const user = requireUser(request);
      requirePermission(request, 'settings.read');
      return withTransaction(
        db,
        txScope(request),
        async (tx) => globalSettingsResponse(user, await settings.resolve(tx, null)),
        {
          readOnly: true,
        },
      );
    },
  );

  r.patch(
    '/settings/global',
    {
      schema: {
        tags: ['centers'],
        summary:
          'Change global setting defaults (HQ administrator; system keys: technical administrator)',
        body: updateGlobalSettingsBodySchema,
        response: { 200: globalSettingsResponseSchema },
      },
    },
    async (request) => {
      const user = requireUser(request);
      return withTransaction(db, txScope(request), async (tx) => {
        const resolved = await changeSettings(tx, request, user, settings, null, {
          ...request.body,
          reset: [],
        });
        return globalSettingsResponse(user, resolved);
      });
    },
  );
}

const plugin: FastifyPluginAsync = (app) => {
  routes(app);
  return Promise.resolve();
};

export const centersModule: ModuleDefinition = { name: 'centers', plugin };

export { getCenter } from './service.ts';
