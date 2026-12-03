import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import {
  approvalBodySchema,
  centerIdParamSchema,
  changedAfterReportingQuerySchema,
  changedAfterReportingResponseSchema,
  correctionListQuerySchema,
  correctionRequestSchema,
  correctionSchema,
  paperEntriesBodySchema,
  paperEntriesResultSchema,
  paperIncidentCloseSchema,
  paperIncidentCreateSchema,
  paperIncidentSchema,
  paperIncidentsQuerySchema,
  PERMISSIONS,
  periodLockBodySchema,
  periodMonthParamSchema,
  periodUnlockBodySchema,
  rejectionBodySchema,
  reportingPeriodSchema,
  reportingPeriodsQuerySchema,
  reversalBodySchema,
  uuidSchema,
  type Correction,
  type Permission,
} from '@bkl/contracts';
import type { UserPrincipal } from '../../core/auth/types.ts';
import { requestActor } from '../../core/audit/context.ts';
import { withTransaction } from '../../core/db/tx.ts';
import { forbidden, mfaRequired, notFound } from '../../core/errors/problem.ts';
import {
  claimIdempotencyKey,
  completeIdempotencyKey,
  idempotencyKeyFromRequest,
} from '../../core/idempotency/store.ts';
import {
  hasPermission,
  requirePermission,
  requireUser,
  txScope,
} from '../../core/rbac/authorize.ts';
import { changedAfterReporting } from './changes.ts';
import { closeIncident, createIncident, enterRows, getIncident, listIncidents } from './paper.ts';
import { listPeriods, lockPeriod, unlockPeriod } from './periods.ts';
import {
  approveCorrection,
  createCorrectionInTx,
  getCorrection,
  listCorrections,
  rejectCorrection,
  reverseCorrection,
  undoCorrection,
  type Caller,
  type CorrectionDeps,
} from './service.ts';

/**
 * Routes of the corrections module (WP-C10, WP-C11; DOC-015 §8, §9; INTEGRATION_CONTRACTS).
 * Station credentials are refused on every route (FR-101: no corrections at the station).
 */

/** Any of these permissions lets a person START a correction; the authority matrix decides the rest. */
const CORRECT_PERMS: readonly Permission[] = [
  'corrections.create',
  'corrections.propose',
  'attendance.manual_entry',
];
/** Reading corrections: whoever sees attendance, decides corrections or reads reports. */
const READ_PERMS: readonly Permission[] = [
  'attendance.read',
  'corrections.approve',
  'reports.read',
];

const idParamSchema = z.strictObject({ id: uuidSchema });
const listOf = <T extends z.ZodType>(item: T) =>
  z.object({ items: z.array(item), next_cursor: z.string().nullable() });

/**
 * Center check over several permissions: 403 when none is held at all, 404 when held only for other
 * centers (DOC-015 §10), 401 mfa-required when the only matching permission needs a second factor.
 */
export function authorizeAny(user: UserPrincipal, perms: readonly Permission[], centerId: string) {
  let heldSomewhere = false;
  let needsMfa = false;
  for (const perm of perms) {
    const scope = user.access.permissions.get(perm);
    if (!scope) continue;
    heldSomewhere = true;
    if (scope !== 'all' && !scope.has(centerId)) continue;
    if (PERMISSIONS[perm].requiresMfa && user.mfaState !== 'verified') {
      needsMfa = true;
      continue;
    }
    return;
  }
  if (needsMfa) throw mfaRequired('mfa_step_up_required');
  if (!heldSomewhere) throw forbidden(undefined, 'missing_permission');
  throw notFound();
}

/** Union of the center scopes of several permissions, optionally narrowed to one center. */
function anyScope(
  user: UserPrincipal,
  perms: readonly Permission[],
  centerId?: string,
): { all: boolean; centerIds: string[] } {
  if (centerId) {
    authorizeAny(user, perms, centerId);
    return { all: false, centerIds: [centerId] };
  }
  const ids = new Set<string>();
  let held = false;
  for (const perm of perms) {
    const scope = user.access.permissions.get(perm);
    if (!scope) continue;
    held = true;
    if (scope === 'all') return { all: true, centerIds: [] };
    for (const id of scope) ids.add(id);
  }
  if (!held) throw forbidden(undefined, 'missing_permission');
  return { all: false, centerIds: [...ids].sort() };
}

