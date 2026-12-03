import {
  SETTINGS,
  type ConfirmationMode,
  type LanguageOrder,
  type Locale,
  type ScanPattern,
  type SettingKey,
} from '@bkl/contracts';
import {
  compileScanValuePattern,
  DEFAULT_ASSISTANCE_CONFIG,
  ruleConfigFromSettings,
  scanValuePatternFromSettings,
  validateRuleConfig,
  type FrameAssemblerConfig,
  type RuleConfig,
  type ScanValueValidator,
} from '@bkl/domain';

/**
 * Station configuration (FR-034, DOC-016, DOC-010 §18, UX-001 timings).
 *
 * Center settings reach the station through the heartbeat response (`settings`, INTEGRATION_CONTRACTS
 * §5; only keys marked `station: true` in SETTINGS). Every value is validated with the same zod
 * schema the API uses; an invalid or missing value falls back to the provisional default, so a bad
 * configuration never stops scanning. The last good configuration is kept in the station store so
 * the station starts offline with the center's settings.
 */

export interface StationConfig {
  readonly confirmationMode: ConfirmationMode;
  readonly languageOrder: LanguageOrder;
  /** 0-100; 0 = silent (UX-006). */
  readonly volume: number;
  /** Success / already-done display time (about 3 s, FR-032). */
  readonly confirmationDisplayMs: number;
  readonly debounceMs: number;
  readonly scanPattern: ScanPattern;
  readonly frameTimeoutMs: number;
  readonly heartbeatIntervalS: number;
  /** FR-097: roster refresh period, never longer than 15 minutes while online. */
  readonly rosterRefreshS: number;
  /** NFR-031 / FR-100: oldest unsent scan older than this (while online) raises the alert. */
  readonly unsentAlertMs: number;
  readonly offlineQueueWarnPct: number;
  readonly silenceMin: number;
  /** FR-081: a test-card check keeps readiness 'Verified' this long (test_card_valid_min). */
  readonly testCardValidMin: number;
  readonly timeZone: string;
  /** Rule parameters for provisional offline interpretation only (FR-098, IMP-011). */
  readonly rules: RuleConfig;
  /** NFR-094: minimum station version the server accepts scans from (station_min_version). */
  readonly minStationVersion: string;
  /** OPS-015: local window for optional updates (station_update_from / _to; may span midnight). */
  readonly updateWindow: { readonly from: string; readonly to: string };
}

/** UX-001 / DOC-008 §6 provisional result timings that are not center settings. */
export const TIMINGS = Object.freeze({
  /** Ask-your-teacher family: 6-8 s (UX-001). */
  askTeacherMs: 7000,
  /** S9 temporary problem: about 8 s. */
  notSavedMs: 8000,
  /** S10 assistance: until staff dismiss or 30 s with no scan. */
  assistanceMs: 30_000,
  /** S2 processing indicator only after 1 s (UX-004). */
  processingIndicatorMs: 1000,
  /** FR-006: wait up to 3 s for the server, then confirm from the durable local queue. */
  serverWaitMs: 3000,
  /** FR-006 / CNF-30: 5 s without any durable save -> S9 'Not saved'. */
  notSavedDeadlineMs: 5000,
  /** FR-007: a different code presented while a result shows starts processing after 1 s. */
  nextCodeAfterMs: 1000,
  /** S12 idle dimmed after this long without a scan. */
  idleDimMs: 5 * 60_000,
  /** FR-009: return focus to the scan input within 1 s. */
  focusGuardMs: 500,
  /** FR-012: staff mode exits automatically after this long without staff interaction. */
  staffModeIdleMs: 2 * 60_000,
});

/** Durability and sync constants (NFR-036, FR-099, NFR-031, SCAN_BATCH_MAX). */
export const QUEUE = Object.freeze({
  /** NFR-036: sent events are kept 7 days for resend. */
  sentRetentionMs: 7 * 24 * 60 * 60_000,
  /** FR-099: sync starts within 60 s of reconnection; idle poll while events wait. */
  syncPollMs: 15_000,
  /** FR-099: backoff between failed sync attempts. */
  backoffBaseMs: 2000,
  backoffMaxMs: 60_000,
  /** A network failure marks the station offline for this long (fast local confirms, NFR-002). */
  offlineHoldMs: 30_000,
  /** Last-alive mark written at most this often (BR-ATT-019 downtime period). */
  aliveWriteMs: 60_000,
  /** Full roster at least this often even when deltas are available. */
  fullRosterEveryMs: 24 * 60 * 60_000,
});

export const DIAGNOSTIC_OUTCOMES_KEPT = 20;

/** Assistance trigger (FR-011): same code twice within 60 s, or several failures in a row. */
export const ASSISTANCE = DEFAULT_ASSISTANCE_CONFIG;

const DEFAULT_TIME_ZONE = 'Asia/Dhaka';

