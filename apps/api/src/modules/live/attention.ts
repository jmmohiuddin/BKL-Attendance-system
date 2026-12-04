import type { FastifyRequest } from 'fastify';
import {
  STATION_CONDITION_KINDS,
  STATION_EVENT_KINDS,
  type AttentionFix,
  type AttentionItem,
  type AttentionKind,
  type AttentionListResponse,
  type AttentionQuery,
  type AttentionStatus,
  type ScanOutcome,
} from '@bkl/contracts';
import type { UserPrincipal } from '../../core/auth/types.ts';
import { requestActor } from '../../core/audit/context.ts';
import { writeAudit } from '../../core/audit/writer.ts';
import type { Tx } from '../../core/db/tx.ts';
import { badRequest, conflict, notFound } from '../../core/errors/problem.ts';
import { decodeCursor, encodeCursor } from '../../core/http/pagination.ts';
import { publishLive } from '../../core/live/feed.ts';
import type { SettingsService } from '../../core/settings/service.ts';
import { UNRESOLVED_SQL } from '../attendance/repo.ts';
import { itemKey } from './attention-store.ts';
import { centerDay, type CenterDay } from './day.ts';

/**
 * Needs-attention queue (FR-040, DOC-008 Today zone 2, DOC-009 W10): one list, oldest first, every
 * item with the one-click route to its fix. Items come from three sources:
 *  - attention_item rows written by the station watch and the heartbeat (station conditions, which
 *    clear by themselves, and station-reported events: assistance, not saved, storage failed);
 *  - the attendance ledger of the day, derived at read time: unknown codes, rejected scans, ignored
 *    repeats, event-ID conflicts (FR-024), long stays (FR-026) and unresolved visits (FR-055/056);
 *  - the corrections ledger: corrections waiting for approval (pending_approval, FR-050), any
 *    attendance day, until they are approved or rejected;
 *  - staff decisions on ledger items (acknowledge / dismiss), stored as attention_item rows with
 *    source 'ledger' keyed by the scan, session, event or correction ID.
 */

const CONDITION_KINDS = new Set<AttentionKind>(STATION_CONDITION_KINDS);
const EVENT_KINDS = new Set<AttentionKind>(STATION_EVENT_KINDS);

export const ATTENTION_FIX: Record<AttentionKind, AttentionFix> = {
  station_offline: 'check_station',
  silence: 'scan_test_card',
  unsent: 'check_unsent',
  station_storage: 'check_storage',
  scanner_not_ready: 'check_scanner',
  assistance: 'help_student',
  not_saved: 'help_student',
  storage_failed: 'check_storage',
  unknown_code: 'review_scan',
  rejected_scan: 'review_scan',
  ignored_repeat: 'convert_repeat',
  event_id_conflict: 'review_scan',
  long_stay: 'check_out',
  unresolved_visit: 'resolve_visit',
  pending_approval: 'review_approval',
};

/**
 * Station conditions clear when the station recovers; unresolved visits are resolved on the visit;
 * pending approvals leave the queue when the correction is approved or rejected.
 */
export function canDismiss(kind: AttentionKind): boolean {
  return !CONDITION_KINDS.has(kind) && kind !== 'unresolved_visit' && kind !== 'pending_approval';
}

const LEDGER_JOIN = (kind: string, subject: string) =>
  `LEFT JOIN attention_item li ON li.center_id = $1 AND li.source = 'ledger'
      AND li.kind = ${kind} AND li.subject_id = ${subject}`;

/**
 * The queue as one relation. Parameters: $1 center, $2 day start, $3 day end, $4 now,
 * $5 long-stay seconds, $6 business date.
 */
