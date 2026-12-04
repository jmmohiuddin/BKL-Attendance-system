import type {
  CorrectionLogItem,
  CorrectionsQuery,
  EvidenceEvent,
  EvidenceScan,
  HistoryActivityItem,
  HistoryActivityQuery,
  HistoryActivityResponse,
  HistoryListResponse,
  HistoryQuery,
  SessionEvidence,
} from '@bkl/contracts';
import type { AppConfig } from '../../config.ts';
import type { UserPrincipal } from '../../core/auth/types.ts';
import type { Tx } from '../../core/db/tx.ts';
import { AppError, notFound } from '../../core/errors/problem.ts';
import { DEFAULT_TIME_ZONE } from '../../core/time/index.ts';
import { historyLimited } from '../attendance/sessions.ts';
import { encodeCursor, page } from '../../core/http/pagination.ts';
import { hasPermission, scopedCenters } from '../../core/rbac/authorize.ts';
import type { SettingsService } from '../../core/settings/service.ts';
import { hashCandidates, normaliseValue, patternFromSettings } from '../credentials/values.ts';
import { likeEscape, normaliseName } from '../students/common.ts';
import {
  assertRangeAllowed,
  CenterConfigCache,
  centerConfig,
  centerInfo,
  dayBounds,
  dayRange,
  HISTORY_SELECT,
  historyFloor,
  instantCursor,
  instantTextCursor,
  sessionProgramSql,
  toHistorySession,
  type HistoryRow,
} from './common.ts';

/**
 * Attendance history (WP-C13): per-student and per-day history over a date range with search in
 * either script (FR-041, FR-042, UX-013, NFR-008), session detail with the original evidence beside
 * every correction (FR-043) and the Corrections / Activity log tabs (FR-044). Center Staff read the
 * last `staff_history_days` days only (DOC-017 §9); every query is limited to the caller's centers
 * (IMP-008) and an out-of-scope center or student is 404.
 */

export interface HistoryDeps {
  settings: SettingsService;
  config: AppConfig;
}

/** The student and every record merged into it (merge chains, FR-063). */
async function studentWithMerged(tx: Tx, studentId: string): Promise<string[]> {
  const { rows } = await tx.query<{ id: string }>(
    `WITH RECURSIVE m (id, depth) AS (
       SELECT $1::uuid, 0
       UNION ALL
       SELECT s.student_id, m.depth + 1 FROM student s JOIN m ON s.merged_into = m.id WHERE m.depth < 32)
     SELECT DISTINCT id FROM m`,
    [studentId],
  );
  return rows.map((r) => r.id);
}

/** A student is visible when they have (or had) a home-center assignment in scope; otherwise 404. */
async function assertStudentVisible(
  tx: Tx,
  studentId: string,
  scope: { all: boolean; centerIds: string[] },
): Promise<void> {
  const { rows } = await tx.query(
    `SELECT 1 FROM student s
      WHERE s.student_id = $1
        AND ($2::boolean OR EXISTS (SELECT 1 FROM student_center_assignment a
                                    WHERE a.student_id = s.student_id AND a.center_id = ANY ($3::uuid[]))
                         OR EXISTS (SELECT 1 FROM attendance_session x
                                    WHERE x.student_id = s.student_id AND x.center_id = ANY ($3::uuid[])))`,
    [studentId, scope.all, scope.centerIds],
  );
  if (rows.length === 0) throw notFound();
}

/**
 * Code search (FR-041: "(lead roles) by worksheet code"): only for callers who may read credentials
 * at the center; the term is normalised and hashed like a scan (scanned and typed forms). Without a
 * center filter the code matches only credential assignments of the centers where the caller holds
 * `credentials.read` (`centers` null = every center): a user who is lead at one center and staff at
 * another must not find visits by a code of the center where they are staff.
 */
