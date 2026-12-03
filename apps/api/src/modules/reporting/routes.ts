import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import {
  attendanceSummaryQuerySchema,
  attendanceSummaryRegenerationBodySchema,
  attendanceSummaryResponseSchema,
  attendanceSummaryRevisionSchema,
  correctionsListResponseSchema,
  correctionsLogQuerySchema,
  correctionsQuerySchema,
  dailyRegisterQuerySchema,
  dailyRegisterResponseSchema,
  exportRequestSchema,
  exportSchema,
  exportsListQuerySchema,
  exportsListResponseSchema,
  historyActivityQuerySchema,
  historyActivityResponseSchema,
  historyListResponseSchema,
  historyQuerySchema,
  idParamSchema,
  rejectedScansQuerySchema,
  rejectedScansResponseSchema,
  sessionEvidenceSchema,
  unresolvedReportQuerySchema,
  unresolvedReportResponseSchema,
} from '@bkl/contracts';
import { requestActor } from '../../core/audit/context.ts';
import { withTransaction } from '../../core/db/tx.ts';
import { requirePermission, txScope } from '../../core/rbac/authorize.ts';
import {
  createExport,
  downloadExport,
  getExport,
  listExports,
  reportPermission,
} from './exports.ts';
import { activityLog, listCorrections, listHistory, sessionEvidence } from './history.ts';
import { readSummary, regenerate } from './monthly.ts';
import { dailyRegister, rejectedScans, unresolvedReport } from './reports.ts';

/**
 * Routes of the reporting module (DOC-015 §6, DOC-019; WP-C13, WP-C14). Read endpoints run in
 * read-only transactions scoped to the caller's centers (RLS, IMP-008); the monthly summary read may
 * write a new derived revision; exports write export_log + the encrypted file + audit in one
 * transaction.
 */
