/**
 * Session state machine, presence and day close (DOC-005 §4, §11, §17, §18; Track 9 §12-13;
 * BR-ATT-005..015, BR-ATT-021..027; FR-025, FR-026, FR-054..056).
 *
 * States: Open, Closed, Incomplete, Voided. Flags sit on top of any state.
 * Only two transitions happen automatically from a scan (open, close) plus the P3 re-entry
 * merge when that policy is configured; day close is the only automatic system transition;
 * everything else is a staff correction and adds the `corrected` flag.
 */
import {
  businessDate as toBusinessDate,
  dayCloseInstant,
  durationSeconds,
  elapsedSoFar,
  isValidStay,
  parseLocalTime,
  toDate,
  toEpochMs,
  zonedDateTimeToInstant,
  DEFAULT_IMPLAUSIBLE_STAY_S,
} from './time.ts';
import {
  DEFAULT_TIME_ZONE,
  type BusinessDate,
  type InstantInput,
  type SessionFlag,
  type SessionGap,
  type SessionSnapshot,
  type SessionState,
} from './types.ts';

function withFlags(
  flags: readonly SessionFlag[],
  ...add: (SessionFlag | false | null | undefined)[]
): SessionFlag[] {
  const out = [...flags];
  for (const f of add) if (f && !out.includes(f)) out.push(f);
  return out;
}

function withoutFlags(flags: readonly SessionFlag[], ...remove: SessionFlag[]): SessionFlag[] {
  return flags.filter((f) => !remove.includes(f));
}

/** Seconds removed from a merged (P3) visit. */
export function gapSecondsOf(gaps: readonly SessionGap[]): number {
  let total = 0;
  for (const g of gaps) total += Math.max(0, durationSeconds(g.from, g.to));
  return total;
}

/**
 * BR-ATT-012 / BR-ATT-013: the stay of a session with the given times, or null when it has no
 * departure or the times are invalid (zero, negative or implausible). Merged P3 gaps are
 * subtracted (Track 9 §9).
 */
export function stayOf(
  arrivalAt: InstantInput,
  departureAt: InstantInput | null,
  gaps: readonly SessionGap[] = [],
  implausibleStayS: number = DEFAULT_IMPLAUSIBLE_STAY_S,
): number | null {
  if (departureAt === null) return null;
  const seconds = durationSeconds(arrivalAt, departureAt) - gapSecondsOf(gaps);
  return isValidStay(seconds, implausibleStayS) ? seconds : null;
}

export interface OpenSessionInput {
  readonly id: string;
  readonly arrivalAt: InstantInput;
  readonly timeZone?: string;
  /** Initial flags, e.g. `manual` for a staff arrival or the scan's `sessionFlags`. */
  readonly flags?: readonly SessionFlag[];
}

/** BR-ATT-005 / BR-ATT-021: a new Open session; its attendance day is the local arrival date. */
export function openSession(input: OpenSessionInput): SessionSnapshot {
  const arrivalAt = toDate(input.arrivalAt);
  return {
    id: input.id,
    state: 'Open',
    businessDate: toBusinessDate(arrivalAt, input.timeZone ?? DEFAULT_TIME_ZONE),
    arrivalAt,
    departureAt: null,
    flags: withFlags([], ...(input.flags ?? [])),
    gaps: [],
    lastReentryAt: null,
    durationSeconds: null,
    stateBeforeVoid: null,
  };
}

