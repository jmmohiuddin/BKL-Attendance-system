import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import {
  accessExportSchema,
  anonymisationResultSchema,
  anonymiseBodySchema,
  completePrivacyRequestBodySchema,
  consentReportQuerySchema,
  consentReportSchema,
  createPrivacyRequestBodySchema,
  idParamSchema,
  listResponseSchema,
  privacyRequestListQuerySchema,
  privacyRequestSchema,
  rejectPrivacyRequestBodySchema,
  retentionPoliciesResponseSchema,
  retentionRunListQuerySchema,
  retentionRunSchema,
  retentionRunStartedSchema,
  startRetentionRunBodySchema,
  type AccessExport,
  type Permission,
  type RetentionRun,
} from '@bkl/contracts';
import { requestActor, writeAudit } from '../../core/audit/index.ts';
import type { UserPrincipal } from '../../core/auth/types.ts';
import { SYSTEM_SCOPE, withTransaction, type Tx } from '../../core/db/tx.ts';
import { forbidden, notFound } from '../../core/errors/problem.ts';
import { decodeCursor, page } from '../../core/http/pagination.ts';
import { enqueueJob } from '../../core/jobs/queue.ts';
import {
  hasPermission,
  requirePermission,
  requireUser,
  scopedCenters,
  txScope,
} from '../../core/rbac/authorize.ts';
import { produceAccessExport } from './access-export.ts';
import { anonymiseStudent } from './anonymise.ts';
import { consentReport } from './consent-report.ts';
import { retentionPolicies } from './policies.ts';
import {
  completePrivacyRequest,
  createPrivacyRequest,
  listPrivacyRequests,
  loadRequest,
  rejectPrivacyRequest,
  studentPrivacyCenter,
  toPrivacyRequest,
  type PrivacyRequestRow,
} from './requests.ts';
import { effectiveMode } from './retention.ts';

/** Job name of the retention run (scheduled monthly, or queued on demand). */
export const RETENTION_JOB = 'privacy.retention';

/**
 * Privacy routes (WP-C15). Data-subject requests and anonymisation need `privacy.manage` (HQ
 * Administrator, MFA); a request outside the caller's center scope is reported as 404. Retention
 * reports are visible with `privacy.manage` or `ops.read`; starting a run needs `privacy.manage` or
 * `ops.manage`.
 */

/** Hold one of the permissions (the first held one is checked fully: MFA and scope). */
function requireAny(request: FastifyRequest, perms: readonly Permission[]): UserPrincipal {
  const user = requireUser(request);
  const held = perms.find((p) => user.access.permissions.has(p));
  if (!held) throw forbidden(undefined, 'missing_permission');
  return requirePermission(request, held);
}

/** Load a request inside `tx` and check the caller's center scope (404 when out of scope). */
async function scopedRequest(
  tx: Tx,
  user: UserPrincipal,
  id: string,
  forUpdate: boolean,
): Promise<PrivacyRequestRow> {
  const row = await loadRequest(tx, id, forUpdate);
  if (!row || !hasPermission(user, 'privacy.manage', row.center_id)) throw notFound();
  return row;
}

interface RetentionRunRow {
  run_id: string;
  policy: string;
  cutoff: Date;
  rows_affected: number;
  status: RetentionRun['status'];
  detail: unknown;
  started_at: Date;
  finished_at: Date | null;
}