async function codeHashes(
  tx: Tx,
  deps: HistoryDeps,
  user: UserPrincipal,
  centerId: string | null,
  term: string,
): Promise<{ hashes: Buffer[]; centers: string[] | null }> {
  const none = { hashes: [], centers: [] };
  const scope = user.access.permissions.get('credentials.read');
  if (!scope) return none;
  let centers: string[] | null;
  if (centerId) {
    if (!hasPermission(user, 'credentials.read', centerId)) return none;
    centers = [centerId];
  } else {
    centers = scope === 'all' ? null : [...scope];
    if (centers && centers.length === 0) return none;
  }
  try {
    const pattern = patternFromSettings(
      (await deps.settings.resolve(tx, centerId)).values.scan_pattern,
    );
    const hashes = (['scanned', 'typed'] as const)
      .map((mode) => normaliseValue(pattern, term, mode))
      .filter((r): r is { ok: true; value: string } => r.ok)
      .flatMap((r) => hashCandidates(deps.config, r.value));
    return { hashes, centers };
  } catch (err) {
    if (err instanceof AppError) return none;
    throw err;
  }
}

/** GET /history/sessions: history of one or all centers in scope over a date range, newest first. */
export async function listHistory(
  tx: Tx,
  deps: HistoryDeps,
  user: UserPrincipal,
  q: HistoryQuery,
  now: Date = new Date(),
): Promise<HistoryListResponse> {
  const scope = scopedCenters(user, 'attendance.read', q.center_id);
  if (q.center_id) await centerInfo(tx, q.center_id);
  const configs = new CenterConfigCache(tx, deps.settings);
  const zone = q.center_id
    ? (await configs.get(q.center_id)).timeZone
    : scope.centerIds[0]
      ? (await configs.get(scope.centerIds[0])).timeZone
      : DEFAULT_TIME_ZONE;
  const range = dayRange(q, zone, 30, now);
  // History window of limited roles (Center Staff), per center (DOC-017 §9): an explicit range that
  // starts too early is refused; the default range is clamped to the window.
  const floors = new Map<string, string>();
  for (const c of scope.centerIds) {
    if (!historyLimited(user, c)) continue;
    const tz = (await configs.get(c)).timeZone;
    if (q.center_id || q.from) await assertRangeAllowed(tx, deps.settings, user, c, range.from, tz);
    const floor = await historyFloor(tx, deps.settings, user, c, tz);
    if (floor) floors.set(c, floor);
  }

  const params: unknown[] = [];
  const p = (v: unknown) => {
    params.push(v);
    return `$${params.length}`;
  };
  const where: string[] = [
    `s.business_date BETWEEN ${p(range.from)}::date AND ${p(range.to)}::date`,
  ];
  if (floors.size > 0) {
    // Implicit (default) ranges are clamped to the window of limited centers instead of refused.
    where.push(
      `NOT EXISTS (SELECT 1 FROM unnest(${p([...floors.keys()])}::uuid[], ${p([...floors.values()])}::date[]) AS f (center_id, floor)
                    WHERE f.center_id = s.center_id AND s.business_date < f.floor)`,
    );
  }
  if (q.student_id) {
    await assertStudentVisible(tx, q.student_id, scope);
    where.push(`s.student_id = ANY (${p(await studentWithMerged(tx, q.student_id))}::uuid[])`);
  }
  if (q.state) where.push(`s.state = ${p(q.state)}`);
  if (q.flag) where.push(`${p(q.flag)} = ANY (s.flags)`);
  if (q.program_id) where.push(sessionProgramSql(p(q.program_id)));
  if (q.q) {
    // Every search alternative is a property of the session's student, so the matching students are
    // resolved first, each alternative on its own index (name trigram indexes, student number,
    // credential value hash), and their sessions are then read through the student index. As one OR
    // over the joined student row, every session of the range had to be built and tested first
    // (NFR-003, TC-PERF-005).
    const term = normaliseName(q.q);
    const like = p(`%${likeEscape(term)}%`);
    const matches = [
      `SELECT m.student_id FROM student m WHERE m.display_name ILIKE ${like}`,
      `SELECT m.student_id FROM student m WHERE m.display_name_alt ILIKE ${like}`,
      `SELECT m.student_id FROM student m WHERE m.short_display_name ILIKE ${like}`,
      `SELECT m.student_id FROM student m WHERE m.student_number = ${p(term)}`,
    ];
    const code = await codeHashes(tx, deps, user, q.center_id ?? null, term);
    if (code.hashes.length > 0) {
      const centers = code.centers ? ` AND ca.center_id = ANY (${p(code.centers)}::uuid[])` : '';
      matches.push(`SELECT ca.student_id FROM scan_credential c
                      JOIN credential_assignment ca ON ca.credential_id = c.credential_id
                     WHERE c.value_hash = ANY (${p(code.hashes)}::bytea[])${centers}`);
    }
    where.push(`s.student_id IN (${matches.join(' UNION ')})`);
  }
  const cursor = instantCursor(q.cursor);
  // Keyset position (API-008); every column is the session's own, so `s.` and `h.` read the same.
  const after = (alias: 's' | 'h') =>
    cursor
      ? `(${alias}.arrival_time, ${alias}.session_id) < (${p(String(cursor.k))}::timestamptz, ${p(cursor.id)}::uuid)`
      : null;
  const order = 'ORDER BY h.arrival_time DESC, h.session_id DESC';
  let sql: string;
  if (q.student_id || q.q || q.source) {
    // Restricted to a few students, or filtered on the computed source mark: the matching sessions
    // are joined and sorted (a student's sessions come through the student index).
    if (!scope.all) where.push(`s.center_id = ANY (${p(scope.centerIds)}::uuid[])`);
    const outer: string[] = [];
    if (q.source) outer.push(`h.source_mark = ${p(q.source)}`);
    const position = after('h');
    if (position) outer.push(position);
    sql = `SELECT * FROM (${HISTORY_SELECT} WHERE ${where.join(' AND ')}) h
            ${outer.length ? `WHERE ${outer.join(' AND ')}` : ''} ${order} LIMIT ${p(q.limit + 1)}`;
  } else {
    // Whole centers over a long range (12 months: tens of thousands of sessions per center). Every
    // remaining filter is a column of the session, so each center's page of session ids is read
    // first in index order (attendance_session_center_arrival_idx, migration 0180), stopping after
    // `limit` rows, and only those rows are joined to the student and events and merged across
    // centers. Joining first made the planner build and sort every session of the range (its
    // estimate of the joined rows was far too low to prefer the ordered index; NFR-003, TC-PERF-005).
    const position = after('s');
    if (position) where.push(position);
    const limit = p(q.limit + 1);
    const centers = scope.all
      ? 'SELECT center_id FROM center'
      : `SELECT unnest(${p(scope.centerIds)}::uuid[]) AS center_id`;
    sql = `SELECT h.* FROM (${centers}) sc
             CROSS JOIN LATERAL (
               SELECT s.session_id FROM attendance_session s
                WHERE ${where.join(' AND ')} AND s.center_id = sc.center_id
                ORDER BY s.arrival_time DESC, s.session_id DESC LIMIT ${limit}) k
             CROSS JOIN LATERAL (${HISTORY_SELECT} WHERE s.session_id = k.session_id) h
            ${order} LIMIT ${limit}`;
  }
  const { rows } = await tx.query<HistoryRow>(sql, params);
  const result = page(rows, q.limit, (r) => ({
    k: r.arrival_time.toISOString(),
    id: r.session_id,
  }));
  const items = [];
  for (const r of result.items)
    items.push(toHistorySession(r, await configs.get(r.center_id), now));
  return { from: range.from, to: range.to, items, next_cursor: result.next_cursor };
}

