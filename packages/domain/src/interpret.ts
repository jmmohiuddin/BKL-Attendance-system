/**
 * Scan interpretation engine (Track 9 §13 "Scan interpretation, in the order the checks apply";
 * DOC-005 §5-10, §13, §18; FR-013..FR-030; IMP-011).
 *
 * Order applied here (debounce and event-ID idempotency happen before this function: debounce
 * on the station, BR-ATT-016; idempotency in the API transaction, BR-ATT-017):
 *
 *   1. identifier validity (FR-003)                    -> unknown (invalid_identifier)
 *   2. identifier resolution (BR-ATT-001)              -> unknown (unknown_code / ambiguous)
 *   3. credential state (BR-ATT-002)                   -> revoked (Suspended/Revoked/Retired)
 *   4. student status (BR-ATT-003)                     -> inactive
 *   5. center assignment (BR-ATT-004)                  -> other_center
 *   6. active enrollment at the scanning center (BR-ATT-003) -> inactive (no_active_enrollment)
 *   7. stale Open session from an earlier day: never closed by this scan; it must be day-closed
 *      to Incomplete (BR-ATT-015, DOC-005 §18, TC-DAY-002) and the scan proceeds as "no open
 *      session today"
 *   8. Open session today: inside arrival guard -> ignored_repeat (BR-ATT-007),
 *      otherwise departure (BR-ATT-008/009), flagged when stay > max stay or times invalid
 *   9. no Open session: inside departure guard -> ignored_repeat (BR-ATT-010)
 *  10. completed visit today -> multi-visit policy (BR-ATT-011): P1 checked_out_today,
 *      P2 new session, P3 merge within the re-entry gap, P4 new session flagged for review
 *  11. otherwise arrival, new Open session (BR-ATT-005)
 *
 * Guard boundaries: a window "contains" a scan when the elapsed time is strictly less than the
 * window. At exactly 300 s after the arrival the arrival guard has elapsed and the scan is a
 * departure; at exactly 120 s after a departure the departure guard has elapsed.
 */
import {
  businessDate as toBusinessDate,
  clockDiscrepancy,
  durationSeconds,
  isValidStay,
  toEpochMs,
  DEFAULT_IMPLAUSIBLE_STAY_S,
} from './time.ts';
import {
  DEFAULT_TIME_ZONE,
  type AttendanceEventFlag,
  type BusinessDate,
  type CredentialStatus,
  type DisplayDecision,
  type DisplayFamily,
  type InstantInput,
  type InterpretedOutcome,
  type RuleConfig,
  type ScanAction,
  type ScanOutcome,
  type ScanReason,
  type SessionFlag,
  type StudentStatus,
} from './types.ts';

/** The credential the scanned value resolved to (DOC-013 21.6). */
export interface CredentialFacts {
  readonly status: CredentialStatus;
}

/** The student the credential is assigned to, as seen at the scanning center. */
export interface StudentFacts {
  readonly status: StudentStatus;
  /** The student has an active assignment to the scanning center (BR-ATT-004). */
  readonly assignedToCenter: boolean;
  /** The student has at least one active enrollment at the scanning center (BR-ATT-003). */
  readonly activeEnrollmentAtCenter: boolean;
  /**
   * FR-114 / PRV-002: the consent gate is ON and the record holds no consent reference. Such a
   * student cannot be scanned (staff reason `consent_missing`). Absent means not gated.
   */
  readonly consentMissing?: boolean;
  /**
   * FR-062: the record is a Draft (incomplete; always held inactive). Such a student is refused with
   * the staff reason `student_record_incomplete`. Absent means a complete record.
   */
  readonly recordIncomplete?: boolean;
}

/** The student's Open session at the scanning center, if any. */
export interface OpenSessionFacts {
  readonly id: string;
  readonly arrivalAt: InstantInput;
  readonly businessDate: BusinessDate;
  /** Latest P3 re-entry merged into this session; the arrival guard runs from it. */
  readonly lastReentryAt?: InstantInput | null;
  /** Total seconds of P3 gaps already merged into this session (subtracted from the stay). */
  readonly gapSeconds?: number;
}

/** The student's most recent Closed session at the scanning center, if any. */
export interface ClosedSessionFacts {
  readonly id: string;
  readonly arrivalAt: InstantInput;
  readonly departureAt: InstantInput;
  readonly businessDate: BusinessDate;
}

