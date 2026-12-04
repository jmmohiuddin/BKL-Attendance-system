import {
  OUTCOME_FAMILY,
  SCAN_CLOCK_OFFSET_LIMIT_S,
  STATION_EVENTS_MAX,
  stationVersionStatus,
  type DeviceMode,
  type HeartbeatBody,
  type ScanEnvelope,
  type ScanOutcome,
  type ScanResult,
  type StationEnrolmentRedeemResponse,
  type StationEvent,
  type StationEventType,
  type StudentSymbol,
} from '@bkl/contracts';
import {
  assistanceDecide,
  debounceDecide,
  INITIAL_ASSISTANCE_STATE,
  INITIAL_DEBOUNCE_STATE,
  type AssistanceState,
  type DebounceState,
  type ScanValueResult,
  type ScanValueValidator,
} from '@bkl/domain';
import {
  mayOpenStation,
  mayRemoveStation,
  StaffAuthClient,
  type StaffMfaOutcome,
  type StaffSignInOutcome,
} from '../api/staffAuth.ts';
import { StationApi } from '../api/stationApi.ts';
import { KeyboardWedgeCapture, type FrameSink } from '../capture/keyboardWedge.ts';
import { WebSerialCapture, type SerialLike } from '../capture/webSerial.ts';
import { createRosterHasher, type RosterHasher } from '../roster/rosterHash.ts';
import {
  readStorageHealth,
  requestPersistence,
  usagePercent,
  type StorageHealth,
} from '../storage/persistence.ts';
import {
  emptyMeta,
  type DiagnosticOutcome,
  type OutboxRecord,
  type QueueStats,
  type RosterMeta,
  type ScannerSettings,
  type StationIdentity,
  type StationMeta,
  type StationStore,
} from '../storage/types.ts';
import {
  ASSISTANCE,
  DIAGNOSTIC_OUTCOMES_KEPT,
  frameConfigOf,
  QUEUE,
  scanValidatorOf,
  stationConfigFromSettings,
  TIMINGS,
  type StationConfig,
} from './config.ts';
import { buildDiagnostics, STATION_APP_VERSION } from './diagnostics.ts';
import { saveScan, type SaveDecision } from './pipeline.ts';
import { interpretProvisionally, LocalPresence } from './presence.ts';
import { readinessOf, DEGRADED_WINDOW, type ReadinessView } from './readiness.ts';
import {
  displayMsFor,
  mayShowName,
  RESULT_SCREENS,
  screenForOutcome,
  type ScreenId,
} from './screens.ts';
import type { SoundFamily, SoundPlayer } from './sound.ts';
import { hashPin, isValidPinFormat } from './staffPin.ts';
import { SyncEngine } from './sync.ts';
import { recordConfirmTiming } from './timing.ts';
import { uuidv7 as defaultUuid, type UuidV7Generator } from './uuid.ts';

/**
 * Station controller: the kiosk's single source of truth (WP-D1, WP-D2, WP-D3).
 *
 * capture (keyboard wedge / Web Serial) -> debounce -> serialised processing (FR-007) -> envelope
 * (UUIDv7 + persisted sequence, FR-004) -> durable save race (pipeline.ts, FR-005/006) -> child
 * result S3-S10 -> back to Ready; plus heartbeat, roster cache, outbox sync, readiness, focus guard,
 * staff mode and diagnostics. React subscribes through `subscribe` / `getSnapshot`.
 */

export type StationPhase = 'booting' | 'storage_failed' | 'enrol' | 'running';

export interface ScreenState {
  readonly id: ScreenId;
  readonly shortName: string | null;
  /** Result decided by the station while offline (FR-098); staff-visible marker only. */
  readonly provisional: boolean;
  /** Increments on every new screen so assistive technology announces each result once. */
  readonly seq: number;
  /**
   * FR-034: the student's personal symbol on arrival / departure when the center's confirmation
   * mode is 'symbol' and the student has one (from the server answer, or the cached roster when
   * the station decided offline). Null otherwise.
   */
  readonly symbol?: StudentSymbol | null;
}

export interface StaffScanTest {
  readonly at: number;
  readonly length: number;
  readonly durationMs: number;
  readonly valid: boolean;
  readonly reason: string | null;
  readonly masked: string;
}

export interface StationSnapshot {
  readonly phase: StationPhase;
  readonly screen: ScreenState;
  readonly processingVisible: boolean;
  readonly staffMode: boolean;
  readonly identity: {
    readonly deviceId: string;
    readonly centerId: string;
    readonly label: string;
  } | null;
  readonly config: StationConfig;
  readonly configReceivedAt: string | null;
  readonly scanner: ScannerSettings;
  readonly serialSupported: boolean;
  readonly readiness: ReadinessView;
  readonly queue: QueueStats;
  readonly storage: StorageHealth;
  readonly storageOk: boolean;
  readonly storageWarning: 'none' | 'not_persisted' | 'private_mode' | 'nearly_full' | 'failed';
  readonly online: boolean;
  readonly lastHeartbeatOkAt: string | null;
  /** UX-011: no heartbeat accepted for 60 s (or ever, after start). */
  readonly notConnected: boolean;
  readonly clockOffsetS: number | null;
  readonly needsEnrolment: boolean;
  readonly unsentAlert: boolean;
  readonly roster: {
    readonly version: number;
    readonly size: number;
    readonly fetchedAt: string;
  } | null;
  readonly partialFrames: number;
  readonly outcomes: readonly DiagnosticOutcome[];
  readonly lastStaffTest: StaffScanTest | null;
  /**
   * FR-012: the staff member signed in for staff mode (held in memory only; null outside staff
   * mode). `canRemove` = may remove (de-enrol) this station.
   */
  readonly staffUser: { readonly displayName: string; readonly canRemove: boolean } | null;
  /**
   * UX-024: staff mode is helping a student scan. The child screen is shown and every scan is a
   * normal scan sent with `assisted: true`; staff mode (and its sign-in) stays open.
   */
  readonly assisting: boolean;
  readonly presentCount: number;
  /**
   * NFR-094: this build against the server's minimum supported version. `outdated` = the station
   * may not submit (from the heartbeat settings, or a 426 refusal); scans stay queued until the
   * station has updated.
   */
  readonly version: {
    readonly current: string;
    readonly minSupported: string;
    readonly outdated: boolean;
  };
}

export interface ControllerDeps {
  readonly openStore: () => Promise<StationStore>;
  readonly fetchImpl?: typeof fetch;
  readonly sound: SoundPlayer;
  readonly win: Window;
  readonly serial: SerialLike | null;
  /** Wall clock (epoch ms) for occurred_at and device_time. */
  readonly now?: () => number;
  /** Monotonic clock (ms) for intervals. */
  readonly mono?: () => number;
  readonly uuid?: UuidV7Generator;
  readonly storageManager?: Parameters<typeof requestPersistence>[0];
  readonly isOnline?: () => boolean;
  readonly userAgent?: string;
  readonly random?: () => number;
  /** Staff sign-in client for staff mode (FR-012); default: same-origin /api/v1/auth. */
  readonly staffAuth?: StaffAuthClient;
}

interface CapturedFrame {
  readonly raw: string;
  readonly capturedAt: number;
  readonly capturedMono: number;
  readonly validation: ScanValueResult;
  readonly valueKey: string;
  /** UX-024: captured while staff were helping the student (staff mode, assisted scanning). */
  readonly assisted: boolean;
  /** FR-028: estimated station-minus-server clock offset at capture (s); null when unknown. */
  readonly clockOffsetS: number | null;
}

export type EnrolResult =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly reason:
        'invalid_code' | 'pin_format' | 'network' | 'rate_limited' | 'server' | 'storage';
    };

/** Result of a staff sign-in step at the station (FR-012). */
export type StaffSignInResult =
  | { readonly kind: 'ok' }
  /** Password accepted: enter the 6-digit code next (staffVerifyMfa). */
  | { readonly kind: 'mfa' }
  | { readonly kind: 'invalid' }
  | { readonly kind: 'locked'; readonly retryAfterS: number | null }
  /** Signed in, but this account may not open this station (permission or center scope). */
  | { readonly kind: 'not_allowed' }
  /** The account must first set up its second factor in the staff app. */
  | { readonly kind: 'mfa_setup_needed' }
  /** The account must first change its password in the staff app. */
  | { readonly kind: 'password_change_needed' }
  | { readonly kind: 'network' }
  | { readonly kind: 'server' };

interface StaffSession {
  readonly csrf: string;
  readonly displayName: string;
  readonly canRemove: boolean;
}

const EMPTY_QUEUE: QueueStats = { pending: 0, oldestPendingAt: null, sentKept: 0, rejected: 0 };
const EMPTY_STORAGE: StorageHealth = {
  persisted: null,
  usage: null,
  quota: null,
  suspectedPrivateMode: false,
};

/** Events that must reach staff quickly: send a heartbeat at once (FR-011, NFR-071). */
const URGENT_EVENTS: ReadonlySet<StationEventType> = new Set([
  'assistance_required',
  'not_saved',
  'storage_failed',
  'scanner_disconnected',
  'sync_conflict',
]);

