import {
  businessDate as toBusinessDate,
  checkApproval,
  correctionAuthority,
  correctionNeedsConfirmation,
  recordAge,
  type Role,
} from '@bkl/domain';
import type {
  ApprovalBody,
  Correction,
  CorrectionListQuery,
  CorrectionRequest,
  RejectionBody,
  ReversalBody,
} from '@bkl/contracts';
import type { UserPrincipal } from '../../core/auth/types.ts';
import { writeAudit, type AuditEntry } from '../../core/audit/writer.ts';
import type { Tx } from '../../core/db/tx.ts';
import {
  AppError,
  badRequest,
  conflict,
  forbidden,
  notFound,
  unprocessable,
} from '../../core/errors/problem.ts';
import { decodeCursor, page } from '../../core/http/pagination.ts';
import { publishLive } from '../../core/live/feed.ts';
import type { SettingsService } from '../../core/settings/service.ts';
import { sessionLiveData, writeOutbox } from '../attendance/repo.ts';
import { addDays } from '../../core/time/index.ts';
import { actingRole, historyLimited } from '../attendance/sessions.ts';
import { planCorrection, type AppliedChange, type Plan, type PlanContext } from './operations.ts';
import {
  CORRECTION_SELECT,
  findCorrection,
  insertApplication,
  insertCorrection,
  isSingleStaffCenter,
  periodStateOf,
  requestedShift,
  toCorrectionDto,
  type CorrectionRow,
} from './repo.ts';

/**
 * Corrections workflow (WP-C10; FR-045..FR-053, BR-ATT-024..027, DATA-008, NFR-028, NFR-055,
 * NFR-076): request -> authority matrix -> applied directly or pending -> approved (applied) or
 * rejected; applied corrections can be reversed (BR-ATT-025) and routine ones undone by their actor
 * within the undo window (FR-052). Everything is written in ONE transaction with its audit entry,
 * outbox rows and live events (DOC-015 §17, TC-INT-005).
 */

export type AuditActor = Pick<AuditEntry, 'actorType' | 'actorId' | 'ipOrDevice' | 'requestId'>;

export interface Caller {
  user: UserPrincipal;
  audit: AuditActor;
  /** Throws unless the caller may act at the center (404 outside scope, 403 without permission). */
  authorize: (centerId: string) => void;
}

export interface CorrectionDeps {
  settings: SettingsService;
}

/** Metadata the paper back-entry tool stores next to the request. */
export interface CorrectionExtras {
  reverses?: string | null;
  /** FR-052 undo by the actor: no authority re-check, refused in a locked month. */
  undo?: boolean;
  /** Stored in after_value (e.g. paper incident and row). */
  meta?: Record<string, unknown>;
}

const UNDO_REASON = 'staff_error';

async function undoSeconds(settings: SettingsService): Promise<number> {
  return settings.globalValue('correction_undo_s');
}

/** Approver roles the user holds at the center that the correction accepts. */
function approverRoleOf(
  user: UserPrincipal,
  centerId: string,
  accepted: readonly Role[],
): Role | null {
  const held = user.roles
    .filter((r) => r.centerId === null || r.centerId === centerId)
    .map((r) => r.role);
  for (const r of ['center_lead', 'hq_admin'] as const) {
    if (held.includes(r) && accepted.includes(r)) return r;
  }
  return accepted.find((r) => held.includes(r)) ?? null;
}

function auditReason(reasonCode: string, note: string | null | undefined): string {
  return note ? `${reasonCode}: ${note}` : reasonCode;
}

async function publishApplied(
  tx: Tx,
  plan: Plan,
  applied: AppliedChange,
  now: Date,
): Promise<void> {
  const changes = [
    { session: applied.session, outbox: applied.outbox, live: applied.live },
    ...applied.others,
  ];
  for (const c of changes) {
    await writeOutbox(tx, {
      eventType: c.outbox,
      centerId: plan.centerId,
      session: c.session,
      source: plan.source,
      occurredAt: now,
      supersedes: c.session.session_id === plan.sessionId ? null : plan.sessionId,
    });
    await publishLive(tx, plan.centerId, c.live, {
      ...sessionLiveData(c.session),
      change: plan.type,
    });
  }
}

