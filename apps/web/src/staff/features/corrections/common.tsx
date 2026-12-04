import { useEffect, useState, type ReactNode } from 'react';
import {
  CORRECTION_REASON_CODES,
  isMessageKey,
  type ApprovalStatus,
  type CorrectionReasonCode,
  type CorrectionType,
  type MessageKey,
  type SessionState,
} from '@bkl/contracts';
import { businessDate, zonedDateTimeToInstant, zonedParts } from '@bkl/domain';
import { ProblemError } from '../../../shared/api/index.ts';
import { useT, type TFunction } from '../../../shared/i18n/index.ts';
import { Badge, Banner, type BadgeTone } from '../../../shared/ui/index.ts';
import { problemText } from '../admin/common.tsx';
import './corrections.css';

/**
 * Shared pieces of the history and corrections screens (WP-D5): plain-language labels for states,
 * flags, sources, reasons and approval states (never colour alone, UX-018), center-local time
 * conversion for the time fields (Asia/Dhaka by default, IMP-015), the "connect to make
 * corrections" rule (FR-101: corrections need the server) and problem -> words mapping.
 */

// -------------------------------------------------------------------------------------------------
// Online state (corrections are never queued offline)
// -------------------------------------------------------------------------------------------------

export function useOnline(): boolean {
  const [online, setOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  return online;
}

/** Shown instead of correction actions while the browser is offline. */
export function OfflineCorrectionsNotice() {
  const t = useT();
  return (
    <Banner tone="attention" icon="cloud-off" title={t('cor.offline_title')}>
      {t('cor.offline_body')}
    </Banner>
  );
}

// -------------------------------------------------------------------------------------------------
// Labels
// -------------------------------------------------------------------------------------------------

/** Reason pick list of UX-014 (paper_fallback only for paper back-entry). */
export const REASON_KEYS: Readonly<Record<CorrectionReasonCode, MessageKey>> = {
  missed_scan: 'stf.reason.missed',
  forgot_sheet: 'stf.reason.forgot',
  scanner_down: 'stf.reason.scanner',
  wrong_sheet_used: 'stf.reason.wrongsheet',
  duplicate_scan: 'stf.reason.duplicate',
  staff_error: 'stf.reason.stafferror',
  paper_fallback: 'stf.reason.paper',
  other: 'stf.reason.other',
};

export function reasonOptions(t: TFunction, opts: { includePaper?: boolean } = {}) {
  return CORRECTION_REASON_CODES.filter((c) => opts.includePaper || c !== 'paper_fallback').map(
    (c) => ({ value: c, label: t(REASON_KEYS[c]) }),
  );
}

export function reasonLabel(t: TFunction, code: string): string {
  return code in REASON_KEYS ? t(REASON_KEYS[code as CorrectionReasonCode]) : code;
}

export const TYPE_KEYS: Readonly<Record<CorrectionType, MessageKey>> = {
  add_arrival: 'cor.type.add_arrival',
  add_departure: 'cor.type.add_departure',
  convert_repeat: 'cor.type.convert_repeat',
  void: 'cor.type.void',
  replace_time: 'cor.type.replace_time',
  move_student: 'cor.type.move_student',
  reopen: 'cor.type.reopen',
};

export function typeLabel(t: TFunction, type: string): string {
  return type in TYPE_KEYS ? t(TYPE_KEYS[type as CorrectionType]) : type;
}

const STATE_TONE: Readonly<Record<SessionState, BadgeTone>> = {
  open: 'arrival',
  closed: 'departure',
  incomplete: 'attention',
  voided: 'neutral',
};

export function StateBadge({ state }: { state: SessionState }) {
  const t = useT();
  return <Badge tone={STATE_TONE[state]}>{t(`stf.session.${state}`)}</Badge>;
}

const REVIEW_FLAGS: ReadonlySet<string> = new Set([
  'needs_review',
  'invalid_times',
  'long_stay',
  'departure_not_recorded',
  'sync_conflict',
  'out_of_order',
  'presence_uncertain',
]);

export function flagLabel(t: TFunction, flag: string): string {
  const key = `stf.flag.${flag}`;
  return isMessageKey(key) ? t(key) : flag;
}

/** Flags as chips (text + icon; attention tone for review reasons). */
export function FlagList({ flags }: { flags: readonly string[] }) {
  const t = useT();
  if (flags.length === 0) return null;
  return (
    <ul className="cor-chips" aria-label={t('hist.col.flags')}>
      {flags.map((f) => (
        <li key={f}>
          <Badge
            tone={
              REVIEW_FLAGS.has(f)
                ? 'attention'
                : f === 'changed_after_reporting'
                  ? 'info'
                  : 'neutral'
            }
          >
            {flagLabel(t, f)}
          </Badge>
        </li>
      ))}
    </ul>
  );
}

const APPROVAL_TONE: Readonly<Record<ApprovalStatus, BadgeTone>> = {
  not_required: 'neutral',
  pending: 'attention',
  approved: 'arrival',
  rejected: 'danger',
};

export function ApprovalBadge({ status }: { status: ApprovalStatus }) {
  const t = useT();
  return <Badge tone={APPROVAL_TONE[status]}>{t(`cor.approval.${status}`)}</Badge>;
}

/** FR-090 badge on anything that reached a locked month. */
export function ChangedAfterReportingBadge() {
  const t = useT();
  return (
    <Badge tone="info" icon="lock">
      {t('stf.flag.changed_after_reporting')}
    </Badge>
  );
}

export function sourceMarkLabel(t: TFunction, mark: string): string {
  const key = `hist.mark.${mark}`;
  return isMessageKey(key) ? t(key) : mark;
}

/** The source mark of a visit, with the "helped by staff" mark of an assisted visit (UX-024). */
export function visitSourceLabel(
  t: TFunction,
  s: { source_mark: string; assisted: boolean },
): string {
  const mark = sourceMarkLabel(t, s.source_mark);
  return s.assisted ? `${mark}, ${t('stf.flag.assisted')}` : mark;
}

export function sourceLabel(t: TFunction, source: string): string {
  const key = `stf.source.${source}`;
  return isMessageKey(key) ? t(key) : source;
}

const DEVICE_EVENTS = [
  'readiness_changed',
  'stale',
  'recovered',
  'enrolled',
  'revoked',
  'self_test',
  'duplicate_dropped',
  'station_event',
] as const;

/** Station event of the Activity log (station_status_log.event; heartbeats are not listed). */
export function deviceEventLabel(t: TFunction, event: string): string {
  const known = DEVICE_EVENTS.find((e) => e === event);
  return known ? t(`hist.device.${known}`) : t('hist.device.station_event');
}

export function outcomeLabel(t: TFunction, outcome: string): string {
  const key = `stf.outcome.${outcome}`;
  return isMessageKey(key) ? t(key) : outcome;
}

// -------------------------------------------------------------------------------------------------
// Center-local time fields
// -------------------------------------------------------------------------------------------------

const pad2 = (n: number) => String(n).padStart(2, '0');

/** 'HH:MM' of an instant in the center's zone (for prefilling time inputs). */
export function localTimeOf(instant: string | Date, timeZone: string): string {
  const p = zonedParts(instant, timeZone);
  return `${pad2(p.hour)}:${pad2(p.minute)}`;
}

/** Attendance day of an instant in the center's zone. */
export function localDateOf(instant: string | Date, timeZone: string): string {
  return businessDate(instant, timeZone);
}

/** ISO instant for a center-local date + 'HH:MM', or null when either part is missing/invalid. */
export function toInstant(date: string, time: string, timeZone: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
  try {
    return zonedDateTimeToInstant(date, time, timeZone).toISOString();
  } catch {
    return null;
  }
}

/**
 * An instant inside an attendance day for date-only formatting (midday UTC lies on the same calendar
 * day for every zone from UTC-11 to UTC+11, Asia/Dhaka included).
 */
export function middayOf(date: string): string {
  return `${date}T12:00:00Z`;
}

export function todayIn(timeZone: string, now: Date = new Date()): string {
  return businessDate(now, timeZone);
}

// -------------------------------------------------------------------------------------------------
// Problems -> words
// -------------------------------------------------------------------------------------------------

/**
 * Text for a failed correction-related request: a specific `cor.code.<code>` message when the
 * catalogue explains the server's machine code (e.g. departure_not_after_arrival, history_limit),
 * else the generic problem text.
 */
export function correctionProblemText(t: TFunction, error: unknown): string {
  if (error instanceof ProblemError) {
    const codes = [error.code, ...error.fieldErrors.map((f) => f.code ?? f.message)];
    for (const code of codes) {
      if (!code) continue;
      const key = `cor.code.${code}`;
      if (isMessageKey(key)) return t(key);
    }
  }
  return problemText(t, error);
}

/** Field errors keyed by field name ('body.departure_time' -> 'departure_time'). */
export function correctionFieldErrors(t: TFunction, error: unknown): Record<string, string> {
  if (!(error instanceof ProblemError)) return {};
  const out: Record<string, string> = {};
  for (const fe of error.fieldErrors) {
    const name = fe.path.replace(/^body\./, '').replace(/^rows\.\d+\./, '');
    if (name in out) continue;
    const key = `cor.code.${fe.code ?? fe.message}`;
    out[name] = isMessageKey(key) ? t(key) : fe.message;
  }
  return out;
}

export function isApprovalRequired(error: unknown): boolean {
  return error instanceof ProblemError && error.code === 'approval_required';
}

/** Small "label: value" list used by detail panels. */
export function Facts({ items }: { items: readonly (readonly [string, ReactNode])[] }) {
  return (
    <dl className="cor-facts">
      {items.map(([label, value]) => (
        <div key={label} className="cor-facts__row">
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