// ---------------------------------------------------------------------------------------------
// Corrections (FR-043, FR-044, FR-086)
// ---------------------------------------------------------------------------------------------

interface CorrectionRow {
  correction_id: string;
  center_id: string;
  created_at: Date;
  type: CorrectionLogItem['type'];
  student_id: string | null;
  student_display_name: string | null;
  session_id: string | null;
  business_date: string | null;
  before_value: Record<string, unknown> | null;
  after_value: Record<string, unknown> | null;
  reason_code: CorrectionLogItem['reason_code'];
  note: string | null;
  source: 'staff' | 'paper';
  source_ref: string | null;
  actor_id: string;
  actor_name: string | null;
  effective_status: CorrectionLogItem['approval_status'];
  approver_id: string | null;
  approver_name: string | null;
  approved_at: Date | null;
  self_approval: boolean | null;
  period_state: 'open' | 'locked';
  period_month: string | null;
  applied_at: Date | null;
  reverses: string | null;
}

export const CORRECTION_SELECT = `SELECT c.correction_id, c.center_id, c.created_at, c.type, c.student_id,
         st.display_name AS student_display_name, c.session_id, c.business_date::text AS business_date,
         c.before_value, c.after_value, c.reason_code, c.note, c.source, c.source_ref,
         c.actor_id, au.display_name AS actor_name,
         coalesce(ap.decision, c.approval_status) AS effective_status,
         ap.approver_id, pu.display_name AS approver_name, ap.decided_at AS approved_at, ap.self_approval,
         c.period_state, c.period_month::text AS period_month, app.applied_at, c.reverses
    FROM correction c
    LEFT JOIN correction_approval ap ON ap.correction_id = c.correction_id
    LEFT JOIN correction_application app ON app.correction_id = c.correction_id
    LEFT JOIN student st ON st.student_id = c.student_id
    LEFT JOIN staff_user au ON au.user_id = c.actor_id
    LEFT JOIN staff_user pu ON pu.user_id = ap.approver_id`;

