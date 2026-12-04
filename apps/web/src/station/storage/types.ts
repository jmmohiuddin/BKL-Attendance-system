import type {
  DeviceMode,
  DisplayFamily,
  RosterItem,
  ScanOutcome,
  StationEvent,
} from '@bkl/contracts';

/**
 * Station local storage model (DATA-023: the station keeps only its outbox events and the minimal
 * roster, no history; everything is cleared on de-enrolment).
 *
 * Every write that confirms a scan is done in one IndexedDB transaction opened with
 * `durability: 'strict'` (FR-096, NFR-026), and the caller only shows success after the
 * transaction's `complete` event (FR-005, BR-ATT-018).
 */

/** Device identity after enrolment (FR-078, IMP-007). The credential never leaves IndexedDB. */
export interface StationIdentity {
  readonly deviceId: string;
  readonly centerId: string;
  readonly label: string;
  readonly credential: string;
  readonly enrolledAt: string;
}

/** Staff-mode PIN, stored only as a PBKDF2 hash (Track 13 §15-16: staff mode is PIN-protected). */
export interface StaffPinRecord {
  readonly saltB64: string;
  readonly hashB64: string;
  readonly iterations: number;
  readonly failedAttempts: number;
  readonly lockedUntil: string | null;
}

/** Locally chosen scanner input settings (IMP-020, HW-017). */
export interface ScannerSettings {
  readonly mode: DeviceMode;
  /** Web Serial baud rate (virtual-COM mode). */
  readonly baudRate: number;
}

export const DEFAULT_SCANNER_SETTINGS: ScannerSettings = Object.freeze({
  mode: 'keyboard_wedge',
  baudRate: 9600,
});

export interface RosterMeta {
  readonly version: number;
  readonly centerId: string;
  readonly hashSaltId: string;
  readonly hashSaltB64: string;
  readonly fetchedAt: string;
  readonly fullFetchedAt: string;
}

/**
 * Outbox state:
 *  - `pending`  saved on the station, waiting to send (or being sent);
 *  - `sent`     acknowledged by the server; kept 7 days for resend (NFR-036);
 *  - `rejected` the server refused it for good (validation, station mismatch, event-ID conflict);
 *               kept for diagnostics until the retention period ends, never resent automatically.
 */
export type OutboxState = 'pending' | 'sent' | 'rejected';

export interface OutboxRecord {
  /** UUIDv7 created at capture; also the Idempotency-Key (FR-004). */
  readonly event_id: string;
  readonly station_id: string;
  readonly center_id: string;
  readonly occurred_at: string;
  readonly sequence: number;
  /** Raw scanned value as decoded (needed to resend; never logged or shown). */
  readonly value: string;
  readonly state: OutboxState;
  /** Outcome shown on the station before the server answered (FR-098), or `suppressed`. */
  readonly provisional_outcome: ScanOutcome | null;
  /** Authoritative outcome from the server once acknowledged. */
  readonly server_outcome: ScanOutcome | null;
  /** Local-only roster resolution (for rebuilding presence after a restart, FR-008). */
  readonly student_id: string | null;
  /** True when the first submit did not reach the server (sent later as `offline: true`). */
  readonly offline: boolean;
  readonly created_at: string;
  readonly sent_at: string | null;
  readonly attempts: number;
  /** Problem slug or `network` of the last failed attempt (no values). */
  readonly last_error: string | null;
  readonly readiness_check: boolean;
  /**
   * UX-024: staff helped the student scan (staff mode, assisted scanning); sent as
   * `assisted: true`. Absent on records saved before this field existed (= not assisted).
   */
  readonly assisted?: boolean;
  /**
   * FR-028 / BR-ATT-031: station-minus-server clock offset estimated at capture (whole seconds),
   * sent with every (re)send; null = unknown (no heartbeat since the station started). Absent on
   * records saved before this field existed (then not sent).
   */
  readonly clock_offset_s?: number | null;
}

/** One line of the diagnostics ring (OPS-020: last 20 outcomes, no names, no values). */
export interface DiagnosticOutcome {
  readonly at: string;
  readonly outcome: ScanOutcome | 'not_saved' | 'invalid_input';
  readonly family: DisplayFamily | 'not_saved';
  /** Where the scan was durably saved when the child saw the result. */
  readonly saved: 'server' | 'station' | 'none';
  readonly provisional: boolean;
  readonly readinessCheck: boolean;
}

