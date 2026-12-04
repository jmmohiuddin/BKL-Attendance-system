import {
  addDays,
  replayScans,
  startOfBusinessDate,
  toWireSessionState,
  type ReplayEnvelope,
  type ReplaySession,
  type SessionFlag,
  type SessionSnapshot,
} from '@bkl/domain';
import type { ScanOutcome } from '@bkl/contracts';
import type { DevicePrincipal } from '../../core/auth/types.ts';
import { writeAudit } from '../../core/audit/writer.ts';
import type { Tx } from '../../core/db/tx.ts';
import { publishLive } from '../../core/live/feed.ts';
import {
  gapsToJson,
  insertEvent,
  insertRawScan,
  insertSession,
  lockedSessions,
  newId,
  SESSION_COLUMNS,
  sessionLiveData,
  setEventStatus,
  toSnapshot,
  writeOutbox,
  writeSnapshot,
  type CenterAttendanceConfig,
  type ChangeActor,
  withAssisted,
  type SessionRow,
} from './repo.ts';

/**
 * Offline sync and out-of-order scans (WP-C4; FR-099, BR-ATT-032, FR-098, NFR-013).
 *
 * A scan that arrives late (station offline queue, an earlier attendance day) or out of capture order
 * is not interpreted against "now": the student's whole attendance day at the center is re-applied in
 * capture order (occurred_at, then station sequence) with the pure domain replay, and the stored
 * events and sessions are reconciled with the result:
 *  - events are immutable; one whose meaning changed is superseded and a new system event records the
 *    new meaning (source 'system', source_ref = scan id, supersedes = the replaced event);
 *  - sessions whose meaning changed are updated (flagged sync_conflict + needs_review when the
 *    outcome differs from what the station showed or the server recorded before);
 *  - sessions no scan opens any more are voided by the system with needs_review, never deleted;
 *  - every reinterpreted scan gets a scan_reinterpretation record (the raw ledger stays immutable).
 * A day that staff already corrected (manual, corrected or departure-unknown sessions, staff/paper
 * events) is never rebuilt automatically: the late scan is recorded as out of order and the day is
 * flagged for review instead.
 */

const REPLAYABLE: readonly ScanOutcome[] = [
  'arrival',
  'departure',
  'ignored_repeat',
  'checked_out_today',
];

export interface LateScan {
  scanId: string;
  sequence: number;
  occurredAt: Date;
  offline: boolean;
  provisionalOutcome: ScanOutcome | null;
  valueMasked: string;
  valueHash: Buffer | null;
  credentialId: string | null;
  deviceClockOffsetS: number | null;
  /** FR-028 / KI-27: the offset the station sent with the scan (evidence; null = not sent). */
  stationClockOffsetS?: number | null;
  /** Central receipt time of the request (DATA-005); null = transaction time. */
  receivedAt: Date | null;
  /** UX-024: staff helped at the station; the stored scan and its event are flagged 'assisted'. */
  assisted: boolean;
}

export interface ReplayRequest {
  cfg: CenterAttendanceConfig;
  device: DevicePrincipal;
  actor: ChangeActor;
  now: Date;
  businessDate: string;
  studentId: string;
  enrollmentIds: string[];
  scan: LateScan;
}

export interface ReplayOutcome {
  outcome: ScanOutcome;
  recordedAt: Date;
  sessionId: string | null;
  replayed: boolean;
}

interface DayScan {
  scan_id: string;
  device_id: string;
  occurred_at: Date;
  received_at: Date;
  sequence: number;
  offline: boolean;
  clock_offset_s: number | null;
  current_outcome: ScanOutcome;
  assisted: boolean;
}

interface DayEvent {
  attendance_event_id: string;
  type: 'arrival' | 'departure';
  source: 'scan' | 'staff' | 'paper' | 'system';
  source_ref: string | null;
  scan_id: string | null;
  status: 'effective' | 'voided' | 'superseded';
  supersedes: string | null;
  correction_id: string | null;
  status_correction_id: string | null;
}

type Role =
  | { type: 'arrival'; status: 'effective'; mergedScan: string | null }
  | { type: 'departure'; status: 'effective' | 'superseded' };

const SWEEP_FLAGS: readonly SessionFlag[] = ['presence_uncertain', 'long_stay', 'needs_review'];

function sortedFlags(flags: readonly string[]): string {
  return [...flags].sort().join(',');
}

