import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import {
  auditDigestSchema,
  auditDigestsQuerySchema,
  auditEntrySchema,
  auditExportQuerySchema,
  auditLogQuerySchema,
  auditVerificationSchema,
  auditVerifyBodySchema,
} from '@bkl/contracts';
import { requestActor } from '../../core/audit/context.ts';
import { withTransaction } from '../../core/db/tx.ts';
import { requirePermission, scopedCenters, txScope } from '../../core/rbac/authorize.ts';
import {
  exportAudit,
  listAudit,
  listDigests,
  recordVerification,
  verifySnapshot,
} from './service.ts';

/** Routes of the audit module (WP-C12; DOC-015 `GET /api/v1/audit-log`; FR-102..FR-104). */

const listOf = <T extends z.ZodType>(item: T) =>
  z.object({ items: z.array(item), next_cursor: z.string().nullable() });

export function auditRoutes(app: FastifyInstance): void {
  const r = app.withTypeProvider<ZodTypeProvider>();
  const { db } = app.services;

  r.get(
    '/audit-log',
    {
      schema: {
        tags: ['audit'],
        summary: 'Search the audit log (newest first; own centers for a Center Lead)',
        description:
          'Filters: center, actor, actor type, action (exact or prefix ending in "."), object, ' +
          'time range. Summaries are masked (no codes, secrets or tokens). HQ-wide entries (no ' +
          'center) are visible only to all-centers roles.',
        querystring: auditLogQuerySchema,
        response: { 200: listOf(auditEntrySchema) },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'audit.read');
      const scope = scopedCenters(user, 'audit.read', request.query.center_id);
      return withTransaction(db, txScope(request), (tx) => listAudit(tx, scope, request.query), {
        readOnly: true,
      });
    },
  );

  r.get(
    '/audit-log/export',
    {
      schema: {
        tags: ['audit'],
        summary: 'Export the filtered audit log as CSV (Auditor / HQ, with MFA)',
        querystring: auditExportQuerySchema,
      },
    },
    async (request, reply) => {
      const user = requirePermission(request, 'audit.export', {
        ...(request.query.center_id ? { centerId: request.query.center_id } : {}),
      });
      const scope = scopedCenters(user, 'audit.export', request.query.center_id);
      const { format: _format, ...filters } = request.query;
      const file = await withTransaction(db, txScope(request), (tx) =>
        exportAudit(tx, { ...requestActor(request), userId: user.userId }, scope, filters),
      );
      return reply
        .code(200)
        .header('content-type', 'text/csv; charset=utf-8')
        .header(
          'content-disposition',
          `attachment; filename="${file.fileName}"; filename*=UTF-8''${encodeURIComponent(file.fileName)}`,
        )
        .header('cache-control', 'no-store')
        .header('x-content-type-options', 'nosniff')
        .send(file.body);
    },
  );

  r.post(
    '/audit-log/verification',
    {
      schema: {
        tags: ['audit'],
        summary: 'Verify the audit hash chain, the stored daily digests and supplied anchors',
        description:
          'Needs an all-centers audit.verify grant. The run is itself audited; a failure also ' +
          'writes an audit.chain_alert entry.',
        body: auditVerifyBodySchema.optional(),
        response: { 200: auditVerificationSchema },
      },
    },
    async (request) => {
      requirePermission(request, 'audit.verify', { centerId: null });
      const result = await verifySnapshot(db, txScope(request), request.body ?? {});
      await withTransaction(db, txScope(request), (tx) =>
        recordVerification(tx, requestActor(request), result, 'manual'),
      );
      if (!result.ok) {
        request.log.error(
          { alert: 'audit_chain_mismatch', broken_at_seq: result.broken_at_seq },
          'audit chain verification failed',
        );
      }
      return result;
    },
  );

  r.get(
    '/audit-log/digests',
    {
      schema: {
        tags: ['audit'],
        summary: 'Stored daily audit digests (newest first)',
        querystring: auditDigestsQuerySchema,
        response: { 200: listOf(auditDigestSchema) },
      },
    },
    async (request) => {
      requirePermission(request, 'audit.verify', { centerId: null });
      return withTransaction(db, txScope(request), (tx) => listDigests(tx, request.query), {
        readOnly: true,
      });
    },
  );
}