function maskValue(raw: string): string {
  return raw.length <= 3
    ? '•'.repeat(raw.length)
    : `${'•'.repeat(Math.min(6, raw.length - 3))}${raw.slice(-3)}`;
}

export class StationController {
  private readonly listeners = new Set<() => void>();
  private snapshot: StationSnapshot;
  private readonly now: () => number;
  private readonly mono: () => number;
  private readonly uuid: UuidV7Generator;
  private readonly isOnline: () => boolean;
  private readonly random: () => number;
  private readonly api: StationApi;
  private readonly staffAuth: StaffAuthClient;
  /** NFR-002: confirmation timings are recorded only on the real monotonic clock. */
  private readonly realClock: boolean;

  private store: StationStore | null = null;
  private meta: StationMeta = emptyMeta();
  private config: StationConfig = stationConfigFromSettings({});
  private validator: ScanValueValidator = scanValidatorOf(this.config);
  private hasher: RosterHasher | null = null;
  private presence: LocalPresence;
  private sync: SyncEngine | null = null;
  private keyboard: KeyboardWedgeCapture | null = null;
  private serialCapture: WebSerialCapture | null = null;

  private phase: StationPhase = 'booting';
  private screen: ScreenState = { id: 'S0', shortName: null, provisional: false, seq: 0 };
  private processingVisible = false;
  private staffMode = false;
  /** FR-012: in-memory staff session of staff mode (never stored). */
  private staffSession: StaffSession | null = null;
  /** CSRF token of a signed-in session still waiting for its 6-digit code. */
  private pendingMfaCsrf: string | null = null;
  /**
   * FR-012: increments whenever a sign-in starts or the sign-in dialog closes. An answer that
   * arrives for an older attempt (the dialog was cancelled or closed itself while the request was
   * on its way) never opens staff mode; the session it created is signed out at once.
   */
  private staffAuthAttempt = 0;
  /** FR-012: the start-up check for a staff session left in this browser has reached the server. */
  private lingeringChecked = false;
  private lingeringCheckRunning = false;
  /** UX-024: staff are helping students scan (child screen shown, scans flagged assisted). */
  private assisting = false;
  private storageOk = true;
  private storageHealth: StorageHealth = EMPTY_STORAGE;
  private queue: QueueStats = EMPTY_QUEUE;
  private rosterSize = 0;
  private needsEnrolment = false;
  private offlineUntil = 0;
  private serialConnected: boolean | null = null;
  private focused = true;
  private runStartedAt: number;
  private lastConnectAt: number | null = null;
  private lastScanAt: number | null = null;
  private verifiedAt: number | null = null;
  private partialFrames = 0;
  private partialsUnreported = 0;
  private focusLossUnreported = false;
  private lastStaffTest: StaffScanTest | null = null;
  private recentFailures: boolean[] = [];
  /** NFR-094: the server refused this build (426) since the last heartbeat said otherwise. */
  private refusedAsOutdated = false;

  private debounceState: DebounceState = INITIAL_DEBOUNCE_STATE;
  private assistanceState: AssistanceState = INITIAL_ASSISTANCE_STATE;
  private readonly frames: CapturedFrame[] = [];
  private busy = false;
  private resultShownMono: number | null = null;
  private readonly inFlight = new Set<string>();
  private sequence = 0;
  /**
   * FR-028 / BR-ATT-031: the last heartbeat's clock offset with the wall and monotonic clocks at
   * the moment it was received. In memory only: after a restart the monotonic clock starts again,
   * so until the next heartbeat the station cannot tell whether its wall clock moved (null offset).
   */
  private clockAnchor: { offsetS: number; wall: number; mono: number } | null = null;

  private screenTimer: ReturnType<typeof setTimeout> | null = null;
  private processingTimer: ReturnType<typeof setTimeout> | null = null;
  private pumpTimer: ReturnType<typeof setTimeout> | null = null;
  private assistanceRepeatTimer: ReturnType<typeof setTimeout> | null = null;
  private heartbeatTimer: ReturnType<typeof setTimeout> | null = null;
  private urgentHeartbeatTimer: ReturnType<typeof setTimeout> | null = null;
  private syncTimer: ReturnType<typeof setTimeout> | null = null;
  private rosterTimer: ReturnType<typeof setTimeout> | null = null;
  private housekeepingTimer: ReturnType<typeof setInterval> | null = null;
  private focusTimer: ReturnType<typeof setInterval> | null = null;
  private idleTimer: ReturnType<typeof setTimeout> | null = null;
  private staffIdleTimer: ReturnType<typeof setTimeout> | null = null;
  private heartbeatRunning = false;
  private rosterRunning = false;
  private disposed = false;
  private lastAliveWrite = 0;
  private screenSeq = 0;

  private readonly deps: ControllerDeps;

  constructor(deps: ControllerDeps) {
    this.deps = deps;
    this.now = deps.now ?? (() => Date.now());
    this.mono = deps.mono ?? (() => performance.now());
    this.uuid = deps.uuid ?? defaultUuid;
    this.isOnline = deps.isOnline ?? (() => globalThis.navigator?.onLine !== false);
    this.random = deps.random ?? Math.random;
    this.realClock = deps.mono === undefined;
    this.runStartedAt = this.now();
    this.presence = new LocalPresence(this.config.timeZone, this.now());
    this.api = new StationApi({
      credential: () => this.meta.identity?.credential ?? null,
      ...(deps.fetchImpl ? { fetchImpl: deps.fetchImpl } : {}),
    });
    this.staffAuth =
      deps.staffAuth ??
      new StaffAuthClient(deps.fetchImpl ? { fetchImpl: deps.fetchImpl } : undefined);
    this.snapshot = this.buildSnapshot();
  }

  // ---------------------------------------------------------------------------------------------
  // React binding
  // ---------------------------------------------------------------------------------------------

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = (): StationSnapshot => this.snapshot;

  private emit(): void {
    this.snapshot = this.buildSnapshot();
    for (const l of this.listeners) l();
  }

  private buildSnapshot(): StationSnapshot {
    const lastOk = this.meta.lastHeartbeatOkAt;
    const lastOkMs = lastOk ? Date.parse(lastOk) : null;
    const now = this.now();
    const notConnected =
      lastOkMs === null
        ? now - this.runStartedAt > 60_000
        : now - lastOkMs > Math.max(60_000, this.config.heartbeatIntervalS * 1000 + 15_000);
    const oldest = this.queue.oldestPendingAt ? Date.parse(this.queue.oldestPendingAt) : null;
    const unsentAlert =
      oldest !== null && now - oldest > this.config.unsentAlertMs && !notConnected;
    const pct = usagePercent(this.storageHealth);
    const storageWarning: StationSnapshot['storageWarning'] = !this.storageOk
      ? 'failed'
      : this.storageHealth.suspectedPrivateMode
        ? 'private_mode'
        : pct !== null && pct >= this.config.offlineQueueWarnPct
          ? 'nearly_full'
          : this.storageHealth.persisted === false
            ? 'not_persisted'
            : 'none';
    const rm = this.meta.rosterMeta;
    return {
      phase: this.phase,
      screen: this.screen,
      processingVisible: this.processingVisible,
      staffMode: this.staffMode,
      identity: this.meta.identity
        ? {
            deviceId: this.meta.identity.deviceId,
            centerId: this.meta.identity.centerId,
            label: this.meta.identity.label,
          }
        : null,
      config: this.config,
      configReceivedAt: this.meta.settingsReceivedAt,
      scanner: this.meta.scanner,
      serialSupported: this.deps.serial !== null,
      readiness: this.readiness(),
      queue: this.queue,
      storage: this.storageHealth,
      storageOk: this.storageOk,
      storageWarning,
      online: this.online(),
      lastHeartbeatOkAt: lastOk,
      notConnected,
      clockOffsetS: this.meta.clockOffsetS,
      needsEnrolment: this.needsEnrolment,
      unsentAlert,
      roster: rm ? { version: rm.version, size: this.rosterSize, fetchedAt: rm.fetchedAt } : null,
      partialFrames: this.partialFrames,
      outcomes: this.meta.diagnostics,
      lastStaffTest: this.lastStaffTest,
      staffUser:
        this.staffMode && this.staffSession
          ? { displayName: this.staffSession.displayName, canRemove: this.staffSession.canRemove }
          : null,
      assisting: this.staffMode && this.assisting,
      presentCount: this.presence.presentCount(),
      version: {
        current: STATION_APP_VERSION,
        minSupported: this.config.minStationVersion,
        outdated: this.isOutdated(),
      },
    };
  }

  /** NFR-094: this build may not submit scans (heartbeat minimum, or the server said 426). */
  private isOutdated(): boolean {
    return (
      this.refusedAsOutdated ||
      stationVersionStatus(STATION_APP_VERSION, this.config.minStationVersion) === 'outdated'
    );
  }

  private onOutdated = (): void => {
    if (this.refusedAsOutdated) return;
    this.refusedAsOutdated = true;
    this.emit();
  };