/** FR-097: the cached roster is refreshed at least every 15 minutes while online. */
export const ROSTER_REFRESH_MAX_S = 15 * 60;

function valueOf<K extends SettingKey>(settings: Record<string, unknown>, key: K) {
  const def = SETTINGS[key];
  const parsed = def.schema.safeParse(settings[key]);
  return (parsed.success ? parsed.data : def.default) as (typeof def)['default'];
}

function isTimeZone(tz: unknown): tz is string {
  if (typeof tz !== 'string' || tz.length === 0 || tz.length > 64) return false;
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** Build the station configuration from a heartbeat `settings` object (or the stored copy). */
export function stationConfigFromSettings(settings: Record<string, unknown> = {}): StationConfig {
  const ruleSettings = {
    arrival_guard_s: valueOf(settings, 'arrival_guard_s'),
    departure_guard_s: valueOf(settings, 'departure_guard_s'),
    multi_visit_policy: valueOf(settings, 'multi_visit_policy'),
    reentry_gap_s: valueOf(settings, 'reentry_gap_s'),
    max_stay_min: valueOf(settings, 'max_stay_min'),
    long_stay_min: valueOf(settings, 'long_stay_min'),
    clock_tolerance_s: valueOf(settings, 'clock_tolerance_s'),
  };
  let rules = ruleConfigFromSettings(ruleSettings);
  if (validateRuleConfig(rules).length > 0) {
    rules = ruleConfigFromSettings({
      arrival_guard_s: SETTINGS.arrival_guard_s.default,
      departure_guard_s: SETTINGS.departure_guard_s.default,
      multi_visit_policy: SETTINGS.multi_visit_policy.default,
      reentry_gap_s: SETTINGS.reentry_gap_s.default,
      max_stay_min: SETTINGS.max_stay_min.default,
      long_stay_min: SETTINGS.long_stay_min.default,
      clock_tolerance_s: SETTINGS.clock_tolerance_s.default,
    });
  }
  let scanPattern = valueOf(settings, 'scan_pattern');
  try {
    compileScanValuePattern(scanValuePatternFromSettings(scanPattern));
  } catch {
    scanPattern = SETTINGS.scan_pattern.default;
  }
  const timeZone = isTimeZone(settings.time_zone) ? settings.time_zone : DEFAULT_TIME_ZONE;
  return Object.freeze({
    confirmationMode: valueOf(settings, 'confirmation_mode'),
    languageOrder: valueOf(settings, 'language_order'),
    volume: valueOf(settings, 'volume'),
    confirmationDisplayMs: valueOf(settings, 'confirmation_display_ms'),
    debounceMs: valueOf(settings, 'debounce_ms'),
    scanPattern,
    frameTimeoutMs: valueOf(settings, 'scanner_frame_timeout_ms'),
    heartbeatIntervalS: valueOf(settings, 'heartbeat_interval_s'),
    rosterRefreshS: Math.min(ROSTER_REFRESH_MAX_S, valueOf(settings, 'roster_refresh_s')),
    // unsent_alert_min (station setting): same threshold as the server's `unsent` attention item.
    unsentAlertMs: valueOf(settings, 'unsent_alert_min') * 60_000,
    offlineQueueWarnPct: valueOf(settings, 'offline_queue_warn_pct'),
    silenceMin: valueOf(settings, 'silence_min'),
    testCardValidMin: valueOf(settings, 'test_card_valid_min'),
    timeZone,
    rules,
    minStationVersion: valueOf(settings, 'station_min_version'),
    updateWindow: Object.freeze({
      from: valueOf(settings, 'station_update_from'),
      to: valueOf(settings, 'station_update_to'),
    }),
  });
}

export const DEFAULT_STATION_CONFIG: StationConfig = stationConfigFromSettings({});

/** Keyboard-wedge frame assembler settings (FR-002, DOC-016 §11, HW-002). */
export function frameConfigOf(config: StationConfig): FrameAssemblerConfig {
  return {
    terminators: ['Enter'],
    interKeyTimeoutMs: config.frameTimeoutMs,
    // A frame may carry the configured prefix/suffix around the longest allowed code.
    maxFrameLength: Math.min(
      64,
      config.scanPattern.max_length +
        config.scanPattern.strip_prefix.length +
        config.scanPattern.strip_suffix.length,
    ),
  };
}

/** Compiled FR-003 validator for the configured pattern (falls back to the default pattern). */
export function scanValidatorOf(config: StationConfig): ScanValueValidator {
  return compileScanValuePattern(scanValuePatternFromSettings(config.scanPattern));
}

/** The languages shown on the child screen, in order (FR-034, FR-107: Bangla first by default). */
export function languagesOf(order: LanguageOrder): readonly Locale[] {
  switch (order) {
    case 'bn,en':
      return ['bn', 'en'];
    case 'en,bn':
      return ['en', 'bn'];
    case 'bn':
      return ['bn'];
    case 'en':
      return ['en'];
  }
}