export function toCorrectionItem(r: CorrectionRow): CorrectionLogItem {
  return {
    correction_id: r.correction_id,
    center_id: r.center_id,
    created_at: r.created_at.toISOString(),
    type: r.type,
    student_id: r.student_id,
    student_display_name: r.student_display_name,
    session_id: r.session_id,
    business_date: r.business_date,
    before: r.before_value ?? {},
    after: r.after_value ?? {},
    reason_code: r.reason_code,
    note: r.note,
    source: r.source,
    source_ref: r.source_ref,
    actor: { user_id: r.actor_id, display_name: r.actor_name ?? '' },
    approval_status: r.effective_status,
    approver: r.approver_id
      ? { user_id: r.approver_id, display_name: r.approver_name ?? '' }
      : null,
    decided_at: r.approved_at ? r.approved_at.toISOString() : null,
    self_approval: r.self_approval ?? false,
    period_state: r.period_state,
    period_month: r.period_month,
    applied_at: r.applied_at ? r.applied_at.toISOString() : null,
    reverses: r.reverses,
  };
}

export interface CorrectionFilter {
  centerId: string;
  start: Date;
  end: Date;
  studentIds?: string[] | undefined;
  approvalStatus?: CorrectionLogItem['approval_status'] | undefined;
  /** DOC-019 §12: the corrected record's student was enrolled in the program on its day. */
  programId?: string | undefined;
}

/** Corrections made at a center in [start, end), oldest first (keyset on created_at, id). */
export async function queryCorrections(
  tx: Tx,
  f: CorrectionFilter,
  opts: { limit: number | null; cursor?: string | undefined },
): Promise<{ items: CorrectionLogItem[]; next_cursor: string | null }> {
  const params: unknown[] = [f.centerId, f.start, f.end];
  const where = ['c.center_id = $1', 'c.created_at >= $2', 'c.created_at < $3'];
  if (f.studentIds) {
    params.push(f.studentIds);
    where.push(`c.student_id = ANY ($${params.length}::uuid[])`);
  }
  if (f.approvalStatus) {
    params.push(f.approvalStatus);
    where.push(`coalesce(ap.decision, c.approval_status) = $${params.length}`);
  }
  if (f.programId) {
    params.push(f.programId);
    // A correction without an attendance day counts on its local creation day at the center
    // (never the database session's zone).
    const day = `coalesce(c.business_date,
                  (c.created_at AT TIME ZONE (SELECT ce.time_zone FROM center ce
                                               WHERE ce.center_id = c.center_id))::date)`;
    where.push(`EXISTS (SELECT 1 FROM program_enrollment pe
                         WHERE pe.student_id = c.student_id AND pe.center_id = c.center_id
                           AND pe.program_id = $${params.length}::uuid
                           AND pe.start_date <= ${day}
                           AND (pe.end_date IS NULL OR pe.end_date >= ${day}))`);
  }
  const cursor = instantCursor(opts.cursor);
  if (cursor) {
    params.push(String(cursor.k), cursor.id);
    where.push(
      `(c.created_at, c.correction_id) > ($${params.length - 1}::timestamptz, $${params.length}::uuid)`,
    );
  }
  let limitSql = '';
  if (opts.limit !== null) {
    params.push(opts.limit + 1);
    limitSql = `LIMIT $${params.length}`;
  }
  const { rows } = await tx.query<CorrectionRow>(
    `${CORRECTION_SELECT} WHERE ${where.join(' AND ')}
      ORDER BY c.created_at, c.correction_id ${limitSql}`,
    params,
  );
  if (opts.limit === null) return { items: rows.map(toCorrectionItem), next_cursor: null };
  const p = page(rows, opts.limit, (r) => ({ k: r.created_at.toISOString(), id: r.correction_id }));
  return { items: p.items.map(toCorrectionItem), next_cursor: p.next_cursor };
}

