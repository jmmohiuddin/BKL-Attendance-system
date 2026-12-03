import type {
  ActivityItem,
  ActivityKind,
  ActivityListResponse,
  ActivityQuery,
  AttendanceEventStatus,
  ScanOutcome,
  SourceMark,
} from '@bkl/contracts';
import type { Tx } from '../../core/db/tx.ts';
import { badRequest, unprocessable } from '../../core/errors/problem.ts';
import { decodeCursor, encodeCursor } from '../../core/http/pagination.ts';
import type { SettingsService } from '../../core/settings/service.ts';
import { addDays, localDate } from '../../core/time/index.ts';
import { centerDay } from './day.ts';

/**
 * Arrivals and departures feed (FR-039, DOC-019, TC-FR-005): time, student, outcome and source mark
 * (scanned / manual / corrected / synced late), newest first. Rejected scans and ignored repeats are
 * included for staff with the masked value only (API-017). Staff-assisted rows carry `assisted`
 * (UX-024), a mark next to the source, never a failure. Voided and superseded events stay in the
 * feed with their status so a correction is visible, never silently rewritten (TC-FR-005).
 */

const UUID_RE = '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$';

/**
 * The raw scans behind each event are looked up per event by primary key (LEFT JOIN LATERAL), never
 * joined as a set: a set join on the computed `source_ref::uuid` key was planned as a hash join over
 * a sequential scan of the whole raw_scan_event table (performance finding F-1: 1-3 s for Today with
 * 12 months of data). The day's events are few, so one index probe each is cheap. `LIMIT 1` keeps
 * the planner from pulling the subquery up into that same set join (scan_id is the primary key, so
 * it never drops a row).
 *
 * $1 center, $2 business date, $3 day start, $4 day end, $5 include rejected.
 */
const FEED_SQL = `
  SELECT e.attendance_event_id AS activity_id, e.type AS kind, e.effective_time AS at, e.recorded_at,
         e.student_id, e.type AS outcome, NULL::text AS reason,
         coalesce(r.value_masked, rs.value_masked) AS value_masked,
         CASE WHEN e.correction_id IS NOT NULL THEN 'corrected'
              WHEN e.source IN ('staff', 'paper') THEN 'manual'
              WHEN coalesce(r.offline, false) OR rs.scan_id IS NOT NULL THEN 'synced_late'
              WHEN e.source = 'system' THEN 'corrected'
              ELSE 'scanned' END AS source_mark,
         e.status AS event_status, ses.session_id,
         CASE WHEN e.type = 'departure' AND ses.state = 'closed'
              THEN ses.duration_seconds / 60 END AS duration_min,
         coalesce(e.correction_id, e.status_correction_id) AS correction_id,
         coalesce(r.device_id, rs.device_id) AS device_id,
         'assisted' = ANY (e.flags) AS assisted
    FROM attendance_event e
    LEFT JOIN LATERAL (
      SELECT x.value_masked, x.offline, x.device_id FROM raw_scan_event x
       WHERE x.scan_id = e.scan_id
       LIMIT 1
    ) r ON true
    LEFT JOIN LATERAL (
      SELECT x.scan_id, x.value_masked, x.device_id FROM raw_scan_event x
       WHERE x.scan_id = CASE WHEN e.scan_id IS NULL AND e.source = 'system'
                               AND e.source_ref ~ '${UUID_RE}' THEN e.source_ref::uuid END
       LIMIT 1
    ) rs ON true
    LEFT JOIN LATERAL (
      SELECT s.session_id, s.state, s.duration_seconds FROM attendance_session s
       WHERE s.arrival_event_id = e.attendance_event_id OR s.departure_event_id = e.attendance_event_id
       LIMIT 1
    ) ses ON true
   WHERE e.center_id = $1 AND e.business_date = $2::date
  UNION ALL
  SELECT r.scan_id, CASE WHEN r.outcome = 'ignored_repeat' THEN 'ignored_repeat' ELSE 'rejected' END,
         r.occurred_at, r.recorded_at, r.student_id, r.outcome, r.reason, r.value_masked,
         CASE WHEN r.offline THEN 'synced_late' ELSE 'scanned' END, NULL::text, r.session_id,
         NULL::int, NULL::uuid, r.device_id, 'assisted' = ANY (r.flags)
    FROM raw_scan_event r
   WHERE $5::boolean AND r.center_id = $1 AND r.occurred_at >= $3 AND r.occurred_at < $4
     AND r.outcome IN ('unknown', 'revoked', 'inactive', 'other_center', 'checked_out_today',
                       'ignored_repeat')`;

