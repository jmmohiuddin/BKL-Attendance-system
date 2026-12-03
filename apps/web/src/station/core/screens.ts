import type { ScanOutcome } from '@bkl/contracts';
import type { StationConfig } from './config.ts';
import { TIMINGS } from './config.ts';

/**
 * Station states S0-S12 (UX-001, DOC-008 §6, DOC-009 §5, Track 13 §9) and the child-facing family
 * each one shows (FR-031, BR-ATT-035).
 */
export type ScreenId =
  | 'S0' // Starting / not ready            -> resting "Please wait"
  | 'S1' // Ready                           -> "Show your code here"
  | 'S2' // Processing (indicator after 1 s)
  | 'S3' // Arrival recorded                -> You're in
  | 'S4' // Departure recorded              -> Goodbye
  | 'S5' // Already done
  | 'S6' // Unknown code                    -> Ask your teacher
  | 'S7' // Invalid identifier              -> Ask your teacher (same look as S6)
  | 'S8' // Scanner unavailable / resting   -> "Please wait and tell your teacher"
  | 'S9' // Temporary problem               -> "Not saved - ask your teacher"
  | 'S10' // Assistance required            -> Ask your teacher (held)
  | 'S11' // Staff mode                     -> "Not for students"
  | 'S12'; // Idle dimmed                   -> Ready, dimmed

/** Visual family of a screen (DOC-010 §5): four child families plus resting / ready / staff. */
export type ScreenFamily =
  | 'ready'
  | 'processing'
  | 'youre_in'
  | 'goodbye'
  | 'already_done'
  | 'ask_teacher'
  | 'not_saved'
  | 'resting'
  | 'staff';

export const SCREEN_FAMILY: Readonly<Record<ScreenId, ScreenFamily>> = {
  S0: 'resting',
  S1: 'ready',
  S2: 'processing',
  S3: 'youre_in',
  S4: 'goodbye',
  S5: 'already_done',
  S6: 'ask_teacher',
  S7: 'ask_teacher',
  S8: 'resting',
  S9: 'not_saved',
  S10: 'ask_teacher',
  S11: 'staff',
  S12: 'ready',
};

export const RESULT_SCREENS: ReadonlySet<ScreenId> = new Set([
  'S3',
  'S4',
  'S5',
  'S6',
  'S7',
  'S9',
  'S10',
]);

/** Outcome -> state. Invalid identifiers (failed FR-003 validation) are S7, other rejections S6. */
export function screenForOutcome(outcome: ScanOutcome, valueValid: boolean): ScreenId {
  switch (outcome) {
    case 'arrival':
      return 'S3';
    case 'departure':
      return 'S4';
    case 'ignored_repeat':
    case 'suppressed':
      return 'S5';
    case 'unknown':
      return valueValid ? 'S6' : 'S7';
    case 'revoked':
    case 'inactive':
    case 'other_center':
    case 'checked_out_today':
    case 'error':
      return 'S6';
  }
}

/** How long a result stays before returning to Ready (UX-001 provisional timings). */
export function displayMsFor(screen: ScreenId, config: StationConfig): number | null {
  switch (screen) {
    case 'S3':
    case 'S4':
    case 'S5':
      return config.confirmationDisplayMs;
    case 'S6':
    case 'S7':
      return TIMINGS.askTeacherMs;
    case 'S9':
      return TIMINGS.notSavedMs;
    case 'S10':
      return TIMINGS.assistanceMs;
    default:
      return null;
  }
}

/** The short display name may appear only on arrival and departure (FR-032, SEC-003). */
export function mayShowName(screen: ScreenId): boolean {
  return screen === 'S3' || screen === 'S4';
}
