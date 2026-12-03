import {
  addDays,
  businessDate as toBusinessDate,
  dayCloseInstant,
  startOfBusinessDate,
  stayOf,
  type SessionGap,
} from '@bkl/domain';
import type { IntegrityCheck } from '@bkl/contracts';
import { writeAudit } from '../../core/audit/writer.ts';
import type { Tx } from '../../core/db/tx.ts';
import type { SettingsService } from '../../core/settings/service.ts';
import { loadCenterConfig, SYSTEM_ACTOR, type CenterAttendanceConfig } from './repo.ts';

/**
 * Daily integrity checks (WP-C4; NFR-029, OPS-021, BR-ATT-032):
 *  - session_rebuild: sessions are re-derived from the effective attendance events and compared with
 *    the stored sessions (DATA-005: sessions are derived data and must be rebuildable from events);
 *  - station_reconciliation: per station, what the server received for the day (count, sequence
 *    range, sequence gaps, readiness checks) against what the station still reports as queued.
 * One row per center, attendance day and kind; a re-run replaces it. Details hold ids and counts only.
 */

/** The most recent attendance day whose day close has passed at `now`. */
export function lastClosedDay(cfg: CenterAttendanceConfig, now: Date): string {
  const today = toBusinessDate(now, cfg.timeZone);
  return now.getTime() >= dayCloseInstant(today, cfg.timeZone, cfg.dayCloseLocal).getTime()
    ? today
    : addDays(today, -1);
}

interface EventRow {
  attendance_event_id: string;
  student_id: string;
  type: 'arrival' | 'departure';
  effective_time: Date;
  status: 'effective' | 'voided' | 'superseded';
  supersedes: string | null;
}

interface StoredRow {
  session_id: string;
  student_id: string;
  arrival_event_id: string;
  departure_event_id: string | null;
  arrival_time: Date;
  departure_time: Date | null;
  state: 'open' | 'closed' | 'incomplete' | 'voided';
  duration_seconds: number | null;
  departure_unknown: boolean;
}

interface Rebuilt {
  arrivalEventId: string;
  studentId: string;
  arrivalTime: Date;
  departureEventId: string | null;
  departureTime: Date | null;
  gaps: SessionGap[];
  state: 'open' | 'closed' | 'incomplete';
  durationSeconds: number | null;
}

/** Re-derive the visits of one center and day from its effective events (pure). */
export function rebuildSessions(
  events: readonly EventRow[],
  opts: { dayClosed: boolean; implausibleStayS?: number },
): Rebuilt[] {
  const byId = new Map(events.map((e) => [e.attendance_event_id, e]));
  const effective = events
    .filter((e) => e.status === 'effective')
    .sort(
      (a, b) =>
        a.effective_time.getTime() - b.effective_time.getTime() ||
        (a.type === b.type ? 0 : a.type === 'arrival' ? -1 : 1),
    );
  const out: Rebuilt[] = [];
  const open = new Map<string, Rebuilt>();
  for (const e of effective) {
    if (e.type === 'arrival') {
      const merged = e.supersedes ? byId.get(e.supersedes) : undefined;
      const current = open.get(e.student_id);
      if (merged && merged.type === 'departure' && current) {
        // BR-ATT-011 P3 re-entry: the merged departure's gap is removed from the visit.
        current.gaps.push({ from: merged.effective_time, to: e.effective_time });
        continue;
      }
      const s: Rebuilt = {
        arrivalEventId: e.attendance_event_id,
        studentId: e.student_id,
        arrivalTime: e.effective_time,
        departureEventId: null,
        departureTime: null,
        gaps: [],
        state: opts.dayClosed ? 'incomplete' : 'open',
        durationSeconds: null,
      };
      out.push(s);
      open.set(e.student_id, s);
    } else {
      const s = open.get(e.student_id);
      if (!s) continue;
      s.departureEventId = e.attendance_event_id;
      s.departureTime = e.effective_time;
      s.state = 'closed';
      s.durationSeconds = stayOf(s.arrivalTime, s.departureTime, s.gaps, opts.implausibleStayS);
      open.delete(e.student_id);
    }
  }
  return out;
}

async function upsertCheck(
  tx: Tx,
  centerId: string,
  date: string,
  kind: IntegrityCheck['kind'],
  ok: boolean,
  detail: Record<string, unknown>,
): Promise<void> {
  await tx.query(
    `INSERT INTO attendance_integrity_check (center_id, business_date, kind, status, detail)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (center_id, business_date, kind)
     DO UPDATE SET status = EXCLUDED.status, detail = EXCLUDED.detail, checked_at = now()`,
    [centerId, date, kind, ok ? 'ok' : 'mismatch', JSON.stringify(detail)],
  );
}

