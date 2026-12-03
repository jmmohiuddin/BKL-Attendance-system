import { freshnessOf, type Device, type TodayResponse } from '@bkl/contracts';
import type { Tx } from '../../core/db/tx.ts';
import type { SettingsService } from '../../core/settings/service.ts';
import { presentList } from '../attendance/sessions.ts';
import { centerStations } from '../devices/service.ts';
import { activityFeed } from './activity.ts';
import { attentionQueue } from './attention.ts';

/**
 * GET /centers/{id}/today (FR-036, FR-037, FR-038, DOC-008 Today): the four zones in fixed order -
 * status strip, needs attention, in the center now, recent activity - from one transaction.
 * `last_event_id` is read first, so opening the stream with it misses nothing that happened after the
 * snapshot (TC-INT-004); an event that is both in the snapshot and replayed is harmless (screens
 * refetch).
 *
 * live_feed ids are assigned at insert, so a transaction that inserted id 100 can commit after one
 * that inserted id 101. Reading max(id) could then hand out 101 while 100 is still invisible, and a
 * stream resumed from 101 would never deliver 100. The position handed out therefore stays
 * LAST_EVENT_ID_MARGIN_S behind the newest events (those are replayed again, which is harmless).
 */

/** Business transactions are far shorter than this; events younger than it are always replayed. */
export const LAST_EVENT_ID_MARGIN_S = 10;

export const TODAY_ATTENTION_LIMIT = 20;
export const TODAY_ACTIVITY_LIMIT = 20;

const PROBLEM_SCANNER = new Set<Device['scanner_status']>([
  'not_ready',
  'not_detected',
  'degraded',
  'disconnected',
]);

/**
 * FR-062 "incomplete records": draft student records whose current home center is this center. The
 * student row has no center (DOC-013 §21.3); the open center assignment (RLS-scoped) places it.
 */
export async function incompleteRecordsCount(tx: Tx, centerId: string): Promise<number> {
  const { rows } = await tx.query<{ n: number }>(
    `SELECT count(*)::int AS n
       FROM student s
      WHERE s.record_state = 'draft'
        AND EXISTS (SELECT 1 FROM student_center_assignment a
                     WHERE a.student_id = s.student_id AND a.center_id = $1 AND a.valid_to IS NULL)`,
    [centerId],
  );
  return rows[0]?.n ?? 0;
}

export function stripStationState(
  stations: readonly Device[],
  openConditions: number,
): 'ok' | 'attention' | 'not_connected' | 'no_station' {
  const active = stations.filter((s) => s.status === 'active');
  if (active.length === 0) return 'no_station';
  if (active.some((s) => s.connection !== 'online')) return 'not_connected';
  if (openConditions > 0 || active.some((s) => PROBLEM_SCANNER.has(s.scanner_status))) {
    return 'attention';
  }
  return 'ok';
}

export async function today(
  tx: Tx,
  settings: SettingsService,
  centerId: string,
  now: Date = new Date(),
): Promise<TodayResponse> {
  const { rows } = await tx.query<{ last_id: string }>(
    `SELECT coalesce(
              (SELECT max(id) FROM live_feed
                WHERE center_id = $1 AND created_at < $2::timestamptz - make_interval(secs => $3)),
              (SELECT min(id) - 1 FROM live_feed WHERE center_id = $1),
              0) AS last_id`,
    [centerId, now, LAST_EVENT_ID_MARGIN_S],
  );
  const lastEventId = Number(rows[0]?.last_id ?? 0);
  const stations = await centerStations(tx, { settings }, centerId, now);
  const attention = await attentionQueue(
    tx,
    settings,
    centerId,
    { limit: TODAY_ATTENTION_LIMIT },
    now,
  );
  const present = await presentList(tx, settings, centerId);
  const incompleteRecords = await incompleteRecordsCount(tx, centerId);
  const activity = await activityFeed(
    tx,
    settings,
    centerId,
    { include_rejected: true, limit: TODAY_ACTIVITY_LIMIT },
    now,
  );

  const conditionCount = [
    'station_offline',
    'silence',
    'unsent',
    'station_storage',
    'scanner_not_ready',
  ]
    .map((k) => attention.counts[k] ?? 0)
    .reduce((a, b) => a + b, 0);
  const newestHeartbeat = stations.items
    .filter((s) => s.status === 'active' && s.last_seen_at)
    .map((s) => Date.parse(s.last_seen_at!))
    .reduce<number | null>((a, b) => (a === null || b > a ? b : a), null);

  return {
    center_id: centerId,
    business_date: attention.business_date,
    server_time: now.toISOString(),
    last_event_id: lastEventId,
    status_strip: {
      station_state: stripStationState(stations.items, conditionCount),
      stations: stations.items,
      unsent_count: stations.unsent_count,
      present_count: present.count,
      attention_count: attention.count,
      stations_freshness: freshnessOf(
        newestHeartbeat === null ? null : (now.getTime() - newestHeartbeat) / 1000,
      ),
      incomplete_records_count: incompleteRecords,
    },
    needs_attention: {
      items: attention.items,
      count: attention.count,
      next_cursor: attention.next_cursor,
    },
    in_center_now: { count: present.count, items: present.items },
    recent_activity: { items: activity.items, next_cursor: activity.next_cursor },
  };
}