/** Transitions accepted by `transitionSession`. */
export type SessionTransition =
  /** BR-ATT-008: departure scan past the arrival guard. Open -> Closed. */
  | {
      readonly type: 'scan_departure';
      readonly departureAt: InstantInput;
      readonly maxStayS: number;
      readonly flags?: readonly SessionFlag[];
    }
  /**
   * BR-ATT-022 (staff departure), BR-ATT-023 (convert ignored repeat, using the repeat's capture
   * time), paper back-entry. Open|Incomplete -> Closed (Corrected).
   */
  | {
      readonly type: 'staff_departure';
      readonly departureAt: InstantInput;
      readonly maxStayS: number;
      readonly source: 'staff' | 'convert_repeat' | 'paper';
    }
  /** BR-ATT-011 P3: re-entry within the gap merges into the closed visit. Closed -> Open. */
  | {
      readonly type: 'reentry_merge';
      readonly reentryAt: InstantInput;
      readonly flags?: readonly SessionFlag[];
    }
  /** BR-ATT-015: day close. Open -> Incomplete, Needs review, departure not recorded. */
  | { readonly type: 'day_close' }
  /** BR-ATT-025: void. Open|Closed|Incomplete -> Voided. */
  | { readonly type: 'void' }
  /** BR-ATT-025: reverse a void. Voided -> previous state. */
  | { readonly type: 'reverse_void' }
  /**
   * BR-ATT-010/025: accidental check-out, staff void the departure. Closed -> Open (Corrected)
   * while the attendance day is still running; Closed -> Incomplete once it has closed (a past
   * day can never become present again).
   */
  | { readonly type: 'void_departure'; readonly dayClosed: boolean }
  /** Correction 'replace_time': new effective arrival and/or departure instant. */
  | {
      readonly type: 'replace_time';
      readonly arrivalAt?: InstantInput;
      readonly departureAt?: InstantInput;
      readonly maxStayS: number;
      readonly timeZone?: string;
    }
  /** Staff confirm or resolve a Needs-review session with a reason (clears needs_review). */
  | { readonly type: 'resolve_review' };

export type TransitionError =
  | 'invalid_transition'
  | 'departure_not_after_arrival'
  | 'arrival_changes_attendance_day'
  | 'reentry_before_departure'
  | 'nothing_to_reverse';

export type TransitionResult =
  | { readonly ok: true; readonly session: SessionSnapshot }
  | { readonly ok: false; readonly error: TransitionError; readonly from: SessionState };

export interface TransitionOptions {
  /** BR-ATT-027: the session's month is locked; the change is flagged changed_after_reporting. */
  readonly periodLocked?: boolean;
  readonly implausibleStayS?: number;
}

function fail(error: TransitionError, from: SessionState): TransitionResult {
  return { ok: false, error, from };
}

/** Flags derived from a closed stay (BR-ATT-008, BR-ATT-013). */
function closedStayFlags(
  arrivalAt: Date,
  departureAt: Date,
  gaps: readonly SessionGap[],
  maxStayS: number,
  implausibleStayS: number,
): { durationSeconds: number | null; add: SessionFlag[] } {
  const raw = durationSeconds(arrivalAt, departureAt) - gapSecondsOf(gaps);
  if (!isValidStay(raw, implausibleStayS))
    return { durationSeconds: null, add: ['invalid_times', 'needs_review'] };
  if (raw > maxStayS) return { durationSeconds: raw, add: ['long_stay', 'needs_review'] };
  return { durationSeconds: raw, add: [] };
}

/**
 * Apply one transition. Invalid transitions (DOC-005 §18) are refused, never coerced:
 * Closed -> Open by an ordinary scan, Incomplete -> Open, Voided -> Closed by scan, a departure
 * that is not after the arrival.
 */
