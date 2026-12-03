import { translate, type Locale } from '@bkl/contracts';
import { businessDate, splitHoursMinutes } from '@bkl/domain';

/**
 * Display formatting for staff screens (FR-108, UX-017, DOC-052 §8, IMP-015).
 *
 *  - Times: 12-hour clock with AM/PM in the center's zone (default Asia/Dhaka, UTC+6, no DST):
 *    '4:35 PM'.  Date: '1 Dec 2026'.  Both: '4:35 PM, 1 Dec 2026'.
 *  - Bangla UI shows Bangla digits (০-৯); English UI shows Latin digits (OQ-022, BKL to confirm).
 *    Exports are produced by the server with Latin digits and ISO 8601 (not formatted here).
 *  - Durations: whole minutes rounded DOWN (BR-ATT-012): '1 h 07 min', '45 min', '0 min'.
 *    A missing value is shown as '- no data', which is distinct from zero (DOC-010 §11).
 *
 * All functions are pure; the zone is always passed explicitly so output never depends on the
 * machine's zone.
 */

export const DEFAULT_TIME_ZONE = 'Asia/Dhaka';

export type InstantLike = Date | string | number;

/** BCP 47 tag used with Intl for each UI locale. */
export function intlLocale(locale: Locale): string {
  return locale === 'bn' ? 'bn-BD' : 'en-GB';
}

const BANGLA_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'] as const;

/** Replace Latin digits 0-9 by Bangla digits (for strings assembled outside Intl). */
export function toBanglaDigits(value: string): string {
  return value.replace(/[0-9]/g, (d) => BANGLA_DIGITS[Number(d)] ?? d);
}

/** Replace Bangla digits by Latin digits (e.g. to parse user input typed with a Bangla keyboard). */
export function toLatinDigits(value: string): string {
  return value.replace(/[০-৯]/g, (d) =>
    String(BANGLA_DIGITS.indexOf(d as (typeof BANGLA_DIGITS)[number])),
  );
}

/** Digits in the script of the UI language. */
export function localizeDigits(value: string, locale: Locale): string {
  return locale === 'bn' ? toBanglaDigits(value) : value;
}

function toDate(value: InstantLike): Date {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) throw new RangeError(`Invalid instant: ${String(value)}`);
  return d;
}

const formatterCache = new Map<string, Intl.DateTimeFormat>();
function dtf(
  locale: Locale,
  timeZone: string,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  const key = `${locale}|${timeZone}|${JSON.stringify(options)}`;
  let f = formatterCache.get(key);
  if (!f) {
    // Latin parts are always computed with 'en-US' (stable AM/PM spelling) and then localised.
    f = new Intl.DateTimeFormat('en-US', { ...options, timeZone, numberingSystem: 'latn' });
    formatterCache.set(key, f);
  }
  return f;
}

function part(parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes): string {
  return parts.find((p) => p.type === type)?.value ?? '';
}

export interface FormatOptions {
  locale: Locale;
  timeZone?: string;
}

/** '4:35 PM' (or '4:35:09 PM' with seconds) in the center's zone. */
export function formatTime(
  value: InstantLike,
  { locale, timeZone = DEFAULT_TIME_ZONE, seconds = false }: FormatOptions & { seconds?: boolean },
): string {
  const parts = dtf(locale, timeZone, {
    hour: 'numeric',
    minute: '2-digit',
    ...(seconds ? { second: '2-digit' } : {}),
    hour12: true,
  }).formatToParts(toDate(value));
  const hm = `${part(parts, 'hour')}:${part(parts, 'minute')}${seconds ? `:${part(parts, 'second')}` : ''}`;
  // AM/PM wording in Bangla is to be written by the native reviewer (DOC-052 §8); until then the
  // Latin abbreviations are kept in both languages, as Intl's bn-BD locale also does.
  const period = part(parts, 'dayPeriod').toUpperCase();
  return `${localizeDigits(hm, locale)} ${period}`;
}

// Bangla month names follow Unicode CLDR (bn); Bangla month wording still needs the native
// reviewer's confirmation (DOC-052 §8).
const BN_MONTHS_SHORT = [
  'জানু',
  'ফেব',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্ট',
  'অক্টো',
  'নভেম্বর',
  'ডিসে',
] as const;
const EN_MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;
const BN_MONTHS_LONG = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
] as const;
const EN_MONTHS_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