export function privacyRoutes(app: FastifyInstance): void {
  const r = app.withTypeProvider<ZodTypeProvider>();
  const { db, settings, config } = app.services;

  r.post(
    '/privacy-requests',
    {
      schema: {
        tags: ['privacy'],
        summary: 'Register a data-subject request (FR-113, NFR-061)',
        body: createPrivacyRequestBodySchema,
        response: { 201: privacyRequestSchema },
      },
    },
    async (request, reply) => {
      const user = requirePermission(request, 'privacy.manage');
      const days = await settings.globalValue('dsr_response_days');
      const created = await withTransaction(db, txScope(request), async (tx) => {
        const exists = await tx.query('SELECT 1 FROM student WHERE student_id = $1', [
          request.body.student_id,
        ]);
        const centerId =
          (exists.rowCount ?? 0) > 0
            ? await studentPrivacyCenter(tx, request.body.student_id)
            : null;
        if (!centerId || !hasPermission(user, 'privacy.manage', centerId)) throw notFound();
        return createPrivacyRequest(tx, request, user, request.body, centerId, days);
      });
      return reply
        .code(201)
        .header('location', `/api/v1/privacy-requests/${created.request_id}`)
        .send(created);
    },
  );

  r.get(
    '/privacy-requests',
    {
      schema: {
        tags: ['privacy'],
        summary: 'Data-subject request log with due dates (NFR-061)',
        querystring: privacyRequestListQuerySchema,
        response: { 200: listResponseSchema(privacyRequestSchema) },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'privacy.manage');
      const scope = scopedCenters(user, 'privacy.manage', request.query.center_id);
      return withTransaction(
        db,
        txScope(request),
        (tx) => listPrivacyRequests(tx, request.query, scope),
        { readOnly: true },
      );
    },
  );

  r.get(
    '/privacy-requests/:id',
    {
      schema: {
        tags: ['privacy'],
        summary: 'Get a data-subject request',
        params: idParamSchema,
        response: { 200: privacyRequestSchema },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'privacy.manage');
      return withTransaction(
        db,
        txScope(request),
        async (tx) => toPrivacyRequest(await scopedRequest(tx, user, request.params.id, false)),
        { readOnly: true },
      );
    },
  );

  r.post(
    '/privacy-requests/:id/access-export',
    {
      schema: {
        tags: ['privacy'],
        summary: 'Produce the access copy of one student (logged export, FR-113)',
        params: idParamSchema,
        response: { 200: accessExportSchema },
      },
    },
    async (request, reply) => {
      const user = requirePermission(request, 'privacy.manage');
      const ttl = await settings.globalValue('export_link_ttl_h');
      const out = await withTransaction(db, txScope(request), async (tx) => {
        const row = await scopedRequest(tx, user, request.params.id, true);
        return produceAccessExport(tx, request, user, row, ttl);
      });
      // The exact bytes whose sha256 is logged in export_log are sent (IMP-017 integrity evidence);
      // re-serialising the bundle would deliver a file that does not match the logged hash.
      return (
        reply
          .header('content-type', 'application/json; charset=utf-8')
          .header('content-disposition', `attachment; filename="${out.fileName}"`)
          .header('cache-control', 'no-store')
          // Already serialised JSON: a string is sent as is. The response schema documents the bundle
          // shape in OpenAPI; the tests parse the delivered file with accessExportSchema.
          .send(out.body as unknown as AccessExport)
      );
    },
  );

  r.post(
    '/privacy-requests/:id/completion',
    {
      schema: {
        tags: ['privacy'],
        summary: 'Complete an access or rectification request',
        params: idParamSchema,
        body: completePrivacyRequestBodySchema,
        response: { 200: privacyRequestSchema },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'privacy.manage');
      return withTransaction(db, txScope(request), async (tx) => {
        const row = await scopedRequest(tx, user, request.params.id, true);
        return completePrivacyRequest(tx, request, user, row, request.body);
      });
    },
  );

  r.post(
    '/privacy-requests/:id/rejection',
    {
      schema: {
        tags: ['privacy'],
        summary: 'Refuse a request with written reasons',
        params: idParamSchema,
        body: rejectPrivacyRequestBodySchema,
        response: { 200: privacyRequestSchema },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'privacy.manage');
      return withTransaction(db, txScope(request), async (tx) => {
        const row = await scopedRequest(tx, user, request.params.id, true);
        return rejectPrivacyRequest(tx, request, user, row, request.body);
      });
    },
  );

  r.post(
    '/privacy-requests/:id/anonymisation',
    {
      schema: {
        tags: ['privacy'],
        summary: 'Anonymise the student of an approved erasure request (name removed, id kept)',
        params: idParamSchema,
        body: anonymiseBodySchema,
        response: { 200: anonymisationResultSchema },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'privacy.manage');
      return withTransaction(db, txScope(request), async (tx) => {
        const row = await scopedRequest(tx, user, request.params.id, true);
        return anonymiseStudent(tx, request, user, row, request.body);
      });
    },
  );

  r.get(
    '/privacy/consent-report',
    {
      schema: {
        tags: ['privacy'],
        summary: 'Consent-reference data check per center (FR-114, NFR-057)',
        querystring: consentReportQuerySchema,
        response: { 200: consentReportSchema },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'students.read');
      const scope = scopedCenters(user, 'students.read', request.query.center_id);
      const gate = await settings.globalValue('consent_gate');
      return withTransaction(db, txScope(request), (tx) => consentReport(tx, scope, gate), {
        readOnly: true,
      });
    },
  );

  r.get(
    '/privacy/retention-policies',
    {
      schema: {
        tags: ['privacy'],
        summary: 'Configured retention schedule and last housekeeping runs (DATA-019, NFR-109)',
        response: { 200: retentionPoliciesResponseSchema },
      },
    },
    async (request) => {
      requireAny(request, ['privacy.manage', 'ops.read']);
      return withTransaction(
        db,
        SYSTEM_SCOPE,
        async (tx) => retentionPolicies(tx, (await settings.resolve(tx, null)).values),
        { readOnly: true },
      );
    },
  );

  r.get(
    '/privacy/retention-runs',
    {
      schema: {
        tags: ['privacy'],
        summary: 'Retention job reports (NFR-060, OPS-027)',
        querystring: retentionRunListQuerySchema,
        response: { 200: listResponseSchema(retentionRunSchema) },
      },
    },
    async (request) => {
      requireAny(request, ['privacy.manage', 'ops.read']);
      const q = request.query;
      const cursor = decodeCursor(q.cursor);
      return withTransaction(
        db,
        SYSTEM_SCOPE,
        async (tx) => {
          const where: string[] = [];
          const params: unknown[] = [];
          if (q.policy) {
            params.push(q.policy);
            where.push(`policy = $${params.length}`);
          }
          if (q.from) {
            params.push(q.from);
            where.push(`started_at >= $${params.length}::date`);
          }
          if (cursor) {
            params.push(String(cursor.k), cursor.id);
            where.push(
              `(started_at, run_id) < ($${params.length - 1}::timestamptz, $${params.length}::uuid)`,
            );
          }
          params.push(q.limit + 1);
          const { rows } = await tx.query<RetentionRunRow>(
            `SELECT run_id, policy, cutoff, rows_affected, status, detail, started_at, finished_at
               FROM retention_run ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
              ORDER BY started_at DESC, run_id DESC LIMIT $${params.length}`,
            params,
          );
          const p = page(rows, q.limit, (x) => ({ k: x.started_at.toISOString(), id: x.run_id }));
          return {
            items: p.items.map((x) => ({
              run_id: x.run_id,
              policy: x.policy,
              cutoff: x.cutoff.toISOString(),
              rows_affected: x.rows_affected,
              status: x.status,
              detail: x.detail,
              started_at: x.started_at.toISOString(),
              finished_at: x.finished_at ? x.finished_at.toISOString() : null,
            })),
            next_cursor: p.next_cursor,
          };
        },
        { readOnly: true },
      );
    },
  );

  r.post(
    '/privacy/retention-runs',
    {
      schema: {
        tags: ['privacy'],
        summary: 'Queue a retention run now (report-only unless purging is enabled)',
        body: startRetentionRunBodySchema,
        response: { 202: retentionRunStartedSchema },
      },
    },
    async (request, reply) => {
      const user = requireAny(request, ['privacy.manage', 'ops.manage']);
      const values = (await settings.global()).values;
      const mode = effectiveMode(values, request.body.mode);
      const jobId = await withTransaction(db, txScope(request), async (tx) => {
        const id = await enqueueJob(tx, {
          name: RETENTION_JOB,
          payload: { trigger: 'manual', mode, requested_by: user.userId },
          maxAttempts: 3,
        });
        await writeAudit(tx, {
          ...requestActor(request),
          action: 'retention.run_requested',
          objectType: 'job',
          objectRef: id === null ? null : String(id),
          after: { mode, jobs_enabled: config.jobsEnabled },
        });
        return id;
      });
      return reply.code(202).send({ job_id: jobId, mode, queued: jobId !== null });
    },
  );
}