/** Session rebuild-and-compare for one center and day (DATA-005, NFR-029). */
export async function checkSessionRebuild(
  tx: Tx,
  cfg: CenterAttendanceConfig,
  date: string,
  now: Date,
): Promise<{ ok: boolean; detail: Record<string, unknown> }> {
  const events = (
    await tx.query<EventRow>(
      `SELECT attendance_event_id, student_id, type, effective_time, status, supersedes
         FROM attendance_event WHERE center_id = $1 AND business_date = $2`,
      [cfg.centerId, date],
    )
  ).rows;
  const stored = (
    await tx.query<StoredRow>(
      `SELECT session_id, student_id, arrival_event_id, departure_event_id, arrival_time, departure_time,
              state, duration_seconds, departure_unknown
         FROM attendance_session
        WHERE center_id = $1 AND business_date = $2 AND state <> 'voided'`,
      [cfg.centerId, date],
    )
  ).rows;
  const dayClosed =
    now.getTime() >= dayCloseInstant(date, cfg.timeZone, cfg.dayCloseLocal).getTime();
  const rebuilt = rebuildSessions(events, { dayClosed });
  const storedByArrival = new Map(stored.map((s) => [s.arrival_event_id, s]));
  const mismatches: Array<{
    session_id: string | null;
    arrival_event_id: string;
    fields: string[];
  }> = [];
  const seen = new Set<string>();
  for (const r of rebuilt) {
    const s = storedByArrival.get(r.arrivalEventId);
    if (!s) {
      mismatches.push({
        session_id: null,
        arrival_event_id: r.arrivalEventId,
        fields: ['missing'],
      });
      continue;
    }
    seen.add(s.session_id);
    const fields: string[] = [];
    // An Open session of a closed day is reported by the day close itself, not as a rebuild error.
    const storedState = s.state === 'open' && dayClosed ? 'incomplete' : s.state;
    // Staff marked the departure unknown (FR-056) before the day closed.
    const rebuiltState = r.state === 'open' && s.departure_unknown ? 'incomplete' : r.state;
    if (storedState !== rebuiltState) fields.push('state');
    if (s.departure_event_id !== r.departureEventId) fields.push('departure_event_id');
    if (s.arrival_time.getTime() !== r.arrivalTime.getTime()) fields.push('arrival_time');
    if ((s.departure_time?.getTime() ?? null) !== (r.departureTime?.getTime() ?? null))
      fields.push('departure_time');
    if (s.state === 'closed' && s.duration_seconds !== r.durationSeconds)
      fields.push('duration_seconds');
    if (fields.length > 0)
      mismatches.push({ session_id: s.session_id, arrival_event_id: r.arrivalEventId, fields });
  }
  for (const s of stored) {
    if (!seen.has(s.session_id)) {
      mismatches.push({
        session_id: s.session_id,
        arrival_event_id: s.arrival_event_id,
        fields: ['no_effective_events'],
      });
    }
  }
  return {
    ok: mismatches.length === 0,
    detail: {
      stored_sessions: stored.length,
      rebuilt_sessions: rebuilt.length,
      effective_events: events.filter((e) => e.status === 'effective').length,
      mismatches: mismatches.slice(0, 200),
      mismatch_count: mismatches.length,
    },
  };
}

/**
 * Station-sent vs server-received reconciliation (NFR-029, OPS-021). Station sequence numbers are
 * monotonic per station (FR-004); numbers missing inside the day's received range are events the
 * station numbered but the server never stored (lost or still queued). The station's own reported
 * queue (last heartbeat) is included so operators can tell "still queued" from "lost".
 */
