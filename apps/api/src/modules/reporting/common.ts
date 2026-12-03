import { MAX_REPORT_RANGE_DAYS, type HistorySession, type SourceMark } from '@bkl/contracts';
import type { UserPrincipal } from '../../core/auth/types.ts';
import type { Tx } from '../../core/db/tx.ts';
import { badRequest, forbidden, notFound } from '../../core/errors/problem.ts';
import { decodeCursor, type Cursor } from '../../core/http/pagination.ts';
import type { SettingsService } from '../../core/settings/service.ts';
import { addDays, localDate, zonedLocalToInstant } from '../../core/time/index.ts';
import {
  ConfigurationError,
  loadCenterConfig,
  SESSION_COLUMNS,
  type CenterAttendanceConfig,
  type SessionRow,
} from '../attendance/repo.ts';
import { historyLimited, toSessionDto } from '../attendance/sessions.ts';

/**
 * Shared helpers of the reporting module (WP-C13/C14): center lookup, attendance-day ranges in the
 * center time zone (Asia/Dhaka by default, IMP-015), the Center Staff history window (DOC-017 §9),
 * keyset cursors and the history session projection with its source mark (DOC-019 §19).
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface CenterInfo {
  centerId: string;
  code: string;
  name: string;
  timeZone: string;
}

/** A center visible in the transaction scope, or 404 (IMP-008). */
export async function centerInfo(tx: Tx, centerId: string): Promise<CenterInfo> {
  const { rows } = await tx.query<{ center_code: string; name: string; time_zone: string }>(
    'SELECT center_code, name, time_zone FROM center WHERE center_id = $1',
    [centerId],
  );
  const r = rows[0];
  if (!r) throw notFound();
  return { centerId, code: r.center_code, name: r.name, timeZone: r.time_zone };
}

/** Attendance configuration of a visible center; an invisible center is 404, not 500. */
export async function centerConfig(
  tx: Tx,
  settings: SettingsService,
  centerId: string,
): Promise<CenterAttendanceConfig> {
  try {
    return await loadCenterConfig(tx, settings, centerId);
  } catch (err) {
    if (err instanceof ConfigurationError && /not visible/.test(err.message)) throw notFound();
    throw err;
  }
}

export function todayAt(timeZone: string, now: Date = new Date()): string {
  return localDate(now, timeZone);
}

/** Whole days from `from` to `to` (YYYY-MM-DD, calendar arithmetic). */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/**
 * Inclusive attendance-day range. Defaults: `to` = today, `from` = `to` - (defaultDays - 1).
 * `from` after `to` or a span over MAX_REPORT_RANGE_DAYS is a 400.
 */
export function dayRange(
  q: { from?: string | undefined; to?: string | undefined },
  timeZone: string,
  defaultDays = 30,
  now: Date = new Date(),
): { from: string; to: string } {
  const to = q.to ?? (q.from ? addDays(q.from, defaultDays - 1) : todayAt(timeZone, now));
  const from = q.from ?? addDays(to, -(defaultDays - 1));
  if (from > to) {
    throw badRequest('The start date must not be after the end date', [
      { path: 'query.from', message: 'must not be after to' },
    ]);
  }
  if (daysBetween(from, to) + 1 > MAX_REPORT_RANGE_DAYS) {
    throw badRequest(`A date range may span at most ${MAX_REPORT_RANGE_DAYS} days`, [
      { path: 'query.from', message: `range longer than ${MAX_REPORT_RANGE_DAYS} days` },
    ]);
  }
  return { from, to };
}

/** UTC instants bounding local days `from`..`to` (inclusive): [start, end). */
export function dayBounds(from: string, to: string, timeZone: string): { start: Date; end: Date } {
  return {
    start: zonedLocalToInstant(from, '00:00', timeZone),
    end: zonedLocalToInstant(addDays(to, 1), '00:00', timeZone),
  };
}

/** First attendance day a history-limited user (Center Staff) may read at a center, or null. */
export async function historyFloor(
  tx: Tx,
  settings: SettingsService,
  user: UserPrincipal,
  centerId: string,
  timeZone: string,
  now: Date = new Date(),
): Promise<string | null> {
  if (!historyLimited(user, centerId)) return null;
  const days = (await settings.resolve(tx, centerId)).values.staff_history_days;
  return addDays(todayAt(timeZone, now), -days);
}

/** Refuse a range that starts before the history window of a limited role (DOC-017 §9). */
export async function assertRangeAllowed(
  tx: Tx,
  settings: SettingsService,
  user: UserPrincipal,
  centerId: string,
  from: string,
  timeZone: string,
): Promise<void> {
  const floor = await historyFloor(tx, settings, user, centerId, timeZone);
  if (floor && from < floor) {
    const days = (await settings.resolve(tx, centerId)).values.staff_history_days;
    throw forbidden(`Center staff can see the last ${days} days only`, 'history_limit');
  }
}

/** (instant, uuid) keyset cursor; anything else is a 400 instead of a database cast error. */
export function instantCursor(raw: string | undefined): Cursor | null {
  const c = decodeCursor(raw);
  if (c && (typeof c.k !== 'string' || Number.isNaN(Date.parse(c.k)) || !UUID_RE.test(c.id))) {
    throw badRequest('Invalid cursor', [{ path: 'query.cursor', message: 'Invalid cursor' }]);
  }
  return c;
}

