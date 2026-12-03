import type { FreshnessState } from '@bkl/contracts';

/**
 * Freshness of live data on staff screens (FR-038, NFR-021, DOC-007/DOC-009 W10):
 *   Live      age <= 10 s
 *   Delayed   10 s < age <= 30 s   ('Updating…')
 *   Stale     30 s < age <= 2 min  (banner: 'Not updated since hh:mm. The present list may be wrong.')
 *   Offline   age > 2 min, or the browser reports no network
 *             (banner: 'Offline - scans are being saved on the station')
 *
 * "Age" is the time since the data was last confirmed current. An open SSE connection confirms
 * currency continuously, but silence on it is only noticed when an expected heartbeat
 * (every 15 s, INTEGRATION_CONTRACTS §6) is missing, so while the stream is open the heartbeat
 * interval is granted before the age starts counting. During polling fallback (5 s) each
 * successful poll confirms currency.
 */

export const FRESHNESS_THRESHOLDS_S = {
  live: 10,
  delayed: 30,
  stale: 120,
} as const;

/** Server heartbeat cadence on the SSE stream (INTEGRATION_CONTRACTS §6). */
export const SSE_HEARTBEAT_S = 15;

export interface FreshnessInput {
  /** Current time (ms epoch). */
  now: number;
  /** When the data was last confirmed current (ms epoch), or null if never. */
  lastConfirmedAt: number | null;
  /** When live updates were started (ms epoch); ages count from here before the first success. */
  startedAt: number;
  /** True while an SSE connection is open. */
  streamOpen: boolean;
  /** navigator.onLine (false = definitely offline). */
  browserOnline: boolean;
}

/** Effective age in seconds used to classify freshness. */
export function freshnessAgeSeconds(input: FreshnessInput): number {
  const since = input.lastConfirmedAt ?? input.startedAt;
  const raw = Math.max(0, (input.now - since) / 1000);
  return input.streamOpen ? Math.max(0, raw - SSE_HEARTBEAT_S) : raw;
}

export function computeFreshness(input: FreshnessInput): FreshnessState {
  if (!input.browserOnline) return 'offline';
  const age = freshnessAgeSeconds(input);
  if (age <= FRESHNESS_THRESHOLDS_S.live) return 'live';
  if (age <= FRESHNESS_THRESHOLDS_S.delayed) return 'delayed';
  if (age <= FRESHNESS_THRESHOLDS_S.stale) return 'stale';
  return 'offline';
}

/** Reconnect delay for the SSE stream: 1 s, 2 s, 4 s … capped at 30 s, with ±20 % jitter. */
export function reconnectDelayMs(attempt: number, random: () => number = Math.random): number {
  const base = Math.min(1000 * 2 ** attempt, 30_000);
  const jitter = base * 0.2 * (random() * 2 - 1);
  return Math.max(250, Math.round(base + jitter));
}

/** Polling fallback cadence (API-010). */
export const POLL_INTERVAL_MS = 5_000;