  private readiness(): ReadinessView {
    return readinessOf({
      mode: this.meta.scanner.mode,
      now: this.now(),
      timeZone: this.config.timeZone,
      focused: this.focused,
      serialConnected:
        this.meta.scanner.mode === 'web_serial' ? this.serialConnected === true : null,
      lastScanAt: this.lastScanAt,
      verifiedAt: this.verifiedAt,
      runStartedAt: this.runStartedAt,
      lastConnectAt: this.lastConnectAt,
      verifiedWindowMs: this.config.testCardValidMin * 60_000,
      recentFailures: this.recentFailures.filter(Boolean).length,
      recentResults: this.recentFailures.length,
    });
  }

  private online(): boolean {
    return this.isOnline() && this.now() >= this.offlineUntil;
  }

  // ---------------------------------------------------------------------------------------------
  // Start-up and recovery (FR-008, BR-ATT-019, NFR-091)
  // ---------------------------------------------------------------------------------------------

  async boot(): Promise<void> {
    this.setScreen('S0');
    try {
      this.store = await this.deps.openStore();
      this.meta = await this.store.loadMeta();
    } catch {
      this.storageOk = false;
      this.phase = 'storage_failed';
      this.setScreen('S8');
      return;
    }
    this.applySettings(this.meta.settings);
    this.storageHealth = await requestPersistence(this.deps.storageManager ?? undefined);
    if (this.storageHealth.persisted === false || this.storageHealth.suspectedPrivateMode) {
      this.addStationEvent('persistence_refused', {
        persisted: this.storageHealth.persisted === true,
        private_mode: this.storageHealth.suspectedPrivateMode,
      });
    }
    if (this.meta.lastAliveAt) {
      this.addStationEvent('restarted', { down_from: this.meta.lastAliveAt });
    }
    this.verifiedAt = null; // FR-081: verification does not survive a restart.
    if (this.meta.rosterMeta) await this.loadHasher(this.meta.rosterMeta);
    try {
      this.sequence = await this.store.maxSequence();
      await this.rebuildPresence();
      await this.store.purgeSentBefore(new Date(this.now() - QUEUE.sentRetentionMs).toISOString());
      await this.refreshQueueStats();
      this.rosterSize = await this.store.rosterSize();
      // Start-up integrity check: storage must be writable before Ready (DOC-009 W01).
      await this.writeAlive(true);
    } catch {
      this.storageOk = false;
    }
    this.phase = this.meta.identity ? 'running' : 'enrol';
    // FR-012: a staff session left open by a reload or crash during staff mode is ended now (or,
    // when the station starts offline, as soon as the network is back).
    if (this.phase === 'running') this.endLingeringStaffSession();
    this.installWindowListeners();
    if (this.phase === 'running') await this.startRunning();
    this.emit();
  }

  private async rebuildPresence(): Promise<void> {
    if (!this.store) return;
    this.presence = new LocalPresence(this.config.timeZone, this.now());
    const since = new Date(this.now() - 36 * 60 * 60_000).toISOString();
    this.presence.rebuild(await this.store.listSince(since), this.now());
  }

  private async startRunning(): Promise<void> {
    await this.startCapture();
    this.scheduleHeartbeat(0);
    this.scheduleRoster(0);
    this.scheduleSync(0);
    this.housekeepingTimer ??= setInterval(() => void this.housekeeping(), QUEUE.aliveWriteMs);
    this.updateReadyState();
  }

  private installWindowListeners(): void {
    const w = this.deps.win;
    w.addEventListener('online', this.onOnline);
    w.addEventListener('offline', this.onOffline);
    w.addEventListener('blur', this.onBlur);
    w.addEventListener('focus', this.onFocus);
    this.focusTimer ??= setInterval(() => this.checkFocus(), TIMINGS.focusGuardMs);
  }

  dispose(): void {
    // FR-012: the staff sign-in never outlives the station screen (keepalive sign-out).
    this.cancelStaffSignIn();
    this.closeStaffSession();
    this.disposed = true;
    const w = this.deps.win;
    w.removeEventListener('online', this.onOnline);
    w.removeEventListener('offline', this.onOffline);
    w.removeEventListener('blur', this.onBlur);
    w.removeEventListener('focus', this.onFocus);
    this.keyboard?.stop();
    void this.serialCapture?.stop();
    for (const t of [
      this.screenTimer,
      this.processingTimer,
      this.pumpTimer,
      this.assistanceRepeatTimer,
      this.heartbeatTimer,
      this.urgentHeartbeatTimer,
      this.syncTimer,
      this.rosterTimer,
      this.idleTimer,
      this.staffIdleTimer,
    ]) {
      if (t !== null) clearTimeout(t);
    }
    if (this.housekeepingTimer !== null) clearInterval(this.housekeepingTimer);
    if (this.focusTimer !== null) clearInterval(this.focusTimer);
    this.store?.close();
    this.listeners.clear();
  }

  // ---------------------------------------------------------------------------------------------
  // Scanner input (FR-002, FR-009, HW-017)
  // ---------------------------------------------------------------------------------------------

  private readonly sink: FrameSink = {
    onFrame: (raw, timing) => this.handleFrame(raw, timing.endedAt - timing.startedAt),
    onPartial: (_reason, length) => {
      if (length <= 0) return;
      this.partialFrames += 1;
      this.partialsUnreported += 1;
      this.emit();
    },
  };

  private async startCapture(): Promise<void> {
    this.keyboard?.stop();
    this.keyboard = null;
    await this.serialCapture?.stop();
    this.serialCapture = null;
    if (this.meta.scanner.mode === 'web_serial' && this.deps.serial) {
      this.serialConnected = false;
      this.serialCapture = new WebSerialCapture(
        this.deps.serial,
        () => this.meta.scanner.baudRate,
        this.sink,
        {
          onConnected: () => {
            this.serialConnected = true;
            this.lastConnectAt = this.now();
            this.addStationEvent('scanner_connected');
            this.updateReadyState();
          },
          onDisconnected: (reason) => {
            const was = this.serialConnected;
            this.serialConnected = false;
            if (was) this.addStationEvent('scanner_disconnected', { reason });
            this.updateReadyState();
          },
        },
        this.mono,
      );
      try {
        await this.serialCapture.start();
      } catch {
        this.serialConnected = false;
      }
    } else {
      this.serialConnected = null;
      this.keyboard = new KeyboardWedgeCapture(
        this.deps.win,
        () => frameConfigOf(this.config),
        this.sink,
        {
          now: this.mono,
          accept: () => {
            this.deps.sound.unlock();
            return true;
          },
        },
      );
      this.keyboard.start();
    }
  }

  /** Test seam and staff-input guard: feed one decoded frame as if a scanner sent it. */
  handleFrame(raw: string, durationMs = 0): void {
    if (this.disposed) return;
    this.lastScanAt = this.now();
    const capturedAt = this.now();
    const capturedMono = this.mono();
    const validation = this.validate(raw);
    if (this.staffMode && !this.assisting) {
      this.staffTouch();
      this.lastStaffTest = {
        at: capturedAt,
        length: raw.length,
        durationMs: Math.round(durationMs),
        valid: validation.ok,
        reason: validation.ok ? null : validation.reason,
        masked: maskValue(validation.ok ? validation.value : raw),
      };
      this.emit();
      return;
    }
    if (this.phase !== 'running' || this.screen.id === 'S0' || this.screen.id === 'S8') {
      // Not ready (CH-07): the scan cannot be saved, so nothing is shown as a result.
      this.emit();
      return;
    }
    const valueKey = validation.ok ? validation.value : raw;
    const identity = this.meta.identity;
    if (!identity) return;
    // BR-ATT-016 / FR-023: same value at this station within the debounce window is suppressed.
    const d = debounceDecide(
      this.debounceState,
      { stationId: identity.deviceId, value: valueKey, at: capturedMono },
      this.config.debounceMs,
    );
    this.debounceState = d.state;
    if (d.suppressed) {
      void this.recordSuppressed(raw, capturedAt, this.clockOffsetAt(capturedAt, capturedMono));
      this.emit();
      return;
    }
    if (this.assisting) this.staffTouch();
    this.frames.push({
      raw,
      capturedAt,
      capturedMono,
      validation,
      valueKey,
      assisted: this.staffMode && this.assisting,
      clockOffsetS: this.clockOffsetAt(capturedAt, capturedMono),
    });
    this.pump();
  }

  /**
   * FR-028 / BR-ATT-031 (KI-27): the station's estimate, at capture, of its own clock minus server
   * time in whole seconds. It starts from the last heartbeat's `clock_offset_s` and adds how far the
   * wall clock moved compared with the monotonic clock since then, so a clock changed while the
   * station was offline (set back, dead CMOS battery, time-zone change) shows in the scan itself.
   * Null when there was no heartbeat since this start (the server then relies on its own checks).
   * Diagnostic only: the capture time sent as `occurred_at` is never corrected on the station.
   *
   * Only a backward jump of the wall clock is added. On several platforms the monotonic clock
   * (performance.now) stops while the device sleeps, so after an overnight suspend the wall clock
   * looks as if it jumped forward by the sleep time; adding that would flag every offline scan of
   * the morning as a clock problem. A clock that runs ahead is caught by the server instead
   * (a capture time later than the server clock is always a clock problem, packages/domain
   * interpret.ts), and by the next heartbeat.
   */
  private clockOffsetAt(capturedAt: number, capturedMono: number): number | null {
    const a = this.clockAnchor;
    if (!a) return null;
    const driftMs = Math.min(0, capturedAt - a.wall - (capturedMono - a.mono));
    const offset = Math.round(a.offsetS + driftMs / 1000);
    if (!Number.isFinite(offset)) return null;
    return Math.max(-SCAN_CLOCK_OFFSET_LIMIT_S, Math.min(SCAN_CLOCK_OFFSET_LIMIT_S, offset));
  }

