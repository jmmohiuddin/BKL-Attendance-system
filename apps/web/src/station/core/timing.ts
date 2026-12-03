/**
 * Station confirmation timing (NFR-002, TC-NFR-001; DOC-041 station timing logs).
 *
 * Every result shown to a child is recorded as a User Timing measure from the moment the scanner
 * frame was complete (controller capture timestamp) to the moment the result screen was set. The
 * measures stay in this browser only (no values, names or IDs; `detail` says only where the scan
 * was saved) and are read by the Playwright timing run and by a technician's devtools. The buffer
 * is kept small: it is cleared when it reaches MAX_KEPT entries.
 */

export const CONFIRM_MEASURE = 'bkl-station-confirm';
export const MAX_KEPT = 1000;

export type ConfirmSaved = 'server' | 'station' | 'none';

export function recordConfirmTiming(
  startMono: number,
  endMono: number,
  saved: ConfirmSaved,
  perf: Performance | undefined = globalThis.performance,
): void {
  try {
    if (!perf || typeof perf.measure !== 'function' || endMono < startMono) return;
    if (perf.getEntriesByName(CONFIRM_MEASURE, 'measure').length >= MAX_KEPT) {
      perf.clearMeasures(CONFIRM_MEASURE);
    }
    perf.measure(CONFIRM_MEASURE, { start: startMono, end: endMono, detail: { saved } });
  } catch {
    // Timing is diagnostic only; it never affects scanning.
  }
}

/** Nearest-rank percentile of `values` (p in 0..100); null for an empty list. */
export function percentile(values: readonly number[], p: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.min(sorted.length, Math.max(1, Math.ceil((p / 100) * sorted.length)));
  return sorted[rank - 1] ?? null;
}