/** GET /history/corrections (Corrections tab) and GET /reports/corrections-log. */
export async function listCorrections(
  tx: Tx,
  settings: SettingsService,
  user: UserPrincipal,
  q: CorrectionsQuery,
  opts: { enforceHistoryWindow: boolean },
): Promise<{
  center_id: string;
  from: string;
  to: string;
  items: CorrectionLogItem[];
  next_cursor: string | null;
}> {
  const center = await centerInfo(tx, q.center_id);
  const range = dayRange(q, center.timeZone);
  if (opts.enforceHistoryWindow) {
    await assertRangeAllowed(tx, settings, user, q.center_id, range.from, center.timeZone);
  }
  const { start, end } = dayBounds(range.from, range.to, center.timeZone);
  const studentIds = q.student_id ? await studentWithMerged(tx, q.student_id) : undefined;
  const r = await queryCorrections(
    tx,
    {
      centerId: q.center_id,
      start,
      end,
      studentIds,
      approvalStatus: q.approval_status,
      programId: q.program_id,
    },
    { limit: q.limit, cursor: q.cursor },
  );
  return { center_id: q.center_id, from: range.from, to: range.to, ...r };
}

// ---------------------------------------------------------------------------------------------
// Session evidence (FR-043)
// ---------------------------------------------------------------------------------------------

interface EventRow {
  attendance_event_id: string;
  type: EvidenceEvent['type'];
  effective_time: Date;
  business_date: string;
  recorded_at: Date;
  source: EvidenceEvent['source'];
  source_ref: string | null;
  status: EvidenceEvent['status'];
  status_changed_at: Date | null;
  scan_id: string | null;
  correction_id: string | null;
  status_correction_id: string | null;
  supersedes: string | null;
  created_by: string | null;
  created_by_name: string | null;
  flags: string[];
}

interface ScanRow {
  scan_id: string;
  device_id: string;
  device_label: string | null;
  occurred_at: Date;
  received_at: Date;
  recorded_at: Date;
  sequence: string | number;
  outcome: EvidenceScan['outcome'];
  reason: string | null;
  value_masked: string;
  offline: boolean;
  flags: string[];
  reinterpreted_as: EvidenceScan['outcome'] | null;
}

