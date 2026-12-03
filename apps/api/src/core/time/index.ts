/**
 * Time helpers (IMP-015, BR-ATT-012/029/030). Instants are stored as UTC timestamptz; display and
 * business dates use the center time zone (default Asia/Dhaka) via Intl, never the server TZ.
 */

export const DEFAULT_TIME_ZONE = 'Asia/Dhaka';

const dtfCache = new Map<string, Intl.DateTimeFormat>();

function partsFormatter(timeZone: string): Intl.DateTimeFormat {
  let f = dtfCache.get(timeZone);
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
    dtfCache.set(timeZone, f);
  }
  return f;
}

export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone }).format(0);
    return true;
  } catch {
    return false;
  }
}

interface LocalParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

export function localParts(instant: Date, timeZone: string = DEFAULT_TIME_ZONE): LocalParts {
  const parts = partsFormatter(timeZone).formatToParts(instant);
  const get = (type: Intl.DateTimeFormatPartTypes): number => {
    const p = parts.find((x) => x.type === type);
    if (!p) throw new Error(`Missing ${type} in formatted date`);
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

const pad = (n: number, w = 2): string => String(n).padStart(w, '0');

/** Offset of `timeZone` from UTC at `instant`, in minutes (Asia/Dhaka = +360). */
export function timeZoneOffsetMinutes(instant: Date, timeZone: string = DEFAULT_TIME_ZONE): number {
  const p = localParts(instant, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  const truncated = Math.floor(instant.getTime() / 1000) * 1000;
  return Math.round((asUtc - truncated) / 60_000);
}

/** Business date (YYYY-MM-DD) of an instant in the center time zone. */
export function localDate(instant: Date, timeZone: string = DEFAULT_TIME_ZONE): string {
  const p = localParts(instant, timeZone);
  return `${pad(p.year, 4)}-${pad(p.month)}-${pad(p.day)}`;
}

/** Reporting month (YYYY-MM) of an instant in the center time zone. */
export function localMonth(instant: Date, timeZone: string = DEFAULT_TIME_ZONE): string {
  return localDate(instant, timeZone).slice(0, 7);
}

/** Local wall-clock time HH:MM. */
export function localTime(instant: Date, timeZone: string = DEFAULT_TIME_ZONE): string {
  const p = localParts(instant, timeZone);
  return `${pad(p.hour)}:${pad(p.minute)}`;
}

/** ISO-8601 with the center offset, e.g. 2026-12-01T16:05:10+06:00 (DOC-015 §2). */
export function toIsoWithOffset(instant: Date, timeZone: string = DEFAULT_TIME_ZONE): string {
  const p = localParts(instant, timeZone);
  const off = timeZoneOffsetMinutes(instant, timeZone);
  const sign = off >= 0 ? '+' : '-';
  const abs = Math.abs(off);
  return (
    `${pad(p.year, 4)}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}:${pad(p.second)}` +
    `${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`
  );
}

/**
 * Instant of a local wall-clock time on a local date in `timeZone` (e.g. day close 00:00 on
 * 2026-12-02 Asia/Dhaka = 2026-12-01T18:00:00Z). For DST gaps the later valid instant is returned.
 */
export function zonedLocalToInstant(
  date: string,
  time: string,
  timeZone: string = DEFAULT_TIME_ZONE,
): Date {
  const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const tm = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(time);
  if (!dm || !tm) throw new Error(`Invalid local date/time ${date} ${time}`);
  const guess = Date.UTC(
    Number(dm[1]),
    Number(dm[2]) - 1,
    Number(dm[3]),
    Number(tm[1]),
    Number(tm[2]),
    Number(tm[3] ?? '0'),
  );
  // Two passes converge for every real-world zone (offset changes at most once near the instant).
  let instant = guess - timeZoneOffsetMinutes(new Date(guess), timeZone) * 60_000;
  instant = guess - timeZoneOffsetMinutes(new Date(instant), timeZone) * 60_000;
  return new Date(instant);
}

/** Add whole days to a YYYY-MM-DD date (calendar arithmetic, no time zone involved). */
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return `${pad(t.getUTCFullYear(), 4)}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** Previous reporting month of YYYY-MM. */
export function previousMonth(month: string): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return m === 1 ? `${y - 1}-12` : `${y}-${pad(m - 1)}`;
}

/** Display formatting for staff screens (bn-BD uses Bangla digits). */
export function formatLocalDateTime(
  instant: Date,
  timeZone: string = DEFAULT_TIME_ZONE,
  locale: 'bn' | 'en' = 'en',
): string {
  return new Intl.DateTimeFormat(locale === 'bn' ? 'bn-BD' : 'en-GB', {
    timeZone,
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(instant);
}

/** Whole seconds between two instants (never negative). */
export function secondsBetween(from: Date, to: Date): number {
  return Math.max(0, Math.floor((to.getTime() - from.getTime()) / 1000));
}
