import type {
  ActivityItem,
  AttentionFix,
  AttentionItem,
  CorrectionReasonCode,
  MessageKey,
  Permission,
  PresentItem,
} from '@bkl/contracts';
import { businessDate, zonedDateTimeToInstant } from '@bkl/domain';

/**
 * Pure helpers of the Today screen (WP-D4): searching the present list (NFR-073 "is this student
 * here?"), what a one-click fix does (FR-040), new-activity detection for polite announcements
 * (UX-015) and local-time entry for a known departure (BR-ATT-015: never guessed).
 */

/** Correction reason codes -> the DOC-052 stf.reason.* labels. */
export const REASON_KEY: Record<CorrectionReasonCode, MessageKey> = {
  missed_scan: 'stf.reason.missed',
  forgot_sheet: 'stf.reason.forgot',
  scanner_down: 'stf.reason.scanner',
  wrong_sheet_used: 'stf.reason.wrongsheet',
  duplicate_scan: 'stf.reason.duplicate',
  staff_error: 'stf.reason.stafferror',
  paper_fallback: 'stf.reason.paper',
  other: 'stf.reason.other',
};

/** Fold case and Latin accents so "ayesha" finds "Ayésha"; Bangla text is compared as typed. */
export function foldForSearch(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLocaleLowerCase('en')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Present students matching every word of the query (name or short name). */
export function filterPresent(items: readonly PresentItem[], query: string): PresentItem[] {
  const words = foldForSearch(query).split(' ').filter(Boolean);
  if (words.length === 0) return [...items];
  return items.filter((p) => {
    const hay = foldForSearch(`${p.display_name} ${p.short_display_name}`);
    return words.every((w) => hay.includes(w));
  });
}

/**
 * What the fix button of an attention item does (FR-040, DOC-008 §9):
 *  - 'station'  open the station in Stations (station conditions, unsent, storage, scanner);
 *  - 'resolve'  open the visit resolution panel (long stay check-out, unresolved visit);
 *  - 'repeat'   use the ignored repeat as the departure (BR-ATT-023, corrections);
 *  - 'student'  find the student to link an unknown / rejected code (F6);
 *  - 'acknowledge' someone goes to help at the station (assistance);
 *  - 'approval' open the approval queue (a correction waiting for a decision, FR-050).
 */
export type FixAction = 'station' | 'resolve' | 'repeat' | 'student' | 'acknowledge' | 'approval';

export const FIX_ACTION: Record<AttentionFix, FixAction> = {
  check_station: 'station',
  scan_test_card: 'station',
  check_unsent: 'station',
  check_storage: 'station',
  check_scanner: 'station',
  help_student: 'acknowledge',
  review_scan: 'student',
  convert_repeat: 'repeat',
  check_out: 'resolve',
  resolve_visit: 'resolve',
  review_approval: 'approval',
};

/** Permissions a fix needs; the button is hidden when the user holds none of them. */
export const FIX_PERMISSIONS: Record<FixAction, readonly Permission[]> = {
  station: ['devices.read'],
  resolve: ['attendance.day_close'],
  repeat: ['corrections.propose', 'corrections.create'],
  student: ['students.read'],
  acknowledge: ['today.view'],
  approval: ['corrections.approve'],
};

/** True when the fix can be offered for this item (it has the subject it acts on). */
export function fixAvailable(item: AttentionItem): boolean {
  switch (FIX_ACTION[item.fix]) {
    case 'station':
      return item.device_id !== null;
    case 'resolve':
      return item.session_id !== null;
    case 'repeat':
      return item.session_id !== null && item.scan_id !== null;
    case 'student':
    case 'acknowledge':
    case 'approval':
      return true;
  }
}

/** Activity rows that are new compared with the previously shown list (by id). */
export function newActivity(
  previous: readonly ActivityItem[] | null,
  next: readonly ActivityItem[],
): ActivityItem[] {
  if (previous === null) return [];
  const seen = new Set(previous.map((a) => a.activity_id));
  return next.filter((a) => !seen.has(a.activity_id));
}

/** 'HH:MM' of an instant in the center's zone (for the departure time input). */
export function localHhMm(instant: Date | string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(instant));
  const hh = parts.find((p) => p.type === 'hour')?.value ?? '00';
  const mm = parts.find((p) => p.type === 'minute')?.value ?? '00';
  return `${hh}:${mm}`;
}

const HHMM = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** Instant (ISO) of 'HH:MM' on the attendance day in the center's zone; null when malformed. */
export function localTimeToInstant(date: string, hhmm: string, timeZone: string): string | null {
  if (!HHMM.test(hhmm)) return null;
  return zonedDateTimeToInstant(date, hhmm, timeZone).toISOString();
}

/** The attendance day of an instant at the center (Asia/Dhaka by default). */
export function dayOf(instant: Date | string, timeZone: string): string {
  return businessDate(new Date(instant), timeZone);
}

/**
 * An instant inside an attendance day (noon at the center), for formatting the day's date in the
 * center's zone. `${date}T12:00:00Z` would show the next day in zones east of UTC+12.
 */
export function dayInstant(date: string, timeZone: string): Date {
  return zonedDateTimeToInstant(date, '12:00', timeZone);
}
