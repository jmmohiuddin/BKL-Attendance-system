import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import {
  centerIdParamSchema,
  integrityCheckSchema,
  integrityQuerySchema,
  PROBLEM_CATALOGUE,
  presentListResponseSchema,
  scanBatchResultSchema,
  scanLogItemSchema,
  scanLogQuerySchema,
  scanRequestSchema,
  scanResultSchema,
  sessionResolutionBodySchema,
  sessionSchema,
  sessionsQuerySchema,
  testCardSchema,
  unresolvedQuerySchema,
  uuidSchema,
  type ScanBatchResult,
  type ScanEnvelope,
  type ScanResult,
} from '@bkl/contracts';
import { compareCaptureOrder } from '@bkl/domain';
import { requestActor } from '../../core/audit/context.ts';
import { withTransaction } from '../../core/db/tx.ts';
import { problemTypeUri } from '../../core/errors/handler.ts';
import { badRequest, isAppError, type AppError } from '../../core/errors/problem.ts';
import { idempotencyKeyFromRequest } from '../../core/idempotency/store.ts';
import { requireDevice, requirePermission, txScope } from '../../core/rbac/authorize.ts';
import { submitScan, type ScanDeps } from './ingestion.ts';
import { listIntegrityChecks } from './reconciliation.ts';
import { loadCenterConfig } from './repo.ts';
import {
  assertHistoryAllowed,
  findSession,
  listSessions,
  presentList,
  resolveSession,
  scanLog,
  sessionDto,
  toSessionDto,
  unresolvedVisits,
} from './sessions.ts';
import { getTestCard, issueTestCard } from './test-card.ts';

/** Routes of the attendance module (DOC-015 §5-7; INTEGRATION_CONTRACTS §5). */

const sessionIdParamSchema = z.strictObject({ id: uuidSchema });
const listOf = <T extends z.ZodType>(item: T) =>
  z.object({ items: z.array(item), next_cursor: z.string().nullable() });
const datedListOf = <T extends z.ZodType>(item: T) =>
  z.object({
    business_date: z.string(),
    items: z.array(item),
    next_cursor: z.string().nullable(),
  });

function isBatch(body: unknown): body is { batch: ScanEnvelope[] } {
  return typeof body === 'object' && body !== null && 'batch' in body;
}

/** Same scan content (the idempotency fingerprint fields, API-004). */
function sameScan(a: ScanEnvelope, b: ScanEnvelope): boolean {
  return (
    a.station_id === b.station_id &&
    Date.parse(a.occurred_at) === Date.parse(b.occurred_at) &&
    a.sequence === b.sequence &&
    a.value === b.value
  );
}

