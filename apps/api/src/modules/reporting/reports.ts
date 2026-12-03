import {
  REJECTED_SCAN_OUTCOMES,
  SOURCE_MARKS,
  type DailyRegisterQuery,
  type DailyRegisterResponse,
  type DailyRegisterTotals,
  type RejectedScanItem,
  type RejectedScanOutcome,
  type RejectedScansQuery,
  type RejectedScansResponse,
  type SourceMark,
  type UnresolvedReportItem,
  type UnresolvedReportQuery,
  type UnresolvedReportResponse,
} from '@bkl/contracts';
import { countableStaySeconds, sumThenRound } from '@bkl/domain';
import type { UserPrincipal } from '../../core/auth/types.ts';
import type { Tx } from '../../core/db/tx.ts';
import { page } from '../../core/http/pagination.ts';
import type { SettingsService } from '../../core/settings/service.ts';
import { toSnapshot } from '../attendance/repo.ts';
import {
  assertRangeAllowed,
  centerConfig,
  centerInfo,
  dayBounds,
  dayRange,
  daysBetween,
  HISTORY_SELECT,
  instantCursor,
  isUnresolvedRow,
  sessionProgramSql,
  todayAt,
  toHistorySession,
  UNRESOLVED_SQL,
  type HistoryRow,
} from './common.ts';

/**
 * Daily reports (WP-C13, DOC-019 §10): R2 Daily Register (FR-084), R3 Unresolved Visits (FR-085) and
 * Rejected Scans (FR-087). The Corrections Log (FR-086) shares history.ts. Every report is scoped to
 * one center the caller may read; `limit: null` returns every row (exports).
 */

// ---------------------------------------------------------------------------------------------
// R2 Daily Register (FR-084, BR-ATT-036, M02, M04)
// ---------------------------------------------------------------------------------------------

export async function dailyRegister(
  tx: Tx,
  settings: SettingsService,
  user: UserPrincipal,
  q: Omit<DailyRegisterQuery, 'limit'> & { limit: number | null },
  now: Date = new Date(),
): Promise<DailyRegisterResponse> {
  const cfg = await centerConfig(tx, settings, q.center_id);
  const date = q.date ?? todayAt(cfg.timeZone, now);
  await assertRangeAllowed(tx, settings, user, q.center_id, date, cfg.timeZone);

  // DOC-019 §12: an optional program filter ($3) applies to the totals and to the rows.
  const programId = q.program_id ?? null;
  const program = `($3::uuid IS NULL OR ${sessionProgramSql('$3')})`;

  // Totals over the whole day (not only the page). Unique students follow merges (FR-063).
  const { rows: all } = await tx.query<HistoryRow & { subject_id: string }>(
    `SELECT h.*, CASE WHEN st2.merged_into IS NULL THEN h.student_id
                      ELSE bkl_student_survivor(h.student_id) END AS subject_id
       FROM (${HISTORY_SELECT} WHERE s.center_id = $1 AND s.business_date = $2 AND ${program}) h
       JOIN student st2 ON st2.student_id = h.student_id`,
    [q.center_id, date, programId],
  );
  const bySource = Object.fromEntries(SOURCE_MARKS.map((m) => [m, 0])) as Record<
    SourceMark,
    number
  >;
  const totals: DailyRegisterTotals = {
    visits: 0,
    unique_students: 0,
    open: 0,
    closed: 0,
    incomplete: 0,
    voided: 0,
    unresolved: 0,
    total_minutes: 0,
    by_source: bySource,
    assisted: 0,
  };
  const students = new Set<string>();
  const seconds: number[] = [];
  for (const r of all) {
    totals[r.state] += 1;
    if (r.state === 'voided') continue;
    totals.visits += 1;
    students.add(r.subject_id);
    bySource[r.source_mark] += 1;
    if (r.assisted) totals.assisted += 1;
    if (isUnresolvedRow(r)) totals.unresolved += 1;
    const stay = countableStaySeconds(toSnapshot(r));
    if (stay !== null) seconds.push(stay);
  }
  totals.unique_students = students.size;
  totals.total_minutes = sumThenRound(seconds).totalMinutes;

  const params: unknown[] = [q.center_id, date, programId];
  let after = '';
  const cursor = instantCursor(q.cursor);
  if (cursor) {
    params.push(String(cursor.k), cursor.id);
    after = `AND (s.arrival_time, s.session_id) > ($4::timestamptz, $5::uuid)`;
  }
  let limitSql = '';
  if (q.limit !== null) {
    params.push(q.limit + 1);
    limitSql = `LIMIT $${params.length}`;
  }
  const { rows } = await tx.query<HistoryRow>(
    `${HISTORY_SELECT} WHERE s.center_id = $1 AND s.business_date = $2 AND ${program} ${after}
      ORDER BY s.arrival_time, s.session_id ${limitSql}`,
    params,
  );
  const p =
    q.limit === null
      ? { items: rows, next_cursor: null }
      : page(rows, q.limit, (r) => ({ k: r.arrival_time.toISOString(), id: r.session_id }));
  return {
    center_id: q.center_id,
    business_date: date,
    program_id: programId,
    generated_at: now.toISOString(),
    provisional: totals.unresolved > 0,
    totals,
    items: p.items.map((r) => toHistorySession(r, cfg, now)),
    next_cursor: p.next_cursor,
  };
}