function monthName(month1: number, locale: Locale, style: 'short' | 'long'): string {
  const list =
    locale === 'bn'
      ? style === 'short'
        ? BN_MONTHS_SHORT
        : BN_MONTHS_LONG
      : style === 'short'
        ? EN_MONTHS_SHORT
        : EN_MONTHS_LONG;
  const name = list[month1 - 1];
  if (name === undefined) throw new RangeError(`Invalid month: ${month1}`);
  return name;
}

const DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH_ONLY_RE = /^(\d{4})-(\d{2})$/;

/** Calendar parts of an instant in a zone, or of a 'YYYY-MM-DD' business date as-is. */
function calendarParts(value: InstantLike, timeZone: string): { y: number; m: number; d: number } {
  if (typeof value === 'string') {
    const m = DATE_ONLY_RE.exec(value);
    if (m) return { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) };
  }
  const parts = dtf('en', timeZone, {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(toDate(value));
  return {
    y: Number(part(parts, 'year')),
    m: Number(part(parts, 'month')),
    d: Number(part(parts, 'day')),
  };
}

/**
 * '1 Dec 2026' (Bangla: '১ ডিসে ২০২৬'). A 'YYYY-MM-DD' string is treated as a business date and is
 * never shifted by a zone; anything else is an instant shown in the center's zone.
 */
export function formatDate(
  value: InstantLike,
  {
    locale,
    timeZone = DEFAULT_TIME_ZONE,
    month = 'short',
  }: FormatOptions & { month?: 'short' | 'long' },
): string {
  const { y, m, d } = calendarParts(value, timeZone);
  return `${localizeDigits(String(d), locale)} ${monthName(m, locale, month)} ${localizeDigits(String(y), locale)}`;
}

/** '4:35 PM, 1 Dec 2026' (FR-108). */
export function formatDateTime(value: InstantLike, opts: FormatOptions): string {
  return translate(opts.locale, 'fmt.datetime', {
    time: formatTime(value, opts),
    date: formatDate(value, opts),
  });
}

/** 'December 2026' for a 'YYYY-MM' reporting month. */
export function formatMonth(value: string, { locale }: { locale: Locale }): string {
  const m = MONTH_ONLY_RE.exec(value);
  if (!m) throw new RangeError(`Invalid month: ${value}`);
  return `${monthName(Number(m[2]), locale, 'long')} ${localizeDigits(String(Number(m[1])), locale)}`;
}

/**
 * Duration in whole minutes rounded down (BR-ATT-012): '1 h 07 min' or '45 min'.
 * `null`/`undefined` returns the '- no data' text, distinct from zero ('0 min').
 */
export function formatDuration(
  seconds: number | null | undefined,
  { locale }: { locale: Locale },
): string {
  if (seconds === null || seconds === undefined || Number.isNaN(seconds)) {
    return translate(locale, 'common.no_data');
  }
  const { hours, minutes } = splitHoursMinutes(Math.max(0, seconds));
  if (hours === 0) {
    return translate(locale, 'fmt.duration_m', { m: localizeDigits(String(minutes), locale) });
  }
  return translate(locale, 'fmt.duration_hm', {
    h: localizeDigits(String(hours), locale),
    mm: localizeDigits(String(minutes).padStart(2, '0'), locale),
  });
}

/** Elapsed 'so far' duration of an open visit (never negative). */
export function formatElapsed(
  since: InstantLike,
  now: InstantLike,
  { locale }: { locale: Locale },
): string {
  const seconds = Math.max(0, Math.floor((toDate(now).getTime() - toDate(since).getTime()) / 1000));
  return formatDuration(seconds, { locale });
}

const numberCache = new Map<string, Intl.NumberFormat>();
/** Grouped number in the UI's digits: 1,234 / ১,২৩৪. */
export function formatNumber(value: number, { locale }: { locale: Locale }): string {
  let f = numberCache.get(locale);
  if (!f) {
    f = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2, numberingSystem: 'latn' });
    numberCache.set(locale, f);
  }
  return localizeDigits(f.format(value), locale);
}

/** Today's business date ('YYYY-MM-DD') in the center's zone (BR-ATT-030). */
export function todayBusinessDate(
  now: InstantLike = new Date(),
  timeZone = DEFAULT_TIME_ZONE,
): string {
  return businessDate(toDate(now), timeZone);
}