export function attendanceRoutes(app: FastifyInstance): void {
  const r = app.withTypeProvider<ZodTypeProvider>();
  const { db, settings, config } = app.services;
  const deps: ScanDeps = { db, settings, config };

  // ---- Station scan submission (API-003, API-004, FR-013..FR-017, FR-024, FR-099) -------------
  r.post(
    '/scans',
    {
      config: { auth: 'device' },
      schema: {
        tags: ['attendance'],
        summary: 'Submit one scan or a batch of up to 100 buffered scans (station only)',
        description:
          'Idempotency-Key is required: the event_id for a single scan, the batch id for a batch ' +
          '(each envelope is then deduplicated by its own event_id). Every scan is one transaction.',
        body: scanRequestSchema,
        response: { 200: z.union([scanResultSchema, scanBatchResultSchema]) },
      },
    },
    async (request) => {
      const device = requireDevice(request);
      const key = idempotencyKeyFromRequest(request);
      const caller = {
        device,
        requestId: String(request.id),
        receivedAt: new Date(),
        log: request.log,
      };
      const body = request.body;
      if (!isBatch(body)) {
        if (key !== body.event_id) {
          throw badRequest('Idempotency-Key must equal the event_id of the scan', [
            { path: 'header.idempotency-key', message: 'must equal event_id' },
          ]);
        }
        return submitScan(deps, caller, body);
      }
      // Batch: re-applied in capture order (occurred_at, then sequence); results in request order.
      const order = body.batch
        .map((e, i) => ({ e, i }))
        .sort((a, b) =>
          compareCaptureOrder(
            {
              occurredAt: a.e.occurred_at,
              stationId: a.e.station_id,
              sequence: a.e.sequence,
              eventId: a.e.event_id,
            },
            {
              occurredAt: b.e.occurred_at,
              stationId: b.e.station_id,
              sequence: b.e.sequence,
              eventId: b.e.event_id,
            },
          ),
        );
      const results = new Array<ScanBatchResult['results'][number]>(body.batch.length);
      const done = new Map<string, { envelope: ScanEnvelope; result: ScanResult }>();
      const errorItem = (e: ScanEnvelope, err: AppError) => ({
        event_id: e.event_id,
        error: {
          type: problemTypeUri(config.baseUrl, err.slug),
          status: err.status,
          title: PROBLEM_CATALOGUE[err.slug].title,
        },
      });
      for (const { e, i } of order) {
        // A repeated event ID inside the batch with the same content gets the same result
        // (BR-ATT-017); with different content it is submitted and refused (422 + alert, FR-024).
        const earlier = done.get(e.event_id);
        if (earlier && sameScan(earlier.envelope, e)) {
          results[i] = earlier.result;
          continue;
        }
        try {
          const res = await submitScan(deps, caller, e);
          if (!earlier) done.set(e.event_id, { envelope: e, result: res });
          results[i] = res;
        } catch (err) {
          if (!isAppError(err)) throw err;
          results[i] = errorItem(e, err);
        }
      }
      request.log.info({ batchKey: key, size: body.batch.length }, 'scan batch processed');
      return { results };
    },
  );

  // ---- Staff queries (FR-018..FR-022, FR-025, FR-037) -----------------------------------------
  r.get(
    '/centers/:id/present',
    {
      schema: {
        tags: ['attendance'],
        summary: 'Who is present now at a center (Open sessions of today)',
        params: centerIdParamSchema,
        response: { 200: presentListResponseSchema },
      },
    },
    async (request) => {
      requirePermission(request, 'today.view', { centerId: request.params.id });
      return withTransaction(
        db,
        txScope(request),
        (tx) => presentList(tx, settings, request.params.id),
        { readOnly: true },
      );
    },
  );

  r.get(
    '/centers/:id/sessions',
    {
      schema: {
        tags: ['attendance'],
        summary: 'Sessions of a center on one attendance day',
        params: centerIdParamSchema,
        querystring: sessionsQuerySchema,
        response: { 200: datedListOf(sessionSchema) },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'attendance.read', { centerId: request.params.id });
      return withTransaction(
        db,
        txScope(request),
        (tx) => listSessions(tx, settings, user, request.params.id, request.query),
        { readOnly: true },
      );
    },
  );

  r.get(
    '/sessions/:id',
    {
      schema: {
        tags: ['attendance'],
        summary: 'One session',
        params: sessionIdParamSchema,
        response: { 200: sessionSchema },
      },
    },
    async (request) => {
      requirePermission(request, 'attendance.read');
      return withTransaction(
        db,
        txScope(request),
        async (tx) => {
          const row = await findSession(tx, request.params.id);
          const user = requirePermission(request, 'attendance.read', { centerId: row.center_id });
          const cfg = await loadCenterConfig(tx, settings, row.center_id);
          await assertHistoryAllowed(tx, settings, user, row.center_id, row.business_date, cfg);
          return toSessionDto(row, cfg, new Date());
        },
        { readOnly: true },
      );
    },
  );

  // ---- Unresolved visits (FR-055, FR-056, FR-085) ----------------------------------------------
  r.get(
    '/centers/:id/unresolved-visits',
    {
      schema: {
        tags: ['attendance'],
        summary: 'Visits that need staff review, oldest first',
        params: centerIdParamSchema,
        querystring: unresolvedQuerySchema,
        response: { 200: listOf(sessionSchema) },
      },
    },
    async (request) => {
      requirePermission(request, 'attendance.day_close', { centerId: request.params.id });
      return withTransaction(
        db,
        txScope(request),
        (tx) => unresolvedVisits(tx, settings, request.params.id, request.query),
        { readOnly: true },
      );
    },
  );

  r.post(
    '/sessions/:id/resolution',
    {
      schema: {
        tags: ['attendance'],
        summary: 'Resolve an unresolved visit (known departure, departure unknown, void, confirm)',
        params: sessionIdParamSchema,
        body: sessionResolutionBodySchema,
        response: { 200: sessionSchema },
      },
    },
    async (request) => {
      requirePermission(request, 'attendance.day_close');
      return withTransaction(db, txScope(request), async (tx) => {
        const probe = await findSession(tx, request.params.id);
        const user = requirePermission(request, 'attendance.day_close', {
          centerId: probe.center_id,
        });
        const { row } = await resolveSession(
          tx,
          settings,
          user,
          requestActor(request),
          request.params.id,
          request.body,
        );
        return sessionDto(tx, settings, await findSession(tx, row.session_id));
      });
    },
  );

  // ---- Raw scan log (FR-013..FR-017, BR-ATT-034) -----------------------------------------------
  r.get(
    '/centers/:id/scans',
    {
      schema: {
        tags: ['attendance'],
        summary: 'Raw scan log of a center for one day (masked values, staff-facing reasons)',
        params: centerIdParamSchema,
        querystring: scanLogQuerySchema,
        response: { 200: datedListOf(scanLogItemSchema) },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'attendance.read', { centerId: request.params.id });
      return withTransaction(
        db,
        txScope(request),
        (tx) => scanLog(tx, settings, user, request.params.id, request.query),
        { readOnly: true },
      );
    },
  );

  // ---- Reserved test card (FR-010) -------------------------------------------------------------
  r.get(
    '/centers/:id/test-card',
    {
      schema: {
        tags: ['attendance'],
        summary: 'The current reserved test card of a center (for printing)',
        params: centerIdParamSchema,
        response: { 200: testCardSchema },
      },
    },
    async (request) => {
      requirePermission(request, 'devices.manage', { centerId: request.params.id });
      return withTransaction(
        db,
        txScope(request),
        (tx) => getTestCard(tx, config, request.params.id),
        { readOnly: true },
      );
    },
  );

  r.post(
    '/centers/:id/test-card',
    {
      schema: {
        tags: ['attendance'],
        summary: 'Issue a new reserved test card for a center (the previous one stops working)',
        params: centerIdParamSchema,
        body: z.strictObject({}).optional(),
        response: { 201: testCardSchema },
      },
    },
    async (request, reply) => {
      const user = requirePermission(request, 'devices.manage', { centerId: request.params.id });
      const card = await withTransaction(db, txScope(request), (tx) =>
        issueTestCard(tx, config, settings, request.params.id, user.userId, requestActor(request)),
      );
      return reply.code(201).send(card);
    },
  );

  // ---- Daily integrity checks (NFR-029, OPS-021) -----------------------------------------------
  r.get(
    '/centers/:id/integrity-checks',
    {
      schema: {
        tags: ['attendance'],
        summary: 'Daily station reconciliation and session rebuild results',
        params: centerIdParamSchema,
        querystring: integrityQuerySchema,
        response: { 200: z.object({ items: z.array(integrityCheckSchema) }) },
      },
    },
    async (request) => {
      requirePermission(request, 'ops.read', { centerId: request.params.id });
      const items = await withTransaction(
        db,
        txScope(request),
        (tx) => listIntegrityChecks(tx, request.params.id, request.query.date),
        { readOnly: true },
      );
      return { items };
    },
  );
}
