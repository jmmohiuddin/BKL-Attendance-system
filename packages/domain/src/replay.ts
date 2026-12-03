/**
 * Offline capture replay (BR-ATT-032, FR-098, TC-OFF-001, AC-32; Track 17 §15).
 *
 * When buffered station events reach the server, the server drops duplicate event IDs,
 * re-applies the scan rules to every affected student in capture order (occurred_at, then the
 * station's sequence number), rebuilds the sessions and flags those whose meaning changed.
 * The outcome the station showed offline was provisional; differences are reported.
 *
 * Input: the sessions as they stood before the earliest replayed scan (`initialSessions`), the
 * sessions as currently stored (`previousSessions`, optional, used for the diff) and all scan
 * envelopes to (re)apply — both the newly synced ones and any already-processed scans of the same
 * students that are later in capture order than the earliest synced one.
 */
import {
  interpretScan,
  type CredentialFacts,
  type InterpretResult,
  type StudentFacts,
} from './interpret.ts';
import {
  applyDayClose,
  gapSecondsOf,
  isDayCloseDueFor,
  openSession,
  transitionSession,
} from './session.ts';
import { businessDate as toBusinessDate, toEpochMs } from './time.ts';
import {
  DEFAULT_TIME_ZONE,
  type InstantInput,
  type RuleConfig,
  type ScanAction,
  type ScanOutcome,
  type ScanReason,
  type SessionFlag,
  type SessionSnapshot,
} from './types.ts';

export interface ReplayEnvelope {
  readonly eventId: string;
  readonly stationId: string;
  /** Per-station monotonic sequence number (FR-004). */
  readonly sequence: number;
  readonly occurredAt: InstantInput;
  /** Server receipt time; defaults to the replay's `now`. */
  readonly receivedAt?: InstantInput;
  /** The envelope came from the station's offline queue. */
  readonly offline: boolean;
  /** Student the value resolves to with the CURRENT reference data (null when unresolved). */
  readonly studentId: string | null;
  readonly valueValid?: boolean;
  readonly credential: CredentialFacts | null;
  readonly credentialMatchCount?: number;
  readonly student: StudentFacts | null;
  readonly deviceClockOffsetS?: number | null;
  /** The outcome shown/recorded before this replay (station provisional or earlier server). */
  readonly provisionalOutcome?: ScanOutcome | null;
}

export interface ReplaySession extends SessionSnapshot {
  readonly studentId: string;
  /** Event ID of the scan that opened the session (null for staff-created sessions). */
  readonly openedByEventId: string | null;
}

export interface ReplayInput {
  readonly now: InstantInput;
  readonly timeZone?: string;
  readonly config: RuleConfig;
  readonly dayCloseLocal?: string;
  readonly initialSessions: readonly ReplaySession[];
  readonly previousSessions?: readonly ReplaySession[];
  readonly events: readonly ReplayEnvelope[];
}

export interface ReplayEventResult {
  readonly eventId: string;
  readonly studentId: string | null;
  readonly outcome: ScanOutcome;
  readonly action: ScanAction;
  readonly reason: ScanReason;
  readonly flags: readonly SessionFlag[];
  /** Session opened, closed or reopened by this scan. */
  readonly sessionId: string | null;
  readonly provisionalOutcome: ScanOutcome | null;
  /** True when a provisional outcome was given and the final outcome differs. */
  readonly outcomeChanged: boolean;
  /** The full interpretation, for persisting the raw scan record. */
  readonly interpretation: InterpretResult;
}

export interface ReplayOutput {
  /** One result per distinct event, in the order the rules were applied. */
  readonly results: readonly ReplayEventResult[];
  /** Event IDs dropped as duplicates (BR-ATT-017). */
  readonly droppedDuplicateEventIds: readonly string[];
  /** Every session of the affected students after the replay. */
  readonly sessions: readonly ReplaySession[];
  /** Sessions that did not exist in `previousSessions` (to insert). */
  readonly createdSessionIds: readonly string[];
  /** Sessions present in `previousSessions` whose state, times or duration differ (to update). */
  readonly modifiedSessionIds: readonly string[];
  /**
   * BR-ATT-032 "flags changed sessions": sessions touched by a scan whose final outcome differs
   * from the outcome shown or recorded before (station provisional result, or the server's own
   * earlier result for a scan that was re-ordered). They carry `sync_conflict` + `needs_review`.
   */
  readonly changedSessionIds: readonly string[];
  /** Previously stored scan-opened sessions that no scan opens any more (must be voided by the
   * system with needs_review; never silently deleted). */
  readonly supersededSessionIds: readonly string[];
}