/**
 * Record (and, when the matrix allows it, apply) one correction inside the caller's transaction.
 * Returns the stored correction.
 */
export async function createCorrectionInTx(
  tx: Tx,
  deps: CorrectionDeps,
  caller: Caller,
  req: CorrectionRequest,
  extras: CorrectionExtras = {},
): Promise<Correction> {
  const now = new Date();
  const ctx: PlanContext = { tx, settings: deps.settings, now, authorize: caller.authorize };
  const plan = await planCorrection(ctx, req);
  const role = actingRole(caller.user, plan.centerId);
  if (!role) throw forbidden(undefined, 'role_cannot_correct');
  const periodState = await periodStateOf(tx, plan.centerId, plan.businessDate);
  const locked = periodState === 'locked';
  const singleStaff = await isSingleStaffCenter(tx, plan.centerId);

  let pending = false;
  let approvalReason: Correction['approval_reason'] = null;
  let approverRoles: Role[] = [];
  let selfApprovalAllowed = false;
  if (extras.undo) {
    // FR-052 undo restores the state the actor's own routine correction replaced, inside the undo
    // window; a month locked in between is the only reason to refuse it (BR-ATT-027).
    if (locked) {
      throw new AppError('period-locked', {
        detail: 'The month was locked; reverse the correction through approval instead',
      });
    }
  } else {
    const authority = correctionAuthority({
      actorRole: role,
      correctionType: plan.type,
      recordDate: plan.businessDate,
      today: toBusinessDate(now, plan.cfg.timeZone),
      periodLocked: locked,
      singleStaffCenter: singleStaff,
    });
    if (authority.decision === 'forbidden') {
      throw forbidden(`This correction is not allowed (${authority.reason})`, authority.reason);
    }
    if (authority.decision === 'needs_approval') {
      pending = true;
      approvalReason = authority.reason;
      approverRoles = [...authority.approverRoles];
      selfApprovalAllowed = authority.selfApprovalAllowed;
    }
  }

  const correctionId = await insertCorrection(tx, {
    centerId: plan.centerId,
    type: plan.type,
    targetIds: plan.targetIds,
    studentId: plan.studentId,
    sessionId: plan.sessionId,
    businessDate: plan.businessDate,
    before: plan.before,
    after: { request: req, ...plan.preview, ...(extras.meta ? { meta: extras.meta } : {}) },
    reasonCode: req.reason_code,
    note: req.note ?? null,
    source: plan.source,
    sourceRef: plan.sourceRef,
    actorId: caller.user.userId,
    pending,
    periodState,
    reverses: extras.reverses ?? null,
    baseVersion: plan.baseVersion,
    approvalReason,
    approverRoles,
    selfApprovalAllowed,
    confirmed: 'confirmed' in req ? req.confirmed === true : false,
  });

  let applied: AppliedChange | null = null;
  if (!pending) {
    applied = await plan.apply({ correctionId, periodLocked: locked, actorId: caller.user.userId });
    await insertApplication(tx, {
      correctionId,
      centerId: plan.centerId,
      sessionId: applied.session.session_id,
      sessionVersion: applied.session.version,
      periodState,
      after: applied.summary,
      appliedBy: caller.user.userId,
    });
    await publishApplied(tx, plan, applied, now);
  } else {
    await publishLive(tx, plan.centerId, 'attention.changed', {
      reason: 'approval_pending',
      // FR-040: the correction is now a Needs-attention item (live/attention.ts).
      kind: 'pending_approval',
      item_key: `pending_approval:${correctionId}`,
      change: 'raised',
      correction_id: correctionId,
      session_id: plan.sessionId,
      student_id: plan.studentId,
      approver_roles: approverRoles,
    });
  }
  await writeAudit(tx, {
    ...caller.audit,
    action: extras.undo ? 'correction.undone' : 'correction.created',
    objectType: 'correction',
    objectId: correctionId,
    centerId: plan.centerId,
    before: plan.before,
    after: {
      type: plan.type,
      approval_status: pending ? 'pending' : 'not_required',
      approval_reason: approvalReason,
      period_state: periodState,
      reverses: extras.reverses ?? null,
      request: plan.preview,
      result: applied?.summary ?? null,
    },
    reason: auditReason(req.reason_code, req.note),
  });
  const row = await findCorrection(tx, correctionId);
  return toCorrectionDto(row!, await undoSeconds(deps.settings));
}