  private validate(raw: string): ScanValueResult {
    try {
      return this.validator(raw);
    } catch {
      return { ok: false, reason: 'pattern_mismatch' };
    }
  }

  /** FR-007: one scan at a time in decode order; a new code waits 1 s after a result appeared. */
  private pump(): void {
    if (this.busy || this.frames.length === 0 || this.disposed) return;
    if (this.resultShownMono !== null && RESULT_SCREENS.has(this.screen.id)) {
      const wait = TIMINGS.nextCodeAfterMs - (this.mono() - this.resultShownMono);
      if (wait > 0) {
        if (this.pumpTimer === null) {
          this.pumpTimer = setTimeout(() => {
            this.pumpTimer = null;
            this.pump();
          }, wait);
        }
        return;
      }
    }
    const frame = this.frames.shift();
    if (!frame) return;
    this.busy = true;
    void this.process(frame).finally(() => {
      this.busy = false;
      this.pump();
    });
  }

  private wireSafe(raw: string): boolean {
    return raw.length >= 1 && raw.length <= 64 && !/[\u0000-\u001f\u007f]/.test(raw);
  }

  private async process(frame: CapturedFrame): Promise<void> {
    const identity = this.meta.identity;
    const store = this.store;
    if (!identity || !store) return;
    if (!this.wireSafe(frame.raw)) {
      // Cannot be sent as a scan envelope at all: treated as an invalid identifier (FR-003).
      this.showResult(
        'S7',
        null,
        false,
        { outcome: 'invalid_input', saved: 'none' },
        frame.valueKey,
      );
      this.timeConfirm(frame, 'none');
      return;
    }
    this.clearIdle();
    this.processingTimer = setTimeout(
      () => {
        this.processingTimer = null;
        this.processingVisible = true;
        this.setScreen('S2');
      },
      Math.max(0, TIMINGS.processingIndicatorMs - (this.mono() - frame.capturedMono)),
    );

    const sequence = this.sequence + 1;
    this.sequence = sequence;
    const envelope: ScanEnvelope = {
      event_id: this.uuid(frame.capturedAt),
      station_id: identity.deviceId,
      occurred_at: new Date(frame.capturedAt).toISOString(),
      sequence,
      value: frame.raw,
      ...(frame.assisted ? { assisted: true } : {}),
      clock_offset_s: frame.clockOffsetS,
    };

    // Local resolution for the provisional result and for presence after a restart (FR-097/098).
    let rosterItem: Awaited<ReturnType<StationStore['getRosterItem']>> | null = null;
    try {
      if (this.hasher && frame.validation.ok) {
        rosterItem = await store.getRosterItem(await this.hasher.hash(frame.validation.value));
      } else if (this.hasher) {
        rosterItem = undefined;
      }
    } catch {
      rosterItem = this.hasher ? undefined : null;
    }
    const provisional = interpretProvisionally({
      config: this.config,
      occurredAt: frame.capturedAt,
      now: this.now(),
      validation: frame.validation,
      rosterItem,
      presence: this.presence,
    });
    const record: OutboxRecord = {
      ...envelope,
      center_id: identity.centerId,
      state: 'pending',
      provisional_outcome: provisional.outcome,
      server_outcome: null,
      student_id: rosterItem?.student_id ?? null,
      offline: false,
      created_at: envelope.occurred_at,
      sent_at: null,
      attempts: 0,
      last_error: null,
      readiness_check: false,
    };

    // NFR-094: an outdated build never sends; the scan is saved on the station and sent after the
    // update with the same event id.
    const submitOnline = this.online() && !this.needsEnrolment && !this.isOutdated();
    this.inFlight.add(envelope.event_id);
    const handle = saveScan(
      { record, envelope, submitOnline, elapsedMs: this.mono() - frame.capturedMono },
      {
        store,
        api: this.api,
        timings: {
          serverWaitMs: TIMINGS.serverWaitMs,
          notSavedDeadlineMs: TIMINGS.notSavedDeadlineMs,
        },
        now: this.now,
        hooks: {
          onAuthFailure: () => this.onAuthFailure(),
          onNetworkFailure: () => this.markOffline(),
          onServerReached: () => this.markOnline(),
          onStorageFailure: (full) => this.onStorageFailure(full),
          onOutdated: this.onOutdated,
        },
      },
    );
    const decision = await handle.decision;
    if (this.processingTimer !== null) clearTimeout(this.processingTimer);
    this.processingTimer = null;
    this.processingVisible = false;
    this.present(decision, record, provisional, frame);
    void handle.settled.finally(() => {
      this.inFlight.delete(envelope.event_id);
      void this.afterSave(envelope.event_id, decision);
    });
  }

  private present(
    decision: SaveDecision,
    record: OutboxRecord,
    provisional: ReturnType<typeof interpretProvisionally>,
    frame: CapturedFrame,
  ): void {
    switch (decision.kind) {
      case 'server': {
        const r = decision.result;
        if (r.readiness_check) this.markVerified(this.now());
        const screen = screenForOutcome(r.outcome, frame.validation.ok);
        const name =
          this.config.confirmationMode === 'short_name' && mayShowName(screen)
            ? (r.display.short_name ?? null)
            : null;
        const symbol =
          this.config.confirmationMode === 'symbol' && mayShowName(screen)
            ? (r.display.symbol ?? null)
            : null;
        this.presence.record({ ...record, state: 'sent', server_outcome: r.outcome });
        this.showResult(
          screen,
          name,
          false,
          { outcome: r.outcome, saved: 'server', readinessCheck: r.readiness_check === true },
          frame.valueKey,
          symbol,
        );
        this.timeConfirm(frame, 'server');
        return;
      }
      case 'local': {
        const screen = screenForOutcome(provisional.outcome, frame.validation.ok);
        this.presence.record(record);
        this.showResult(
          screen,
          mayShowName(screen) ? provisional.shortName : null,
          true,
          { outcome: provisional.outcome, saved: 'station' },
          frame.valueKey,
          mayShowName(screen) ? provisional.symbol : null,
        );
        this.timeConfirm(frame, 'station');
        this.scheduleSync(1000);
        return;
      }
      case 'rejected':
      case 'not_saved':
        // FR-035: presence unchanged, staff alerted.
        this.addStationEvent('not_saved', {
          reason: decision.kind === 'rejected' ? decision.slug : decision.reason,
        });
        this.showResult('S9', null, false, { outcome: 'not_saved', saved: 'none' }, frame.valueKey);
        this.timeConfirm(frame, 'none');
        return;
    }
  }

  /** NFR-002: capture-to-result time of this scan (User Timing measure, station only). */
  private timeConfirm(frame: CapturedFrame, saved: 'server' | 'station' | 'none'): void {
    if (this.realClock) recordConfirmTiming(frame.capturedMono, this.mono(), saved);
  }

  private showResult(
    screen: ScreenId,
    shortName: string | null,
    provisional: boolean,
    diag: {
      outcome: DiagnosticOutcome['outcome'];
      saved: DiagnosticOutcome['saved'];
      readinessCheck?: boolean;
    },
    valueKey: string,
    symbol: StudentSymbol | null = null,
  ): void {
    const family: SoundFamily = screen === 'S9' ? 'not_saved' : this.familyOf(screen);
    const failure = family === 'ask_teacher' || family === 'not_saved';
    this.recentFailures = [...this.recentFailures, failure].slice(-DEGRADED_WINDOW);
    // FR-011: two Ask-teacher results for the same code within 60 s, or several failures in a row.
    const a = assistanceDecide(
      this.assistanceState,
      { valueKey, family, at: this.mono() },
      ASSISTANCE,
    );
    this.assistanceState = a.state;
    let shown = screen;
    if (a.assistanceRequired) {
      shown = 'S10';
      this.addStationEvent('assistance_required', { reason: a.reason ?? 'consecutive_failures' });
    }
    this.pushDiagnostic({
      at: new Date(this.now()).toISOString(),
      outcome: diag.outcome,
      family: shown === 'S9' ? 'not_saved' : this.familyOf(shown),
      saved: diag.saved,
      provisional,
      readinessCheck: diag.readinessCheck === true,
    });
    this.deps.sound.play(family, this.config.volume);
    this.resultShownMono = this.mono();
    this.setScreen(shown, shortName, provisional, symbol);
    if (shown === 'S10') {
      // Track 13 INT-11: the attention sound is repeated once after 5 s.
      this.assistanceRepeatTimer = setTimeout(() => {
        this.assistanceRepeatTimer = null;
        if (this.screen.id === 'S10') this.deps.sound.play('ask_teacher', this.config.volume);
      }, 5000);
    }
  }