/** Capture order: occurred_at, then the station sequence (same station), then a stable tiebreak. */
export function compareCaptureOrder(
  a: Pick<ReplayEnvelope, 'occurredAt' | 'stationId' | 'sequence' | 'eventId'>,
  b: Pick<ReplayEnvelope, 'occurredAt' | 'stationId' | 'sequence' | 'eventId'>,
): number {
  const t = toEpochMs(a.occurredAt) - toEpochMs(b.occurredAt);
  if (t !== 0) return t;
  if (a.stationId === b.stationId && a.sequence !== b.sequence) return a.sequence - b.sequence;
  if (a.stationId !== b.stationId) return a.stationId < b.stationId ? -1 : 1;
  if (a.sequence !== b.sequence) return a.sequence - b.sequence;
  return a.eventId < b.eventId ? -1 : a.eventId > b.eventId ? 1 : 0;
}

function sessionKey(s: ReplaySession): string {
  return s.openedByEventId ?? s.id;
}

function addFlags(s: ReplaySession, ...flags: SessionFlag[]): ReplaySession {
  const out = [...s.flags];
  for (const f of flags) if (!out.includes(f)) out.push(f);
  return out.length === s.flags.length ? s : { ...s, flags: out };
}

function sameMeaning(a: ReplaySession, b: ReplaySession): boolean {
  return (
    a.state === b.state &&
    a.arrivalAt.getTime() === b.arrivalAt.getTime() &&
    (a.departureAt?.getTime() ?? null) === (b.departureAt?.getTime() ?? null) &&
    a.durationSeconds === b.durationSeconds
  );
}

