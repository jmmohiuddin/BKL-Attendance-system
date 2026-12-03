import type { Locale } from '@bkl/contracts';

/** Staff-facing time and size formatting on the station (center time zone, FR-108). */

export function formatTime(ms: number | string | null, locale: Locale, timeZone: string): string {
  if (ms === null) return '-';
  const value = typeof ms === 'string' ? Date.parse(ms) : ms;
  if (!Number.isFinite(value)) return '-';
  try {
    return new Intl.DateTimeFormat(locale === 'bn' ? 'bn-BD' : 'en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      day: 'numeric',
      month: 'short',
      timeZone,
    }).format(value);
  } catch {
    return new Date(value).toISOString();
  }
}

export function formatMegabytes(bytes: number | null): string {
  if (bytes === null) return '-';
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
