import type { BadgeTone, IconName } from '../../../shared/ui/index.ts';
import type { Device, MessageKey, ScannerStatus, StationConnection } from '@bkl/contracts';

/**
 * Honest station wording shared by the Today status strip and the Stations screens (FR-079..FR-082,
 * BR-ATT-020, DOC-016 §9 readiness ladder, W21): keyboard mode never says "Scanner connected" (the
 * server only reports `connected` / `disconnected` in Web Serial mode); every state is words + icon,
 * never colour alone (UX-018).
 */

export const CONNECTION_KEY: Record<StationConnection, MessageKey> = {
  online: 'dev.conn.online',
  not_connected: 'dev.conn.not_connected',
  never_seen: 'dev.conn.never_seen',
};

export const SCANNER_KEY: Record<ScannerStatus, MessageKey> = {
  unknown: 'dev.scanner.unknown',
  receiving: 'dev.scanner.receiving',
  verified: 'dev.scanner.verified',
  degraded: 'dev.scanner.degraded',
  not_ready: 'dev.scanner.not_ready',
  not_detected: 'dev.scanner.not_detected',
  connected: 'dev.scanner.connected',
  disconnected: 'dev.scanner.disconnected',
};

export const SCANNER_TONE: Record<ScannerStatus, BadgeTone> = {
  unknown: 'neutral',
  receiving: 'info',
  verified: 'arrival',
  degraded: 'attention',
  not_ready: 'attention',
  not_detected: 'danger',
  connected: 'info',
  disconnected: 'danger',
};

export const SCANNER_ICON: Record<ScannerStatus, IconName> = {
  unknown: 'info',
  receiving: 'dot',
  verified: 'check',
  degraded: 'warning',
  not_ready: 'warning',
  not_detected: 'alert-circle',
  connected: 'dot',
  disconnected: 'alert-circle',
};

/**
 * The scanner status as staff may see it (FR-080, Track 25 C6). `connected` / `disconnected` are
 * true device states only a Web Serial station can know; for a keyboard-wedge station they are
 * never shown, even if a report said so (defence in depth beside the server rule, devices/status.ts):
 * a keyboard station that receives input is "Scan input ready", one without evidence is "not known".
 */
export function honestScannerStatus(d: Device): ScannerStatus {
  const serial = (d.scanner_mode ?? d.mode) === 'web_serial';
  if (serial) return d.scanner_status;
  if (d.scanner_status === 'connected') return 'receiving';
  if (d.scanner_status === 'disconnected') return 'unknown';
  return d.scanner_status;
}

/** Ladder rung state (DOC-016 §9): done, not yet, or a problem. */
export type RungState = 'done' | 'not_yet' | 'problem';

export interface Rung {
  key: 'station' | 'input' | 'test';
  labelKey: MessageKey;
  state: RungState;
}

/**
 * Readiness ladder of an active station: connected -> scan input ready (or, in Web Serial mode,
 * scanner connected) -> test card scanned within the window (FR-081: `verified`).
 */
export function readinessLadder(d: Device): Rung[] {
  const serial = (d.scanner_mode ?? d.mode) === 'web_serial';
  const connected = d.connection === 'online';
  const s = honestScannerStatus(d);
  const inputOk = connected && (s === 'receiving' || s === 'verified' || s === 'connected');
  const inputProblem =
    connected &&
    (s === 'degraded' || s === 'not_ready' || s === 'not_detected' || s === 'disconnected');
  return [
    {
      key: 'station',
      labelKey: 'dev.ladder.station',
      state: connected ? 'done' : d.connection === 'not_connected' ? 'problem' : 'not_yet',
    },
    {
      key: 'input',
      labelKey: serial ? 'dev.ladder.input_serial' : 'dev.ladder.input',
      state: inputOk ? 'done' : inputProblem ? 'problem' : 'not_yet',
    },
    {
      key: 'test',
      labelKey: 'dev.ladder.test',
      state: connected && s === 'verified' ? 'done' : 'not_yet',
    },
  ];
}

/** One short status for lists: connection first, then the honest scanner status. */
export function stationStatusKey(d: Device): MessageKey {
  if (d.status === 'revoked') return 'dev.status.revoked';
  if (d.status === 'pending') return 'dev.status.pending';
  if (d.connection !== 'online') return CONNECTION_KEY[d.connection];
  return SCANNER_KEY[honestScannerStatus(d)];
}

export function stationStatusTone(d: Device): BadgeTone {
  if (d.status === 'revoked') return 'neutral';
  if (d.status === 'pending') return 'info';
  if (d.connection !== 'online') return 'danger';
  return SCANNER_TONE[honestScannerStatus(d)];
}

export function stationStatusIcon(d: Device): IconName {
  if (d.status === 'revoked') return 'lock';
  if (d.status === 'pending') return 'clock';
  if (d.connection !== 'online') return 'cloud-off';
  return SCANNER_ICON[honestScannerStatus(d)];
}

/** Bytes -> whole megabytes (storage estimate display). */
export function megabytes(bytes: number): number {
  return Math.round(bytes / (1024 * 1024));
}
