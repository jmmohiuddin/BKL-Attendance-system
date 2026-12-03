/**
 * Attended day and daily / monthly summaries (BR-ATT-012, BR-ATT-013, BR-ATT-036; FR-056,
 * FR-084, FR-088; DOC-019 M02, M08, R5; TC-DEP-003, TC-MVS-001, TC-RPT-003).
 */
import { isYearMonth, sumThenRound, yearMonthOf } from './time.ts';
import { isUnresolved, stayOf } from './session.ts';
import type { BusinessDate, SessionSnapshot, YearMonth } from './types.ts';

/** The session fields the summaries need. */
export type SummarySession = Pick<
  SessionSnapshot,
  'id' | 'state' | 'businessDate' | 'arrivalAt' | 'departureAt' | 'flags' | 'gaps'
>;

export interface AttendedDayOptions {
  /**
   * OQ-020 (open): whether a visit with no recorded departure (Incomplete) counts as an attended
   * day. Default true, as BR-ATT-036 is written ("at least one non-voided session with an
   * arrival") and FR-056 ("departure unknown keeps the session counted as attended").
   */
  readonly countIncompleteAsAttended?: boolean;
}

function countsForAttendance(
  s: Pick<SessionSnapshot, 'state'>,
  options: AttendedDayOptions,
): boolean {
  if (s.state === 'Voided') return false;
  if (s.state === 'Incomplete') return options.countIncompleteAsAttended ?? true;
  return true;
}

/**
 * BR-ATT-036: a day is attended when it has at least one non-voided session with an arrival.
 * Several visits on one day still count the day once (AC-12, TC-MVS-001).
 */
export function isAttendedDay(
  sessionsOfDay: readonly Pick<SessionSnapshot, 'state'>[],
  options: AttendedDayOptions = {},
): boolean {
  return sessionsOfDay.some((s) => countsForAttendance(s, options));
}

/**
 * BR-ATT-012 / BR-ATT-013: the seconds a session contributes to totals: Closed sessions with
 * valid times only. Incomplete, Open, Voided and invalid-time sessions contribute nothing.
 */
export function countableStaySeconds(s: SummarySession): number | null {
  if (s.state !== 'Closed' || s.flags.includes('invalid_times')) return null;
  return stayOf(s.arrivalAt, s.departureAt, s.gaps);
}

export interface PeriodSummary {
  /** Non-voided sessions (visits) in the period. */
  readonly sessions: number;
  /** Sum of raw seconds of countable Closed sessions (BR-ATT-012). */
  readonly totalSeconds: number;
  /** `totalSeconds` rounded down once to whole minutes. */
  readonly totalMinutes: number;
  /** Non-voided sessions that are Incomplete or Needs review. */
  readonly unresolved: number;
  readonly unresolvedSessionIds: readonly string[];
  /** Closed sessions excluded from totals because of invalid times (BR-ATT-013). */
  readonly excludedFromTotals: number;
  /** True while unresolved items remain: reports are titled 'Provisional' (DOC-019 §6). */
  readonly provisional: boolean;
}

function summarise(sessions: readonly SummarySession[]): PeriodSummary {
  const seconds: number[] = [];
  const unresolvedSessionIds: string[] = [];
  let count = 0;
  let excluded = 0;
  for (const s of sessions) {
    if (s.state === 'Voided') continue;
    count += 1;
    if (isUnresolved(s)) unresolvedSessionIds.push(s.id);
    if (s.state === 'Closed') {
      const stay = countableStaySeconds(s);
      if (stay === null) excluded += 1;
      else seconds.push(stay);
    }
  }
  const { totalSeconds, totalMinutes } = sumThenRound(seconds);
  return {
    sessions: count,
    totalSeconds,
    totalMinutes,
    unresolved: unresolvedSessionIds.length,
    unresolvedSessionIds,
    excludedFromTotals: excluded,
    provisional: unresolvedSessionIds.length > 0,
  };
}

export interface DailySummary extends PeriodSummary {
  readonly date: BusinessDate;
  readonly attended: boolean;
}

/** Daily figures for one student (Track 9 §10 "Daily total = sum of Closed sessions"). */
export function dailySummary(
  sessions: readonly SummarySession[],
  date: BusinessDate,
  options: AttendedDayOptions = {},
): DailySummary {
  const ofDay = sessions.filter((s) => s.businessDate === date);
  return { date, attended: isAttendedDay(ofDay, options), ...summarise(ofDay) };
}

export interface MonthlySummary extends PeriodSummary {
  readonly month: YearMonth;
  readonly attendedDays: number;
  readonly attendedDates: readonly BusinessDate[];
}

/**
 * BR-ATT-036 / FR-088: per-student monthly figures: attended days, sessions, total time from
 * Closed sessions (raw seconds summed, rounded once) and unresolved items; provisional while
 * unresolved items remain. Pass the sessions of one student at one center.
 */
export function monthlySummary(
  sessions: readonly SummarySession[],
  month: YearMonth,
  options: AttendedDayOptions = {},
): MonthlySummary {
  if (!isYearMonth(month)) throw new RangeError(`Invalid month: ${month}`);
  const ofMonth = sessions.filter((s) => yearMonthOf(s.businessDate) === month);
  const byDate = new Map<BusinessDate, SummarySession[]>();
  for (const s of ofMonth) {
    const list = byDate.get(s.businessDate) ?? [];
    list.push(s);
    byDate.set(s.businessDate, list);
  }
  const attendedDates = [...byDate.entries()]
    .filter(([, list]) => isAttendedDay(list, options))
    .map(([d]) => d)
    .sort();
  return { month, attendedDays: attendedDates.length, attendedDates, ...summarise(ofMonth) };
}