// ---------------------------------------------------------------------------------------------
// Approval queue (BR-ATT-026, FR-050)
// ---------------------------------------------------------------------------------------------

async function pendingRow(tx: Tx, correctionId: string, caller: Caller): Promise<CorrectionRow> {
  const row = await findCorrection(tx, correctionId, { lock: true });
  if (!row) throw notFound();
  caller.authorize(row.center_id);
  if (row.raw_status !== 'pending') {
    throw conflict('This correction did not need approval', 'not_pending');
  }
  if (row.decision !== null)
    throw conflict('This correction was already decided', 'already_decided');
  return row;
}

/**
 * Approver roles at decision time (BR-ATT-026): a proposal that has meanwhile become older than the
 * previous month (center-local today) is beyond a Center Lead's authority, so only HQ may approve it
 * then, whatever roles were allowed when it was proposed.
 */
async function currentApproverRoles(tx: Tx, row: CorrectionRow): Promise<readonly Role[]> {
  if (!row.business_date) return row.approver_roles;
  const { rows } = await tx.query<{ time_zone: string }>(
    'SELECT time_zone FROM center WHERE center_id = $1',
    [row.center_id],
  );
  const tz = rows[0]?.time_zone;
  if (!tz) throw notFound();
  if (recordAge(row.business_date, toBusinessDate(new Date(), tz)) !== 'older') {
    return row.approver_roles;
  }
  return row.approver_roles.length === 1 && row.approver_roles[0] === 'hq_admin'
    ? row.approver_roles
    : (['hq_admin'] as const);
}

export async function approveCorrection(
  tx: Tx,
  deps: CorrectionDeps,
  caller: Caller,
  correctionId: string,
  body: ApprovalBody,
): Promise<Correction> {
  const row = await pendingRow(tx, correctionId, caller);
  const approverRoles = await currentApproverRoles(tx, row);
  const approverRole = approverRoleOf(caller.user, row.center_id, approverRoles);
  if (!approverRole) {
    throw forbidden(
      approverRoles === row.approver_roles
        ? 'Your role cannot approve this correction'
        : 'The record is now older than the previous month; HQ must approve this correction',
      'approver_role_not_allowed',
    );
  }
  const selfAllowed =
    row.self_approval_allowed &&
    approverRoles === row.approver_roles &&
    (await isSingleStaffCenter(tx, row.center_id));
  const check = checkApproval({
    actorId: row.actor_id,
    approverId: caller.user.userId,
    approverRole,
    approverRoles,
    selfApprovalAllowed: selfAllowed,
    selfApprovalNote: body.note ?? null,
  });
  if (!check.ok) {
    if (check.error === 'self_approval_reason_required') {
      throw unprocessable(
        'A self-approval needs a reason',
        [{ path: 'body.note', message: check.error }],
        check.error,
      );
    }
    throw forbidden(
      check.error === 'approver_is_actor'
        ? 'The approval must be given by a different person'
        : 'Your role cannot approve this correction',
      check.error,
    );
  }
  const now = new Date();
  // Re-plan against the ledger as it is now: a stale proposal is refused (FR-053) and stays pending
  // until it is rejected.
  const request = row.after_value.request as CorrectionRequest;
  const plan = await planCorrection(
    { tx, settings: deps.settings, now, authorize: caller.authorize },
    request,
  );
  await tx.query(
    `INSERT INTO correction_approval (correction_id, center_id, decision, approver_id, self_approval, note)
     VALUES ($1, $2, 'approved', $3, $4, $5)`,
    [row.correction_id, row.center_id, caller.user.userId, check.selfApproved, body.note ?? null],
  );
  const periodState = await periodStateOf(tx, plan.centerId, plan.businessDate);
  const applied = await plan.apply({
    correctionId: row.correction_id,
    periodLocked: periodState === 'locked',
    actorId: row.actor_id,
  });
  await insertApplication(tx, {
    correctionId: row.correction_id,
    centerId: plan.centerId,
    sessionId: applied.session.session_id,
    sessionVersion: applied.session.version,
    periodState,
    after: applied.summary,
    appliedBy: caller.user.userId,
  });
  await publishApplied(tx, plan, applied, now);
  await publishLive(tx, row.center_id, 'attention.changed', {
    reason: 'approval_decided',
    kind: 'pending_approval',
    item_key: `pending_approval:${row.correction_id}`,
    change: 'resolved',
    correction_id: row.correction_id,
    session_id: applied.session.session_id,
    decision: 'approved',
  });
  await writeAudit(tx, {
    ...caller.audit,
    action: 'correction.approved',
    objectType: 'correction',
    objectId: row.correction_id,
    centerId: row.center_id,
    before: { approval_status: 'pending', session: plan.before },
    after: {
      approval_status: 'approved',
      approver_role: approverRole,
      self_approval: check.selfApproved,
      listed_on_hq_report: check.listOnHqReport,
      period_state: periodState,
      result: applied.summary,
    },
    reason: body.note ?? null,
  });
  return toCorrectionDto(
    (await findCorrection(tx, row.correction_id))!,
    await undoSeconds(deps.settings),
  );
}

