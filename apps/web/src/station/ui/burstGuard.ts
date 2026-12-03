import type { KeyboardEvent } from 'react';

/**
 * Scanner-burst guard for the few text inputs on the station (enrolment, PIN). A keyboard-wedge
 * scanner types a whole code in well under a second and ends with Enter; if a child scans while a
 * staff input has focus, the burst must not be submitted as a pairing code or PIN (HW-017,
 * FR-009). People type slower than one key every BURST_KEY_MS.
 */
export const BURST_KEY_MS = 35;
export const BURST_MIN_KEYS = 4;

export interface BurstGuard {
  /** Call from onKeyDown. Returns true when the event ended a scanner burst (already prevented). */
  onKeyDown(event: KeyboardEvent<HTMLInputElement>): boolean;
}

export function createBurstGuard(
  onBurst: () => void,
  now: () => number = () => performance.now(),
): BurstGuard {
  let fastKeys = 0;
  let last: number | null = null;
  return {
    onKeyDown(event) {
      const t = now();
      const fast = last !== null && t - last < BURST_KEY_MS;
      last = t;
      if (event.key === 'Enter') {
        const burst = fast && fastKeys + 1 >= BURST_MIN_KEYS;
        fastKeys = 0;
        if (burst) {
          event.preventDefault();
          onBurst();
          return true;
        }
        return false;
      }
      fastKeys = fast ? fastKeys + 1 : 0;
      return false;
    },
  };
}