// ---------------------------------------------------------------------------------------------
// R3 Unresolved Visits (FR-085, BR-ATT-015, M08): oldest first with age and reason
// ---------------------------------------------------------------------------------------------

/** Flags that explain why a visit needs review (Track 9 §12 review reasons). */
const REVIEW_REASONS = new Set([
  'departure_not_recorded',
  'invalid_times',
  'long_stay',
  'presence_uncertain',
  'sync_conflict',
  'out_of_order',
  'clock_offset',
  'late_sync',
  'changed_after_reporting',
]);

export function reviewReasons(r: { state: string; flags: readonly string[] }): string[] {
  const reasons = r.flags.filter((f) => REVIEW_REASONS.has(f));
  if (r.state === 'incomplete' && !reasons.includes('departure_not_recorded')) {
    reasons.unshift('departure_not_recorded');
  }
  if (reasons.length === 0) reasons.push('needs_review');
  return reasons;
}

export async function unresolvedReport(
  tx: Tx,
  settings: SettingsService,
  q: Omit<UnresolvedReportQuery, 'limit'> & { limit: number | null },
  now: Date = new Date(),
): Promise<UnresolvedReportResponse> {
  const cfg = await centerConfig(tx, settings, q.center_id);
  const today = todayAt(cfg.timeZone, now);
  // DOC-019 §12: optional program filter ($2), for the total and the rows alike.
  const program = `($2::uuid IS NULL OR ${sessionProgramSql('$2')})`;
  const { rows: count } = await tx.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM attendance_session s
      WHERE s.center_id = $1 AND ${UNRESOLVED_SQL} AND ${program}`,
    [q.center_id, q.program_id ?? null],
  );
  const params: unknown[] = [q.center_id, q.program_id ?? null];
  let after = '';
  const cursor = instantCursor(q.cursor);
  if (cursor) {
    params.push(String(cursor.k), cursor.id);
    after = `AND (s.arrival_time, s.session_id) > ($3::timestamptz, $4::uuid)`;
  }
  let limitSql = '';
  if (q.limit !== null) {
    params.push(q.limit + 1);
    limitSql = `LIMIT $${params.length}`;
  }
  const { rows } = await tx.query<HistoryRow>(
    `${HISTORY_SELECT} WHERE s.center_id = $1 AND ${UNRESOLVED_SQL} AND ${program} ${after}
      ORDER BY s.arrival_time, s.session_id ${limitSql}`,
    params,
  );
  const p =
    q.limit === null
      ? { items: rows, next_cursor: null }
      : page(rows, q.limit, (r) => ({ k: r.arrival_time.toISOString(), id: r.session_id }));
  const items: UnresolvedReportItem[] = p.items.map((r) => ({
    ...toHistorySession(r, cfg, now),
    age_days: Math.max(0, daysBetween(r.business_date, today)),
    age_hours: Math.max(0, Math.floor((now.getTime() - r.arrival_time.getTime()) / 3_600_000)),
    reasons: reviewReasons(r),
  }));
  return {
    center_id: q.center_id,
    generated_at: now.toISOString(),
    total: count[0]?.n ?? 0,
    items,
    next_cursor: p.next_cursor,
  };
}

// ---------------------------------------------------------------------------------------------
// Rejected Scans (FR-087, BR-ATT-034): unknown, invalid, revoked, inactive and other-center scans
// ---------------------------------------------------------------------------------------------

export async function rejectedScans(
  tx: Tx,
  settings: SettingsService,
  user: UserPrincipal,
  q: Omit<RejectedScansQuery, 'limit'> & { limit: number | null },
): Promise<RejectedScansResponse> {
  const center = await centerInfo(tx, q.center_id);
  const range = dayRange(q, center.timeZone, 7);
  await assertRangeAllowed(tx, settings, user, q.center_id, range.from, center.timeZone);
  const { start, end } = dayBounds(range.from, range.to, center.timeZone);
  const outcomes: readonly RejectedScanOutcome[] = q.outcome ? [q.outcome] : REJECTED_SCAN_OUTCOMES;

  const { rows: countRows } = await tx.query<{ outcome: RejectedScanOutcome; n: number }>(
    `SELECT r.outcome, count(*)::int AS n FROM raw_scan_event r
      WHERE r.center_id = $1 AND r.occurred_at >= $2 AND r.occurred_at < $3
        AND r.outcome IN ('unknown', 'revoked', 'inactive', 'other_center')
      GROUP BY r.outcome`,
    [q.center_id, start, end],
  );
  const counts = Object.fromEntries(REJECTED_SCAN_OUTCOMES.map((o) => [o, 0])) as Record<
    RejectedScanOutcome,
    number
  >;
  for (const c of countRows) counts[c.outcome] = c.n;

  const params: unknown[] = [q.center_id, start, end, outcomes];
  let after = '';
  const cursor = instantCursor(q.cursor);
  if (cursor) {
    params.push(String(cursor.k), cursor.id);
    after = `AND (r.occurred_at, r.scan_id) > ($5::timestamptz, $6::uuid)`;
  }
  let limitSql = '';
  if (q.limit !== null) {
    params.push(q.limit + 1);
    limitSql = `LIMIT $${params.length}`;
  }
  const { rows } = await tx.query<{
    scan_id: string;
    occurred_at: Date;
    received_at: Date;
    device_id: string;
    device_label: string | null;
    outcome: RejectedScanOutcome;
    reason: string | null;
    value_masked: string;
    offline: boolean;
  }>(
    `SELECT r.scan_id, r.occurred_at, r.received_at, r.device_id, d.label AS device_label, r.outcome,
            r.reason, r.value_masked, r.offline
       FROM raw_scan_event r LEFT JOIN device d ON d.device_id = r.device_id
      WHERE r.center_id = $1 AND r.occurred_at >= $2 AND r.occurred_at < $3
        AND r.outcome IN ('unknown', 'revoked', 'inactive', 'other_center')
        AND r.outcome = ANY ($4::text[]) ${after}
      ORDER BY r.occurred_at, r.scan_id ${limitSql}`,
    params,
  );
  const p =
    q.limit === null
      ? { items: rows, next_cursor: null }
      : page(rows, q.limit, (r) => ({ k: r.occurred_at.toISOString(), id: r.scan_id }));
  const items: RejectedScanItem[] = p.items.map((r) => ({
    scan_id: r.scan_id,
    occurred_at: r.occurred_at.toISOString(),
    received_at: r.received_at.toISOString(),
    device_id: r.device_id,
    device_label: r.device_label,
    outcome: r.outcome,
    reason: r.reason,
    value_masked: r.value_masked,
    offline: r.offline,
  }));
  return {
    center_id: q.center_id,
    from: range.from,
    to: range.to,
    counts,
    items,
    next_cursor: p.next_cursor,
  };
}
