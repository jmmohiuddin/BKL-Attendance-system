import { version as packageVersion } from '../../../package.json';
import type { ReadinessView } from './readiness.ts';
import type { DiagnosticOutcome, QueueStats, ScannerSettings } from '../storage/types.ts';
import type { StorageHealth } from '../storage/persistence.ts';

/**
 * 'Copy diagnostics' (OPS-020, NFR-096, TC-NFR-042, TC-OPS-017): version, browser, persistence,
 * queue depth and the last 20 outcomes - never names, scanned values, codes or the credential.
 * Support asks staff to paste this text into a ticket.
 */

export const STATION_APP_VERSION: string = packageVersion;

export interface DiagnosticsInput {
  readonly generatedAt: string;
  readonly deviceId: string | null;
  readonly centerId: string | null;
  readonly userAgent: string;
  readonly online: boolean;
  readonly scanner: ScannerSettings;
  readonly webSerialSupported: boolean;
  readonly readiness: ReadinessView;
  readonly storage: StorageHealth;
  readonly queue: QueueStats;
  readonly rosterVersion: number | null;
  readonly rosterSize: number | null;
  readonly rosterFetchedAt: string | null;
  readonly clockOffsetS: number | null;
  readonly lastHeartbeatOkAt: string | null;
  readonly configReceivedAt: string | null;
  readonly partialFrames: number;
  readonly outcomes: readonly DiagnosticOutcome[];
}

function iso(ms: number | null): string {
  return ms === null ? '-' : new Date(ms).toISOString();
}

function bytes(n: number | null): string {
  if (n === null) return '-';
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

/** Plain text, one fact per line, English labels (support language), no personal data. */
export function buildDiagnostics(d: DiagnosticsInput): string {
  const lines = [
    'BKL station diagnostics',
    `Generated: ${d.generatedAt}`,
    `App version: ${STATION_APP_VERSION}`,
    `Browser: ${d.userAgent}`,
    `Station ID: ${d.deviceId ?? 'not enrolled'}`,
    `Center ID: ${d.centerId ?? '-'}`,
    `Network: ${d.online ? 'online' : 'offline'}`,
    `Last heartbeat accepted: ${d.lastHeartbeatOkAt ?? '-'}`,
    `Clock offset (device - server): ${d.clockOffsetS === null ? '-' : `${d.clockOffsetS} s`}`,
    `Settings received: ${d.configReceivedAt ?? '- (defaults in use)'}`,
    `Scanner mode: ${d.scanner.mode}${d.scanner.mode === 'web_serial' ? ` (${d.scanner.baudRate} baud)` : ''}`,
    `Web Serial available: ${d.webSerialSupported ? 'yes' : 'no'}`,
    `Readiness: ${d.readiness.level} (${d.readiness.wire})`,
    `Last scan received: ${iso(d.readiness.lastScanAt)}`,
    `Verified by test card: ${iso(d.readiness.verifiedAt)}`,
    `Partial inputs discarded: ${d.partialFrames}`,
    `Persistent storage: ${d.storage.persisted === null ? 'not supported' : d.storage.persisted ? 'granted' : 'NOT granted'}`,
    `Private window suspected: ${d.storage.suspectedPrivateMode ? 'yes' : 'no'}`,
    `Storage used: ${bytes(d.storage.usage)} of ${bytes(d.storage.quota)}`,
    `Queue - waiting to send: ${d.queue.pending}`,
    `Queue - oldest waiting: ${d.queue.oldestPendingAt ?? '-'}`,
    `Queue - sent, kept for resend: ${d.queue.sentKept}`,
    `Queue - refused by server: ${d.queue.rejected}`,
    `Roster version: ${d.rosterVersion ?? '-'} (${d.rosterSize ?? 0} codes, fetched ${d.rosterFetchedAt ?? '-'})`,
    `Last ${d.outcomes.length} outcomes (newest first):`,
    ...d.outcomes.map(
      (o) =>
        `  ${o.at}  ${o.outcome}  ${o.family}  saved:${o.saved}${o.provisional ? '  provisional' : ''}${o.readinessCheck ? '  test-card' : ''}`,
    ),
  ];
  return lines.join('\n');
}