  private familyOf(screen: ScreenId): 'youre_in' | 'goodbye' | 'already_done' | 'ask_teacher' {
    switch (screen) {
      case 'S3':
        return 'youre_in';
      case 'S4':
        return 'goodbye';
      case 'S5':
        return 'already_done';
      default:
        return 'ask_teacher';
    }
  }

  private async afterSave(eventId: string, decision: SaveDecision): Promise<void> {
    if (decision.kind === 'local' || decision.kind === 'server') {
      const saved = await this.store?.getEvent(eventId).catch(() => undefined);
      if (saved) this.presence.record(saved);
    }
    await this.refreshQueueStats();
    this.emit();
  }

  private async recordSuppressed(
    raw: string,
    capturedAt: number,
    clockOffsetS: number | null,
  ): Promise<void> {
    const identity = this.meta.identity;
    if (!identity || !this.store || !this.wireSafe(raw)) return;
    const sequence = this.sequence + 1;
    this.sequence = sequence;
    const occurred = new Date(capturedAt).toISOString();
    const record: OutboxRecord = {
      event_id: this.uuid(capturedAt),
      station_id: identity.deviceId,
      center_id: identity.centerId,
      occurred_at: occurred,
      sequence,
      value: raw,
      state: 'pending',
      provisional_outcome: 'suppressed',
      server_outcome: null,
      student_id: null,
      offline: false,
      created_at: occurred,
      sent_at: null,
      attempts: 0,
      last_error: null,
      readiness_check: false,
      clock_offset_s: clockOffsetS,
    };
    try {
      await this.store.addEvent(record);
      this.scheduleSync(2000);
      await this.refreshQueueStats();
    } catch (err) {
      this.onStorageFailure(err instanceof DOMException && err.name === 'QuotaExceededError');
    }
  }

  // ---------------------------------------------------------------------------------------------
  // Screens and timers
  // ---------------------------------------------------------------------------------------------

  private setScreen(
    id: ScreenId,
    shortName: string | null = null,
    provisional = false,
    symbol: StudentSymbol | null = null,
  ): void {
    if (this.screenTimer !== null) clearTimeout(this.screenTimer);
    this.screenTimer = null;
    if (id !== 'S10' && this.assistanceRepeatTimer !== null) {
      clearTimeout(this.assistanceRepeatTimer);
      this.assistanceRepeatTimer = null;
    }
    this.screenSeq += 1;
    this.screen = {
      id,
      shortName: mayShowName(id) ? shortName : null,
      symbol: mayShowName(id) ? symbol : null,
      provisional,
      seq: this.screenSeq,
    };
    const ms = displayMsFor(id, this.config);
    if (ms !== null) {
      this.screenTimer = setTimeout(() => {
        this.screenTimer = null;
        this.resultShownMono = null;
        this.updateReadyState(true);
      }, ms);
    }
    if (id === 'S1') this.armIdle();
    this.emit();
  }

  /** S0 / S1 / S8 decision: Ready only when the scanner path and durable storage are healthy. */
  private updateReadyState(force = false): void {
    if (this.phase !== 'running') {
      this.emit();
      return;
    }
    const current = this.screen.id;
    const busyScreen = RESULT_SCREENS.has(current) || current === 'S2' || current === 'S11';
    if (busyScreen && !force) {
      this.emit();
      return;
    }
    if (this.staffMode && !this.assisting) {
      if (current !== 'S11') this.setScreen('S11');
      else this.emit();
      return;
    }
    const scannerUnavailable =
      this.meta.scanner.mode === 'web_serial' && this.serialConnected !== true;
    const target: ScreenId =
      !this.storageOk || this.needsEnrolment || scannerUnavailable ? 'S8' : 'S1';
    if (target !== current || force) this.setScreen(target);
    else this.emit();
  }

  private armIdle(): void {
    this.clearIdle();
    this.idleTimer = setTimeout(() => {
      this.idleTimer = null;
      if (this.screen.id === 'S1') this.setScreen('S12');
    }, TIMINGS.idleDimMs);
  }

  private clearIdle(): void {
    if (this.idleTimer !== null) clearTimeout(this.idleTimer);
    this.idleTimer = null;
  }

  // ---------------------------------------------------------------------------------------------
  // Focus guard (FR-009, TC-HW-010)
  // ---------------------------------------------------------------------------------------------

  private readonly onBlur = () => {
    this.keyboard?.reset();
    this.checkFocus();
  };

  private readonly onFocus = () => this.checkFocus();

  private checkFocus(): void {
    if (this.disposed) return;
    const doc = this.deps.win.document;
    const has = doc.hasFocus() && doc.visibilityState !== 'hidden';
    if (
      !has &&
      (!this.staffMode || this.assisting) &&
      this.meta.scanner.mode === 'keyboard_wedge'
    ) {
      // Try to take focus back (works when the kiosk browser is the foreground app).
      try {
        this.deps.win.focus();
      } catch {
        // ignore
      }
    }
    if (has !== this.focused) {
      this.focused = has;
      if (!has && this.meta.scanner.mode === 'keyboard_wedge') {
        this.focusLossUnreported = true;
      }
      this.emit();
    }
  }

  // ---------------------------------------------------------------------------------------------
  // Network state
  // ---------------------------------------------------------------------------------------------

  private readonly onOnline = () => {
    this.offlineUntil = 0;
    if (this.phase === 'running') this.endLingeringStaffSession();
    // FR-099: sync starts within 60 s of reconnection - here at once.
    this.scheduleSync(0);
    this.scheduleHeartbeat(0);
    this.emit();
  };

  private readonly onOffline = () => this.emit();

  private markOffline(): void {
    this.offlineUntil = this.now() + QUEUE.offlineHoldMs;
    this.emit();
  }

  private markOnline(): void {
    if (this.offlineUntil !== 0) {
      this.offlineUntil = 0;
      this.scheduleSync(0);
    }
  }

  private onAuthFailure(): void {
    if (!this.needsEnrolment) {
      this.needsEnrolment = true;
      this.updateReadyState();
    }
  }

  private onStorageFailure(full: boolean): void {
    this.addStationEvent('storage_failed', { full });
    void this.probeStorage();
  }

  private async probeStorage(): Promise<void> {
    try {
      await this.writeAlive(true);
      if (!this.storageOk) {
        this.storageOk = true;
        this.updateReadyState();
      }
    } catch {
      if (this.storageOk) {
        this.storageOk = false;
        this.updateReadyState();
      }
    }
  }

  private async writeAlive(force = false): Promise<void> {
    if (!this.store) throw new Error('no store');
    const now = this.now();
    if (!force && now - this.lastAliveWrite < QUEUE.aliveWriteMs) return;
    this.lastAliveWrite = now;
    const lastAliveAt = new Date(now).toISOString();
    await this.store.putMeta({ lastAliveAt });
    this.meta.lastAliveAt = lastAliveAt;
  }

  private async housekeeping(): Promise<void> {
    await this.probeStorage();
    try {
      await this.store?.purgeSentBefore(new Date(this.now() - QUEUE.sentRetentionMs).toISOString());
    } catch {
      // reported by the probe
    }
    this.presence.ensureDate(this.now());
    this.storageHealth = await readStorageHealth(
      this.storageHealth.persisted,
      this.deps.storageManager ?? undefined,
    );
    await this.refreshQueueStats();
    this.emit();
  }

  private async refreshQueueStats(): Promise<void> {
    if (!this.store) return;
    try {
      this.queue = await this.store.queueStats();
    } catch {
      // keep the last known numbers
    }
  }

  // ---------------------------------------------------------------------------------------------
  // Station events (heartbeat-carried alerts)
  // ---------------------------------------------------------------------------------------------

  private addStationEvent(type: StationEventType, detail?: StationEvent['detail']): void {
    const event: StationEvent = {
      type,
      at: new Date(this.now()).toISOString(),
      ...(detail ? { detail } : {}),
    };
    this.meta.pendingEvents = [...this.meta.pendingEvents, event].slice(-STATION_EVENTS_MAX);
    void this.store?.putMeta({ pendingEvents: this.meta.pendingEvents }).catch(() => undefined);
    if (URGENT_EVENTS.has(type)) this.urgentHeartbeat();
  }

  private urgentHeartbeat(): void {
    if (this.urgentHeartbeatTimer !== null || this.phase !== 'running') return;
    this.urgentHeartbeatTimer = setTimeout(() => {
      this.urgentHeartbeatTimer = null;
      void this.heartbeat();
    }, 250);
  }

  private pushDiagnostic(entry: DiagnosticOutcome): void {
    this.meta.diagnostics = [entry, ...this.meta.diagnostics].slice(0, DIAGNOSTIC_OUTCOMES_KEPT);
    void this.store?.putMeta({ diagnostics: this.meta.diagnostics }).catch(() => undefined);
  }

  private markVerified(at: number): void {
    if (this.verifiedAt === null || at > this.verifiedAt) {
      this.verifiedAt = at;
      const verifiedAt = new Date(at).toISOString();
      this.meta.verifiedAt = verifiedAt;
      void this.store?.putMeta({ verifiedAt }).catch(() => undefined);
    }
  }