function callerFor(request: FastifyRequest, perms: readonly Permission[]): Caller {
  const user = requireUser(request);
  return {
    user,
    audit: requestActor(request),
    authorize: (centerId) => authorizeAny(user, perms, centerId),
  };
}

function hasAllCenters(user: UserPrincipal, perm: Permission): boolean {
  return user.access.permissions.get(perm) === 'all';
}

export function correctionsRoutes(app: FastifyInstance): void {
  const r = app.withTypeProvider<ZodTypeProvider>();
  const { db, settings } = app.services;
  const deps: CorrectionDeps = { settings };

  // ---- Corrections (FR-045..FR-053, BR-ATT-024..BR-ATT-026) ----------------------------------
  r.post(
    '/corrections',
    {
      schema: {
        tags: ['corrections'],
        summary: 'Request a correction (applied at once or held for approval)',
        description:
          'Types: add_arrival, add_departure, convert_repeat, void, replace_time, move_student, ' +
          'reopen. The authority matrix (BR-ATT-026) decides whether it applies directly ' +
          '(201, approval_status not_required) or waits for approval (201, pending). Session ' +
          'targets need the session version (409 version-conflict when stale). Large changes need ' +
          'confirmed=true (FR-052). An optional Idempotency-Key makes a retry return the first result.',
        body: correctionRequestSchema,
        response: { 201: correctionSchema },
      },
    },
    async (request, reply) => {
      const caller = callerFor(request, CORRECT_PERMS);
      const hasKey = request.headers['idempotency-key'] !== undefined;
      const key = hasKey ? idempotencyKeyFromRequest(request) : null;
      const ttlHours = key ? await settings.globalValue('idempotency_ttl_h') : 0;
      const result = await withTransaction(db, txScope(request), async (tx) => {
        if (!key) return createCorrectionInTx(tx, deps, caller, request.body);
        const claim = await claimIdempotencyKey(tx, {
          principalType: 'user',
          principal: caller.user.userId,
          key: `corrections:${key}`,
          payload: request.body,
          ttlHours,
        });
        if (claim.kind === 'replay') return claim.result as Correction;
        const c = await createCorrectionInTx(tx, deps, caller, request.body);
        await completeIdempotencyKey(tx, claim, 201, c);
        return c;
      });
      return reply.code(201).send(result);
    },
  );

  r.get(
    '/corrections',
    {
      schema: {
        tags: ['corrections'],
        summary: 'Corrections in scope (filters, cursor paging, oldest first)',
        querystring: correctionListQuerySchema,
        response: { 200: listOf(correctionSchema) },
      },
    },
    async (request) => {
      const user = requireUser(request);
      const scope = anyScope(user, READ_PERMS, request.query.center_id);
      return withTransaction(
        db,
        txScope(request),
        (tx) => listCorrections(tx, deps, scope, request.query, user),
        { readOnly: true },
      );
    },
  );

  r.get(
    '/corrections/:id',
    {
      schema: {
        tags: ['corrections'],
        summary: 'One correction with its approval and application',
        params: idParamSchema,
        response: { 200: correctionSchema },
      },
    },
    async (request) => {
      const user = requireUser(request);
      anyScope(user, READ_PERMS);
      return withTransaction(
        db,
        txScope(request),
        (tx) =>
          getCorrection(
            tx,
            deps,
            request.params.id,
            (c) => authorizeAny(user, READ_PERMS, c),
            user,
          ),
        { readOnly: true },
      );
    },
  );

  r.post(
    '/corrections/:id/approval',
    {
      schema: {
        tags: ['corrections'],
        summary: 'Approve a pending correction (applies it)',
        description:
          'A different person with an allowed approver role (BR-ATT-026); a single-staff center ' +
          'may self-approve with a note. Needs MFA.',
        params: idParamSchema,
        body: approvalBodySchema,
        response: { 200: correctionSchema },
      },
    },
    async (request) => {
      requirePermission(request, 'corrections.approve');
      const caller = callerFor(request, ['corrections.approve']);
      return withTransaction(db, txScope(request), (tx) =>
        approveCorrection(tx, deps, caller, request.params.id, request.body),
      );
    },
  );

  r.post(
    '/corrections/:id/rejection',
    {
      schema: {
        tags: ['corrections'],
        summary: 'Reject a pending correction (nothing is applied)',
        params: idParamSchema,
        body: rejectionBodySchema,
        response: { 200: correctionSchema },
      },
    },
    async (request) => {
      requirePermission(request, 'corrections.approve');
      const caller = callerFor(request, ['corrections.approve']);
      return withTransaction(db, txScope(request), (tx) =>
        rejectCorrection(tx, deps, caller, request.params.id, request.body),
      );
    },
  );

  r.post(
    '/corrections/:id/reversal',
    {
      schema: {
        tags: ['corrections'],
        summary: 'Reverse an applied correction with a new, linked correction (BR-ATT-025)',
        params: idParamSchema,
        body: reversalBodySchema,
        response: { 201: correctionSchema },
      },
    },
    async (request, reply) => {
      const caller = callerFor(request, CORRECT_PERMS);
      const c = await withTransaction(db, txScope(request), (tx) =>
        reverseCorrection(tx, deps, caller, request.params.id, request.body),
      );
      return reply.code(201).send(c);
    },
  );

  r.post(
    '/corrections/:id/undo',
    {
      schema: {
        tags: ['corrections'],
        summary: 'Undo a routine correction within the undo window (actor only, FR-052)',
        params: idParamSchema,
        body: z.strictObject({}).optional(),
        response: { 201: correctionSchema },
      },
    },
    async (request, reply) => {
      const caller = callerFor(request, CORRECT_PERMS);
      const c = await withTransaction(db, txScope(request), (tx) =>
        undoCorrection(tx, deps, caller, request.params.id),
      );
      return reply.code(201).send(c);
    },
  );

  // ---- Reporting periods (FR-051, FR-090, BR-ATT-027) ----------------------------------------
  r.get(
    '/reporting-periods',
    {
      schema: {
        tags: ['corrections'],
        summary: 'Reporting months of a center (newest first) with lock state and reminders',
        querystring: reportingPeriodsQuerySchema,
        response: { 200: z.object({ items: z.array(reportingPeriodSchema) }) },
      },
    },
    async (request) => {
      requirePermission(request, 'periods.read', { centerId: request.query.center_id });
      const items = await withTransaction(
        db,
        txScope(request),
        (tx) => listPeriods(tx, settings, request.query.center_id, request.query),
        { readOnly: true },
      );
      return { items };
    },
  );

  r.post(
    '/centers/:id/reporting-periods/:month/lock',
    {
      schema: {
        tags: ['corrections'],
        summary: 'Lock an ended reporting month (later corrections need approval)',
        params: periodMonthParamSchema,
        body: periodLockBodySchema,
        response: { 200: reportingPeriodSchema },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'periods.lock', { centerId: request.params.id });
      return withTransaction(db, txScope(request), (tx) =>
        lockPeriod(
          tx,
          settings,
          { ...requestActor(request), actorId: user.userId },
          request.params.id,
          request.params.month,
          request.body,
        ),
      );
    },
  );

  r.post(
    '/centers/:id/reporting-periods/:month/unlock',
    {
      schema: {
        tags: ['corrections'],
        summary: 'Reopen a locked reporting month (HQ only, with a reason)',
        params: periodMonthParamSchema,
        body: periodUnlockBodySchema,
        response: { 200: reportingPeriodSchema },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'periods.lock', { centerId: request.params.id });
      return withTransaction(db, txScope(request), (tx) =>
        unlockPeriod(
          tx,
          settings,
          { ...requestActor(request), actorId: user.userId },
          hasAllCenters(user, 'periods.lock'),
          request.params.id,
          request.params.month,
          request.body,
        ),
      );
    },
  );

  r.get(
    '/reporting-periods/changes',
    {
      schema: {
        tags: ['corrections'],
        summary: 'Corrections applied to a locked month ("changed after reporting", FR-090)',
        description:
          'Every correction applied to the month while it was locked, oldest first. Each row ' +
          'carries the student name and student number when the caller may read attendance at ' +
          'the center (attendance.read); otherwise both are null.',
        querystring: changedAfterReportingQuerySchema,
        response: { 200: changedAfterReportingResponseSchema },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'reports.read', {
        centerId: request.query.center_id,
      });
      const q = request.query;
      return withTransaction(
        db,
        txScope(request),
        (tx) =>
          changedAfterReporting(tx, deps, {
            centerId: q.center_id,
            month: q.month,
            limit: q.limit,
            cursor: q.cursor,
            showStudent: hasPermission(user, 'attendance.read', q.center_id),
          }),
        { readOnly: true },
      );
    },
  );

  // ---- Paper fallback back-entry (FR-105, OPS-016) -------------------------------------------
  r.post(
    '/centers/:id/paper-incidents',
    {
      schema: {
        tags: ['corrections'],
        summary: 'Register a paper-fallback incident (sheet) for back-entry',
        params: centerIdParamSchema,
        body: paperIncidentCreateSchema,
        response: { 201: paperIncidentSchema },
      },
    },
    async (request, reply) => {
      const caller = callerFor(request, CORRECT_PERMS);
      caller.authorize(request.params.id);
      const incident = await withTransaction(db, txScope(request), (tx) =>
        createIncident(tx, caller, request.params.id, request.body),
      );
      return reply.code(201).send(incident);
    },
  );

  r.get(
    '/centers/:id/paper-incidents',
    {
      schema: {
        tags: ['corrections'],
        summary: 'Paper-fallback incidents of a center',
        params: centerIdParamSchema,
        querystring: paperIncidentsQuerySchema,
        response: { 200: listOf(paperIncidentSchema) },
      },
    },
    async (request) => {
      authorizeAny(requireUser(request), [...CORRECT_PERMS, ...READ_PERMS], request.params.id);
      return withTransaction(
        db,
        txScope(request),
        (tx) => listIncidents(tx, request.params.id, request.query),
        { readOnly: true },
      );
    },
  );

  r.get(
    '/paper-incidents/:id',
    {
      schema: {
        tags: ['corrections'],
        summary: 'One paper-fallback incident',
        params: idParamSchema,
        response: { 200: paperIncidentSchema },
      },
    },
    async (request) => {
      const user = requireUser(request);
      const perms = [...CORRECT_PERMS, ...READ_PERMS];
      anyScope(user, perms);
      return withTransaction(
        db,
        txScope(request),
        (tx) => getIncident(tx, request.params.id, (c) => authorizeAny(user, perms, c)),
        { readOnly: true },
      );
    },
  );

  r.post(
    '/paper-incidents/:id/entries',
    {
      schema: {
        tags: ['corrections'],
        summary: 'Back-enter sheet rows (keep-or-correct for existing records; dry_run to preview)',
        description:
          'Each row is its own transaction: a refused row is reported and the others still apply. ' +
          'A row matching an existing record returns needs_decision until decision keep or correct ' +
          'is given; a row entered before returns already_entered (never a second record).',
        params: idParamSchema,
        body: paperEntriesBodySchema,
        response: { 200: paperEntriesResultSchema },
      },
    },
    async (request) => {
      const caller = callerFor(request, CORRECT_PERMS);
      anyScope(caller.user, CORRECT_PERMS);
      return enterRows(db, txScope(request), deps, caller, request.params.id, request.body);
    },
  );

  r.post(
    '/paper-incidents/:id/closure',
    {
      schema: {
        tags: ['corrections'],
        summary: 'Close a paper-fallback incident once every row is entered',
        params: idParamSchema,
        body: paperIncidentCloseSchema,
        response: { 200: paperIncidentSchema },
      },
    },
    async (request) => {
      const caller = callerFor(request, CORRECT_PERMS);
      anyScope(caller.user, CORRECT_PERMS);
      return withTransaction(db, txScope(request), (tx) =>
        closeIncident(tx, caller, request.params.id, request.body),
      );
    },
  );
}