export async function rejectCorrection(
  tx: Tx,
  deps: CorrectionDeps,
  caller: Caller,
  correctionId: string,
  body: RejectionBody,
): Promise<Correction> {
  const row = await pendingRow(tx, correctionId, caller);
  const approverRole = approverRoleOf(caller.user, row.center_id, row.approver_roles);
  if (!approverRole) {
    throw forbidden('Your role cannot decide on this correction', 'approver_role_not_allowed');
  }
  if (row.actor_id === caller.user.userId) {
    throw forbidden('The decision must be taken by a different person', 'approver_is_actor');
  }
  await tx.query(
    `INSERT INTO correction_approval (correction_id, center_id, decision, approver_id, self_approval, note)
     VALUES ($1, $2, 'rejected', $3, false, $4)`,
    [row.correction_id, row.center_id, caller.user.userId, body.note],
  );
  await publishLive(tx, row.center_id, 'attention.changed', {
    reason: 'approval_decided',
    kind: 'pending_approval',
    item_key: `pending_approval:${row.correction_id}`,
    change: 'resolved',
    correction_id: row.correction_id,
    session_id: row.session_id,
    decision: 'rejected',
  });
  await writeAudit(tx, {
    ...caller.audit,
    action: 'correction.rejected',
    objectType: 'correction',
    objectId: row.correction_id,
    centerId: row.center_id,
    before: { approval_status: 'pending' },
    after: { approval_status: 'rejected', approver_role: approverRole },
    reason: body.note,
  });
  return toCorrectionDto(
    (await findCorrection(tx, row.correction_id))!,
    await undoSeconds(deps.settings),
  );
}

// ---------------------------------------------------------------------------------------------
// Reversal (BR-ATT-025, FR-049, NFR-076) and undo (FR-052)
// ---------------------------------------------------------------------------------------------

