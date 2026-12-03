import {
  isMessageKey,
  type ApprovalStatus,
  type CorrectionReasonCode,
  type CorrectionType,
  type MessageKey,
  type SessionState,
  type SourceMark,
} from '@bkl/contracts';
import type { BadgeTone } from '../../../shared/ui/index.ts';

/**
 * Message keys and badge tones for report vocabulary. Visit states, marks, sources, outcomes and
 * correction reasons reuse the shared staff vocabulary (DOC-052 §6) so every screen says the same.
 */

export const STATE_KEY: Record<SessionState, MessageKey> = {
  open: 'stf.session.open',
  closed: 'stf.session.closed',
  incomplete: 'stf.session.incomplete',
  voided: 'stf.session.voided',
};

export const STATE_TONE: Record<SessionState, BadgeTone> = {
  open: 'arrival',
  closed: 'departure',
  incomplete: 'attention',
  voided: 'neutral',
};

export const SOURCE_KEY: Record<SourceMark, MessageKey> = {
  scanned: 'tdy.mark.scanned',
  manual: 'tdy.mark.manual',
  corrected: 'tdy.mark.corrected',
  synced_late: 'tdy.mark.synced_late',
};

/** Label of a session flag or review reason (reasons reuse the flag vocabulary). */
export function flagKey(flag: string): MessageKey | null {
  const key = `stf.flag.${flag}`;
  return isMessageKey(key) ? key : null;
}

/** Flags that ask for staff attention are shown in the attention tone; others are neutral. */
const ATTENTION_FLAGS: ReadonlySet<string> = new Set([
  'needs_review',
  'presence_uncertain',
  'invalid_times',
  'long_stay',
  'departure_not_recorded',
  'sync_conflict',
  'out_of_order',
  'clock_offset',
  'changed_after_reporting',
]);

export function flagTone(flag: string): BadgeTone {
  return ATTENTION_FLAGS.has(flag) ? 'attention' : 'info';
}

export const OUTCOME_KEY: Record<'unknown' | 'revoked' | 'inactive' | 'other_center', MessageKey> =
  {
    unknown: 'stf.outcome.unknown',
    revoked: 'stf.outcome.revoked',
    inactive: 'stf.outcome.inactive',
    other_center: 'stf.outcome.other_center',
  };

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

export const CORRECTION_TYPE_KEY: Record<CorrectionType, MessageKey> = {
  add_arrival: 'rpt.ctype.add_arrival',
  add_departure: 'rpt.ctype.add_departure',
  void: 'rpt.ctype.void',
  replace_time: 'rpt.ctype.replace_time',
  move_student: 'rpt.ctype.move_student',
  convert_repeat: 'rpt.ctype.convert_repeat',
  reopen: 'rpt.ctype.reopen',
};

export const APPROVAL_KEY: Record<ApprovalStatus, MessageKey> = {
  not_required: 'rpt.approval.not_required',
  pending: 'rpt.approval.pending',
  approved: 'rpt.approval.approved',
  rejected: 'rpt.approval.rejected',
};

export const APPROVAL_TONE: Record<ApprovalStatus, BadgeTone> = {
  not_required: 'neutral',
  pending: 'attention',
  approved: 'departure',
  rejected: 'danger',
};