export async function replayStudentDay(tx: Tx, req: ReplayRequest): Promise<ReplayOutcome> {
  const { cfg, studentId, businessDate: bd, scan } = req;
  const centerId = cfg.centerId;
  const dayStart = startOfBusinessDate(bd, cfg.timeZone);
  const dayEnd = startOfBusinessDate(addDays(bd, 1), cfg.timeZone);

  const daySessions = await lockedSessions(tx, studentId, centerId, 's.business_date = $3', [bd]);
  const events = (
    await tx.query<DayEvent>(
      `SELECT attendance_event_id, type, source, source_ref, scan_id, status, supersedes,
              correction_id, status_correction_id
         FROM attendance_event
        WHERE student_id = $1 AND center_id = $2 AND business_date = $3
        ORDER BY recorded_at, attendance_event_id`,
      [studentId, centerId, bd],
    )
  ).rows;

  // Any staff decision on the day (staff/paper events, events voided or created by a correction,
  // corrected/manual/departure-unknown sessions, or a correction record) stops the automatic rebuild:
  // a late scan must never undo what staff decided (BR-ATT-028, BR-ATT-032).
  const corrected = await tx.query(
    `SELECT 1 FROM correction
      WHERE student_id = $1 AND center_id = $2 AND business_date = $3 LIMIT 1`,
    [studentId, centerId, bd],
  );
  const staffTouched =
    corrected.rows.length > 0 ||
    events.some(
      (e) =>
        e.source === 'staff' ||
        e.source === 'paper' ||
        e.correction_id !== null ||
        e.status_correction_id !== null,
    ) ||
    daySessions.some(
      (s) => s.departure_unknown || s.flags.includes('corrected') || s.flags.includes('manual'),
    );
  if (staffTouched) return recordOutOfOrder(tx, req, daySessions);

  const scans = (
    await tx.query<DayScan>(
      `SELECT r.scan_id, r.device_id, r.occurred_at, r.received_at, r.sequence, r.offline, r.clock_offset_s,
              'assisted' = ANY (r.flags) AS assisted,
              coalesce((SELECT x.new_outcome FROM scan_reinterpretation x
                         WHERE x.scan_id = r.scan_id
                         ORDER BY x.created_at DESC, x.reinterpretation_id DESC LIMIT 1),
                       r.outcome) AS current_outcome
         FROM raw_scan_event r
        WHERE r.student_id = $1 AND r.center_id = $2 AND r.occurred_at >= $3 AND r.occurred_at < $4
          AND r.outcome = ANY($5::text[])
        ORDER BY r.occurred_at, r.scan_id`,
      [studentId, centerId, dayStart, dayEnd, REPLAYABLE],
    )
  ).rows;

  // Current event per scan: the latest event recorded for it (by scan_id or system source_ref).
  const scanOfEvent = new Map<string, string>();
  const latestEventOfScan = new Map<string, DayEvent>();
  const eventById = new Map<string, DayEvent>();
  for (const e of events) {
    eventById.set(e.attendance_event_id, e);
    const s = e.scan_id ?? (e.source === 'system' ? e.source_ref : null);
    if (s) {
      scanOfEvent.set(e.attendance_event_id, s);
      latestEventOfScan.set(s, e);
    }
  }
  const outcomeOf = new Map(scans.map((s) => [s.scan_id, s.current_outcome]));
  const currentEvent = (scanId: string): DayEvent | null => {
    const o = outcomeOf.get(scanId);
    if (o !== 'arrival' && o !== 'departure') return null;
    return latestEventOfScan.get(scanId) ?? null;
  };

  // Context: the last closed visit of an earlier day (guards across midnight).
  const context = (
    await tx.query<SessionRow>(
      `SELECT ${SESSION_COLUMNS} FROM attendance_session s
        WHERE s.student_id = $1 AND s.center_id = $2 AND s.business_date < $3 AND s.state = 'closed'
        ORDER BY s.departure_time DESC LIMIT 1`,
      [studentId, centerId, bd],
    )
  ).rows[0];

  const asReplay = (r: SessionRow, openedBy: string | null): ReplaySession => ({
    ...toSnapshot(r),
    studentId,
    openedByEventId: openedBy,
  });
  const live = daySessions.filter((s) => s.state !== 'voided');
  const previous: ReplaySession[] = live.map((s) => {
    const arrival = eventById.get(s.arrival_event_id);
    return asReplay(s, arrival ? (scanOfEvent.get(arrival.attendance_event_id) ?? null) : null);
  });
  const initial: ReplaySession[] = [];
  if (context) {
    initial.push(asReplay(context, null));
    previous.push(asReplay(context, null));
  }

  const eligibleFacts = {
    credential: { status: 'Active' as const },
    student: {
      status: 'Active' as const,
      assignedToCenter: true,
      activeEnrollmentAtCenter: true,
    },
  };
  const envelopes: ReplayEnvelope[] = scans.map((s) => ({
    eventId: s.scan_id,
    stationId: s.device_id,
    sequence: Number(s.sequence),
    occurredAt: s.occurred_at,
    receivedAt: s.received_at,
    offline: s.offline,
    studentId,
    ...eligibleFacts,
    deviceClockOffsetS: s.offline ? s.clock_offset_s : null,
    provisionalOutcome: s.current_outcome,
  }));
  envelopes.push({
    eventId: scan.scanId,
    stationId: req.device.deviceId,
    sequence: scan.sequence,
    occurredAt: scan.occurredAt,
    receivedAt: req.now,
    offline: scan.offline,
    studentId,
    ...eligibleFacts,
    deviceClockOffsetS: scan.offline ? scan.deviceClockOffsetS : null,
    provisionalOutcome: scan.provisionalOutcome,
  });

  const out = replayScans({
    now: req.now,
    timeZone: cfg.timeZone,
    config: cfg.rule,
    dayCloseLocal: cfg.dayCloseLocal,
    initialSessions: initial,
    previousSessions: previous,
    events: envelopes,
  });

  // ---- Event roles in capture order (P3 merges supersede the departure they reopen) -----------
  const roles = new Map<string, Role>();
  const closer = new Map<string, string>();
  for (const r of out.results) {
    if (r.sessionId === null) continue;
    if (r.action === 'open') {
      roles.set(r.eventId, { type: 'arrival', status: 'effective', mergedScan: null });
    } else if (r.action === 'close') {
      roles.set(r.eventId, { type: 'departure', status: 'effective' });
      closer.set(r.sessionId, r.eventId);
    } else if (r.action === 'reopen') {
      const merged = closer.get(r.sessionId) ?? null;
      if (merged) roles.set(merged, { type: 'departure', status: 'superseded' });
      closer.delete(r.sessionId);
      roles.set(r.eventId, { type: 'arrival', status: 'effective', mergedScan: merged });
    }
  }

  // ---- Event plan --------------------------------------------------------------------------
  interface NewEvent {
    id: string;
    scanId: string;
    type: 'arrival' | 'departure';
    superseded: boolean;
    supersedesOld: string | null;
    mergedScan: string | null;
  }
  const finalEvent = new Map<string, string>();
  const toSupersede: string[] = [];
  const toCreate: NewEvent[] = [];
  const isNew = (scanId: string) => scanId === scan.scanId;
  const reentryTargetScan = (e: DayEvent): string | null => {
    if (e.type !== 'arrival' || !e.supersedes) return null;
    const target = eventById.get(e.supersedes);
    if (!target || target.type !== 'departure') return null;
    const s = scanOfEvent.get(target.attendance_event_id) ?? null;
    return s === scanOfEvent.get(e.attendance_event_id) ? null : s;
  };
  // Departures first so that re-entry arrivals can reference their final departure event.
  const ordered = [...roles.entries()].sort(
    ([, a], [, b]) => (a.type === 'departure' ? 0 : 1) - (b.type === 'departure' ? 0 : 1),
  );
  for (const [scanId, role] of ordered) {
    const cur = isNew(scanId) ? null : currentEvent(scanId);
    let keep = false;
    if (cur && cur.type === role.type && cur.status !== 'voided') {
      if (role.type === 'departure') {
        keep = true;
        if (role.status === 'superseded' && cur.status === 'effective')
          toSupersede.push(cur.attendance_event_id);
        if (role.status === 'effective' && cur.status === 'superseded') keep = false;
      } else if (cur.status === 'effective') {
        const target = role.mergedScan;
        const curTarget = reentryTargetScan(cur);
        keep =
          target === curTarget && (target === null || cur.supersedes === finalEvent.get(target));
      }
    }
    if (keep && cur) {
      finalEvent.set(scanId, cur.attendance_event_id);
      continue;
    }
    if (cur && cur.status === 'effective') toSupersede.push(cur.attendance_event_id);
    const id = newId();
    finalEvent.set(scanId, id);
    toCreate.push({
      id,
      scanId,
      type: role.type,
      superseded: role.type === 'departure' && role.status === 'superseded',
      supersedesOld: cur?.attendance_event_id ?? null,
      mergedScan: role.type === 'arrival' ? role.mergedScan : null,
    });
  }
  // Scans that no longer carry an event: their old effective event is superseded.
  for (const s of scans) {
    if (roles.has(s.scan_id)) continue;
    const cur = currentEvent(s.scan_id);
    if (cur && cur.status === 'effective') toSupersede.push(cur.attendance_event_id);
  }

  // ---- Session plan ------------------------------------------------------------------------
  const ids = new Map<string, string>();
  const realId = (id: string): string => {
    if (!id.startsWith('scan:')) return id;
    let v = ids.get(id);
    if (!v) {
      v = newId();
      ids.set(id, v);
    }
    return v;
  };
  const prevById = new Map(live.map((s) => [s.session_id, s]));
  const finals = out.sessions.filter((s) => s.businessDate === bd && s.id !== context?.session_id);

  interface SessionWrite {
    snapshot: SessionSnapshot;
    arrivalEventId: string;
    departureEventId: string | null;
    prev: SessionRow | null;
  }
  const writes: SessionWrite[] = [];
  for (const f of finals) {
    const id = realId(f.id);
    const prev = prevById.get(id) ?? null;
    if (!f.openedByEventId) continue;
    const arrivalEventId = finalEvent.get(f.openedByEventId);
    if (!arrivalEventId) throw new Error('replay produced a session without an arrival event');
    let departureEventId: string | null = null;
    if (f.state === 'Closed') {
      const c = closer.get(f.id);
      departureEventId = c ? (finalEvent.get(c) ?? null) : null;
      if (!departureEventId) throw new Error('replay produced a closed session without departure');
    }
    let flags: SessionFlag[] = [...f.flags];
    if (prev) {
      // Keep review state the replay cannot see: earlier sync conflicts and presence flags.
      if (prev.flags.includes('sync_conflict')) flags.push('sync_conflict', 'needs_review');
      if (prev.state === 'open' && f.state === 'Open') {
        flags.push(...prev.flags.filter((x) => SWEEP_FLAGS.includes(x)));
      }
      flags = [...new Set(flags)];
    }
    const snapshot: SessionSnapshot = {
      id,
      state: f.state,
      businessDate: f.businessDate,
      arrivalAt: f.arrivalAt,
      departureAt: f.departureAt,
      flags,
      gaps: f.gaps,
      lastReentryAt: f.lastReentryAt,
      durationSeconds: f.durationSeconds,
      stateBeforeVoid: f.stateBeforeVoid,
    };
    if (prev) {
      const unchanged =
        prev.state === toWireSessionState(snapshot.state) &&
        prev.arrival_time.getTime() === snapshot.arrivalAt.getTime() &&
        (prev.departure_time?.getTime() ?? null) === (snapshot.departureAt?.getTime() ?? null) &&
        prev.duration_seconds === snapshot.durationSeconds &&
        prev.arrival_event_id === arrivalEventId &&
        prev.departure_event_id === departureEventId &&
        sortedFlags(prev.flags) === sortedFlags(snapshot.flags) &&
        // jsonb reorders object keys: compare the gaps in their canonical form.
        gapsToJson(toSnapshot(prev).gaps) === gapsToJson(snapshot.gaps) &&
        (prev.last_reentry_at?.getTime() ?? null) === (snapshot.lastReentryAt?.getTime() ?? null);
      if (unchanged) continue;
    }
    writes.push({ snapshot, arrivalEventId, departureEventId, prev });
  }
  const finalIds = new Set(finals.map((f) => realId(f.id)));
  const voids = live.filter((s) => !finalIds.has(s.session_id));

  // ---- Persist -----------------------------------------------------------------------------
  const newResult = out.results.find((r) => r.eventId === scan.scanId);
  if (!newResult) throw new Error('replay lost the synced scan');
  const newEventId = finalEvent.get(scan.scanId) ?? null;
  const newSessionId = newResult.sessionId ? realId(newResult.sessionId) : null;
  const { recordedAt } = await insertRawScan(tx, {
    scanId: scan.scanId,
    deviceId: req.device.deviceId,
    centerId,
    credentialId: scan.credentialId,
    studentId,
    valueMasked: scan.valueMasked,
    valueHash: scan.valueHash,
    occurredAt: scan.occurredAt,
    sequence: scan.sequence,
    outcome: newResult.outcome,
    ruleConfigVersion: cfg.configVersion,
    attendanceEventId:
      newResult.outcome === 'arrival' || newResult.outcome === 'departure' ? newEventId : null,
    offline: scan.offline,
    provisionalOutcome: scan.provisionalOutcome,
    clockOffsetS: newResult.interpretation.clockOffsetS,
    stationClockOffsetS: scan.stationClockOffsetS ?? null,
    flags: withAssisted(newResult.flags, scan.assisted),
    reason: newResult.reason,
    rule: newResult.interpretation.rule,
    sessionId: newSessionId,
    receivedAt: scan.receivedAt,
  });

  const occurredAtOf = new Map(scans.map((s) => [s.scan_id, s.occurred_at]));
  occurredAtOf.set(scan.scanId, scan.occurredAt);
  const occurredOf = (scanId: string): Date => {
    const at = occurredAtOf.get(scanId);
    if (!at) throw new Error('scan missing from replay');
    return at;
  };
  for (const id of new Set(toSupersede)) await setEventStatus(tx, id, 'superseded');
  const resultOf = new Map(out.results.map((r) => [r.eventId, r]));
  const assistedScans = new Set(scans.filter((s) => s.assisted).map((s) => s.scan_id));
  if (scan.assisted) assistedScans.add(scan.scanId);
  for (const e of toCreate) {
    const r = resultOf.get(e.scanId)!;
    await insertEvent(tx, {
      id: e.id,
      studentId,
      centerId,
      type: e.type,
      effectiveTime: occurredOf(e.scanId),
      businessDate: bd,
      source: isNew(e.scanId) ? 'scan' : 'system',
      scanId: isNew(e.scanId) ? e.scanId : null,
      sourceRef: isNew(e.scanId) ? null : e.scanId,
      supersedes: e.mergedScan ? (finalEvent.get(e.mergedScan) ?? null) : e.supersedesOld,
      flags: withAssisted(r.interpretation.eventFlags, assistedScans.has(e.scanId)),
      ruleConfigVersion: cfg.configVersion,
      superseded: e.superseded,
    });
  }

  // Phase 1: release unique departure events / the open slot held by sessions about to change.
  const touched = [...writes.filter((w) => w.prev).map((w) => w.prev!), ...voids];
  for (const s of touched) {
    await tx.query(
      `UPDATE attendance_session
          SET state = 'incomplete', departure_event_id = NULL, departure_time = NULL,
              duration_seconds = NULL, departure_unknown = false
        WHERE session_id = $1`,
      [s.session_id],
    );
  }
  const changed: SessionRow[] = [];
  for (const v of voids) {
    const flags = [
      ...new Set([
        ...v.flags.filter((f) => f !== 'presence_uncertain'),
        'sync_conflict',
        'needs_review',
      ]),
    ];
    const { rows } = await tx.query<SessionRow>(
      `UPDATE attendance_session s
          SET state = 'voided', state_before_void = $2, flags = $3
        WHERE session_id = $1 RETURNING ${SESSION_COLUMNS}`,
      [v.session_id, v.state, flags],
    );
    changed.push(rows[0]!);
  }
  const byOpenLast = [...writes].sort(
    (a, b) => (a.snapshot.state === 'Open' ? 1 : 0) - (b.snapshot.state === 'Open' ? 1 : 0),
  );
  const created: SessionRow[] = [];
  for (const w of byOpenLast) {
    if (w.prev) {
      changed.push(
        await writeSnapshot(tx, w.snapshot, {
          departureEventId: w.departureEventId,
          arrivalEventId: w.arrivalEventId,
        }),
      );
    } else {
      created.push(
        await insertSession(tx, w.snapshot, {
          studentId,
          centerId,
          arrivalEventId: w.arrivalEventId,
          departureEventId: w.departureEventId,
          enrollmentIds: req.enrollmentIds,
        }),
      );
    }
  }

  // Reinterpretation evidence for every earlier scan whose meaning changed.
  const replayId = newId();
  const reinterpreted: string[] = [];
  for (const s of scans) {
    const r = resultOf.get(s.scan_id);
    if (!r) continue;
    const before = currentEvent(s.scan_id)?.attendance_event_id ?? null;
    const after = finalEvent.get(s.scan_id) ?? null;
    if (r.outcome === s.current_outcome && before === after) continue;
    reinterpreted.push(s.scan_id);
    await tx.query(
      `INSERT INTO scan_reinterpretation (replay_id, center_id, student_id, business_date, scan_id,
              trigger_scan_id, previous_outcome, new_outcome, previous_event_id, new_event_id, session_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [
        replayId,
        centerId,
        studentId,
        bd,
        s.scan_id,
        scan.scanId,
        s.current_outcome,
        r.outcome,
        before,
        after,
        r.sessionId ? realId(r.sessionId) : null,
      ],
    );
  }

  // Outbox, live feed and audit (same transaction).
  for (const s of created) {
    await writeOutbox(tx, {
      eventType: 'attendance.session.opened',
      centerId,
      session: s,
      source: 'scan',
      deviceId: req.device.deviceId,
      occurredAt: s.arrival_time,
    });
    if (s.state === 'closed') {
      await writeOutbox(tx, {
        eventType: 'attendance.session.closed',
        centerId,
        session: s,
        source: 'scan',
        deviceId: req.device.deviceId,
        occurredAt: s.departure_time ?? s.arrival_time,
      });
    }
    await publishLive(tx, centerId, 'session.opened', sessionLiveData(s));
    if (s.state === 'closed') await publishLive(tx, centerId, 'session.closed', sessionLiveData(s));
  }
  const prevStateOf = new Map(touched.map((s) => [s.session_id, s.state]));
  for (const s of changed) {
    // An Open visit closed by the synced departure is an ordinary close; anything else is a change.
    const closedByScan =
      prevStateOf.get(s.session_id) === 'open' &&
      s.state === 'closed' &&
      newSessionId === s.session_id &&
      newResult.outcome === 'departure';
    await writeOutbox(tx, {
      eventType: closedByScan ? 'attendance.session.closed' : 'attendance.session.corrected',
      centerId,
      session: s,
      source: closedByScan ? 'scan' : 'system',
      deviceId: req.device.deviceId,
      occurredAt: closedByScan ? scan.occurredAt : req.now,
    });
    if (closedByScan) {
      await publishLive(tx, centerId, 'session.closed', sessionLiveData(s));
    } else {
      await publishLive(tx, centerId, 'session.updated', {
        ...sessionLiveData(s),
        change: 'late_sync_replay',
      });
    }
  }
  const needsReview = [...created, ...changed].filter((s) => s.flags.includes('needs_review'));
  if (needsReview.length > 0) {
    await publishLive(tx, centerId, 'attention.changed', {
      session_ids: needsReview.map((s) => s.session_id),
      reason: 'sync_conflict',
    });
  }
  await publishLive(tx, centerId, 'scan', {
    scan_id: scan.scanId,
    device_id: req.device.deviceId,
    outcome: newResult.outcome,
    reason: newResult.reason,
    value_masked: scan.valueMasked,
    student_id: studentId,
    session_id: newSessionId,
    occurred_at: scan.occurredAt.toISOString(),
    flags: withAssisted(newResult.flags, scan.assisted),
    offline: scan.offline,
  });
  await writeAudit(tx, {
    ...req.actor,
    action: 'scan.recorded',
    objectType: 'raw_scan_event',
    objectId: scan.scanId,
    centerId,
    after: {
      outcome: newResult.outcome,
      reason: newResult.reason,
      rule: newResult.interpretation.rule,
      value_masked: scan.valueMasked,
      student_id: studentId,
      session_id: newSessionId,
      attendance_event_id: newEventId,
      sequence: scan.sequence,
      offline: scan.offline,
      provisional_outcome: scan.provisionalOutcome,
      ...(scan.assisted ? { assisted: true } : {}),
    },
  });
  if (created.length + changed.length + reinterpreted.length > 0) {
    await writeAudit(tx, {
      ...req.actor,
      action: 'attendance.replayed',
      objectType: 'raw_scan_event',
      objectId: scan.scanId,
      centerId,
      before: {
        sessions: touched.map((s) => ({ session_id: s.session_id, state: s.state })),
      },
      after: {
        replay_id: replayId,
        business_date: bd,
        student_id: studentId,
        created_sessions: created.map((s) => s.session_id),
        changed_sessions: changed.map((s) => ({ session_id: s.session_id, state: s.state })),
        reinterpreted_scans: reinterpreted,
        dropped_duplicates: out.droppedDuplicateEventIds,
      },
      reason: 'BR-ATT-032',
    });
  }
  return { outcome: newResult.outcome, recordedAt, sessionId: newSessionId, replayed: true };
}

/**
 * The day was already corrected by staff: record the late scan without attendance, flag it out of
 * order and put the day's visits in the review queue (BR-ATT-032, sync conflict).
 */
async function recordOutOfOrder(
  tx: Tx,
  req: ReplayRequest,
  daySessions: SessionRow[],
): Promise<ReplayOutcome> {
  const { cfg, scan, studentId } = req;
  const flags: SessionFlag[] = ['out_of_order', 'needs_review'];
  if (scan.offline) flags.push('late_sync');
  // BR-ATT-031: the scan is not interpreted, but a wrong station clock is still flagged on it.
  if (
    scan.deviceClockOffsetS !== null &&
    Math.abs(scan.deviceClockOffsetS) > cfg.rule.clockToleranceS
  ) {
    flags.push('clock_offset');
  }
  const { recordedAt } = await insertRawScan(tx, {
    scanId: scan.scanId,
    deviceId: req.device.deviceId,
    centerId: cfg.centerId,
    credentialId: scan.credentialId,
    studentId,
    valueMasked: scan.valueMasked,
    valueHash: scan.valueHash,
    occurredAt: scan.occurredAt,
    sequence: scan.sequence,
    outcome: 'ignored_repeat',
    ruleConfigVersion: cfg.configVersion,
    attendanceEventId: null,
    offline: scan.offline,
    provisionalOutcome: scan.provisionalOutcome,
    clockOffsetS: scan.deviceClockOffsetS,
    stationClockOffsetS: scan.stationClockOffsetS ?? null,
    flags: withAssisted(flags, scan.assisted),
    reason: 'out_of_order_scan',
    rule: 'BR-ATT-032',
    sessionId: null,
    receivedAt: scan.receivedAt,
  });
  const flagged: SessionRow[] = [];
  for (const s of daySessions) {
    if (s.state === 'voided') continue;
    if (s.flags.includes('sync_conflict') && s.flags.includes('needs_review')) continue;
    const next = [...new Set([...s.flags, 'sync_conflict', 'needs_review'])];
    const { rows } = await tx.query<SessionRow>(
      `UPDATE attendance_session s SET flags = $2 WHERE session_id = $1 RETURNING ${SESSION_COLUMNS}`,
      [s.session_id, next],
    );
    flagged.push(rows[0]!);
    await publishLive(tx, cfg.centerId, 'session.updated', {
      ...sessionLiveData(rows[0]!),
      change: 'sync_conflict',
    });
  }
  await publishLive(tx, cfg.centerId, 'scan', {
    scan_id: scan.scanId,
    device_id: req.device.deviceId,
    outcome: 'ignored_repeat',
    reason: 'out_of_order_scan',
    value_masked: scan.valueMasked,
    student_id: studentId,
    session_id: null,
    occurred_at: scan.occurredAt.toISOString(),
    flags: withAssisted(flags, scan.assisted),
    offline: scan.offline,
  });
  await publishLive(tx, cfg.centerId, 'attention.changed', {
    scan_id: scan.scanId,
    session_ids: flagged.map((s) => s.session_id),
    reason: 'sync_conflict',
  });
  await writeAudit(tx, {
    ...req.actor,
    action: 'scan.recorded',
    objectType: 'raw_scan_event',
    objectId: scan.scanId,
    centerId: cfg.centerId,
    after: {
      outcome: 'ignored_repeat',
      reason: 'out_of_order_scan',
      rule: 'BR-ATT-032',
      value_masked: scan.valueMasked,
      student_id: studentId,
      sequence: scan.sequence,
      offline: scan.offline,
      ...(scan.assisted ? { assisted: true } : {}),
      flagged_sessions: flagged.map((s) => s.session_id),
    },
  });
  return { outcome: 'ignored_repeat', recordedAt, sessionId: null, replayed: false };
}