  // ---------------------------------------------------------------------------------------------
  // Heartbeat (FR-079, UX-011, BR-ATT-020) and configuration
  // ---------------------------------------------------------------------------------------------

  private scheduleHeartbeat(delayMs: number): void {
    if (this.heartbeatTimer !== null) clearTimeout(this.heartbeatTimer);
    this.heartbeatTimer = setTimeout(() => {
      this.heartbeatTimer = null;
      void this.heartbeat().finally(() =>
        this.scheduleHeartbeat(this.config.heartbeatIntervalS * 1000),
      );
    }, delayMs);
  }

  heartbeatBody(): HeartbeatBody {
    const readiness = this.readiness();
    const synthesized: StationEvent[] = [];
    if (this.partialsUnreported > 0) {
      synthesized.push({
        type: 'partial_frame',
        at: new Date(this.now()).toISOString(),
        detail: { count: this.partialsUnreported },
      });
    }
    if (this.focusLossUnreported) {
      synthesized.push({ type: 'focus_lost', at: new Date(this.now()).toISOString() });
    }
    // Oldest queued events first, so a backlog drains in order across heartbeats.
    const events = [
      ...this.meta.pendingEvents.slice(0, STATION_EVENTS_MAX - synthesized.length),
      ...synthesized,
    ];
    const body: HeartbeatBody = {
      app_version: STATION_APP_VERSION,
      queue_depth: this.queue.pending,
      oldest_queued_at: this.queue.oldestPendingAt,
      persistence_granted: this.storageHealth.persisted === true,
      storage_estimate:
        this.storageHealth.usage !== null && this.storageHealth.quota !== null
          ? { usage: this.storageHealth.usage, quota: this.storageHealth.quota }
          : null,
      scanner_mode: this.meta.scanner.mode,
      readiness: readiness.wire,
      last_scan_at:
        readiness.lastScanAt === null ? null : new Date(readiness.lastScanAt).toISOString(),
      device_time: new Date(this.now()).toISOString(),
      verified_at:
        readiness.verifiedAt === null ? null : new Date(readiness.verifiedAt).toISOString(),
    };
    if (events.length > 0) body.station_events = events;
    return body;
  }

  async heartbeat(): Promise<void> {
    const identity = this.meta.identity;
    if (!identity || this.heartbeatRunning || this.disposed) return;
    this.heartbeatRunning = true;
    try {
      await this.refreshQueueStats();
      const body = this.heartbeatBody();
      // Acknowledge exactly the events this body carried: events added while the request is out,
      // or left out by the STATION_EVENTS_MAX cap, stay queued for the next heartbeat.
      const sentEvents = new Set<StationEvent>(body.station_events ?? []);
      const partials = this.partialsUnreported;
      const focusLoss = this.focusLossUnreported;
      const outcome = await this.api.heartbeat(identity.deviceId, body);
      if (outcome.kind === 'ok') {
        this.markOnline();
        if (this.needsEnrolment) {
          this.needsEnrolment = false;
          this.updateReadyState();
        }
        const res = outcome.value;
        this.meta.pendingEvents = this.meta.pendingEvents.filter((e) => !sentEvents.has(e));
        this.partialsUnreported -= partials;
        if (focusLoss) this.focusLossUnreported = false;
        const okAt = new Date(this.now()).toISOString();
        this.meta.lastHeartbeatOkAt = okAt;
        this.meta.clockOffsetS = res.clock_offset_s;
        this.clockAnchor = { offsetS: res.clock_offset_s, wall: this.now(), mono: this.mono() };
        const settingsChanged = JSON.stringify(res.settings) !== JSON.stringify(this.meta.settings);
        // NFR-094: the heartbeat carries the current minimum; it replaces an earlier 426 verdict
        // (the minimum may have been lowered in a rollback).
        this.refusedAsOutdated = false;
        if (settingsChanged) {
          this.meta.settings = res.settings;
          this.meta.settingsReceivedAt = okAt;
          this.applySettings(res.settings);
        }
        await this.store
          ?.putMeta({
            pendingEvents: this.meta.pendingEvents,
            lastHeartbeatOkAt: okAt,
            clockOffsetS: res.clock_offset_s,
            ...(settingsChanged ? { settings: res.settings, settingsReceivedAt: okAt } : {}),
          })
          .catch(() => undefined);
        const rosterVersion = this.meta.rosterMeta?.version ?? -1;
        if (res.roster_version !== rosterVersion) this.scheduleRoster(0);
        if (this.queue.pending > 0) this.scheduleSync(0);
      } else if (outcome.kind === 'problem') {
        this.markOnline();
        if (outcome.error.status === 401) this.onAuthFailure();
      } else if (outcome.kind === 'network') {
        this.markOffline();
      }
    } finally {
      this.heartbeatRunning = false;
      this.emit();
    }
  }

  private applySettings(settings: Record<string, unknown> | null): void {
    const previousTz = this.config.timeZone;
    this.config = stationConfigFromSettings(settings ?? {});
    this.validator = scanValidatorOf(this.config);
    if (this.config.timeZone !== previousTz) void this.rebuildPresence();
  }

  // ---------------------------------------------------------------------------------------------
  // Roster cache (FR-097, DATA-023, TC-OFF-002)
  // ---------------------------------------------------------------------------------------------

  private scheduleRoster(delayMs: number): void {
    if (this.rosterTimer !== null) clearTimeout(this.rosterTimer);
    this.rosterTimer = setTimeout(() => {
      this.rosterTimer = null;
      void this.refreshRoster().finally(() =>
        this.scheduleRoster(this.config.rosterRefreshS * 1000),
      );
    }, delayMs);
  }

  private async loadHasher(meta: RosterMeta): Promise<void> {
    try {
      this.hasher = await createRosterHasher(meta.hashSaltB64, meta.hashSaltId);
    } catch {
      this.hasher = null;
    }
  }

  async refreshRoster(forceFull = false): Promise<void> {
    const identity = this.meta.identity;
    if (!identity || !this.store || this.rosterRunning || this.needsEnrolment) return;
    this.rosterRunning = true;
    try {
      const cached = this.meta.rosterMeta;
      const needFull =
        forceFull ||
        !cached ||
        cached.centerId !== identity.centerId ||
        this.now() - Date.parse(cached.fullFetchedAt) > QUEUE.fullRosterEveryMs;
      let outcome = await this.api.roster(identity.deviceId, needFull ? null : cached.version);
      if (
        outcome.kind === 'ok' &&
        !outcome.value.full &&
        (!cached || outcome.value.hash_salt_id !== cached.hashSaltId)
      ) {
        outcome = await this.api.roster(identity.deviceId, null);
      }
      if (outcome.kind === 'problem') {
        this.markOnline();
        if (outcome.error.status === 401) this.onAuthFailure();
        return;
      }
      if (outcome.kind === 'network') {
        this.markOffline();
        return;
      }
      if (outcome.kind !== 'ok') return;
      const r = outcome.value;
      // DATA-023: only this station's own center is ever cached.
      if (r.center_id !== identity.centerId || (!r.full && !cached)) return;
      this.markOnline();
      const fetchedAt = new Date(this.now()).toISOString();
      const meta: RosterMeta = {
        version: r.version,
        centerId: r.center_id,
        hashSaltId: r.hash_salt_id,
        hashSaltB64: r.hash_salt,
        fetchedAt,
        fullFetchedAt: r.full ? fetchedAt : (cached?.fullFetchedAt ?? fetchedAt),
      };
      await this.store.applyRoster(meta, r.items, r.full ? 'full' : 'delta', r.removed ?? []);
      if (
        !this.hasher ||
        this.hasher.saltId !== meta.hashSaltId ||
        cached?.hashSaltB64 !== meta.hashSaltB64
      ) {
        await this.loadHasher(meta);
      }
      this.meta.rosterMeta = meta;
      this.rosterSize = await this.store.rosterSize();
    } catch {
      // Storage failure while caching: the previous roster stays in use.
    } finally {
      this.rosterRunning = false;
      this.emit();
    }
  }

  // ---------------------------------------------------------------------------------------------
  // Outbox sync (FR-099)
  // ---------------------------------------------------------------------------------------------

  private ensureSync(): SyncEngine | null {
    if (!this.store) return null;
    this.sync ??= new SyncEngine(
      this.store,
      this.api,
      {
        inFlight: () => this.inFlight,
        onAuthFailure: () => this.onAuthFailure(),
        onNetworkFailure: () => this.markOffline(),
        onServerReached: () => this.markOnline(),
        onReconciled: (records, results) => {
          for (const r of records) this.presence.record(r);
          for (const [id, result] of results) {
            const rec = records.find((x) => x.event_id === id);
            if (result.readiness_check && rec) this.markVerified(Date.parse(rec.occurred_at));
          }
        },
        onConflict: (eventId) => this.addStationEvent('sync_conflict', { event_id: eventId }),
        onStorageFailure: (err) =>
          this.onStorageFailure(err instanceof DOMException && err.name === 'QuotaExceededError'),
        onOutdated: this.onOutdated,
      },
      () => this.uuid(this.now()),
      this.now,
      this.random,
    );
    return this.sync;
  }