const QUEUE_SQL = `
  SELECT a.kind, a.subject_id, a.status, a.raised_at, a.device_id, NULL::uuid AS session_id,
         NULL::uuid AS scan_id, NULL::uuid AS student_id, NULL::text AS value_masked,
         NULL::text AS outcome, a.detail, a.acknowledged_at, a.acknowledged_by, a.resolved_at
    FROM attention_item a
   WHERE a.center_id = $1 AND a.source IN ('station_watch', 'station_event')
     AND (a.source = 'station_watch' OR a.raised_at >= $2)
  UNION ALL
  SELECT k.kind, r.scan_id, coalesce(li.status, 'open'), r.occurred_at, r.device_id, r.session_id,
         r.scan_id, r.student_id, r.value_masked, r.outcome,
         jsonb_strip_nulls(jsonb_build_object(
           'reason', r.reason, 'offline', r.offline, 'recorded_at', r.recorded_at,
           'provisional_outcome', r.provisional_outcome,
           -- FR-098: the station accepted it provisionally offline; the server refused it on sync.
           'provisional_overturned',
             CASE WHEN r.provisional_outcome IN ('arrival', 'departure')
                   AND r.outcome NOT IN ('arrival', 'departure') THEN true END)),
         li.acknowledged_at, li.acknowledged_by, li.resolved_at
    FROM raw_scan_event r
    CROSS JOIN LATERAL (SELECT CASE r.outcome WHEN 'unknown' THEN 'unknown_code'
                                              WHEN 'ignored_repeat' THEN 'ignored_repeat'
                                              ELSE 'rejected_scan' END AS kind) k
    ${LEDGER_JOIN('k.kind', 'r.scan_id')}
   WHERE r.center_id = $1
     -- A scan synced late (FR-098, BR-ATT-032) is shown on the day it reached the server too, so an
     -- offline scan captured yesterday and refused on today's sync is not missed.
     AND ((r.occurred_at >= $2 AND r.occurred_at < $3)
          OR (r.offline AND r.recorded_at >= $2 AND r.recorded_at < $3))
     AND r.outcome IN ('unknown', 'revoked', 'inactive', 'other_center', 'checked_out_today',
                       'ignored_repeat')
  UNION ALL
  SELECT 'event_id_conflict', c.object_id, coalesce(li.status, 'open'), c.occurred_at,
         CASE WHEN c.actor_type = 'device' THEN c.actor_id END, NULL::uuid, c.object_id, NULL::uuid,
         c.after_summary ->> 'value_masked', NULL::text,
         jsonb_strip_nulls(jsonb_build_object('sequence', c.after_summary -> 'sequence',
                                              'occurred_at', c.after_summary -> 'occurred_at',
                                              'offline', c.after_summary -> 'offline')),
         li.acknowledged_at, li.acknowledged_by, li.resolved_at
    FROM (SELECT DISTINCT ON (object_id) object_id, occurred_at, actor_type, actor_id, after_summary
            FROM audit_event
           WHERE center_id = $1 AND action = 'scan.event_id_conflict' AND object_id IS NOT NULL
             AND occurred_at >= $2 AND occurred_at < $3
           ORDER BY object_id, occurred_at) c
    ${LEDGER_JOIN("'event_id_conflict'", 'c.object_id')}
  UNION ALL
  SELECT 'long_stay', s.session_id, coalesce(li.status, 'open'),
         s.arrival_time + make_interval(secs => $5), NULL::uuid, s.session_id, NULL::uuid,
         s.student_id, NULL::text, NULL::text,
         jsonb_build_object('arrived_at', s.arrival_time, 'threshold_min', ($5::int / 60)),
         li.acknowledged_at, li.acknowledged_by, li.resolved_at
    FROM attendance_session s
    ${LEDGER_JOIN("'long_stay'", 's.session_id')}
   WHERE s.center_id = $1 AND s.state = 'open' AND s.business_date = $6::date
     AND s.arrival_time <= $4::timestamptz - make_interval(secs => $5)
  UNION ALL
  SELECT 'unresolved_visit', s.session_id, coalesce(li.status, 'open'), s.arrival_time, NULL::uuid,
         s.session_id, NULL::uuid, s.student_id, NULL::text, NULL::text,
         jsonb_build_object('business_date', to_char(s.business_date, 'YYYY-MM-DD'),
                            'state', s.state, 'flags', to_jsonb(s.flags)),
         li.acknowledged_at, li.acknowledged_by, li.resolved_at
    FROM attendance_session s
    ${LEDGER_JOIN("'unresolved_visit'", 's.session_id')}
   WHERE s.center_id = $1 AND ${UNRESOLVED_SQL}
     AND NOT (s.state = 'open' AND s.business_date = $6::date
              AND s.arrival_time <= $4::timestamptz - make_interval(secs => $5))
  UNION ALL
  SELECT 'pending_approval', c.correction_id, coalesce(li.status, 'open'), c.created_at, NULL::uuid,
         c.session_id, NULL::uuid, c.student_id, NULL::text, NULL::text,
         jsonb_strip_nulls(jsonb_build_object(
           'correction_type', c.type,
           'business_date', to_char(c.business_date, 'YYYY-MM-DD'),
           'approval_reason', c.approval_reason,
           'approver_roles', to_jsonb(c.approver_roles),
           'period_state', c.period_state)),
         li.acknowledged_at, li.acknowledged_by, li.resolved_at
    FROM correction c
    ${LEDGER_JOIN("'pending_approval'", 'c.correction_id')}
   WHERE c.center_id = $1 AND c.approval_status = 'pending'
     AND NOT EXISTS (SELECT 1 FROM correction_approval ap WHERE ap.correction_id = c.correction_id)`;