export function reportingRoutes(app: FastifyInstance): void {
  const r = app.withTypeProvider<ZodTypeProvider>();
  const { db, settings, config } = app.services;
  const deps = { db, settings, config };

  // ---- History (FR-041..FR-044, NFR-008) -------------------------------------------------------
  r.get(
    '/history/sessions',
    {
      schema: {
        tags: ['reporting'],
        summary: 'Attendance history and search over a date range (newest first)',
        description:
          'Sessions of one center (or every center in scope) between `from` and `to` (inclusive ' +
          'attendance days, default the last 30 days), optionally for one student (merged records ' +
          'included) or matching `q`: a name in either script, a student number, or (roles that may ' +
          'read codes) a scanned code. Center Staff see the last `staff_history_days` days only.',
        querystring: historyQuerySchema,
        response: { 200: historyListResponseSchema },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'attendance.read', {
        ...(request.query.center_id ? { centerId: request.query.center_id } : {}),
      });
      return withTransaction(
        db,
        txScope(request),
        (tx) => listHistory(tx, deps, user, request.query),
        { readOnly: true },
      );
    },
  );

  r.get(
    '/history/sessions/:id',
    {
      schema: {
        tags: ['reporting'],
        summary: 'Session detail with its original scans and events beside every correction',
        params: idParamSchema,
        response: { 200: sessionEvidenceSchema },
      },
    },
    async (request) => {
      requirePermission(request, 'attendance.read');
      return withTransaction(
        db,
        txScope(request),
        (tx) =>
          sessionEvidence(tx, settings, request.params.id, (centerId) =>
            requirePermission(request, 'attendance.read', { centerId }),
          ),
        { readOnly: true },
      );
    },
  );

  r.get(
    '/history/corrections',
    {
      schema: {
        tags: ['reporting'],
        summary: 'Corrections tab of History: corrections made at a center in a period',
        querystring: correctionsQuerySchema,
        response: { 200: correctionsListResponseSchema },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'attendance.read', {
        centerId: request.query.center_id,
      });
      return withTransaction(
        db,
        txScope(request),
        (tx) => listCorrections(tx, settings, user, request.query, { enforceHistoryWindow: true }),
        { readOnly: true },
      );
    },
  );

  r.get(
    '/history/activity',
    {
      schema: {
        tags: ['reporting'],
        summary: 'Activity log tab of History: scans, rejected scans and station events',
        querystring: historyActivityQuerySchema,
        response: { 200: historyActivityResponseSchema },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'attendance.read', {
        centerId: request.query.center_id,
      });
      return withTransaction(
        db,
        txScope(request),
        (tx) => activityLog(tx, settings, user, request.query),
        { readOnly: true },
      );
    },
  );

  // ---- Daily reports (FR-084..FR-087) ------------------------------------------------------------
  r.get(
    '/reports/daily-register',
    {
      schema: {
        tags: ['reporting'],
        summary: 'R2 Daily Register: visits of a day with status and source; unique students apart',
        querystring: dailyRegisterQuerySchema,
        response: { 200: dailyRegisterResponseSchema },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'reports.daily', {
        centerId: request.query.center_id,
      });
      return withTransaction(
        db,
        txScope(request),
        (tx) => dailyRegister(tx, settings, user, request.query),
        { readOnly: true },
      );
    },
  );

  r.get(
    '/reports/unresolved-visits',
    {
      schema: {
        tags: ['reporting'],
        summary: 'R3 Unresolved Visits: Incomplete and Needs-review visits, oldest first',
        querystring: unresolvedReportQuerySchema,
        response: { 200: unresolvedReportResponseSchema },
      },
    },
    async (request) => {
      requirePermission(request, 'reports.read', { centerId: request.query.center_id });
      return withTransaction(
        db,
        txScope(request),
        (tx) => unresolvedReport(tx, settings, request.query),
        { readOnly: true },
      );
    },
  );

  r.get(
    '/reports/corrections-log',
    {
      schema: {
        tags: ['reporting'],
        summary: 'R4 Corrections Log: before/after, actor, reason and approval for a period',
        querystring: correctionsLogQuerySchema,
        response: { 200: correctionsListResponseSchema },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'reports.read', {
        centerId: request.query.center_id,
      });
      return withTransaction(
        db,
        txScope(request),
        (tx) => listCorrections(tx, settings, user, request.query, { enforceHistoryWindow: true }),
        { readOnly: true },
      );
    },
  );

  r.get(
    '/reports/rejected-scans',
    {
      schema: {
        tags: ['reporting'],
        summary: 'Rejected Scans: unknown, revoked, inactive and other-center scans (masked)',
        querystring: rejectedScansQuerySchema,
        response: { 200: rejectedScansResponseSchema },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'reports.read', {
        centerId: request.query.center_id,
      });
      return withTransaction(
        db,
        txScope(request),
        (tx) => rejectedScans(tx, settings, user, request.query),
        { readOnly: true },
      );
    },
  );

  // ---- Monthly summary (FR-088, FR-115, API-019) ------------------------------------------------
  r.get(
    '/attendance-summaries',
    {
      schema: {
        tags: ['reporting'],
        summary: 'Monthly Student Summary of a center month (current or a given revision)',
        description:
          'Per student: attended days, sessions, total minutes (Closed sessions, raw seconds summed ' +
          'then rounded down once), unresolved visits. The current revision is regenerated first when ' +
          'the records changed (a late correction yields a higher revision). `status` is provisional ' +
          'while unresolved visits remain or the month has not ended; a month that has not started ' +
          'is 400.',
        querystring: attendanceSummaryQuerySchema,
        response: { 200: attendanceSummaryResponseSchema },
      },
    },
    async (request) => {
      requirePermission(request, 'reports.read', { centerId: request.query.center_id });
      const q = request.query;
      return withTransaction(db, txScope(request), (tx) =>
        readSummary(tx, settings, q.center_id, q.month, {
          revision: q.revision,
          programId: q.program_id,
          limit: q.limit,
          cursor: q.cursor,
          trigger: 'read',
          actor: requestActor(request),
        }),
      );
    },
  );

  r.post(
    '/attendance-summaries/regeneration',
    {
      schema: {
        tags: ['reporting'],
        summary: 'Recompute a monthly summary now (a new revision only when the figures changed)',
        body: attendanceSummaryRegenerationBodySchema,
        response: { 200: attendanceSummaryRevisionSchema },
      },
    },
    async (request) => {
      requirePermission(request, 'periods.lock', { centerId: request.body.center_id });
      return withTransaction(db, txScope(request), (tx) =>
        regenerate(tx, settings, request.body.center_id, request.body.month, requestActor(request)),
      );
    },
  );

  // ---- Exports (FR-089, API-020, DATA-021, SEC-009) ----------------------------------------------
  r.post(
    '/exports',
    {
      schema: {
        tags: ['reporting'],
        summary: 'Create an export (CSV or XLSX) of a report; logged, audited and expiring',
        description:
          'Requires the export permission with a verified second factor and the report permission at ' +
          'the center. The file name carries center, report, period and "provisional"; text cells ' +
          'starting with = + - @ tab or CR are neutralised.',
        body: exportRequestSchema,
        response: { 201: exportSchema },
      },
    },
    async (request, reply) => {
      const centerId = request.body.center_id;
      const user = requirePermission(request, 'exports.create', { centerId });
      requirePermission(request, reportPermission(request.body.report), { centerId });
      const res = await withTransaction(db, txScope(request), (tx) =>
        createExport(tx, deps, user, request.body, requestActor(request)),
      );
      return reply.code(201).header('cache-control', 'no-store').send(res);
    },
  );

  r.get(
    '/exports',
    {
      schema: {
        tags: ['reporting'],
        summary: 'My exports (newest first; expired ones on request)',
        querystring: exportsListQuerySchema,
        response: { 200: exportsListResponseSchema },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'exports.create');
      return withTransaction(db, txScope(request), (tx) => listExports(tx, user, request.query), {
        readOnly: true,
      });
    },
  );

  r.get(
    '/exports/:id',
    {
      schema: {
        tags: ['reporting'],
        summary: 'One of my exports (metadata, expiry and download link)',
        params: idParamSchema,
        response: { 200: exportSchema },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'exports.create');
      return withTransaction(
        db,
        txScope(request),
        (tx) =>
          getExport(tx, user, request.params.id, (centerId) => {
            requirePermission(request, 'exports.create', { centerId });
          }),
        { readOnly: true },
      );
    },
  );

  r.get(
    '/exports/:id/file',
    {
      schema: {
        tags: ['reporting'],
        summary: 'Download the export file (until it expires)',
        params: idParamSchema,
      },
    },
    async (request, reply) => {
      const user = requirePermission(request, 'exports.create');
      const file = await withTransaction(db, txScope(request), (tx) =>
        downloadExport(
          tx,
          deps,
          user,
          request.params.id,
          (centerId) => {
            requirePermission(request, 'exports.create', { centerId });
          },
          requestActor(request),
        ),
      );
      return reply
        .code(200)
        .header('content-type', file.contentType)
        .header(
          'content-disposition',
          `attachment; filename="${file.fileName}"; filename*=UTF-8''${encodeURIComponent(file.fileName)}`,
        )
        .header('cache-control', 'no-store')
        .header('x-content-type-options', 'nosniff')
        .send(file.content);
    },
  );
}
