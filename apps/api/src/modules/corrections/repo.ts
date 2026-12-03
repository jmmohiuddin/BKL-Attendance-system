import {
  correctionNeedsConfirmation,
  yearMonthOf,
  type ApprovalReason,
  type CorrectionType,
} from '@bkl/domain';
import type {
  ApprovalStatus,
  Correction,
  CorrectionReasonCode,
  CorrectionSource,
  PeriodState,
  Role,
} from '@bkl/contracts';
import type { Tx } from '../../core/db/tx.ts';

/**
 * Persistence helpers of the corrections module (DOC-013 21.15, 21.16; migration 0040). All
 * functions run inside the caller's transaction and rely on RLS for center isolation.
 */

// ---------------------------------------------------------------------------------------------
// Reporting periods (BR-ATT-027)
// ---------------------------------------------------------------------------------------------

/** Advisory-lock key of one center month; lock/unlock take it exclusively, corrections shared. */
export function periodLockKey(centerId: string, month: string): string {
  return `period:${centerId}:${month}`;
}

/**
 * Lock state of the record's month, read under a SHARED transaction lock on that month: a lock or
 * unlock of the month (exclusive lock, periods.ts) cannot commit between this read and the commit
 * of the correction, so a correction is never applied directly to a month locked meanwhile
 * (BR-ATT-027).
 */
export async function periodStateOf(tx: Tx, centerId: string, date: string): Promise<PeriodState> {
  const month = yearMonthOf(date);
  await tx.query('SELECT pg_advisory_xact_lock_shared(hashtextextended($1, 43))', [
    periodLockKey(centerId, month),
  ]);
  const { rows } = await tx.query<{ state: PeriodState }>(
    'SELECT state FROM reporting_period WHERE center_id = $1 AND month = $2',
    [centerId, month],
  );
  return rows[0]?.state ?? 'open';
}

/**
 * BR-ATT-026 single-staff center: exactly one person currently holds a center role (staff or lead)
 * at the center. Such a center may self-approve with a reason; the approval is listed on the HQ
 * report (corrections?self_approved=true).
 */
export async function isSingleStaffCenter(tx: Tx, centerId: string): Promise<boolean> {
  const { rows } = await tx.query<{ n: number }>(
    `SELECT count(DISTINCT ra.user_id)::int AS n
       FROM role_assignment ra JOIN staff_user u ON u.user_id = ra.user_id
      WHERE ra.center_id = $1 AND ra.role IN ('center_staff', 'center_lead')
        AND ra.valid_from <= now() AND (ra.valid_to IS NULL OR ra.valid_to > now())
        AND u.status = 'active'`,
    [centerId],
  );
  return (rows[0]?.n ?? 0) === 1;
}

// ---------------------------------------------------------------------------------------------
// Correction rows
// ---------------------------------------------------------------------------------------------

export interface NewCorrection {
  centerId: string;
  type: CorrectionType;
  targetIds: readonly string[];
  studentId: string;
  sessionId: string | null;
  businessDate: string;
  before: unknown;
  after: unknown;
  reasonCode: CorrectionReasonCode;
  note: string | null;
  source: CorrectionSource;
  sourceRef: string | null;
  actorId: string;
  pending: boolean;
  periodState: PeriodState;
  reverses: string | null;
  baseVersion: number | null;
  approvalReason: ApprovalReason | null;
  approverRoles: readonly Role[];
  selfApprovalAllowed: boolean;
  confirmed: boolean;
}