interface QueueRow {
  kind: AttentionKind;
  subject_id: string;
  status: AttentionStatus;
  raised_at: Date;
  device_id: string | null;
  session_id: string | null;
  scan_id: string | null;
  student_id: string | null;
  value_masked: string | null;
  outcome: ScanOutcome | null;
  detail: Record<string, unknown>;
  acknowledged_at: Date | null;
  acknowledged_by: string | null;
  resolved_at: Date | null;
  display_name: string | null;
  short_display_name: string | null;
  cursor_at?: string;
}

/** Instants in cursors keep microseconds (timestamptz precision) so pages never repeat a row. */
const CURSOR_AT = (col: string) =>
  `to_char(${col} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`;

const iso = (d: Date | null): string | null => (d ? d.toISOString() : null);

function toItem(r: QueueRow): AttentionItem {
  return {
    item_key: itemKey(r.kind, r.subject_id),
    kind: r.kind,
    subject_id: r.subject_id,
    status: r.status,
    raised_at: r.raised_at.toISOString(),
    device_id: r.device_id,
    session_id: r.session_id,
    scan_id: r.scan_id,
    student_id: r.student_id,
    display_name: r.display_name,
    short_display_name: r.short_display_name,
    value_masked: r.value_masked,
    outcome: r.outcome,
    detail: r.detail ?? {},
    fix: ATTENTION_FIX[r.kind],
    can_dismiss: canDismiss(r.kind),
    acknowledged_at: iso(r.acknowledged_at),
    acknowledged_by: r.acknowledged_by,
    resolved_at: iso(r.resolved_at),
  };
}

/**
 * $5 is the presence threshold in seconds: the long-stay threshold, or 0 once the center's closing
 * time has passed (BR-ATT-006: every Open visit of the day is then 'Presence uncertain', matching
 * the session view and the day-close sweep).
 */
function baseParams(day: CenterDay, now: Date): unknown[] {
  const closed = day.closingAt !== null && now.getTime() > day.closingAt.getTime();
  return [day.centerId, day.start, day.end, now, closed ? 0 : day.longStayMin * 60, day.date];
}

function parseCursor(
  raw: string | undefined,
): { at: string; kind: string; subject: string } | null {
  const c = decodeCursor(raw);
  if (!c) return null;
  const m = /^([a-z_]{1,32}):([0-9a-f-]{36})$/.exec(c.id);
  if (!m || typeof c.k !== 'string' || Number.isNaN(Date.parse(c.k))) {
    throw badRequest('Invalid cursor', [{ path: 'query.cursor', message: 'Invalid cursor' }]);
  }
  return { at: c.k, kind: m[1]!, subject: m[2]! };
}

