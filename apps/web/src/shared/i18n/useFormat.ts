import { useMemo } from 'react';
import {
  DEFAULT_TIME_ZONE,
  formatDate,
  formatDateTime,
  formatDuration,
  formatElapsed,
  formatMonth,
  formatNumber,
  formatTime,
  localizeDigits,
  type InstantLike,
} from '../format/index.ts';
import { useLocale } from './I18nProvider.tsx';

/** Formatters bound to the active language and a center's time zone (default Asia/Dhaka). */
export function useFormat(timeZone: string = DEFAULT_TIME_ZONE) {
  const locale = useLocale();
  return useMemo(
    () => ({
      locale,
      timeZone,
      time: (v: InstantLike, seconds = false) => formatTime(v, { locale, timeZone, seconds }),
      date: (v: InstantLike) => formatDate(v, { locale, timeZone }),
      dateTime: (v: InstantLike) => formatDateTime(v, { locale, timeZone }),
      month: (v: string) => formatMonth(v, { locale }),
      duration: (seconds: number | null | undefined) => formatDuration(seconds, { locale }),
      elapsed: (since: InstantLike, now: InstantLike) => formatElapsed(since, now, { locale }),
      number: (n: number) => formatNumber(n, { locale }),
      digits: (s: string) => localizeDigits(s, locale),
    }),
    [locale, timeZone],
  );
}