/** The correction that restores the state an applied correction replaced. */
export function inverseRequest(
  row: CorrectionRow,
  body: {
    reason_code: CorrectionRequest['reason_code'];
    note?: string | undefined;
    confirmed?: boolean | undefined;
    version: number;
  },
): CorrectionRequest {
  const sessionId = row.app_session_id;
  if (!sessionId) throw conflict('The correction was not applied', 'not_applied');
  const base = {
    reason_code: body.reason_code,
    ...(body.note ? { note: body.note } : {}),
    version: body.version,
  };
  const before = row.before_value;
  const request = (row.after_value.request ?? {}) as Record<string, unknown>;
  switch (row.type) {
    case 'add_arrival':
    case 'reopen':
      return {
        type: 'void',
        session_id: sessionId,
        target: 'session',
        confirmed: body.confirmed,
        ...base,
      };
    case 'add_departure':
    case 'convert_repeat':
      return {
        type: 'void',
        session_id: sessionId,
        target: 'departure',
        confirmed: body.confirmed,
        ...base,
      };
    case 'void':
      if (request.target === 'departure') {
        if (typeof before.departure_time !== 'string') {
          throw conflict('The voided departure is unknown', 'not_reversible');
        }
        return {
          type: 'add_departure',
          session_id: sessionId,
          departure_time: before.departure_time,
          ...base,
        };
      }
      return { type: 'reopen', session_id: sessionId, ...base };
    case 'replace_time': {
      const arrival =
        request.arrival_time !== undefined && typeof before.arrival_time === 'string'
          ? { arrival_time: before.arrival_time }
          : {};
      const departure =
        request.departure_time !== undefined && typeof before.departure_time === 'string'
          ? { departure_time: before.departure_time }
          : {};
      return {
        type: 'replace_time',
        session_id: sessionId,
        ...arrival,
        ...departure,
        confirmed: body.confirmed,
        ...base,
      };
    }
    case 'move_student':
      if (!row.student_id) throw conflict('The original student is unknown', 'not_reversible');
      return {
        type: 'move_student',
        session_id: sessionId,
        to_student_id: row.student_id,
        confirmed: body.confirmed,
        ...base,
      };
  }
}

async function reversible(tx: Tx, correctionId: string, caller: Caller): Promise<CorrectionRow> {
  const row = await findCorrection(tx, correctionId, { lock: true });
  if (!row) throw notFound();
  caller.authorize(row.center_id);
  if (row.applied_at === null || row.app_session_id === null) {
    throw conflict('Only an applied correction can be reversed', 'not_applied');
  }
  if (row.reversed_by !== null) {
    throw conflict(
      'This correction is already reversed or has a reversal pending',
      'already_reversed',
    );
  }
  // Reverse only what the correction left: a later change would be undone silently otherwise.
  const { rows } = await tx.query<{ version: number }>(
    'SELECT version FROM attendance_session WHERE session_id = $1',
    [row.app_session_id],
  );
  if (rows[0]?.version !== row.app_session_version) {
    throw conflict(
      'The visit changed after this correction; correct the current state instead',
      'changed_since',
    );
  }
  return row;
}

export async function reverseCorrection(
  tx: Tx,
  deps: CorrectionDeps,
  caller: Caller,
  correctionId: string,
  body: ReversalBody,
): Promise<Correction> {
  const row = await reversible(tx, correctionId, caller);
  return createCorrectionInTx(tx, deps, caller, inverseRequest(row, body), {
    reverses: row.correction_id,
  });
}

export async function undoCorrection(
  tx: Tx,
  deps: CorrectionDeps,
  caller: Caller,
  correctionId: string,
): Promise<Correction> {
  const row = await reversible(tx, correctionId, caller);
  if (row.actor_id !== caller.user.userId) {
    throw forbidden('Only the person who made the correction can undo it', 'not_your_correction');
  }
  if (
    row.raw_status !== 'not_required' ||
    row.reverses !== null ||
    correctionNeedsConfirmation(row.type, requestedShift(row))
  ) {
    throw conflict('This correction cannot be undone; reverse it instead', 'not_undoable');
  }
  const window = await undoSeconds(deps.settings);
  if (Date.now() > row.created_at.getTime() + window * 1000) {
    throw conflict('The undo window has passed; reverse the correction instead', 'undo_expired');
  }
  return createCorrectionInTx(
    tx,
    deps,
    caller,
    inverseRequest(row, {
      reason_code: UNDO_REASON,
      confirmed: true,
      version: row.app_session_version ?? 1,
    }),
    { reverses: row.correction_id, undo: true },
  );
}

// ---------------------------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------------------------

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * First attendance day Center Staff may read per center (DOC-017 §9 `staff_history_days`, the same
 * window as attendance history): corrections carry before/after values of the records they change.
 */