export async function checkStationReconciliation(
  tx: Tx,
  cfg: CenterAttendanceConfig,
  date: string,
): Promise<{ ok: boolean; detail: Record<string, unknown> }> {
  const start = startOfBusinessDate(date, cfg.timeZone);
  const end = startOfBusinessDate(addDays(date, 1), cfg.timeZone);
  const { rows } = await tx.query<{
    device_id: string;
    label: string;
    queue_depth: number | null;
    oldest_queued_at: Date | null;
    sequences: string[] | null;
    scans: number;
    offline_scans: number;
    self_tests: number;
  }>(
    `WITH seqs AS (
       SELECT device_id, sequence, offline FROM raw_scan_event
        WHERE center_id = $1 AND occurred_at >= $2 AND occurred_at < $3
       UNION ALL
       SELECT device_id, (detail ->> 'sequence')::bigint, coalesce((detail ->> 'offline')::boolean, false)
         FROM station_status_log
        WHERE center_id = $1 AND event = 'self_test' AND (detail ->> 'occurred_at')::timestamptz >= $2
          AND (detail ->> 'occurred_at')::timestamptz < $3
     )
     SELECT d.device_id, d.label, d.queue_depth, d.oldest_queued_at,
            (SELECT array_agg(DISTINCT q.sequence::text) FROM seqs q WHERE q.device_id = d.device_id) AS sequences,
            (SELECT count(*)::int FROM raw_scan_event r WHERE r.device_id = d.device_id
               AND r.occurred_at >= $2 AND r.occurred_at < $3) AS scans,
            (SELECT count(*)::int FROM raw_scan_event r WHERE r.device_id = d.device_id AND r.offline
               AND r.occurred_at >= $2 AND r.occurred_at < $3) AS offline_scans,
            (SELECT count(*)::int FROM seqs q WHERE q.device_id = d.device_id) -
            (SELECT count(*)::int FROM raw_scan_event r WHERE r.device_id = d.device_id
               AND r.occurred_at >= $2 AND r.occurred_at < $3) AS self_tests
       FROM device d
      WHERE d.center_id = $1 AND d.status <> 'pending'
      ORDER BY d.device_id`,
    [cfg.centerId, start, end],
  );
  const stations = rows.map((r) => {
    const seq = (r.sequences ?? []).map(Number).sort((a, b) => a - b);
    const min = seq[0] ?? null;
    const max = seq.length > 0 ? seq[seq.length - 1]! : null;
    const missing: number[] = [];
    for (let i = 1; i < seq.length; i++) {
      for (let n = seq[i - 1]! + 1; n < seq[i]! && missing.length < 100; n++) missing.push(n);
    }
    const gapCount = min === null || max === null ? 0 : max - min + 1 - seq.length;
    const queuedFromDay =
      (r.queue_depth ?? 0) > 0 && r.oldest_queued_at !== null && r.oldest_queued_at < end;
    return {
      device_id: r.device_id,
      received_scans: r.scans,
      offline_scans: r.offline_scans,
      readiness_checks: r.self_tests,
      first_sequence: min,
      last_sequence: max,
      missing_sequence_count: gapCount,
      missing_sequences: missing,
      station_queue_depth: r.queue_depth,
      station_oldest_queued_at: r.oldest_queued_at ? r.oldest_queued_at.toISOString() : null,
      status: gapCount > 0 || queuedFromDay ? 'mismatch' : 'ok',
    };
  });
  return {
    ok: stations.every((s) => s.status === 'ok'),
    detail: { stations },
  };
}

/** Run both checks for a center and day, store them and audit the result (system actor). */
export async function runIntegrityChecks(
  tx: Tx,
  settings: SettingsService,
  centerId: string,
  date: string,
  now: Date,
): Promise<{ sessionRebuild: boolean; stationReconciliation: boolean }> {
  const cfg = await loadCenterConfig(tx, settings, centerId);
  const rebuild = await checkSessionRebuild(tx, cfg, date, now);
  const station = await checkStationReconciliation(tx, cfg, date);
  await upsertCheck(tx, centerId, date, 'session_rebuild', rebuild.ok, rebuild.detail);
  await upsertCheck(tx, centerId, date, 'station_reconciliation', station.ok, station.detail);
  await writeAudit(tx, {
    ...SYSTEM_ACTOR,
    action: 'attendance.integrity_checked',
    objectType: 'center',
    objectId: centerId,
    centerId,
    after: {
      business_date: date,
      session_rebuild: rebuild.ok ? 'ok' : 'mismatch',
      session_mismatches: rebuild.detail.mismatch_count,
      station_reconciliation: station.ok ? 'ok' : 'mismatch',
    },
    reason: 'NFR-029',
  });
  return { sessionRebuild: rebuild.ok, stationReconciliation: station.ok };
}

export async function listIntegrityChecks(
  tx: Tx,
  centerId: string,
  date: string | undefined,
): Promise<IntegrityCheck[]> {
  const { rows } = await tx.query<{
    check_id: string;
    center_id: string;
    business_date: string;
    kind: IntegrityCheck['kind'];
    status: IntegrityCheck['status'];
    detail: Record<string, unknown>;
    checked_at: Date;
  }>(
    `SELECT check_id, center_id, business_date, kind, status, detail, checked_at
       FROM attendance_integrity_check
      WHERE center_id = $1 AND ($2::date IS NULL OR business_date = $2)
      ORDER BY business_date DESC, kind LIMIT 60`,
    [centerId, date ?? null],
  );
  return rows.map((r) => ({ ...r, checked_at: r.checked_at.toISOString() }));
}