  scheduleSync(delayMs: number): void {
    if (this.phase !== 'running' || this.disposed) return;
    if (this.syncTimer !== null) clearTimeout(this.syncTimer);
    this.syncTimer = setTimeout(() => {
      this.syncTimer = null;
      void this.runSync();
    }, delayMs);
  }

  async runSync(): Promise<void> {
    const engine = this.ensureSync();
    // NFR-094: an outdated build keeps its queue until it has updated (the new build sends it).
    if (!engine || this.needsEnrolment || !this.isOnline() || this.isOutdated()) {
      this.scheduleSync(QUEUE.syncPollMs);
      return;
    }
    const result = await engine.run();
    await this.refreshQueueStats();
    this.emit();
    if (result.kind === 'backoff') this.scheduleSync(result.delayMs);
    else if (result.kind !== 'auth') this.scheduleSync(QUEUE.syncPollMs);
  }

  // ---------------------------------------------------------------------------------------------
  // Enrolment (FR-078, IMP-007, DATA-023)
  // ---------------------------------------------------------------------------------------------

  /** Redeem a one-time pairing code (FR-078, IMP-007). */
  private async redeem(
    pairingCode: string,
  ): Promise<
    | { ok: true; value: StationEnrolmentRedeemResponse }
    | { ok: false; reason: Exclude<EnrolResult, { ok: true }>['reason'] }
  > {
    const code = pairingCode.trim();
    if (!/^[A-Za-z0-9-]{4,32}$/.test(code)) return { ok: false, reason: 'invalid_code' };
    const outcome = await this.api.redeemEnrolment({
      pairing_code: code,
      app_version: STATION_APP_VERSION,
      user_agent: (this.deps.userAgent ?? globalThis.navigator?.userAgent ?? '').slice(0, 400),
    });
    if (outcome.kind === 'network') return { ok: false, reason: 'network' };
    if (outcome.kind === 'problem') {
      const s = outcome.error.status;
      if (s === 429) return { ok: false, reason: 'rate_limited' };
      if (s === 400 || s === 401 || s === 404 || s === 409 || s === 410 || s === 422) {
        return { ok: false, reason: 'invalid_code' };
      }
      return { ok: false, reason: 'server' };
    }
    if (outcome.kind !== 'ok') return { ok: false, reason: 'server' };
    return { ok: true, value: outcome.value };
  }

  async enrol(pairingCode: string, pin: string): Promise<EnrolResult> {
    if (!isValidPinFormat(pin)) return { ok: false, reason: 'pin_format' };
    if (!this.store) return { ok: false, reason: 'storage' };
    const redeemed = await this.redeem(pairingCode);
    if (!redeemed.ok) return redeemed;
    const res = redeemed.value;
    const identity: StationIdentity = {
      deviceId: res.device_id,
      centerId: res.center_id,
      label: res.label,
      credential: res.credential,
      enrolledAt: new Date(this.now()).toISOString(),
    };
    try {
      const staffPin = await hashPin(pin);
      const scanner: ScannerSettings = {
        ...this.meta.scanner,
        mode: res.mode === 'web_serial' && this.deps.serial ? 'web_serial' : 'keyboard_wedge',
      };
      await this.store.putMeta({ identity, staffPin, scanner });
      this.meta = { ...this.meta, identity, staffPin, scanner };
    } catch {
      return { ok: false, reason: 'storage' };
    }
    this.needsEnrolment = false;
    this.phase = 'running';
    await this.startRunning();
    await this.refreshRoster(true);
    this.emit();
    return { ok: true };
  }

  /**
   * Staff mode: pair this station again with a new one-time code (credential revoked or rotated,
   * POST /devices/{id}/pairing-code). The queue, roster and PIN are kept, so scans saved while the
   * credential was refused are still sent (FR-099). A code for a different station replaces the
   * identity; scans queued under the old station are then refused by the server and counted as
   * "Refused by the server" for staff.
   */
  async rePair(pairingCode: string): Promise<EnrolResult> {
    this.staffTouch();
    const old = this.meta.identity;
    if (!this.store || !old) return { ok: false, reason: 'storage' };
    const redeemed = await this.redeem(pairingCode);
    if (!redeemed.ok) return redeemed;
    const res = redeemed.value;
    const sameStation = res.device_id === old.deviceId && res.center_id === old.centerId;
    const identity: StationIdentity = {
      deviceId: res.device_id,
      centerId: res.center_id,
      label: res.label,
      credential: res.credential,
      enrolledAt: sameStation ? old.enrolledAt : new Date(this.now()).toISOString(),
    };
    try {
      await this.store.putMeta(sameStation ? { identity } : { identity, rosterMeta: null });
      this.meta = { ...this.meta, identity, ...(sameStation ? {} : { rosterMeta: null }) };
    } catch {
      return { ok: false, reason: 'storage' };
    }
    if (!sameStation) this.hasher = null;
    this.needsEnrolment = false;
    this.offlineUntil = 0;
    this.scheduleHeartbeat(0);
    this.scheduleSync(0);
    this.scheduleRoster(0);
    this.updateReadyState();
    return { ok: true };
  }

  /**
   * DATA-023: de-enrolment clears all station data. `confirmedUnsent` is the number of waiting
   * scans staff were told would be lost; if more are waiting now (a scan was saved while the
   * question was open), it is refused and the new count is returned so staff can be asked again.
   */
  async deEnrol(confirmedUnsent: number): Promise<{ ok: boolean; pending: number }> {
    await this.refreshQueueStats();
    if (this.queue.pending > Math.max(0, confirmedUnsent))
      return { ok: false, pending: this.queue.pending };
    this.keyboard?.stop();
    this.keyboard = null;
    await this.serialCapture?.stop();
    this.serialCapture = null;
    for (const t of [this.heartbeatTimer, this.syncTimer, this.rosterTimer])
      if (t !== null) clearTimeout(t);
    this.heartbeatTimer = this.syncTimer = this.rosterTimer = null;
    await this.store?.clearAll();
    this.meta = emptyMeta();
    this.hasher = null;
    this.sync = null;
    this.sequence = 0;
    this.queue = EMPTY_QUEUE;
    this.rosterSize = 0;
    this.presence = new LocalPresence(this.config.timeZone, this.now());
    this.applySettings(null);
    this.needsEnrolment = false;
    this.closeStaffSession();
    this.phase = 'enrol';
    this.setScreen('S0');
    return { ok: true, pending: 0 };
  }

  // ---------------------------------------------------------------------------------------------
  // Staff mode S11 (FR-012, Track 13 INT-12) and staff tools (WP-D3)
  // ---------------------------------------------------------------------------------------------

  /**
   * FR-012: staff mode is reached only through staff sign-in. The account must hold
   * `stations.status` for this station's center; a session that does not qualify is ended at once.
   * A role with a second factor continues with staffVerifyMfa. Nothing is stored.
   */
  async staffSignIn(login: string, password: string): Promise<StaffSignInResult> {
    if (this.phase !== 'running' || this.staffMode || this.disposed) return { kind: 'server' };
    // A new sign-in replaces any half-finished one (its password-only session is ended). From
    // now on a staff session in this browser is this start's own: no left-over check any more (a
    // check already on its way cannot end it: its sign-out would carry the wrong CSRF token).
    this.cancelStaffSignIn();
    this.lingeringChecked = true;
    const attempt = this.staffAuthAttempt;
    const outcome = await this.staffAuth.signIn(login, password);
    return this.afterStaffAuth(outcome, attempt);
  }

  async staffVerifyMfa(code: string): Promise<StaffSignInResult> {
    const csrf = this.pendingMfaCsrf;
    if (csrf === null || this.phase !== 'running' || this.disposed) return { kind: 'invalid' };
    const attempt = this.staffAuthAttempt;
    const outcome = await this.staffAuth.verifyMfa(code, csrf);
    if (outcome.kind === 'ok' && attempt === this.staffAuthAttempt) this.pendingMfaCsrf = null;
    return this.afterStaffAuth(outcome, attempt);
  }

  /**
   * The sign-in dialog was closed (Cancel, Escape or its own 1-minute close): end a half-finished
   * (password only) session, and make sure an answer still on its way never opens staff mode.
   */
  cancelStaffSignIn(): void {
    this.staffAuthAttempt += 1;
    const csrf = this.pendingMfaCsrf;
    this.pendingMfaCsrf = null;
    if (csrf !== null) void this.staffAuth.signOut(csrf).catch(() => false);
  }