async function historyFloors(
  tx: Tx,
  deps: CorrectionDeps,
  user: UserPrincipal | undefined,
  centerIds: readonly string[],
): Promise<Map<string, string>> {
  const floors = new Map<string, string>();
  if (!user) return floors;
  for (const centerId of centerIds) {
    if (!historyLimited(user, centerId)) continue;
    const { rows } = await tx.query<{ time_zone: string }>(
      'SELECT time_zone FROM center WHERE center_id = $1',
      [centerId],
    );
    const tz = rows[0]?.time_zone;
    if (!tz) continue;
    const days = (await deps.settings.resolve(tx, centerId)).values.staff_history_days;
    floors.set(centerId, addDays(toBusinessDate(new Date(), tz), -days));
  }
  return floors;
}

export async function listCorrections(
  tx: Tx,
  deps: CorrectionDeps,
  scope: { all: boolean; centerIds: string[] },
  q: CorrectionListQuery & { month?: string },
  user?: UserPrincipal,
): Promise<{ items: Correction[]; next_cursor: string | null }> {
  const params: unknown[] = [];
  const where: string[] = [];
  const add = (sql: string, v: unknown) => {
    params.push(v);
    where.push(sql.replaceAll('?', `$${params.length}`));
  };
  if (!scope.all) add('c.center_id = ANY(?::uuid[])', scope.centerIds);
  const floors = scope.all
    ? new Map<string, string>()
    : await historyFloors(tx, deps, user, scope.centerIds);
  if (floors.size > 0) {
    params.push([...floors.keys()], [...floors.values()]);
    where.push(
      `NOT EXISTS (SELECT 1 FROM unnest($${params.length - 1}::uuid[], $${params.length}::date[]) AS f (center_id, floor)
                    WHERE f.center_id = c.center_id AND (c.business_date IS NULL OR c.business_date < f.floor))`,
    );
  }
  if (q.status) add('coalesce(a.decision, c.approval_status) = ?', q.status);
  if (q.student_id) add('c.student_id = ?', q.student_id);
  if (q.session_id) add('(c.session_id = ? OR ap.session_id = ?)', q.session_id);
  if (q.type) add('c.type = ?', q.type);
  if (q.from) add('c.business_date >= ?::date', q.from);
  if (q.to) add('c.business_date <= ?::date', q.to);
  if (q.month) add('c.period_month = ?', q.month);
  if (q.self_approved !== undefined) add('coalesce(a.self_approval, false) = ?', q.self_approved);
  if (q.changed_after_reporting !== undefined) {
    add(`(ap.period_state = 'locked') = ?`, q.changed_after_reporting);
  }
  const c = decodeCursor(q.cursor);
  if (c) {
    if (typeof c.k !== 'string' || Number.isNaN(Date.parse(c.k)) || !UUID_RE.test(c.id)) {
      throw badRequest('Invalid cursor', [{ path: 'query.cursor', message: 'Invalid cursor' }]);
    }
    params.push(c.k, c.id);
    where.push(
      `(c.created_at, c.correction_id) > ($${params.length - 1}::timestamptz, $${params.length}::uuid)`,
    );
  }
  params.push(q.limit + 1);
  const { rows } = await tx.query<CorrectionRow>(
    `${CORRECTION_SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
      ORDER BY c.created_at, c.correction_id LIMIT $${params.length}`,
    params,
  );
  const undoS = await undoSeconds(deps.settings);
  const p = page(rows, q.limit, (r) => ({ k: r.created_at.toISOString(), id: r.correction_id }));
  return { items: p.items.map((r) => toCorrectionDto(r, undoS)), next_cursor: p.next_cursor };
}

export async function getCorrection(
  tx: Tx,
  deps: CorrectionDeps,
  correctionId: string,
  authorize: (centerId: string) => void,
  user?: UserPrincipal,
): Promise<Correction> {
  const row = await findCorrection(tx, correctionId);
  if (!row) throw notFound();
  authorize(row.center_id);
  const floor = (await historyFloors(tx, deps, user, [row.center_id])).get(row.center_id);
  if (floor && (row.business_date === null || row.business_date < floor)) {
    throw forbidden('Center staff can see recent records only', 'history_limit');
  }
  return toCorrectionDto(row, await undoSeconds(deps.settings));
}