/** GET /history/sessions/{id}: the session with its events, scans, corrections and replays. */
export async function sessionEvidence(
  tx: Tx,
  settings: SettingsService,
  sessionId: string,
  authorize: (centerId: string) => UserPrincipal,
): Promise<SessionEvidence> {
  const { rows } = await tx.query<HistoryRow>(`${HISTORY_SELECT} WHERE s.session_id = $1`, [
    sessionId,
  ]);
  const row = rows[0];
  if (!row) throw notFound();
  const user = authorize(row.center_id);
  const cfg = await centerConfig(tx, settings, row.center_id);
  await assertRangeAllowed(tx, settings, user, row.center_id, row.business_date, cfg.timeZone);

  const { rows: corrRows } = await tx.query<CorrectionRow>(
    `${CORRECTION_SELECT}
      WHERE c.center_id = $2
        AND (c.session_id = $1 OR $1 = ANY (c.target_ids))
      ORDER BY c.created_at, c.correction_id`,
    [sessionId, row.center_id],
  );
  const correctionIds = corrRows.map((c) => c.correction_id);

  // Events of the student's day that belong to this visit: its edges, events of its scans, events
  // written or voided by its corrections, and the chains of superseded events (closure).
  const { rows: dayEvents } = await tx.query<EventRow>(
    `SELECT e.attendance_event_id, e.type, e.effective_time, e.business_date::text AS business_date,
            e.recorded_at, e.source, e.source_ref, e.status, e.status_changed_at, e.scan_id,
            e.correction_id, e.status_correction_id, e.supersedes, e.created_by,
            u.display_name AS created_by_name, e.flags
       FROM attendance_event e
       LEFT JOIN staff_user u ON u.user_id = e.created_by
      WHERE e.student_id = $1 AND e.center_id = $2 AND e.business_date = $3
      ORDER BY e.effective_time, e.recorded_at, e.attendance_event_id`,
    [row.student_id, row.center_id, row.business_date],
  );
  const { rows: sessionScanIds } = await tx.query<{ scan_id: string }>(
    `SELECT scan_id FROM raw_scan_event WHERE session_id = $1`,
    [sessionId],
  );
  const scanIdSet = new Set(sessionScanIds.map((r) => r.scan_id));
  const include = new Set<string>([row.arrival_event_id]);
  if (row.departure_event_id) include.add(row.departure_event_id);
  for (const e of dayEvents) {
    if (e.scan_id && scanIdSet.has(e.scan_id)) include.add(e.attendance_event_id);
    if (
      (e.correction_id && correctionIds.includes(e.correction_id)) ||
      (e.status_correction_id && correctionIds.includes(e.status_correction_id))
    ) {
      include.add(e.attendance_event_id);
    }
  }
  for (let round = 0; round < 16; round++) {
    const before = include.size;
    for (const e of dayEvents) {
      if (e.supersedes && include.has(e.attendance_event_id)) include.add(e.supersedes);
      if (e.supersedes && include.has(e.supersedes)) include.add(e.attendance_event_id);
    }
    if (include.size === before) break;
  }
  const events = dayEvents.filter((e) => include.has(e.attendance_event_id));
  for (const e of events) if (e.scan_id) scanIdSet.add(e.scan_id);

  const { rows: scanRows } = await tx.query<ScanRow>(
    `SELECT r.scan_id, r.device_id, d.label AS device_label, r.occurred_at, r.received_at, r.recorded_at,
            r.sequence, r.outcome, r.reason, r.value_masked, r.offline, r.flags,
            (SELECT x.new_outcome FROM scan_reinterpretation x WHERE x.scan_id = r.scan_id
              ORDER BY x.created_at DESC, x.reinterpretation_id DESC LIMIT 1) AS reinterpreted_as
       FROM raw_scan_event r
       LEFT JOIN device d ON d.device_id = r.device_id
      WHERE r.scan_id = ANY ($1::uuid[])
      ORDER BY r.occurred_at, r.sequence, r.scan_id`,
    [[...scanIdSet]],
  );
  const { rows: replays } = await tx.query<{
    scan_id: string;
    previous_outcome: string;
    new_outcome: string;
    previous_event_id: string | null;
    new_event_id: string | null;
    created_at: Date;
  }>(
    `SELECT scan_id, previous_outcome, new_outcome, previous_event_id, new_event_id, created_at
       FROM scan_reinterpretation WHERE session_id = $1 ORDER BY created_at, reinterpretation_id`,
    [sessionId],
  );

  return {
    session: toHistorySession(row, cfg, new Date()),
    events: events.map((e) => ({
      attendance_event_id: e.attendance_event_id,
      type: e.type,
      effective_time: e.effective_time.toISOString(),
      business_date: e.business_date,
      recorded_at: e.recorded_at.toISOString(),
      source: e.source,
      source_ref: e.source_ref,
      status: e.status,
      status_changed_at: e.status_changed_at ? e.status_changed_at.toISOString() : null,
      scan_id: e.scan_id,
      correction_id: e.correction_id,
      status_correction_id: e.status_correction_id,
      supersedes: e.supersedes,
      created_by: e.created_by
        ? { user_id: e.created_by, display_name: e.created_by_name ?? '' }
        : null,
      flags: e.flags,
    })),
    scans: scanRows.map((r) => ({
      scan_id: r.scan_id,
      device_id: r.device_id,
      device_label: r.device_label,
      occurred_at: r.occurred_at.toISOString(),
      received_at: r.received_at.toISOString(),
      recorded_at: r.recorded_at.toISOString(),
      sequence: Number(r.sequence),
      outcome: r.outcome,
      reason: r.reason,
      value_masked: r.value_masked,
      offline: r.offline,
      flags: r.flags,
      reinterpreted_as:
        r.reinterpreted_as && r.reinterpreted_as !== r.outcome ? r.reinterpreted_as : null,
    })),
    corrections: corrRows.map(toCorrectionItem),
    reinterpretations: replays.map((x) => ({
      scan_id: x.scan_id,
      previous_outcome: x.previous_outcome,
      new_outcome: x.new_outcome,
      previous_event_id: x.previous_event_id,
      new_event_id: x.new_event_id,
      created_at: x.created_at.toISOString(),
    })),
  };
}