/** BR-ATT-032: re-apply the rules to buffered scans in capture order and report the changes. */
export function replayScans(input: ReplayInput): ReplayOutput {
  const tz = input.timeZone ?? DEFAULT_TIME_ZONE;
  const dayCloseOpts = { timeZone: tz, dayCloseLocal: input.dayCloseLocal ?? '00:00' };

  // 1. Drop duplicate event IDs (first occurrence wins).
  const seen = new Set<string>();
  const dropped: string[] = [];
  const unique: ReplayEnvelope[] = [];
  for (const e of input.events) {
    if (seen.has(e.eventId)) dropped.push(e.eventId);
    else {
      seen.add(e.eventId);
      unique.push(e);
    }
  }
  unique.sort(compareCaptureOrder);

  // Reuse stored session IDs for sessions opened by the same scan as before.
  const previousByKey = new Map<string, ReplaySession>();
  for (const s of input.previousSessions ?? []) previousByKey.set(sessionKey(s), s);

  // 2. Working state.
  const sessions = new Map<string, ReplaySession>();
  for (const s of input.initialSessions) sessions.set(s.id, s);
  const conflicted = new Set<string>();
  const results: ReplayEventResult[] = [];

  const ofStudent = (studentId: string): ReplaySession[] =>
    [...sessions.values()].filter((s) => s.studentId === studentId);

  const update = (s: ReplaySession, next: SessionSnapshot): void => {
    sessions.set(s.id, {
      ...s,
      ...next,
      studentId: s.studentId,
      openedByEventId: s.openedByEventId,
    });
  };

  for (const e of unique) {
    const occurredMs = toEpochMs(e.occurredAt);
    const today = toBusinessDate(occurredMs, tz);

    let studentSessions: ReplaySession[] = [];
    if (e.studentId !== null) {
      // Day close that had already happened by the time this scan was captured.
      for (const s of ofStudent(e.studentId)) {
        if (isDayCloseDueFor(s, occurredMs, dayCloseOpts)) {
          const r = transitionSession(s, { type: 'day_close' });
          if (r.ok) update(s, r.session);
        }
      }
      studentSessions = ofStudent(e.studentId);
    }

    const open = studentSessions
      .filter((s) => s.state === 'Open')
      .sort((a, b) => b.arrivalAt.getTime() - a.arrivalAt.getTime())[0];
    const lastClosed = studentSessions
      .filter((s) => s.state === 'Closed' && s.departureAt !== null)
      .sort((a, b) => b.departureAt!.getTime() - a.departureAt!.getTime())[0];

    const interpretation = interpretScan({
      now: e.receivedAt ?? input.now,
      occurredAt: e.occurredAt,
      timeZone: tz,
      config: input.config,
      valueValid: e.valueValid,
      credential: e.credential,
      credentialMatchCount: e.credentialMatchCount,
      student: e.studentId === null ? null : e.student,
      openSession: open
        ? {
            id: open.id,
            arrivalAt: open.arrivalAt,
            businessDate: open.businessDate,
            lastReentryAt: open.lastReentryAt,
            gapSeconds: gapSecondsOf(open.gaps),
          }
        : null,
      lastClosedSession: lastClosed
        ? {
            id: lastClosed.id,
            arrivalAt: lastClosed.arrivalAt,
            departureAt: lastClosed.departureAt!,
            businessDate: lastClosed.businessDate,
          }
        : null,
      nonVoidedSessionsToday: studentSessions.filter(
        (s) => s.businessDate === today && s.state !== 'Voided',
      ).length,
      offline: e.offline,
      deviceClockOffsetS: e.deviceClockOffsetS,
    });

    if (interpretation.staleOpenSessionId !== null) {
      const stale = sessions.get(interpretation.staleOpenSessionId);
      if (stale) {
        const r = transitionSession(stale, { type: 'day_close' });
        if (r.ok) update(stale, r.session);
      }
    }

    let sessionId: string | null = null;
    if (interpretation.action === 'open' && e.studentId !== null) {
      const previous = previousByKey.get(e.eventId);
      const created = openSession({
        id: previous?.id ?? `scan:${e.eventId}`,
        arrivalAt: e.occurredAt,
        timeZone: tz,
        flags: interpretation.sessionFlags,
      });
      sessions.set(created.id, { ...created, studentId: e.studentId, openedByEventId: e.eventId });
      sessionId = created.id;
    } else if (interpretation.action === 'close' && interpretation.targetSessionId !== null) {
      const target = sessions.get(interpretation.targetSessionId);
      if (target) {
        const r = transitionSession(target, {
          type: 'scan_departure',
          departureAt: e.occurredAt,
          maxStayS: input.config.maxStayS,
          flags: interpretation.sessionFlags,
        });
        if (r.ok) update(target, r.session);
        sessionId = target.id;
      }
    } else if (interpretation.action === 'reopen' && interpretation.targetSessionId !== null) {
      const target = sessions.get(interpretation.targetSessionId);
      if (target) {
        const r = transitionSession(target, {
          type: 'reentry_merge',
          reentryAt: e.occurredAt,
          flags: interpretation.sessionFlags,
        });
        if (r.ok) update(target, r.session);
        sessionId = target.id;
      }
    }

    const provisional = e.provisionalOutcome ?? null;
    const outcomeChanged = provisional !== null && provisional !== interpretation.outcome;
    if (outcomeChanged && sessionId !== null) conflicted.add(sessionId);

    results.push({
      eventId: e.eventId,
      studentId: e.studentId,
      outcome: interpretation.outcome,
      action: interpretation.action,
      reason: interpretation.reason,
      flags: interpretation.flags,
      sessionId,
      provisionalOutcome: provisional,
      outcomeChanged,
      interpretation,
    });
  }

  // 3. Day close that has happened by now.
  const closedNow = applyDayClose([...sessions.values()], input.now, dayCloseOpts).closed;
  for (const c of closedNow) {
    const s = sessions.get(c.id)!;
    update(s, c);
  }

  // 4. Flag sessions whose meaning changed (BR-ATT-032) and diff against the stored sessions.
  for (const id of conflicted) {
    const s = sessions.get(id);
    if (s) sessions.set(id, addFlags(s, 'sync_conflict', 'needs_review'));
  }
  const created: string[] = [];
  const modified: string[] = [];
  const finalKeys = new Set<string>();
  for (const s of sessions.values()) {
    const key = sessionKey(s);
    finalKeys.add(key);
    if (!input.previousSessions) continue;
    const prev = previousByKey.get(key);
    if (!prev) created.push(s.id);
    else if (!sameMeaning(prev, s)) modified.push(s.id);
  }
  const superseded = (input.previousSessions ?? [])
    .filter(
      (p) => p.openedByEventId !== null && p.state !== 'Voided' && !finalKeys.has(sessionKey(p)),
    )
    .map((p) => p.id);

  const ordered = [...sessions.values()].sort(
    (a, b) =>
      a.arrivalAt.getTime() - b.arrivalAt.getTime() || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
  return {
    results,
    droppedDuplicateEventIds: dropped,
    sessions: ordered,
    createdSessionIds: created,
    modifiedSessionIds: modified,
    changedSessionIds: [...conflicted],
    supersededSessionIds: superseded,
  };
}
