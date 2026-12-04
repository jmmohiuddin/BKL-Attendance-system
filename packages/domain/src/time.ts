/**
 * Time rules: UTC instants, center-local attendance day, day close, clock discrepancy and
 * stay durations (BR-ATT-012, 013, 015, 029, 030, 031; FR-028, FR-029; IMP-015).
 *
 * Pure functions: the current time is always passed in, never read.
 */
import {
  DEFAULT_TIME_ZONE,
  type BusinessDate,
  type InstantInput,
  type YearMonth,
} from './types.ts';

const MS_PER_SECOND = 1000;
const MS_PER_DAY = 86_400_000;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/;
const MONTH_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;

/** Convert any accepted instant representation to a valid Date; throws RangeError otherwise. */
export function toDate(input: InstantInput): Date {
  const d = input instanceof Date ? new Date(input.getTime()) : new Date(input);
  if (Number.isNaN(d.getTime())) {
    throw new RangeError(`Invalid instant: ${String(input)}`);
  }
  return d;
}

/** Epoch milliseconds of an instant. */
export function toEpochMs(input: InstantInput): number {
  return toDate(input).getTime();
}

// ---------------------------------------------------------------------------------------------
// Zoned calendar arithmetic (uses the platform IANA database through Intl; no I/O)
// ---------------------------------------------------------------------------------------------

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let f = formatterCache.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatterCache.set(timeZone, f);
  }
  return f;
}

/** Local wall-clock fields of an instant in a time zone. */
export interface ZonedParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
}

/** Wall-clock fields of `instant` in `timeZone` (throws RangeError for an unknown zone). */
export function zonedParts(
  instant: InstantInput,
  timeZone: string = DEFAULT_TIME_ZONE,
): ZonedParts {
  const parts = formatterFor(timeZone).formatToParts(toDate(instant));
  const get = (type: Intl.DateTimeFormatPartTypes): number => {
    const p = parts.find((x) => x.type === type);
    if (!p) throw new RangeError(`Missing ${type} while formatting in ${timeZone}`);
    return Number(p.value);
  };
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: get('hour'),
    minute: get('minute'),
    second: get('second'),
  };
}