export async function insertCorrection(tx: Tx, c: NewCorrection): Promise<string> {
  const { rows } = await tx.query<{ correction_id: string }>(
    `INSERT INTO correction (center_id, type, target_ids, student_id, session_id, business_date,
            before_value, after_value, reason_code, note, source, source_ref, actor_id, approval_status,
            period_state, period_month, reverses, base_version, approval_reason, approver_roles,
            self_approval_allowed, confirmed)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19,
             $20, $21, $22)
     RETURNING correction_id`,
    [
      c.centerId,
      c.type,
      c.targetIds,
      c.studentId,
      c.sessionId,
      c.businessDate,
      JSON.stringify(c.before ?? {}),
      JSON.stringify(c.after ?? {}),
      c.reasonCode,
      c.note,
      c.source,
      c.sourceRef,
      c.actorId,
      c.pending ? 'pending' : 'not_required',
      c.periodState,
      yearMonthOf(c.businessDate),
      c.reverses,
      c.baseVersion,
      c.approvalReason,
      c.approverRoles,
      c.selfApprovalAllowed,
      c.confirmed,
    ],
  );
  return rows[0]!.correction_id;
}

export async function insertApplication(
  tx: Tx,
  a: {
    correctionId: string;
    centerId: string;
    sessionId: string;
    sessionVersion: number;
    periodState: PeriodState;
    after: Record<string, unknown>;
    appliedBy: string;
  },
): Promise<void> {
  await tx.query(
    `INSERT INTO correction_application (correction_id, center_id, session_id, session_version,
            period_state, after_summary, applied_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      a.correctionId,
      a.centerId,
      a.sessionId,
      a.sessionVersion,
      a.periodState,
      JSON.stringify(a.after),
      a.appliedBy,
    ],
  );
}

export interface CorrectionRow {
  correction_id: string;
  center_id: string;
  type: CorrectionType;
  target_ids: string[];
  student_id: string | null;
  session_id: string | null;
  business_date: string | null;
  before_value: Record<string, unknown>;
  after_value: Record<string, unknown>;
  reason_code: CorrectionReasonCode;
  note: string | null;
  source: CorrectionSource;
  source_ref: string | null;
  actor_id: string;
  actor_name: string | null;
  created_at: Date;
  raw_status: 'not_required' | 'pending';
  status: ApprovalStatus;
  approval_reason: Correction['approval_reason'];
  approver_roles: Role[];
  self_approval_allowed: boolean;
  confirmed: boolean;
  period_state: PeriodState;
  period_month: string | null;
  reverses: string | null;
  base_version: number | null;
  decision: 'approved' | 'rejected' | null;
  approver_id: string | null;
  approver_name: string | null;
  decided_at: Date | null;
  self_approval: boolean | null;
  approval_note: string | null;
  app_session_id: string | null;
  app_session_version: number | null;
  app_period_state: PeriodState | null;
  app_after: Record<string, unknown> | null;
  applied_at: Date | null;
  applied_by: string | null;
  reversed_by: string | null;
}

export const CORRECTION_SELECT = `SELECT c.correction_id, c.center_id, c.type, c.target_ids, c.student_id,
         c.session_id, c.business_date::text AS business_date, c.before_value, c.after_value,
         c.reason_code, c.note, c.source, c.source_ref, c.actor_id, u.display_name AS actor_name,
         c.created_at, c.approval_status AS raw_status,
         coalesce(a.decision, c.approval_status) AS status, c.approval_reason, c.approver_roles,
         c.self_approval_allowed, c.confirmed, c.period_state, c.period_month, c.reverses,
         c.base_version, a.decision, a.approver_id, ua.display_name AS approver_name, a.decided_at,
         a.self_approval, a.note AS approval_note, ap.session_id AS app_session_id,
         ap.session_version AS app_session_version, ap.period_state AS app_period_state,
         ap.after_summary AS app_after, ap.applied_at, ap.applied_by,
         (SELECT r.correction_id FROM correction r
            LEFT JOIN correction_approval ra ON ra.correction_id = r.correction_id
           WHERE r.reverses = c.correction_id AND ra.decision IS DISTINCT FROM 'rejected'
           ORDER BY r.created_at DESC, r.correction_id DESC LIMIT 1) AS reversed_by
    FROM correction c
    JOIN staff_user u ON u.user_id = c.actor_id
    LEFT JOIN correction_approval a ON a.correction_id = c.correction_id
    LEFT JOIN staff_user ua ON ua.user_id = a.approver_id
    LEFT JOIN correction_application ap ON ap.correction_id = c.correction_id`;

export async function findCorrection(
  tx: Tx,
  correctionId: string,
  opts: { lock?: boolean } = {},
): Promise<CorrectionRow | null> {
  if (opts.lock) {
    // Serialise decisions on one correction (approval, rejection, reversal, undo). The ledger row
    // itself cannot be row-locked (no UPDATE privilege), so a transaction advisory lock is used.
    const locked = await tx.query('SELECT 1 FROM correction WHERE correction_id = $1', [
      correctionId,
    ]);
    if (locked.rows.length === 0) return null;
    await tx.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 42))', [
      `correction:${correctionId}`,
    ]);
  }
  const { rows } = await tx.query<CorrectionRow>(
    `${CORRECTION_SELECT} WHERE c.correction_id = $1`,
    [correctionId],
  );
  return rows[0] ?? null;
}

/** Shift in seconds between two optional instants (FR-052 confirmation threshold). */
export function shiftSeconds(before: unknown, after: unknown): number {
  if (typeof before !== 'string' || typeof after !== 'string') return 0;
  return Math.abs(Date.parse(after) - Date.parse(before)) / 1000;
}

/** Largest time shift a replace_time correction requested (FR-052). */
export function requestedShift(row: Pick<CorrectionRow, 'type' | 'before_value' | 'after_value'>) {
  if (row.type !== 'replace_time') return 0;
  const req = (row.after_value.request ?? {}) as Record<string, unknown>;
  return Math.max(
    shiftSeconds(row.before_value.arrival_time, req.arrival_time),
    shiftSeconds(row.before_value.departure_time, req.departure_time),
  );
}

export function toCorrectionDto(r: CorrectionRow, undoSeconds: number): Correction {
  const applied = r.applied_at !== null;
  const routine =
    !correctionNeedsConfirmation(r.type, requestedShift(r)) && r.raw_status === 'not_required';
  const undoUntil =
    applied && routine && r.reversed_by === null && r.reverses === null
      ? new Date(r.created_at.getTime() + undoSeconds * 1000)
      : null;
  return {
    correction_id: r.correction_id,
    center_id: r.center_id,
    type: r.type,
    student_id: r.student_id,
    session_id: r.session_id,
    business_date: r.business_date,
    target_ids: r.target_ids,
    before: r.before_value,
    after: r.after_value,
    reason_code: r.reason_code,
    note: r.note,
    source: r.source,
    source_ref: r.source_ref,
    actor_id: r.actor_id,
    actor_name: r.actor_name,
    created_at: r.created_at.toISOString(),
    approval_status: r.status,
    approval_reason: r.approval_reason,
    approver_roles: r.approver_roles,
    self_approval_allowed: r.self_approval_allowed,
    approval:
      r.decision && r.approver_id && r.decided_at
        ? {
            decision: r.decision,
            approver_id: r.approver_id,
            approver_name: r.approver_name,
            decided_at: r.decided_at.toISOString(),
            self_approval: r.self_approval ?? false,
            note: r.approval_note,
          }
        : null,
    period_state: r.period_state,
    period_month: r.period_month,
    changed_after_reporting: r.app_period_state === 'locked',
    application:
      applied && r.app_session_id && r.applied_by && r.app_period_state
        ? {
            session_id: r.app_session_id,
            session_version: r.app_session_version ?? 1,
            period_state: r.app_period_state,
            applied_at: r.applied_at!.toISOString(),
            applied_by: r.applied_by,
          }
        : null,
    reverses: r.reverses,
    reversed_by: r.reversed_by,
    undo_until: undoUntil && undoUntil.getTime() > Date.now() ? undoUntil.toISOString() : null,
  };
}
