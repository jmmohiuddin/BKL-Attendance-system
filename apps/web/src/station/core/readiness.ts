import type { DeviceMode, ScannerReadiness } from '@bkl/contracts';
import { businessDate } from '@bkl/domain';

/**
 * Honest scanner readiness (FR-080, BR-ATT-020, DOC-016 §9 readiness ladder, IMP-020).
 *
 * A keyboard-wedge scanner is invisible to a web page, so in keyboard mode the station can only say
 * "Scan input ready" and when it last received a scan; it never claims "connected". Only Web Serial
 * (virtual-COM) mode reports true connected / disconnected. A test-card scan verifies readiness for
 * the configured window (test_card_valid_min) within the same attendance day, until the station
 * restarts or the scanner reconnects (FR-081).
 */

export type ReadinessLevel =
  /** No evidence yet ("Checking scanner"). */
  | 'unknown'
  /** Keyboard mode: valid input seen ("Scan input: ready to receive. Last scan ..."). */
  | 'receiving'
  /** Test card scanned within the window. */
  | 'verified'
  /** Rising unknown or malformed input. */
  | 'degraded'
  /** Keyboard mode: the page lost keyboard focus, scans cannot be received (FR-009). */
  | 'input_not_ready'
  /** Web Serial mode only. */
  | 'connected'
  | 'disconnected';

export interface ReadinessInput {
  readonly mode: DeviceMode;
  readonly now: number;
  readonly timeZone: string;
  /** Keyboard mode: the page has keyboard focus. */
  readonly focused: boolean;
  /** Web Serial mode: the port is open (null in keyboard mode). */
  readonly serialConnected: boolean | null;
  /** Last time any scan frame was received (ms) in this run. */
  readonly lastScanAt: number | null;
  /** Last accepted test-card readiness check (ms). */
  readonly verifiedAt: number | null;
  /** Start of this station run and last scanner (re)connection: verification must be newer. */
  readonly runStartedAt: number;
  readonly lastConnectAt: number | null;
  /** FR-081: how long a test-card check counts (setting test_card_valid_min). */
  readonly verifiedWindowMs: number;
  /** Failures (unknown / invalid / not saved) among the most recent results. */
  readonly recentFailures: number;
  readonly recentResults: number;
}

export interface ReadinessView {
  readonly level: ReadinessLevel;
  /** Value for the heartbeat (SCANNER_READINESS). */
  readonly wire: ScannerReadiness;
  readonly verified: boolean;
  readonly lastScanAt: number | null;
  readonly verifiedAt: number | null;
}

/** "Rising unknown/malformed input": at least 3 failures among the last 5 results. */
export const DEGRADED_WINDOW = 5;
export const DEGRADED_FAILURES = 3;

export function readinessOf(input: ReadinessInput): ReadinessView {
  const today = businessDate(input.now, input.timeZone);
  const verified =
    input.verifiedAt !== null &&
    input.verifiedAt >= input.runStartedAt &&
    input.now - input.verifiedAt <= input.verifiedWindowMs &&
    (input.lastConnectAt === null || input.verifiedAt >= input.lastConnectAt) &&
    businessDate(input.verifiedAt, input.timeZone) === today;
  const degraded =
    input.recentResults >= DEGRADED_FAILURES && input.recentFailures >= DEGRADED_FAILURES;

  let level: ReadinessLevel;
  let wire: ScannerReadiness;
  if (input.mode === 'web_serial') {
    if (!input.serialConnected) {
      level = 'disconnected';
      wire = 'not_detected';
    } else if (degraded) {
      level = 'degraded';
      wire = 'degraded';
    } else {
      level = verified ? 'verified' : 'connected';
      wire = 'ready';
    }
  } else if (!input.focused) {
    level = 'input_not_ready';
    wire = 'not_ready';
  } else if (degraded) {
    level = 'degraded';
    wire = 'degraded';
  } else if (verified) {
    level = 'verified';
    wire = 'ready';
  } else if (input.lastScanAt !== null) {
    level = 'receiving';
    wire = 'ready';
  } else {
    level = 'unknown';
    wire = 'unknown';
  }
  return {
    level,
    wire,
    verified,
    lastScanAt: input.lastScanAt,
    verifiedAt: verified ? input.verifiedAt : null,
  };
}