interface FeedRow {
  activity_id: string;
  kind: ActivityKind;
  at: Date;
  recorded_at: Date;
  student_id: string | null;
  outcome: ScanOutcome | null;
  reason: string | null;
  value_masked: string | null;
  source_mark: SourceMark;
  event_status: AttendanceEventStatus | null;
  session_id: string | null;
  duration_min: number | null;
  correction_id: string | null;
  device_id: string | null;
  assisted: boolean;
  display_name: string | null;
  short_display_name: string | null;
  cursor_at: string;
}

function toItem(r: FeedRow): ActivityItem {
  return {
    activity_id: r.activity_id,
    kind: r.kind,
    at: r.at.toISOString(),
    recorded_at: r.recorded_at.toISOString(),
    student_id: r.student_id,
    display_name: r.display_name,
    short_display_name: r.short_display_name,
    outcome: r.outcome,
    reason: r.reason,
    value_masked: r.value_masked,
    source_mark: r.source_mark,
    event_status: r.event_status,
    session_id: r.session_id,
    duration_min: r.duration_min === null ? null : Number(r.duration_min),
    correction_id: r.correction_id,
    device_id: r.device_id,
    assisted: r.assisted,
  };
}

/** GET /centers/{id}/activity. Days in the future or beyond staff_history_days are refused (422). */
export async function activityFeed(
  tx: Tx,
  settings: SettingsService,
  centerId: string,
  query: ActivityQuery,
  now: Date = new Date(),
): Promise<ActivityListResponse> {
  const today = await centerDay(tx, settings, centerId, now);
  if (query.date && query.date !== today.date) {
    const resolved = await settings.resolve(tx, centerId);
    const earliest = addDays(localDate(now, today.timeZone), -resolved.values.staff_history_days);
    if (query.date > today.date || query.date < earliest) {
      throw unprocessable(
        'The activity feed covers today and the recent days only',
        [{ path: 'query.date', message: `Choose a day from ${earliest} to ${today.date}` }],
        'date_out_of_range',
      );
    }
  }
  const day = query.date ? await centerDay(tx, settings, centerId, now, query.date) : today;
  const cursor = decodeCursor(query.cursor);
  if (cursor && (typeof cursor.k !== 'string' || Number.isNaN(Date.parse(cursor.k)))) {
    throw badRequest('Invalid cursor', [{ path: 'query.cursor', message: 'Invalid cursor' }]);
  }
  if (cursor && !new RegExp(UUID_RE).test(cursor.id)) {
    throw badRequest('Invalid cursor', [{ path: 'query.cursor', message: 'Invalid cursor' }]);
  }
  const { rows } = await tx.query<FeedRow>(
    `WITH feed AS (${FEED_SQL})
     SELECT f.*, st.display_name, st.short_display_name,
            to_char(f.at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS cursor_at
       FROM feed f LEFT JOIN student st ON st.student_id = f.student_id
      WHERE ($6::timestamptz IS NULL OR (f.at, f.activity_id) < ($6::timestamptz, $7::uuid))
      ORDER BY f.at DESC, f.activity_id DESC
      LIMIT $8`,
    [
      centerId,
      day.date,
      day.start,
      day.end,
      query.include_rejected,
      cursor ? String(cursor.k) : null,
      cursor ? cursor.id : null,
      query.limit + 1,
    ],
  );
  const more = rows.length > query.limit;
  const kept = more ? rows.slice(0, query.limit) : rows;
  const last = kept[kept.length - 1];
  return {
    center_id: centerId,
    business_date: day.date,
    items: kept.map(toItem),
    // Microsecond cursor instant (timestamptz precision) so pages never repeat or skip a row.
    next_cursor: more && last ? encodeCursor({ k: last.cursor_at, id: last.activity_id }) : null,
  };
}
