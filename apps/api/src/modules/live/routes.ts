import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import {
  activityListResponseSchema,
  activityQuerySchema,
  attentionActionBodySchema,
  attentionItemParamSchema,
  attentionItemSchema,
  attentionListResponseSchema,
  attentionQuerySchema,
  streamQuerySchema,
  todayResponseSchema,
  uuidSchema,
} from '@bkl/contracts';
import { withTransaction } from '../../core/db/tx.ts';
import { notFound } from '../../core/errors/problem.ts';
import { requirePermission, txScope } from '../../core/rbac/authorize.ts';
import { activityFeed } from './activity.ts';
import { actOnAttention, attentionQueue, type AttentionAction } from './attention.ts';
import { today } from './today.ts';

const centerParams = z.strictObject({ id: uuidSchema });

/**
 * Live presence API (WP-C9; FR-036..FR-040, INTEGRATION_CONTRACTS §6). Every endpoint needs
 * `today.view` at the center (out of scope = 404).
 */
export function liveRoutes(app: FastifyInstance): void {
  const r = app.withTypeProvider<ZodTypeProvider>();
  const { db, settings, live } = app.services;

  r.get(
    '/centers/:id/stream',
    {
      schema: {
        tags: ['live'],
        summary: 'Live updates of a center (Server-Sent Events)',
        description:
          'text/event-stream. Events: scan, session.opened, session.closed, session.updated, ' +
          'station.status, attention.changed and a heartbeat every 15 s. Resume with the ' +
          'Last-Event-ID header or ?last_event_id= (missed events are replayed from the live feed). ' +
          'Clients refetch the affected REST resources on each event.',
        params: centerParams,
        querystring: streamQuerySchema,
      },
    },
    async (request, reply) => {
      const centerId = request.params.id;
      requirePermission(request, 'today.view', { centerId });
      const scope = txScope(request);
      const exists = await withTransaction(
        db,
        scope,
        async (tx) =>
          (await tx.query('SELECT 1 FROM center WHERE center_id = $1', [centerId])).rowCount === 1,
        { readOnly: true },
      );
      if (!exists) throw notFound();
      await live.stream(request, reply, centerId, scope);
      return reply;
    },
  );

  r.get(
    '/centers/:id/today',
    {
      schema: {
        tags: ['live'],
        summary: 'Today screen: status strip, needs attention, in the center now, recent activity',
        params: centerParams,
        response: { 200: todayResponseSchema },
      },
    },
    async (request) => {
      requirePermission(request, 'today.view', { centerId: request.params.id });
      return withTransaction(db, txScope(request), (tx) => today(tx, settings, request.params.id), {
        readOnly: true,
      });
    },
  );

  r.get(
    '/centers/:id/activity',
    {
      schema: {
        tags: ['live'],
        summary: 'Arrivals and departures feed with source marks (newest first)',
        params: centerParams,
        querystring: activityQuerySchema,
        response: { 200: activityListResponseSchema },
      },
    },
    async (request) => {
      requirePermission(request, 'today.view', { centerId: request.params.id });
      return withTransaction(
        db,
        txScope(request),
        (tx) => activityFeed(tx, settings, request.params.id, request.query),
        { readOnly: true },
      );
    },
  );

  r.get(
    '/centers/:id/attention',
    {
      schema: {
        tags: ['live'],
        summary: 'Needs-attention queue (oldest first) with the route to each fix',
        params: centerParams,
        querystring: attentionQuerySchema,
        response: { 200: attentionListResponseSchema },
      },
    },
    async (request) => {
      requirePermission(request, 'today.view', { centerId: request.params.id });
      return withTransaction(
        db,
        txScope(request),
        (tx) => attentionQueue(tx, settings, request.params.id, request.query),
        { readOnly: true },
      );
    },
  );

  const actions: Array<{ path: string; action: AttentionAction; summary: string }> = [
    {
      path: '/centers/:id/attention/:kind/:subject_id/acknowledgement',
      action: 'acknowledge',
      summary: 'Acknowledge a needs-attention item (someone is on it)',
    },
    {
      path: '/centers/:id/attention/:kind/:subject_id/resolution',
      action: 'resolve',
      summary: 'Dismiss a needs-attention item (not for station conditions or unresolved visits)',
    },
  ];
  for (const a of actions) {
    r.post(
      a.path,
      {
        schema: {
          tags: ['live'],
          summary: a.summary,
          params: attentionItemParamSchema,
          body: attentionActionBodySchema,
          response: { 200: attentionItemSchema },
        },
      },
      async (request) => {
        const { id: centerId, kind, subject_id: subjectId } = request.params;
        const user = requirePermission(request, 'today.view', { centerId });
        return withTransaction(db, txScope(request), (tx) =>
          actOnAttention(
            tx,
            settings,
            request,
            user,
            centerId,
            kind,
            subjectId,
            a.action,
            request.body?.note,
          ),
        );
      },
    );
  }
}