export function transitionSession(
  session: SessionSnapshot,
  transition: SessionTransition,
  options: TransitionOptions = {},
): TransitionResult {
  const implausible = options.implausibleStayS ?? DEFAULT_IMPLAUSIBLE_STAY_S;
  const lockFlag: SessionFlag | null = options.periodLocked ? 'changed_after_reporting' : null;
  const s = session;

  switch (transition.type) {
    case 'scan_departure': {
      if (s.state !== 'Open') return fail('invalid_transition', s.state);
      const departureAt = toDate(transition.departureAt);
      if (departureAt.getTime() <= s.arrivalAt.getTime())
        return fail('departure_not_after_arrival', s.state);
      const stay = closedStayFlags(
        s.arrivalAt,
        departureAt,
        s.gaps,
        transition.maxStayS,
        implausible,
      );
      return {
        ok: true,
        session: {
          ...s,
          state: 'Closed',
          departureAt,
          durationSeconds: stay.durationSeconds,
          flags: withFlags(
            withoutFlags(s.flags, 'presence_uncertain'),
            ...stay.add,
            ...(transition.flags ?? []),
          ),
        },
      };
    }

    case 'staff_departure': {
      if (s.state !== 'Open' && s.state !== 'Incomplete')
        return fail('invalid_transition', s.state);
      const departureAt = toDate(transition.departureAt);
      if (departureAt.getTime() <= s.arrivalAt.getTime())
        return fail('departure_not_after_arrival', s.state);
      const stay = closedStayFlags(
        s.arrivalAt,
        departureAt,
        s.gaps,
        transition.maxStayS,
        implausible,
      );
      const resolved =
        s.state === 'Incomplete'
          ? withoutFlags(s.flags, 'departure_not_recorded', 'needs_review', 'presence_uncertain')
          : withoutFlags(s.flags, 'presence_uncertain');
      return {
        ok: true,
        session: {
          ...s,
          state: 'Closed',
          departureAt,
          durationSeconds: stay.durationSeconds,
          flags: withFlags(
            resolved,
            'corrected',
            transition.source === 'staff' || transition.source === 'paper' ? 'manual' : null,
            lockFlag,
            ...stay.add,
          ),
        },
      };
    }

    case 'reentry_merge': {
      if (s.state !== 'Closed' || s.departureAt === null)
        return fail('invalid_transition', s.state);
      const reentryAt = toDate(transition.reentryAt);
      if (reentryAt.getTime() < s.departureAt.getTime())
        return fail('reentry_before_departure', s.state);
      return {
        ok: true,
        session: {
          ...s,
          state: 'Open',
          departureAt: null,
          durationSeconds: null,
          gaps: [...s.gaps, { from: s.departureAt, to: reentryAt }],
          lastReentryAt: reentryAt,
          flags: withFlags(
            withoutFlags(s.flags, 'long_stay', 'invalid_times'),
            're_entry_merged',
            ...(transition.flags ?? []),
          ),
        },
      };
    }

    case 'day_close': {
      if (s.state !== 'Open') return fail('invalid_transition', s.state);
      return {
        ok: true,
        session: {
          ...s,
          state: 'Incomplete',
          departureAt: null,
          durationSeconds: null,
          flags: withFlags(
            withoutFlags(s.flags, 'presence_uncertain'),
            'needs_review',
            'departure_not_recorded',
          ),
        },
      };
    }

    case 'void': {
      if (s.state === 'Voided') return fail('invalid_transition', s.state);
      return {
        ok: true,
        session: {
          ...s,
          state: 'Voided',
          stateBeforeVoid: s.state,
          flags: withFlags(withoutFlags(s.flags, 'presence_uncertain'), 'corrected', lockFlag),
        },
      };
    }

    case 'reverse_void': {
      if (s.state !== 'Voided') return fail('invalid_transition', s.state);
      if (s.stateBeforeVoid === null) return fail('nothing_to_reverse', s.state);
      return {
        ok: true,
        session: {
          ...s,
          state: s.stateBeforeVoid,
          stateBeforeVoid: null,
          flags: withFlags(s.flags, 'corrected', lockFlag),
        },
      };
    }

    case 'void_departure': {
      if (s.state !== 'Closed') return fail('invalid_transition', s.state);
      const next: SessionState = transition.dayClosed ? 'Incomplete' : 'Open';
      return {
        ok: true,
        session: {
          ...s,
          state: next,
          departureAt: null,
          durationSeconds: null,
          flags: withFlags(
            withoutFlags(s.flags, 'long_stay', 'invalid_times'),
            'corrected',
            lockFlag,
            next === 'Incomplete' ? 'needs_review' : null,
            next === 'Incomplete' ? 'departure_not_recorded' : null,
          ),
        },
      };
    }

    case 'replace_time': {
      if (s.state === 'Voided') return fail('invalid_transition', s.state);
      const arrivalAt =
        transition.arrivalAt === undefined ? s.arrivalAt : toDate(transition.arrivalAt);
      if (transition.departureAt !== undefined && s.state !== 'Closed') {
        return fail('invalid_transition', s.state);
      }
      const departureAt =
        transition.departureAt === undefined ? s.departureAt : toDate(transition.departureAt);
      const tz = transition.timeZone ?? DEFAULT_TIME_ZONE;
      if (toBusinessDate(arrivalAt, tz) !== s.businessDate)
        return fail('arrival_changes_attendance_day', s.state);
      if (departureAt !== null && departureAt.getTime() <= arrivalAt.getTime()) {
        return fail('departure_not_after_arrival', s.state);
      }
      let flags = withoutFlags(s.flags, 'long_stay', 'invalid_times');
      let duration: number | null = null;
      if (s.state === 'Closed' && departureAt !== null) {
        const stay = closedStayFlags(
          arrivalAt,
          departureAt,
          s.gaps,
          transition.maxStayS,
          implausible,
        );
        duration = stay.durationSeconds;
        flags = withFlags(flags, ...stay.add);
      }
      return {
        ok: true,
        session: {
          ...s,
          arrivalAt,
          departureAt,
          durationSeconds: duration,
          flags: withFlags(flags, 'corrected', lockFlag),
        },
      };
    }

    case 'resolve_review': {
      return {
        ok: true,
        session: {
          ...s,
          flags: withFlags(withoutFlags(s.flags, 'needs_review'), 'corrected', lockFlag),
        },
      };
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Presence (BR-ATT-006, BR-ATT-014, FR-026, FR-037)
// ---------------------------------------------------------------------------------------------

export interface PresenceOptions {
  /** BR-ATT-014 long-stay threshold in seconds. */
  readonly longStayS: number;
  /** Center closing time `HH:MM`; past it an Open session shows 'Presence uncertain'. */
  readonly closingTimeLocal?: string | null;
  readonly timeZone?: string;
}

/**
 * BR-ATT-006 / BR-ATT-014 / FR-026: an Open session is 'Presence uncertain' once it has been
 * open for at least the long-stay threshold (FR-026: 3 h threshold, open since 2:00 PM, uncertain
 * at 5:00 PM) or once the center's closing time on its attendance day has passed.
 * It is never closed with an invented time.
 */
export function isPresenceUncertain(
  session: Pick<SessionSnapshot, 'state' | 'arrivalAt' | 'businessDate'>,
  now: InstantInput,
  options: PresenceOptions,
): boolean {
  if (session.state !== 'Open') return false;
  const { seconds } = elapsedSoFar(session.arrivalAt, now);
  if (seconds >= options.longStayS) return true;
  if (options.closingTimeLocal) {
    parseLocalTime(options.closingTimeLocal);
    const closing = zonedDateTimeToInstant(
      session.businessDate,
      options.closingTimeLocal,
      options.timeZone ?? DEFAULT_TIME_ZONE,
    );
    if (toEpochMs(now) > closing.getTime()) return true;
  }
  return false;
}

/**
 * Flags an Open session should carry at `now` (BR-ATT-014): `presence_uncertain`, `long_stay`
 * and `needs_review` once uncertain. Returns the session unchanged when nothing applies.
 */
export function refreshOpenSessionFlags(
  session: SessionSnapshot,
  now: InstantInput,
  options: PresenceOptions,
): SessionSnapshot {
  if (!isPresenceUncertain(session, now, options)) return session;
  const flags = withFlags(session.flags, 'presence_uncertain', 'needs_review');
  const longStay = elapsedSoFar(session.arrivalAt, now).seconds >= options.longStayS;
  const all = longStay ? withFlags(flags, 'long_stay') : flags;
  return all.length === session.flags.length ? session : { ...session, flags: all };
}

export type StudentPresence =
  /** No non-voided session today. */
  | 'not_arrived'
  /** An Open session today that is not past the long-stay threshold or closing time. */
  | 'present'
  /** An Open session today past the long-stay threshold or the closing time. */
  | 'presence_uncertain'
  /** Sessions today, all Closed. */
  | 'left'
  /** At least one Incomplete session today (after day close) and no Open session. */
  | 'departure_missing';

/** Track 9 §12 "Derived student presence today (per centre)"; BR-ATT-006. */
export function presenceOf(
  sessions: readonly Pick<SessionSnapshot, 'state' | 'arrivalAt' | 'businessDate'>[],
  today: BusinessDate,
  now: InstantInput,
  options: PresenceOptions,
): StudentPresence {
  const todays = sessions.filter((s) => s.businessDate === today && s.state !== 'Voided');
  if (todays.length === 0) return 'not_arrived';
  const open = todays.find((s) => s.state === 'Open');
  if (open) return isPresenceUncertain(open, now, options) ? 'presence_uncertain' : 'present';
  if (todays.some((s) => s.state === 'Incomplete')) return 'departure_missing';
  return 'left';
}

// ---------------------------------------------------------------------------------------------
// Day close (BR-ATT-015, FR-054)
// ---------------------------------------------------------------------------------------------

export interface DayCloseOptions {
  readonly timeZone?: string;
  /** Day-close local time (default `00:00`, see `dayCloseInstant`). */
  readonly dayCloseLocal?: string;
}

/** True when an Open session's attendance day has closed at `now`. */
export function isDayCloseDueFor(
  session: Pick<SessionSnapshot, 'state' | 'businessDate'>,
  now: InstantInput,
  options: DayCloseOptions = {},
): boolean {
  if (session.state !== 'Open') return false;
  const closeAt = dayCloseInstant(
    session.businessDate,
    options.timeZone ?? DEFAULT_TIME_ZONE,
    options.dayCloseLocal ?? '00:00',
  );
  return toEpochMs(now) >= closeAt.getTime();
}

export interface DayCloseResult {
  /** Sessions that became Incomplete (state, flags and null duration applied). */
  readonly closed: readonly SessionSnapshot[];
  /** Sessions left untouched. */
  readonly unchanged: readonly SessionSnapshot[];
}

/**
 * BR-ATT-015: at day close every Open session of a closed attendance day becomes Incomplete,
 * is flagged Needs review with 'departure not recorded' and gets no duration. Idempotent:
 * running it twice changes nothing the second time. `closed` is ordered oldest arrival first
 * (Unresolved Visits order, FR-085).
 */
export function applyDayClose(
  sessions: readonly SessionSnapshot[],
  now: InstantInput,
  options: DayCloseOptions = {},
): DayCloseResult {
  const closed: SessionSnapshot[] = [];
  const unchanged: SessionSnapshot[] = [];
  for (const s of sessions) {
    if (isDayCloseDueFor(s, now, options)) {
      const r = transitionSession(s, { type: 'day_close' });
      if (r.ok) closed.push(r.session);
      else unchanged.push(s);
    } else {
      unchanged.push(s);
    }
  }
  closed.sort((a, b) => a.arrivalAt.getTime() - b.arrivalAt.getTime());
  return { closed, unchanged };
}

/** True when the session needs staff attention (Unresolved Visits, FR-085, M08). */
export function isUnresolved(session: Pick<SessionSnapshot, 'state' | 'flags'>): boolean {
  if (session.state === 'Voided') return false;
  return session.state === 'Incomplete' || session.flags.includes('needs_review');
}