/** GET /centers/{id}/attention: open and acknowledged items, oldest first. */
export async function attentionQueue(
  tx: Tx,
  settings: SettingsService,
  centerId: string,
  query: AttentionQuery,
  now: Date = new Date(),
): Promise<AttentionListResponse> {
  const day = await centerDay(tx, settings, centerId, now);
  const cursor = parseCursor(query.cursor);
  const params = baseParams(day, now);
  params.push(
    query.kind ?? null,
    cursor?.at ?? null,
    cursor?.kind ?? null,
    cursor?.subject ?? null,
    query.limit + 1,
  );
  const { rows } = await tx.query<QueueRow>(
    `WITH q AS (${QUEUE_SQL})
     SELECT q.*, st.display_name, st.short_display_name, ${CURSOR_AT('q.raised_at')} AS cursor_at
       FROM q LEFT JOIN student st ON st.student_id = q.student_id
      WHERE q.status <> 'resolved' AND ($7::text IS NULL OR q.kind = $7)
        AND ($8::timestamptz IS NULL
             OR (q.raised_at, q.kind, q.subject_id) > ($8::timestamptz, $9::text, $10::uuid))
      ORDER BY q.raised_at, q.kind, q.subject_id
      LIMIT $11`,
    params,
  );
  const { rows: counts } = await tx.query<{ kind: string; n: string }>(
    `WITH q AS (${QUEUE_SQL})
     SELECT kind, count(*) AS n FROM q WHERE status <> 'resolved' GROUP BY kind ORDER BY kind`,
    baseParams(day, now),
  );
  const byKind: Record<string, number> = {};
  let count = 0;
  for (const c of counts) {
    byKind[c.kind] = Number(c.n);
    count += Number(c.n);
  }
  const more = rows.length > query.limit;
  const kept = more ? rows.slice(0, query.limit) : rows;
  const last = kept[kept.length - 1];
  return {
    center_id: centerId,
    business_date: day.date,
    items: kept.map(toItem),
    next_cursor:
      more && last
        ? encodeCursor({ k: last.cursor_at!, id: `${last.kind}:${last.subject_id}` })
        : null,
    count,
    counts: byKind,
  };
}

/** One queue item (resolved ones included); 404 when it is not (or no longer) in the queue. */
async function loadItem(
  tx: Tx,
  day: CenterDay,
  kind: AttentionKind,
  subjectId: string,
  now: Date,
): Promise<AttentionItem> {
  const params = baseParams(day, now);
  params.push(kind, subjectId);
  const { rows } = await tx.query<QueueRow>(
    `WITH q AS (${QUEUE_SQL})
     SELECT q.*, st.display_name, st.short_display_name
       FROM q LEFT JOIN student st ON st.student_id = q.student_id
      WHERE q.kind = $7 AND q.subject_id = $8
      ORDER BY (q.status <> 'resolved') DESC, q.raised_at DESC
      LIMIT 1`,
    params,
  );
  if (!rows[0]) throw notFound();
  return toItem(rows[0]);
}

export type AttentionAction = 'acknowledge' | 'resolve';

/**
 * POST /centers/{id}/attention/{kind}/{subject_id}/acknowledgement | /resolution. Acknowledging is
 * idempotent; resolving (dismissing) is allowed for station events and ledger items, not for station
 * conditions (they clear when the station recovers) nor unresolved visits (resolve the visit,
 * FR-056).
 */