/** (text, uuid) keyset cursor. */
export function textCursor(raw: string | undefined): Cursor | null {
  const c = decodeCursor(raw);
  if (c && (typeof c.k !== 'string' || !UUID_RE.test(c.id))) {
    throw badRequest('Invalid cursor', [{ path: 'query.cursor', message: 'Invalid cursor' }]);
  }
  return c;
}

/** (instant, text id) keyset cursor (activity log ids are prefixed). */
export function instantTextCursor(raw: string | undefined): Cursor | null {
  const c = decodeCursor(raw);
  if (c && (typeof c.k !== 'string' || Number.isNaN(Date.parse(c.k)))) {
    throw badRequest('Invalid cursor', [{ path: 'query.cursor', message: 'Invalid cursor' }]);
  }
  return c;
}

// ---------------------------------------------------------------------------------------------
// History session projection
// ---------------------------------------------------------------------------------------------

/**
 * Source mark of a visit (DOC-019 §19, FR-084): Corrected when a correction touched it, Manual when an
 * edge was entered by staff or from paper, Synced late when an offline replay derived it, otherwise
 * Scanned. Computed in SQL so that it can be filtered on.
 */
export const SOURCE_MARK_SQL = `CASE
    WHEN 'corrected' = ANY (s.flags) OR EXISTS (SELECT 1 FROM correction c WHERE c.session_id = s.session_id) THEN 'corrected'
    WHEN 'manual' = ANY (s.flags) OR ae.source IN ('staff', 'paper') OR de.source IN ('staff', 'paper') THEN 'manual'
    WHEN 'late_sync' = ANY (s.flags) OR ae.source = 'system' OR de.source = 'system' THEN 'synced_late'
    ELSE 'scanned' END`;

/**
 * History rows: the session columns, the student's names and number, arrival/departure sources, the
 * source mark and the number of corrections. Wrap as `SELECT * FROM (${HISTORY_SELECT} WHERE ...) h`
 * to filter on source_mark.
 */
export const HISTORY_SELECT = `SELECT ${SESSION_COLUMNS}, st.display_name, st.short_display_name, st.student_number,
         ae.source AS arrival_source, de.source AS departure_source,
         ${SOURCE_MARK_SQL} AS source_mark,
         ('assisted' = ANY (ae.flags) OR coalesce('assisted' = ANY (de.flags), false)) AS assisted,
         (SELECT count(*)::int FROM correction c WHERE c.session_id = s.session_id) AS correction_count
    FROM attendance_session s
    JOIN student st ON st.student_id = s.student_id
    JOIN attendance_event ae ON ae.attendance_event_id = s.arrival_event_id
    LEFT JOIN attendance_event de ON de.attendance_event_id = s.departure_event_id`;

export interface HistoryRow extends SessionRow {
  display_name: string;
  short_display_name: string;
  student_number: string | null;
  arrival_source: HistorySession['arrival']['source'];
  departure_source: HistorySession['arrival']['source'] | null;
  source_mark: SourceMark;
  assisted: boolean;
  correction_count: number;
}

export function toHistorySession(
  r: HistoryRow,
  cfg: CenterAttendanceConfig,
  now: Date,
): HistorySession {
  return {
    ...toSessionDto(r, cfg, now),
    student_number: r.student_number,
    source_mark: r.source_mark,
    correction_count: Number(r.correction_count),
    duration_seconds: r.state === 'closed' ? r.duration_seconds : null,
    assisted: r.assisted,
  };
}

/**
 * DOC-019 §12 program filter over sessions (alias `s`): the student was enrolled in the program at
 * the session's center on its attendance day. `param` is the SQL placeholder of the program id.
 */
export function sessionProgramSql(param: string): string {
  return `EXISTS (SELECT 1 FROM program_enrollment pe
                   WHERE pe.student_id = s.student_id AND pe.center_id = s.center_id
                     AND pe.program_id = ${param}::uuid
                     AND pe.start_date <= s.business_date
                     AND (pe.end_date IS NULL OR pe.end_date >= s.business_date))`;
}

/** Per-request cache of center configurations (multi-center history pages). */
export class CenterConfigCache {
  private readonly cache = new Map<string, Promise<CenterAttendanceConfig>>();
  private readonly tx: Tx;
  private readonly settings: SettingsService;
  constructor(tx: Tx, settings: SettingsService) {
    this.tx = tx;
    this.settings = settings;
  }
  get(centerId: string): Promise<CenterAttendanceConfig> {
    let p = this.cache.get(centerId);
    if (!p) {
      p = centerConfig(this.tx, this.settings, centerId);
      this.cache.set(centerId, p);
    }
    return p;
  }
}

/**
 * A visit still needs staff attention (Unresolved Visits, FR-085, M08): Needs review, or Incomplete
 * without a staff "departure unknown" resolution (FR-056). Voided visits never count.
 */
export function isUnresolvedRow(r: {
  state: string;
  flags: readonly string[];
  departure_unknown: boolean;
}): boolean {
  if (r.state === 'voided') return false;
  if (r.flags.includes('needs_review')) return true;
  return r.state === 'incomplete' && !r.departure_unknown;
}

/** SQL twin of isUnresolvedRow over alias `s`. */
export const UNRESOLVED_SQL = `(s.state <> 'voided' AND ('needs_review' = ANY (s.flags) OR (s.state = 'incomplete' AND NOT s.departure_unknown)))`;