export interface StationMeta {
  identity: StationIdentity | null;
  sequence: number;
  rosterMeta: RosterMeta | null;
  /** Last validated center settings from a heartbeat (raw object, re-validated on load). */
  settings: Record<string, unknown> | null;
  settingsReceivedAt: string | null;
  staffPin: StaffPinRecord | null;
  scanner: ScannerSettings;
  /** Last moment the station was known to be running (BR-ATT-019 downtime period). */
  lastAliveAt: string | null;
  /** Station events not yet acknowledged by a heartbeat. */
  pendingEvents: StationEvent[];
  diagnostics: DiagnosticOutcome[];
  verifiedAt: string | null;
  lastScanAt: string | null;
  clockOffsetS: number | null;
  lastHeartbeatOkAt: string | null;
}

export const META_KEYS = [
  'identity',
  'sequence',
  'rosterMeta',
  'settings',
  'settingsReceivedAt',
  'staffPin',
  'scanner',
  'lastAliveAt',
  'pendingEvents',
  'diagnostics',
  'verifiedAt',
  'lastScanAt',
  'clockOffsetS',
  'lastHeartbeatOkAt',
] as const satisfies readonly (keyof StationMeta)[];

export type MetaKey = (typeof META_KEYS)[number];

export function emptyMeta(): StationMeta {
  return {
    identity: null,
    sequence: 0,
    rosterMeta: null,
    settings: null,
    settingsReceivedAt: null,
    staffPin: null,
    scanner: DEFAULT_SCANNER_SETTINGS,
    lastAliveAt: null,
    pendingEvents: [],
    diagnostics: [],
    verifiedAt: null,
    lastScanAt: null,
    clockOffsetS: null,
    lastHeartbeatOkAt: null,
  };
}

/** Thrown when a durable write was aborted because its deadline passed (FR-006 5 s rule). */
export class WriteAbortedError extends Error {
  constructor() {
    super('Durable write aborted');
    this.name = 'WriteAbortedError';
  }
}

export interface QueueStats {
  readonly pending: number;
  readonly oldestPendingAt: string | null;
  readonly sentKept: number;
  readonly rejected: number;
}

/**
 * Storage port. The production implementation is IndexedDB (idb.ts); tests may use an in-memory
 * implementation (testing/memoryStore.ts). Every method rejects when storage fails.
 */
export interface StationStore {
  loadMeta(): Promise<StationMeta>;
  /** Write some meta keys in one strict transaction. */
  putMeta(patch: Partial<StationMeta>): Promise<void>;

  /**
   * FR-004/FR-005: add a captured event and advance the persisted sequence in ONE strict
   * transaction. Resolves only when the transaction is durably committed. If `signal` aborts
   * first, the transaction is aborted and the promise rejects with WriteAbortedError.
   */
  addEvent(record: OutboxRecord, signal?: AbortSignal): Promise<void>;
  /** Replace records (same keys) in one strict transaction; missing keys are ignored. */
  updateEvents(records: readonly OutboxRecord[]): Promise<void>;
  getEvent(eventId: string): Promise<OutboxRecord | undefined>;
  /** Oldest first by (occurred_at, sequence). */
  listPending(limit: number): Promise<OutboxRecord[]>;
  /** Every record (pending, sent, rejected) captured at or after `sinceIso`, oldest first. */
  listSince(sinceIso: string): Promise<OutboxRecord[]>;
  queueStats(): Promise<QueueStats>;
  maxSequence(): Promise<number>;
  /** Delete sent/rejected records older than the cut-off; never deletes pending ones. */
  purgeSentBefore(cutoffIso: string): Promise<number>;

  /** Replace (full) or upsert/delete (delta) roster items with the roster meta in one transaction. */
  applyRoster(
    meta: RosterMeta,
    items: readonly RosterItem[],
    mode: 'full' | 'delta',
    removed?: readonly string[],
  ): Promise<void>;
  getRosterItem(valueHash: string): Promise<RosterItem | undefined>;
  rosterSize(): Promise<number>;

  /** DATA-023: remove everything (de-enrolment). */
  clearAll(): Promise<void>;
  close(): void;
}