export async function actOnAttention(
  tx: Tx,
  settings: SettingsService,
  request: FastifyRequest,
  user: UserPrincipal,
  centerId: string,
  kind: AttentionKind,
  subjectId: string,
  action: AttentionAction,
  note: string | undefined,
  now: Date = new Date(),
): Promise<AttentionItem> {
  const day = await centerDay(tx, settings, centerId, now);
  const item = await loadItem(tx, day, kind, subjectId, now);
  if (item.status === 'resolved') {
    throw conflict('This item is already resolved', 'already_resolved');
  }
  if (action === 'resolve' && CONDITION_KINDS.has(kind)) {
    throw conflict(
      'This clears by itself when the station is working again',
      'clears_automatically',
    );
  }
  if (action === 'resolve' && kind === 'unresolved_visit') {
    throw conflict(
      'Resolve the visit itself (add the departure or confirm it)',
      'resolve_via_session',
    );
  }
  if (action === 'resolve' && kind === 'pending_approval') {
    throw conflict('Approve or reject the correction instead', 'resolve_via_approval');
  }
  if (action === 'acknowledge' && item.status === 'acknowledged') return item;

  const source = CONDITION_KINDS.has(kind)
    ? 'station_watch'
    : EVENT_KINDS.has(kind)
      ? 'station_event'
      : 'ledger';
  let itemId: string;
  if (source === 'ledger') {
    const { rows } = await tx.query<{ item_id: string }>(
      `INSERT INTO attention_item (center_id, kind, source, subject_id, device_id, raised_at, detail)
       VALUES ($1, $2, 'ledger', $3, $4, $5, $6)
       ON CONFLICT (center_id, kind, subject_id) WHERE source <> 'station_watch'
       DO UPDATE SET detail = attention_item.detail
       RETURNING item_id`,
      [
        centerId,
        kind,
        subjectId,
        item.device_id,
        item.raised_at,
        JSON.stringify({
          ...item.detail,
          ...(item.value_masked ? { value_masked: item.value_masked } : {}),
        }),
      ],
    );
    itemId = rows[0]!.item_id;
  } else {
    const { rows } = await tx.query<{ item_id: string }>(
      `SELECT item_id FROM attention_item
        WHERE center_id = $1 AND kind = $2 AND subject_id = $3 AND source = $4
          AND status <> 'resolved'
        FOR UPDATE`,
      [centerId, kind, subjectId, source],
    );
    if (!rows[0]) throw notFound();
    itemId = rows[0].item_id;
  }

  const { rows: changed } = await tx.query<{ item_id: string }>(
    action === 'acknowledge'
      ? `UPDATE attention_item
            SET status = 'acknowledged', acknowledged_at = $2, acknowledged_by = $3,
                note = coalesce($4, note)
          WHERE item_id = $1 AND status = 'open'
          RETURNING item_id`
      : `UPDATE attention_item
            SET status = 'resolved', resolved_at = $2, resolved_by = $3, resolution = 'dismissed',
                acknowledged_at = coalesce(acknowledged_at, $2),
                acknowledged_by = coalesce(acknowledged_by, $3),
                note = coalesce($4, note)
          WHERE item_id = $1 AND status <> 'resolved'
          RETURNING item_id`,
    [itemId, now, user.userId, note ?? null],
  );
  if (!changed[0]) {
    // A concurrent request changed it first.
    const fresh = await loadItem(tx, day, kind, subjectId, now);
    if (fresh.status === 'resolved') {
      throw conflict('This item is already resolved', 'already_resolved');
    }
    return fresh;
  }
  const status: AttentionStatus = action === 'acknowledge' ? 'acknowledged' : 'resolved';
  await writeAudit(tx, {
    ...requestActor(request),
    action: action === 'acknowledge' ? 'attention.acknowledged' : 'attention.dismissed',
    objectType: 'attention_item',
    objectId: itemId,
    centerId,
    before: { kind, subject_id: subjectId, status: item.status },
    after: { kind, subject_id: subjectId, status },
    reason: note ?? null,
  });
  await publishLive(tx, centerId, 'attention.changed', {
    item_key: itemKey(kind, subjectId),
    kind,
    device_id: item.device_id,
    session_id: item.session_id,
    scan_id: item.scan_id,
    status,
    change: action === 'acknowledge' ? 'acknowledged' : 'dismissed',
  });
  return loadItem(tx, day, kind, subjectId, now);
}