export interface InterpretContext {
  /** Server time when the scan is processed (authoritative clock). */
  readonly now: InstantInput;
  /** Device capture time of the scan; this is the business time (Track 9 §15 rule 3). */
  readonly occurredAt: InstantInput;
  /** Center time zone; default Asia/Dhaka. */
  readonly timeZone?: string;
  readonly config: RuleConfig;
  /** Result of FR-003 pattern validation; `false` makes the scan an invalid identifier. */
  readonly valueValid?: boolean;
  /** Credential found for the value, or null when nothing matched. */
  readonly credential: CredentialFacts | null;
  /** Number of credentials matching the value; more than one is a data error (BR-ATT-001). */
  readonly credentialMatchCount?: number;
  /** Student behind the credential (null when the credential has no student). */
  readonly student: StudentFacts | null;
  readonly openSession: OpenSessionFacts | null;
  readonly lastClosedSession: ClosedSessionFacts | null;
  /**
   * Non-voided sessions (any state) the student already has at this center on the scan's
   * attendance day. Used by policy P1 together with `lastClosedSession`.
   */
  readonly nonVoidedSessionsToday?: number;
  /** Contract §7 compatibility: most recent arrival instant (used for the arrival guard). */
  readonly lastArrivalAt?: InstantInput | null;
  /** Contract §7 compatibility: most recent departure instant (used for the departure guard). */
  readonly lastDepartureAt?: InstantInput | null;
  /** The scan was buffered on the station and uploaded later (BR-ATT-032). */
  readonly offline?: boolean;
  /**
   * Device minus server clock offset in seconds measured by the heartbeat / sync handshake.
   * When absent and the scan was sent live, occurredAt is compared with `now` instead.
   */
  readonly deviceClockOffsetS?: number | null;
  /** Stays longer than this are 'invalid times' (BR-ATT-013). Default 24 h. */
  readonly implausibleStayS?: number;
}

/** Alerts that must reach staff/operations in addition to the scan outcome. */
export type ScanAlert = 'ambiguous_credential' | 'credential_without_student';

export interface InterpretResult {
  readonly outcome: InterpretedOutcome;
  readonly action: ScanAction;
  /** Staff-facing reason (never shown to the child). */
  readonly reason: ScanReason;
  /** Primary business rule applied, for the audit record. */
  readonly rule: string;
  /** All flags raised by this scan (for the raw scan record and the staff feed). */
  readonly flags: readonly SessionFlag[];
  /** Flags to add to the session opened/closed/reopened by this scan. */
  readonly sessionFlags: readonly SessionFlag[];
  /** Flags to store on the attendance_event created by this scan (DOC-013 21.13). */
  readonly eventFlags: readonly AttendanceEventFlag[];
  readonly alerts: readonly ScanAlert[];
  readonly display: DisplayDecision;
  /** Attendance day of the scan (Asia/Dhaka date of occurredAt). */
  readonly businessDate: BusinessDate;
  /** Session closed (action close) or reopened (action reopen); null otherwise. */
  readonly targetSessionId: string | null;
  /** Stay in seconds for a departure; null otherwise. */
  readonly durationSeconds: number | null;
  /**
   * An Open session from an earlier attendance day. This scan never closes it: the caller must
   * apply the day-close transform (Open -> Incomplete, BR-ATT-015) in the same transaction
   * before acting on this result.
   */
  readonly staleOpenSessionId: string | null;
  /** Measured device-server clock offset in seconds, when one could be measured. */
  readonly clockOffsetS: number | null;
}

/** BR-ATT-035 / FR-031: child feedback family for each outcome. */
export function displayFamilyFor(outcome: ScanOutcome): DisplayFamily | null {
  switch (outcome) {
    case 'arrival':
      return 'youre_in';
    case 'departure':
      return 'goodbye';
    case 'ignored_repeat':
      return 'already_done';
    case 'unknown':
    case 'revoked':
    case 'inactive':
    case 'other_center':
    case 'checked_out_today':
    case 'error':
      // Same family for every rejection so no status is disclosed publicly (DOC-005 §8).
      return 'ask_teacher';
    case 'suppressed':
      // Debounced reads change nothing on screen (BR-ATT-016).
      return null;
  }
}

/** BR-ATT-035 / FR-032: the short display name is shown only on arrival and departure. */
export function displayFor(outcome: InterpretedOutcome): DisplayDecision {
  const family = displayFamilyFor(outcome) ?? 'ask_teacher';
  return { family, showName: outcome === 'arrival' || outcome === 'departure' };
}

const CREDENTIAL_REASON: Record<Exclude<CredentialStatus, 'Active'>, ScanReason> = {
  Registered: 'credential_not_active',
  Suspended: 'credential_suspended',
  Revoked: 'credential_revoked',
  Retired: 'credential_retired',
};

const STUDENT_REASON: Record<Exclude<StudentStatus, 'Active'>, ScanReason> = {
  Inactive: 'student_inactive',
  Withdrawn: 'student_withdrawn',
  Merged: 'student_merged',
};

function uniq<T>(xs: readonly T[]): T[] {
  return [...new Set(xs)];
}