/** Offset of `timeZone` from UTC at `instant`, in milliseconds (Asia/Dhaka: +21 600 000). */
export function timeZoneOffsetMs(
  instant: InstantInput,
  timeZone: string = DEFAULT_TIME_ZONE,
): number {
  const ms = toEpochMs(instant);
  const p = zonedParts(ms, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  // Drop sub-second precision of the instant so the difference is the pure zone offset.
  return asUtc - (ms - (((ms % MS_PER_SECOND) + MS_PER_SECOND) % MS_PER_SECOND));
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/** True when `value` is a real calendar date written `YYYY-MM-DD`. */
export function isBusinessDate(value: string): boolean {
  const m = DATE_RE.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = new Date(Date.UTC(y, mo - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d;
}

function assertBusinessDate(value: string): [number, number, number] {
  if (!isBusinessDate(value)) throw new RangeError(`Invalid business date: ${value}`);
  const m = DATE_RE.exec(value)!;
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

/**
 * BR-ATT-030 / FR-029: the attendance day of an instant is its center-local calendar date.
 * Example: 2026-11-30T17:50:00Z is 23:50 on 30 Nov in Asia/Dhaka, so it belongs to 2026-11-30.
 */
export function businessDate(
  instant: InstantInput,
  timeZone: string = DEFAULT_TIME_ZONE,
): BusinessDate {
  const p = zonedParts(instant, timeZone);
  return `${String(p.year).padStart(4, '0')}-${pad2(p.month)}-${pad2(p.day)}`;
}

/** Add whole days to a business date (calendar arithmetic, zone independent). */
export function addDays(date: BusinessDate, days: number): BusinessDate {
  const [y, m, d] = assertBusinessDate(date);
  const t = new Date(Date.UTC(y, m - 1, d) + days * MS_PER_DAY);
  return `${String(t.getUTCFullYear()).padStart(4, '0')}-${pad2(t.getUTCMonth() + 1)}-${pad2(t.getUTCDate())}`;
}

/** Parse `HH:MM` or `HH:MM:SS` (24 h). Throws RangeError when malformed. */
export function parseLocalTime(localTime: string): {
  hour: number;
  minute: number;
  second: number;
} {
  const m = TIME_RE.exec(localTime);
  if (!m) throw new RangeError(`Invalid local time (expected HH:MM): ${localTime}`);
  return {
    hour: Number(m[1]),
    minute: Number(m[2]),
    second: m[3] === undefined ? 0 : Number(m[3]),
  };
}

/**
 * The UTC instant at which the wall clock in `timeZone` shows `date localTime`.
 * Works for zones with daylight saving as well (two-pass offset resolution); Asia/Dhaka has a
 * fixed +06:00 offset.
 */
export function zonedDateTimeToInstant(
  date: BusinessDate,
  localTime: string,
  timeZone: string = DEFAULT_TIME_ZONE,
): Date {
  const [y, mo, d] = assertBusinessDate(date);
  const { hour, minute, second } = parseLocalTime(localTime);
  const wall = Date.UTC(y, mo - 1, d, hour, minute, second);
  let guess = wall - timeZoneOffsetMs(wall, timeZone);
  const corrected = wall - timeZoneOffsetMs(guess, timeZone);
  if (corrected !== guess) guess = corrected;
  return new Date(guess);
}

/** First instant of a business date in the zone (local 00:00). */
export function startOfBusinessDate(
  date: BusinessDate,
  timeZone: string = DEFAULT_TIME_ZONE,
): Date {
  return zonedDateTimeToInstant(date, '00:00', timeZone);
}

/**
 * BR-ATT-015: the instant at which the attendance day `date` closes.
 *
 * `localTime` is the center's day-close setting (DOC-013 `day_close_local`, provisional default
 * `00:00`). `00:00` means the midnight that ENDS `date` (start of the next local day); any other
 * value `HH:MM` means that wall-clock time on `date` itself (for example `21:30` closes the day
 * at 9:30 PM the same evening). A day can never close after the midnight that ends it, because
 * sessions never cross midnight (DOC-005 §18).
 */
export function dayCloseInstant(
  date: BusinessDate,
  timeZone: string = DEFAULT_TIME_ZONE,
  localTime = '00:00',
): Date {
  const { hour, minute, second } = parseLocalTime(localTime);
  if (hour === 0 && minute === 0 && second === 0) {
    return startOfBusinessDate(addDays(date, 1), timeZone);
  }
  return zonedDateTimeToInstant(date, localTime, timeZone);
}

/** True when the day close of `date` has been reached at `now` (inclusive). */
export function isDayCloseDue(
  date: BusinessDate,
  now: InstantInput,
  timeZone: string = DEFAULT_TIME_ZONE,
  localTime = '00:00',
): boolean {
  return toEpochMs(now) >= dayCloseInstant(date, timeZone, localTime).getTime();
}

// ---------------------------------------------------------------------------------------------
// Months and record age (BR-ATT-026, BR-ATT-027, BR-ATT-036)
// ---------------------------------------------------------------------------------------------

/** `YYYY-MM` of a business date. */
export function yearMonthOf(date: BusinessDate): YearMonth {
  assertBusinessDate(date);
  return date.slice(0, 7);
}

/** True when `value` is a valid `YYYY-MM`. */
export function isYearMonth(value: string): boolean {
  return MONTH_RE.test(value);
}

/** The month before `month` (`2026-01` -> `2025-12`). */
export function previousYearMonth(month: YearMonth): YearMonth {
  const m = MONTH_RE.exec(month);
  if (!m) throw new RangeError(`Invalid month: ${month}`);
  const y = Number(m[1]);
  const mo = Number(m[2]);
  return mo === 1 ? `${String(y - 1).padStart(4, '0')}-12` : `${m[1]}-${pad2(mo - 1)}`;
}

/** Age of a record relative to today, as used by the correction authority matrix (BR-ATT-026). */
export type RecordAge = 'future' | 'today' | 'current_month' | 'previous_month' | 'older';

export function recordAge(recordDate: BusinessDate, today: BusinessDate): RecordAge {
  assertBusinessDate(recordDate);
  assertBusinessDate(today);
  if (recordDate > today) return 'future';
  if (recordDate === today) return 'today';
  const recordMonth = yearMonthOf(recordDate);
  const currentMonth = yearMonthOf(today);
  if (recordMonth === currentMonth) return 'current_month';
  if (recordMonth === previousYearMonth(currentMonth)) return 'previous_month';
  return 'older';
}

// ---------------------------------------------------------------------------------------------
// Clock discrepancy (BR-ATT-031, FR-028)
// ---------------------------------------------------------------------------------------------

export interface ClockDiscrepancy {
  /** Device clock minus server clock, seconds (positive = device fast). Millisecond precision. */
  readonly offsetSeconds: number;
  /** True when |offset| is strictly above the tolerance. */
  readonly flagged: boolean;
}

/**
 * BR-ATT-031: compare a device reading with the server reading taken at the same moment.
 * Times are never rewritten: callers store both values and only use the flag.
 */
export function clockDiscrepancy(
  deviceTime: InstantInput,
  serverTime: InstantInput,
  toleranceS: number,
): ClockDiscrepancy {
  if (!Number.isFinite(toleranceS) || toleranceS < 0) {
    throw new RangeError(`Invalid clock tolerance: ${toleranceS}`);
  }
  const offsetSeconds = (toEpochMs(deviceTime) - toEpochMs(serverTime)) / MS_PER_SECOND;
  return { offsetSeconds, flagged: Math.abs(offsetSeconds) > toleranceS };
}

/**
 * BR-ATT-031 / FR-028 (KI-27): the clock offset (device minus server, seconds) to judge an offline
 * scan by, from several independent estimates (the station's own per-scan estimate, the offset its
 * last heartbeat reported, an offset proven by the station's registration time or by its earlier
 * scans). Each estimate can miss a wrong clock but none invents one, so the estimate with the
 * largest magnitude is used. Null when no estimate exists. Pure; never changes the capture time.
 */
export function largestClockOffset(
  estimates: readonly (number | null | undefined)[],
): number | null {
  let best: number | null = null;
  for (const e of estimates) {
    if (e === null || e === undefined || !Number.isFinite(e)) continue;
    if (best === null || Math.abs(e) > Math.abs(best)) best = e;
  }
  return best;
}

// ---------------------------------------------------------------------------------------------
// Durations (BR-ATT-012, BR-ATT-013)
// ---------------------------------------------------------------------------------------------

/**
 * Longest stay that can be genuine: one attendance day. Anything longer means the recorded times
 * are wrong (BR-ATT-013 'implausible'); stays above the center's max stay but within this bound
 * are real but flagged long_stay (BR-ATT-008).
 */
export const DEFAULT_IMPLAUSIBLE_STAY_S = 86_400;

/**
 * BR-ATT-012: departure instant minus arrival instant in whole seconds (truncated toward zero,
 * so sub-second precision never inflates a stay). May be zero or negative: callers use
 * `isValidStay` / BR-ATT-013 to flag such sessions instead of showing them.
 */
export function durationSeconds(arrival: InstantInput, departure: InstantInput): number {
  const diff = toEpochMs(departure) - toEpochMs(arrival);
  return Math.trunc(diff / MS_PER_SECOND);
}

/** BR-ATT-013: a stay is valid only when strictly positive and not implausibly long. */
export function isValidStay(
  seconds: number,
  implausibleStayS: number = DEFAULT_IMPLAUSIBLE_STAY_S,
): boolean {
  return Number.isFinite(seconds) && seconds > 0 && seconds <= implausibleStayS;
}

function assertNonNegativeSeconds(seconds: number, what: string): void {
  if (!Number.isFinite(seconds) || seconds < 0) {
    throw new RangeError(`${what} must be a non-negative finite number of seconds, got ${seconds}`);
  }
}

/**
 * BR-ATT-012: whole minutes rounded down (59 s shows 0 min; 1 h 07 min 49 s shows 67 min).
 * Negative durations are never shown (BR-ATT-013) and throw RangeError.
 */
export function displayMinutes(seconds: number): number {
  assertNonNegativeSeconds(seconds, 'Duration');
  return Math.floor(seconds / 60);
}

/** Split a duration into whole hours and remaining whole minutes for '1 h 07 min' display. */
export function splitHoursMinutes(seconds: number): { hours: number; minutes: number } {
  const total = displayMinutes(seconds);
  return { hours: Math.floor(total / 60), minutes: total % 60 };
}

/**
 * BR-ATT-012: totals add raw seconds first and round down once at the end, so rounding errors
 * do not accumulate (two stays of 59 min 59 s total 1 h 59 min, not 1 h 58 min).
 */
export function sumThenRound(seconds: readonly number[]): {
  totalSeconds: number;
  totalMinutes: number;
} {
  let totalSeconds = 0;
  for (const s of seconds) {
    assertNonNegativeSeconds(s, 'Each duration in a total');
    totalSeconds += s;
  }
  return { totalSeconds, totalMinutes: displayMinutes(totalSeconds) };
}

/**
 * BR-ATT-012: elapsed time 'so far' for an Open session, from the stored arrival to `now`.
 * Never negative (a future arrival, which validation forbids, shows 0).
 */
export function elapsedSoFar(
  arrival: InstantInput,
  now: InstantInput,
): { seconds: number; minutes: number } {
  const seconds = Math.max(0, durationSeconds(arrival, now));
  return { seconds, minutes: displayMinutes(seconds) };
}