// ---------------------------------------------------------------------------------------------
// Activity log (FR-044): scans, rejected scans and station events
// ---------------------------------------------------------------------------------------------

const REJECTED = `('unknown', 'revoked', 'inactive', 'other_center')`;

export async function activityLog(
  tx: Tx,
  settings: SettingsService,
  user: UserPrincipal,
  q: HistoryActivityQuery,
): Promise<HistoryActivityResponse> {
  const center = await centerInfo(tx, q.center_id);
  const range = dayRange(q, center.timeZone, 7);
  await assertRangeAllowed(tx, settings, user, q.center_id, range.from, center.timeZone);
  const { start, end } = dayBounds(range.from, range.to, center.timeZone);
  const params: unknown[] = [q.center_id, start, end];
  const parts: string[] = [];
  if (q.kind !== 'device_event') {
    parts.push(`SELECT 'scan:' || r.scan_id::text AS activity_id, 'scan' AS kind, r.occurred_at AS at,
                       r.device_id, r.outcome AS event, (r.outcome IN ${REJECTED}) AS rejected, r.reason,
                       r.value_masked, r.student_id, st.short_display_name, NULL::text AS readiness,
                       'assisted' = ANY (r.flags) AS assisted
                  FROM raw_scan_event r LEFT JOIN student st ON st.student_id = r.student_id
                 WHERE r.center_id = $1 AND r.occurred_at >= $2 AND r.occurred_at < $3
                   ${q.kind === 'rejected_scan' ? `AND r.outcome IN ${REJECTED}` : ''}`);
  }
  if (!q.kind || q.kind === 'device_event') {
    // Column names are given here too: with kind=device_event this is the only part of the union.
    parts.push(`SELECT 'device:' || l.id::text AS activity_id, 'device_event' AS kind, l.at AS at,
                       l.device_id, l.event AS event, false AS rejected, NULL::text AS reason,
                       NULL::text AS value_masked, NULL::uuid AS student_id,
                       NULL::text AS short_display_name, l.readiness AS readiness, false AS assisted
                  FROM station_status_log l
                 WHERE l.center_id = $1 AND l.at >= $2 AND l.at < $3 AND l.event <> 'heartbeat'`);
  }
  const cursor = instantTextCursor(q.cursor);
  let after = '';
  if (cursor) {
    params.push(String(cursor.k), cursor.id);
    after = `WHERE (a.at, a.activity_id) < ($${params.length - 1}::timestamptz, $${params.length}::text)`;
  }
  params.push(q.limit + 1);
  const { rows } = await tx.query<{
    activity_id: string;
    kind: 'scan' | 'device_event';
    at: Date;
    device_id: string;
    event: string;
    rejected: boolean;
    reason: string | null;
    value_masked: string | null;
    student_id: string | null;
    short_display_name: string | null;
    readiness: string | null;
    assisted: boolean;
    device_label: string | null;
  }>(
    `SELECT a.*, d.label AS device_label FROM (${parts.join(' UNION ALL ')}) a
       LEFT JOIN device d ON d.device_id = a.device_id
      ${after}
      ORDER BY a.at DESC, a.activity_id DESC LIMIT $${params.length}`,
    params,
  );
  const limited = rows.slice(0, q.limit);
  const last = limited[limited.length - 1];
  const items: HistoryActivityItem[] = limited.map((r) => ({
    activity_id: r.activity_id,
    kind: r.kind,
    at: r.at.toISOString(),
    device_id: r.device_id,
    device_label: r.device_label,
    event: r.event,
    rejected: r.rejected,
    reason: r.reason,
    value_masked: r.value_masked,
    student_id: r.student_id,
    short_display_name: r.short_display_name,
    readiness: r.readiness,
    assisted: r.assisted,
  }));
  return {
    center_id: q.center_id,
    from: range.from,
    to: range.to,
    items,
    next_cursor:
      rows.length > q.limit && last
        ? encodeCursor({ k: last.at.toISOString(), id: last.activity_id })
        : null,
  };
}