function maxMs(...values: (InstantInput | null | undefined)[]): number | null {
  let best: number | null = null;
  for (const v of values) {
    if (v === null || v === undefined) continue;
    const ms = toEpochMs(v);
    if (best === null || ms > best) best = ms;
  }
  return best;
}

/**
 * Interpret one scan for one student at one center. Pure: the caller loads the facts (inside the
 * per-student lock) and persists whatever the result says.
 */
export function interpretScan(ctx: InterpretContext): InterpretResult {
  const tz = ctx.timeZone ?? DEFAULT_TIME_ZONE;
  const occurredMs = toEpochMs(ctx.occurredAt);
  const nowMs = toEpochMs(ctx.now);
  const today = toBusinessDate(occurredMs, tz);
  const cfg = ctx.config;

  // ---- Time-quality flags (BR-ATT-031, BR-ATT-032) -------------------------------------------
  let clockOffsetS: number | null = null;
  let clockFlagged = false;
  if (ctx.deviceClockOffsetS !== undefined && ctx.deviceClockOffsetS !== null) {
    clockOffsetS = ctx.deviceClockOffsetS;
    clockFlagged = Math.abs(clockOffsetS) > cfg.clockToleranceS;
  } else if (!ctx.offline) {
    const d = clockDiscrepancy(occurredMs, nowMs, cfg.clockToleranceS);
    clockOffsetS = d.offsetSeconds;
    clockFlagged = d.flagged;
  }
  // A capture time in the future of the server clock is always a clock problem, even offline.
  if (!clockFlagged && occurredMs - nowMs > cfg.clockToleranceS * 1000) {
    clockOffsetS = (occurredMs - nowMs) / 1000;
    clockFlagged = true;
  }
  const lateSync = ctx.offline === true;

  const qualityFlags: SessionFlag[] = [];
  const eventFlags: AttendanceEventFlag[] = [];
  if (lateSync) {
    qualityFlags.push('late_sync');
    eventFlags.push('late_sync');
  }
  if (clockFlagged) {
    qualityFlags.push('clock_offset', 'needs_review');
    eventFlags.push('clock_offset');
  }

  const base = {
    businessDate: today,
    clockOffsetS,
  };

  const reject = (
    outcome: InterpretedOutcome,
    reason: ScanReason,
    rule: string,
    alerts: ScanAlert[] = [],
  ): InterpretResult => ({
    ...base,
    outcome,
    action: 'none',
    reason,
    rule,
    flags: uniq(qualityFlags),
    sessionFlags: [],
    eventFlags: [],
    alerts,
    display: displayFor(outcome),
    targetSessionId: null,
    durationSeconds: null,
    staleOpenSessionId: null,
  });

  // ---- 1-3. Identifier and credential (FR-003, BR-ATT-001, BR-ATT-002) ----------------------
  if (ctx.valueValid === false) return reject('unknown', 'invalid_identifier', 'FR-003');
  if ((ctx.credentialMatchCount ?? (ctx.credential ? 1 : 0)) > 1) {
    return reject('unknown', 'ambiguous_credential', 'BR-ATT-001', ['ambiguous_credential']);
  }
  if (!ctx.credential) return reject('unknown', 'unknown_code', 'BR-ATT-001');
  if (ctx.credential.status !== 'Active') {
    const reason = CREDENTIAL_REASON[ctx.credential.status];
    return ctx.credential.status === 'Registered'
      ? reject('unknown', reason, 'BR-ATT-001')
      : reject('revoked', reason, 'BR-ATT-002');
  }

  // ---- 4-6. Student eligibility (BR-ATT-003, BR-ATT-004) -----------------------------------
  if (!ctx.student) {
    return reject('unknown', 'student_not_found', 'BR-ATT-001', ['credential_without_student']);
  }
  if (ctx.student.recordIncomplete === true) {
    // FR-062: a Draft is refused whatever its (held) status says; the child sees 'ask a teacher'.
    return reject('inactive', 'student_record_incomplete', 'FR-062');
  }
  if (ctx.student.status !== 'Active') {
    return reject('inactive', STUDENT_REASON[ctx.student.status], 'BR-ATT-003');
  }
  if (!ctx.student.assignedToCenter) return reject('other_center', 'other_center', 'BR-ATT-004');
  if (!ctx.student.activeEnrollmentAtCenter) {
    return reject('inactive', 'no_active_enrollment', 'BR-ATT-003');
  }
  if (ctx.student.consentMissing === true) return reject('inactive', 'consent_missing', 'FR-114');

  // ---- 7. Stale open session from an earlier day (BR-ATT-015, DOC-005 §18) ------------------
  let open = ctx.openSession;
  let staleOpenSessionId: string | null = null;
  if (open && open.businessDate < today) {
    staleOpenSessionId = open.id;
    open = null;
  }

  const ignored = (
    reason: ScanReason,
    rule: string,
    extra: SessionFlag[] = [],
  ): InterpretResult => ({
    ...base,
    outcome: 'ignored_repeat',
    action: 'none',
    reason,
    rule,
    flags: uniq([...qualityFlags, ...extra]),
    sessionFlags: [],
    eventFlags: [],
    alerts: [],
    display: displayFor('ignored_repeat'),
    targetSessionId: null,
    durationSeconds: null,
    staleOpenSessionId,
  });

  // ---- 8. Open session today: repeat or departure (BR-ATT-007, 008, 009) ------------------
  if (open) {
    const arrivalMs = toEpochMs(open.arrivalAt);
    const guardRef =
      maxMs(
        open.arrivalAt,
        open.lastReentryAt,
        ctx.lastArrivalAt !== null &&
          ctx.lastArrivalAt !== undefined &&
          toEpochMs(ctx.lastArrivalAt) >= arrivalMs
          ? ctx.lastArrivalAt
          : null,
      ) ?? arrivalMs;
    // A scan captured before the session's own arrival (or in its future day) cannot be paired.
    if (open.businessDate > today || occurredMs < guardRef) {
      return ignored('out_of_order_scan', 'BR-ATT-032', ['out_of_order', 'needs_review']);
    }
    if (occurredMs - guardRef < cfg.arrivalGuardS * 1000) {
      return ignored('repeat_within_arrival_guard', 'BR-ATT-007');
    }
    const stay = durationSeconds(arrivalMs, occurredMs) - (open.gapSeconds ?? 0);
    const sessionFlags: SessionFlag[] = [...qualityFlags];
    if (!isValidStay(stay, ctx.implausibleStayS ?? DEFAULT_IMPLAUSIBLE_STAY_S)) {
      sessionFlags.push('invalid_times', 'needs_review');
    } else if (stay > cfg.maxStayS) {
      sessionFlags.push('long_stay', 'needs_review');
    }
    const flags = uniq(sessionFlags);
    return {
      ...base,
      outcome: 'departure',
      action: 'close',
      reason: 'departure_accepted',
      rule: 'BR-ATT-008',
      flags,
      sessionFlags: flags,
      eventFlags: uniq(eventFlags),
      alerts: [],
      display: displayFor('departure'),
      targetSessionId: open.id,
      durationSeconds: flags.includes('invalid_times') ? null : stay,
      staleOpenSessionId,
    };
  }

  // ---- 9. Departure guard (BR-ATT-010) -----------------------------------------------------
  const closed = ctx.lastClosedSession;
  const depRef = maxMs(closed?.departureAt, ctx.lastDepartureAt);
  if (depRef !== null) {
    if (occurredMs < depRef) {
      return ignored('out_of_order_scan', 'BR-ATT-032', ['out_of_order', 'needs_review']);
    }
    if (occurredMs - depRef < cfg.departureGuardS * 1000) {
      return ignored('repeat_within_departure_guard', 'BR-ATT-010');
    }
  }

  // ---- 10. Multi-visit policy (BR-ATT-011) ------------------------------------------------
  const closedToday = closed !== null && closed.businessDate === today;
  const visitedToday = closedToday || (ctx.nonVoidedSessionsToday ?? 0) > 0;
  const arrivalFlags: SessionFlag[] = [...qualityFlags];
  if (visitedToday) {
    switch (cfg.multiVisitPolicy) {
      case 'P1':
        return {
          ...reject('checked_out_today', 'checked_out_today', 'BR-ATT-011'),
          staleOpenSessionId,
        };
      case 'P3': {
        if (closedToday && occurredMs - toEpochMs(closed.departureAt) < cfg.reentryGapS * 1000) {
          const flags = uniq([...arrivalFlags, 're_entry_merged' as const]);
          return {
            ...base,
            outcome: 'arrival',
            action: 'reopen',
            reason: 're_entry_merged',
            rule: 'BR-ATT-011',
            flags,
            sessionFlags: flags,
            eventFlags: uniq(eventFlags),
            alerts: [],
            display: displayFor('arrival'),
            targetSessionId: closed.id,
            durationSeconds: null,
            staleOpenSessionId,
          };
        }
        arrivalFlags.push('second_visit');
        break;
      }
      case 'P4':
        arrivalFlags.push('second_visit', 'needs_review');
        break;
      case 'P2':
        arrivalFlags.push('second_visit');
        break;
    }
  }

  // ---- 11. Arrival (BR-ATT-005) -----------------------------------------------------------
  const flags = uniq(arrivalFlags);
  return {
    ...base,
    outcome: 'arrival',
    action: 'open',
    reason: 'arrival_accepted',
    rule: 'BR-ATT-005',
    flags,
    sessionFlags: flags,
    eventFlags: uniq(eventFlags),
    alerts: [],
    display: displayFor('arrival'),
    targetSessionId: null,
    durationSeconds: null,
    staleOpenSessionId,
  };
}