  private async afterStaffAuth(
    outcome: StaffSignInOutcome | StaffMfaOutcome,
    attempt: number,
  ): Promise<StaffSignInResult> {
    if (attempt !== this.staffAuthAttempt || this.disposed) {
      // Stale answer: the dialog was closed meanwhile. Never open staff mode; end what was created.
      const csrf =
        outcome.kind === 'ok'
          ? outcome.me.csrf_token
          : outcome.kind === 'mfa' || outcome.kind === 'mfa_enrolment_required'
            ? outcome.csrf
            : null;
      if (csrf !== null) void this.staffAuth.signOut(csrf).catch(() => false);
      return { kind: 'server' };
    }
    switch (outcome.kind) {
      case 'mfa':
        this.pendingMfaCsrf = outcome.csrf;
        return { kind: 'mfa' };
      case 'mfa_enrolment_required':
        void this.staffAuth.signOut(outcome.csrf).catch(() => false);
        return { kind: 'mfa_setup_needed' };
      case 'invalid':
      case 'network':
      case 'server':
        return { kind: outcome.kind };
      case 'locked':
        return { kind: 'locked', retryAfterS: outcome.retryAfterS };
      case 'ok':
        break;
    }
    const me = outcome.me;
    const identity = this.meta.identity;
    if (me.must_change_password) {
      void this.staffAuth.signOut(me.csrf_token).catch(() => false);
      return { kind: 'password_change_needed' };
    }
    if (me.mfa_state !== 'verified' && me.mfa_state !== 'not_required') {
      void this.staffAuth.signOut(me.csrf_token).catch(() => false);
      return me.mfa_state === 'pending_enrolment'
        ? { kind: 'mfa_setup_needed' }
        : { kind: 'invalid' };
    }
    if (!identity || !mayOpenStation(me, identity.centerId)) {
      void this.staffAuth.signOut(me.csrf_token).catch(() => false);
      return { kind: 'not_allowed' };
    }
    if (this.disposed || this.phase !== 'running') {
      void this.staffAuth.signOut(me.csrf_token).catch(() => false);
      return { kind: 'server' };
    }
    this.staffSession = {
      csrf: me.csrf_token,
      displayName: me.display_name,
      canRemove: mayRemoveStation(me, identity.centerId),
    };
    this.openStaffMode();
    return { kind: 'ok' };
  }

  /** FR-012: end a staff session left in this browser by a reload or crash (once per start). */
  private endLingeringStaffSession(): void {
    if (this.lingeringChecked || this.lingeringCheckRunning || !this.isOnline()) return;
    this.lingeringCheckRunning = true;
    void this.staffAuth
      .endLingeringSession()
      .catch(() => 'network' as const)
      .then((result) => {
        this.lingeringCheckRunning = false;
        if (result !== 'network') this.lingeringChecked = true;
      });
  }

  private openStaffMode(): void {
    this.staffMode = true;
    this.assisting = false;
    // Staff are at the station: an open 'Assistance required' is handled (Track 13 S10).
    this.assistanceState = INITIAL_ASSISTANCE_STATE;
    this.frames.length = 0;
    this.keyboard?.reset();
    this.setScreen('S11');
    this.staffTouch();
  }

  /** Any staff interaction keeps staff mode open; it closes by itself after 2 minutes. */
  staffTouch(): void {
    if (!this.staffMode) return;
    if (this.staffIdleTimer !== null) clearTimeout(this.staffIdleTimer);
    this.staffIdleTimer = setTimeout(() => this.exitStaffMode(), TIMINGS.staffModeIdleMs);
  }

  /** Leaves staff mode (staff exit or automatic idle exit) and signs the staff member out. */
  exitStaffMode(): void {
    if (this.staffIdleTimer !== null) clearTimeout(this.staffIdleTimer);
    this.staffIdleTimer = null;
    if (!this.staffMode) return;
    this.closeStaffSession();
    this.lastStaffTest = null;
    // Track 13 S11: staff returns to kiosk -> S0, then Ready when healthy.
    this.setScreen('S0');
    this.updateReadyState(true);
  }

  private closeStaffSession(): void {
    const session = this.staffSession;
    this.staffSession = null;
    this.staffMode = false;
    this.assisting = false;
    if (this.staffIdleTimer !== null) clearTimeout(this.staffIdleTimer);
    this.staffIdleTimer = null;
    if (session) void this.staffAuth.signOut(session.csrf).catch(() => false);
  }

  /**
   * UX-024: staff help a student scan. The child screen comes back and each scan is a normal scan,
   * sent with `assisted: true` (same record as a self-scan, flagged 'assisted', never a failure).
   * Staff mode stays signed in; it still closes by itself after 2 minutes without a scan or touch.
   */
  startAssisting(): void {
    if (!this.staffMode || this.assisting) return;
    this.assisting = true;
    this.lastStaffTest = null;
    this.keyboard?.reset();
    this.staffTouch();
    this.setScreen('S0');
    this.updateReadyState(true);
  }

  /** Back from assisted scanning to the station settings (S11). */
  stopAssisting(): void {
    if (!this.staffMode || !this.assisting) return;
    this.assisting = false;
    this.frames.length = 0;
    this.staffTouch();
    this.setScreen('S11');
  }

  /** S10 is held until staff dismiss it (or 30 s pass). */
  dismissAssistance(): void {
    this.assistanceState = INITIAL_ASSISTANCE_STATE;
    if (this.screen.id === 'S10') this.updateReadyState(true);
  }

  async setScanner(mode: DeviceMode, baudRate: number): Promise<void> {
    this.staffTouch();
    const scanner: ScannerSettings = {
      mode: mode === 'web_serial' && this.deps.serial ? 'web_serial' : 'keyboard_wedge',
      baudRate:
        Number.isInteger(baudRate) && baudRate >= 1200 && baudRate <= 921_600 ? baudRate : 9600,
    };
    this.meta.scanner = scanner;
    await this.store?.putMeta({ scanner }).catch(() => undefined);
    this.verifiedAt = null; // A scanner change needs a new test-card check (FR-081).
    if (this.phase === 'running') await this.startCapture();
    this.emit();
  }

  /** Web Serial port grant; must be called from a click handler (user gesture). */
  async chooseSerialPort(): Promise<boolean> {
    this.staffTouch();
    if (!this.serialCapture) return false;
    try {
      return await this.serialCapture.choosePort();
    } catch {
      return false;
    } finally {
      this.emit();
    }
  }

  /** NFR-036: send again every event of the last 7 days (after a server restore). */
  async resendKept(): Promise<number> {
    this.staffTouch();
    if (!this.store) return 0;
    const since = new Date(this.now() - QUEUE.sentRetentionMs).toISOString();
    const sent = (await this.store.listSince(since)).filter((r) => r.state === 'sent');
    await this.store.updateEvents(sent.map((r) => ({ ...r, state: 'pending' as const })));
    await this.refreshQueueStats();
    this.scheduleSync(0);
    this.emit();
    return sent.length;
  }

  /**
   * Station update support (OPS-015, NFR-094; core/update.ts). What is still being processed and
   * when the last scan was received, so an update is never applied mid-scan.
   */
  updateGate(): { readonly inFlight: number; readonly lastScanAt: number | null } {
    return {
      inFlight: this.inFlight.size + this.frames.length + (this.busy ? 1 : 0),
      lastScanAt: this.lastScanAt,
    };
  }

  /**
   * Send the outbox now and report how many scans are still unsent (an optional update waits for
   * zero). An outdated build sends nothing: its scans are sent by the updated build.
   */
  async flushOutbox(): Promise<number> {
    const engine = this.ensureSync();
    if (engine && this.phase === 'running' && !this.needsEnrolment && !this.isOutdated()) {
      await engine.run();
    }
    await this.refreshQueueStats();
    this.emit();
    return this.queue.pending;
  }

  /** Report a crash-loop recovery (core/bootGuard.ts) in the next heartbeat (OPS-015). */
  noteRecovery(detail: StationEvent['detail']): void {
    this.addStationEvent('restarted', detail);
  }

  syncNow(): void {
    this.staffTouch();
    this.offlineUntil = 0;
    this.scheduleSync(0);
    this.scheduleHeartbeat(0);
  }

  diagnosticsText(): string {
    const s = this.buildSnapshot();
    return buildDiagnostics({
      generatedAt: new Date(this.now()).toISOString(),
      deviceId: s.identity?.deviceId ?? null,
      centerId: s.identity?.centerId ?? null,
      userAgent: this.deps.userAgent ?? globalThis.navigator?.userAgent ?? '-',
      online: s.online,
      scanner: s.scanner,
      webSerialSupported: s.serialSupported,
      readiness: s.readiness,
      storage: s.storage,
      queue: s.queue,
      rosterVersion: s.roster?.version ?? null,
      rosterSize: s.roster?.size ?? null,
      rosterFetchedAt: s.roster?.fetchedAt ?? null,
      clockOffsetS: s.clockOffsetS,
      lastHeartbeatOkAt: s.lastHeartbeatOkAt,
      configReceivedAt: s.configReceivedAt,
      partialFrames: s.partialFrames,
      outcomes: s.outcomes,
    });
  }

  /** For tests: wait until queued frames are processed. */
  get idle(): boolean {
    return !this.busy && this.frames.length === 0;
  }

  /** For tests and diagnostics: the outcome family a server outcome maps to. */
  static familyOfOutcome(outcome: ScanOutcome): string {
    return OUTCOME_FAMILY[outcome];
  }

  /** Server result as last shown (tests). */
  static isResultScreen(id: ScreenId): boolean {
    return RESULT_SCREENS.has(id);
  }
}

export type { ScanResult };
