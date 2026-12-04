import { z } from 'zod';
import {
  CONFIRMATION_MODES,
  LANGUAGE_ORDERS,
  LOCALES,
  MULTI_VISIT_POLICIES,
  STUDENT_SYMBOLS,
} from './enums.ts';

/**
 * Configuration keys (DOC-013 21.18, FR-069, FR-034, DATA-016). Values are stored as versioned rows in
 * `configuration` (center_id null = global default). Defaults below are seeded by migration and are
 * PROVISIONAL (OQ-006, OQ-018, OQ-021) unless marked otherwise: BKL changes values through settings,
 * not code (IMP-019).
 *
 * `scope`:
 *   - 'center'  : may be overridden per center (global row is the default).
 *   - 'global'  : one value for the whole system.
 * `editableBy`:
 *   - 'center_lead' : Center Lead may change it for own center within HQ limits (settings.write_limited).
 *   - 'hq_admin'    : HQ Administrator only (settings.write).
 *   - 'system'      : Technical Administrator (settings.system) or HQ Administrator.
 */

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Expected HH:MM (24 h)');

export const scanPatternSchema = z.strictObject({
  /** Regular expression (anchored) of allowed characters after stripping/case rule. */
  allowed: z.string().min(1).max(200),
  min_length: z.number().int().min(1).max(64),
  max_length: z.number().int().min(1).max(64),
  strip_prefix: z.string().max(16),
  strip_suffix: z.string().max(16),
  case_rule: z.enum(['preserve', 'upper', 'lower']),
  /** Schemes implemented by `compileScanValuePattern` in @bkl/domain: Luhn (mod 10) and Luhn mod 36. */
  check_digit: z.enum(['none', 'luhn', 'luhn_mod36']),
});
export type ScanPattern = z.infer<typeof scanPatternSchema>;

interface SettingDefinition<S extends z.ZodType> {
  schema: S;
  default: z.infer<S>;
  scope: 'center' | 'global';
  editableBy: 'center_lead' | 'hq_admin' | 'system';
  /** Shown to the station in heartbeat responses. */
  station: boolean;
  unit?: string;
  source: string;
  provisional: boolean;
}

const def = <S extends z.ZodType>(d: SettingDefinition<S>): SettingDefinition<S> => d;

export const SETTINGS = {
  // --- Attendance rules (per center) -------------------------------------------------------------
  arrival_guard_s: def({
    // Upper bound matches RULE_CONFIG_RANGES in @bkl/domain (Track 9 §8: guards stay below a 30 min visit).
    schema: z.number().int().min(30).max(1800),
    default: 300,
    scope: 'center',
    editableBy: 'hq_admin',
    station: true,
    unit: 's',
    source: 'BR-ATT-007 / DOC-005: arrival guard 5 min',
    provisional: true,
  }),
  departure_guard_s: def({
    schema: z.number().int().min(30).max(1800),
    default: 120,
    scope: 'center',
    editableBy: 'hq_admin',
    station: true,
    unit: 's',
    source: 'BR-ATT-010 / DOC-005: departure guard 2 min',
    provisional: true,
  }),
  debounce_ms: def({
    schema: z.number().int().min(500).max(10000),
    default: 2000,
    scope: 'center',
    editableBy: 'hq_admin',
    station: true,
    unit: 'ms',
    source: 'BR-ATT-016 / DOC-016 §12: about 2 s',
    provisional: true,
  }),
  multi_visit_policy: def({
    schema: z.enum(MULTI_VISIT_POLICIES),
    default: 'P2',
    scope: 'center',
    editableBy: 'hq_admin',
    station: true,
    source: 'BR-ATT-011: P2 proposed default (OQ-018)',
    provisional: true,
  }),
  reentry_gap_s: def({
    schema: z.number().int().min(60).max(7200),
    default: 900,
    scope: 'center',
    editableBy: 'hq_admin',
    station: true,
    unit: 's',
    source: 'BR-ATT-011 P3: re-entry merged within a gap (e.g. 15 min)',
    provisional: true,
  }),
  day_close_local: def({
    schema: hhmm,
    default: '00:00',
    scope: 'center',
    editableBy: 'hq_admin',
    station: false,
    source: 'BR-ATT-015: day close at local midnight Asia/Dhaka',
    provisional: true,
  }),
  closing_time_local: def({
    // BR-ATT-006 / BR-ATT-014 / FR-026: past the center's closing time on the visit's day an Open
    // visit shows 'Presence uncertain' (as after the long-stay threshold). Null = no closing time
    // (only the long-stay threshold applies) until BKL sets center hours (OQ-017).
    schema: hhmm.nullable(),
    default: null,
    scope: 'center',
    editableBy: 'center_lead',
    station: false,
    source:
      "BR-ATT-006 / BR-ATT-014: 'Presence uncertain' past the long-stay threshold or the center closing time; closing time is a BKL input (OQ-017)",
    provisional: true,
  }),
  long_stay_min: def({
    schema: z.number().int().min(30).max(720),
    default: 180,
    scope: 'center',
    editableBy: 'center_lead',
    station: false,
    unit: 'min',
    source: 'BR-ATT-014 / FR-026 / TC-DAY-003: long-stay threshold 3 h (example)',
    provisional: true,
  }),
  max_stay_min: def({
    schema: z.number().int().min(30).max(720),
    default: 180,
    scope: 'center',
    editableBy: 'hq_admin',
    station: true,
    unit: 'min',
    source: 'BR-ATT-008: maximum stay per center (example 3 h)',
    provisional: true,
  }),
  silence_min: def({
    schema: z.number().int().min(1).max(240),
    default: 10,
    scope: 'center',
    editableBy: 'center_lead',
    station: true,
    unit: 'min',
    source: 'NFR-105 / BR-ATT-020: silent-station alert after 10 min',
    provisional: true,
  }),
  clock_tolerance_s: def({
    schema: z.number().int().min(5).max(3600),
    default: 60,
    scope: 'center',
    editableBy: 'hq_admin',
    station: true,
    unit: 's',
    source: 'BR-ATT-031 / DOC-005: clock tolerance 60 s',
    provisional: true,
  }),

  // --- Station confirmation (per center, FR-034) -------------------------------------------------
  confirmation_mode: def({
    schema: z.enum(CONFIRMATION_MODES),
    default: 'short_name',
    scope: 'center',
    editableBy: 'center_lead',
    station: true,
    source: 'FR-034 / DOC-007: short display name, personal symbol or generic (OQ-021)',
    provisional: true,
  }),
  language_order: def({
    schema: z.enum(LANGUAGE_ORDERS),
    default: 'bn,en',
    scope: 'center',
    editableBy: 'center_lead',
    station: true,
    source: 'FR-034 / DOC-052: Bangla first',
    provisional: true,
  }),
  volume: def({
    schema: z.number().int().min(0).max(100),
    default: 60,
    scope: 'center',
    editableBy: 'center_lead',
    station: true,
    unit: '%',
    source: 'FR-034 / UX-006: volume adjustable to zero per center',
    provisional: true,
  }),
  confirmation_display_ms: def({
    schema: z.number().int().min(1500).max(10000),
    default: 3000,
    scope: 'center',
    editableBy: 'hq_admin',
    station: true,
    unit: 'ms',
    source: 'DOC-017 §3: short display name for about 3 s',
    provisional: true,
  }),

  // --- Scanner / station (DOC-016) ---------------------------------------------------------------
  scan_pattern: def({
    schema: scanPatternSchema,
    default: {
      allowed: '^[A-Za-z0-9_-]+$',
      min_length: 4,
      max_length: 64,
      strip_prefix: '',
      strip_suffix: '',
      case_rule: 'preserve',
      check_digit: 'none',
    },
    scope: 'center',
    editableBy: 'hq_admin',
    station: true,
    source: 'FR-003 / DOC-016 §11: real pattern set after BKL worksheet samples (OQ-001)',
    provisional: true,
  }),
  scanner_frame_timeout_ms: def({
    schema: z.number().int().min(20).max(2000),
    default: 100,
    scope: 'center',
    editableBy: 'system',
    station: true,
    unit: 'ms',
    source: 'DOC-016 §11: discard partial frames after a timeout (bench-tuned, DOC-043)',
    provisional: true,
  }),
  heartbeat_interval_s: def({
    schema: z.number().int().min(15).max(600),
    default: 60,
    scope: 'global',
    editableBy: 'system',
    station: true,
    unit: 's',
    source: 'DOC-016 §10: heartbeat every 60 s',
    provisional: false,
  }),
  station_stale_after_s: def({
    schema: z.number().int().min(30).max(3600),
    default: 120,
    scope: 'global',
    editableBy: 'system',
    station: false,
    unit: 's',
    source: 'NFR-017: warning within 1 min of a missed heartbeat',
    provisional: true,
  }),
  roster_refresh_s: def({
    schema: z.number().int().min(60).max(3600),
    default: 900,
    scope: 'global',
    editableBy: 'system',
    station: true,
    unit: 's',
    source: 'SRS-OFF-01 / NFR Option B: roster refreshed at least every 15 min',
    provisional: false,
  }),
  offline_queue_warn_pct: def({
    schema: z.number().int().min(10).max(100),
    default: 80,
    scope: 'global',
    editableBy: 'system',
    station: true,
    unit: '%',
    source: 'SRS-OFF-01: warn at 80%',
    provisional: false,
  }),
  idempotency_ttl_h: def({
    schema: z.number().int().min(24).max(72),
    default: 48,
    scope: 'global',
    editableBy: 'system',
    station: false,
    unit: 'h',
    source: 'API-004 / DOC-015 §15: keys retained 24-72 h',
    provisional: true,
  }),

  // --- HQ limits for lead-editable settings (FR-034 "within limits set by HQ") ------------------
  allowed_confirmation_modes: def({
    schema: z.array(z.enum(CONFIRMATION_MODES)).min(1),
    default: ['generic', 'symbol', 'short_name'],
    scope: 'global',
    editableBy: 'hq_admin',
    station: false,
    source: 'FR-034: confirmation mode within HQ limits',
    provisional: true,
  }),
  allowed_student_symbols: def({
    // FR-034 / OQ-021: the personal symbols staff may give a student (mode 'symbol'). HQ removes a
    // symbol here after the educator review (DOC-052 §11); a student keeps a removed symbol until it
    // is changed, but it can no longer be chosen.
    schema: z
      .array(z.enum(STUDENT_SYMBOLS))
      .min(1)
      .refine((v) => new Set(v).size === v.length, 'A symbol may be listed once'),
    default: [...STUDENT_SYMBOLS],
    scope: 'global',
    editableBy: 'hq_admin',
    station: false,
    source:
      'FR-034 / DOC-052 §11: personal symbols are literal, culturally neutral pictures (OQ-021)',
    provisional: true,
  }),
  volume_max: def({
    schema: z.number().int().min(0).max(100),
    default: 100,
    scope: 'global',
    editableBy: 'hq_admin',
    station: false,
    unit: '%',
    source: 'FR-034: volume within HQ limits',
    provisional: true,
  }),
  long_stay_min_range: def({
    schema: z.strictObject({ min: z.number().int().min(30), max: z.number().int().max(720) }),
    default: { min: 60, max: 480 },
    scope: 'global',
    editableBy: 'hq_admin',
    station: false,
    unit: 'min',
    source: 'FR-069: center lead within HQ limits',
    provisional: true,
  }),
  silence_min_range: def({
    schema: z.strictObject({ min: z.number().int().min(1), max: z.number().int().max(240) }),
    default: { min: 5, max: 60 },
    scope: 'global',
    editableBy: 'hq_admin',
    station: false,
    unit: 'min',
    source: 'FR-069: center lead within HQ limits',
    provisional: true,
  }),

  // --- Access and sessions (global) --------------------------------------------------------------
  session_idle_timeout_min: def({
    schema: z.number().int().min(5).max(15),
    default: 15,
    scope: 'global',
    editableBy: 'hq_admin',
    station: false,
    unit: 'min',
    source: 'FR-074 / SEC-007: lock after 15 min idle (may only be shortened)',
    provisional: false,
  }),
  session_absolute_timeout_h: def({
    schema: z.number().int().min(1).max(12),
    default: 12,
    scope: 'global',
    editableBy: 'hq_admin',
    station: false,
    unit: 'h',
    source: 'FR-074: end after 12 h absolute',
    provisional: false,
  }),
  lockout_threshold: def({
    schema: z.number().int().min(3).max(20),
    default: 5,
    scope: 'global',
    editableBy: 'system',
    station: false,
    source: 'SEC-012 / API-007: throttling and lockout (threshold not fixed by the documents)',
    provisional: true,
  }),
  lockout_window_min: def({
    schema: z.number().int().min(1).max(1440),
    default: 15,
    scope: 'global',
    editableBy: 'system',
    station: false,
    unit: 'min',
    source: 'SEC-012: failed attempts counted within this window',
    provisional: true,
  }),
  lockout_duration_min: def({
    schema: z.number().int().min(1).max(1440),
    default: 15,
    scope: 'global',
    editableBy: 'system',
    station: false,
    unit: 'min',
    source: 'SEC-012: temporary lockout duration',
    provisional: true,
  }),
  ip_failure_limit: def({
    schema: z.number().int().min(5).max(1000),
    default: 30,
    scope: 'global',
    editableBy: 'system',
    station: false,
    source: 'SEC-012 / T-16: per-address throttling of failed sign-ins within the lockout window',
    provisional: true,
  }),
  break_glass_max_min: def({
    schema: z.number().int().min(15).max(240),
    default: 120,
    scope: 'global',
    editableBy: 'hq_admin',
    station: false,
    unit: 'min',
    source: 'FR-077: time-limited break-glass access',
    provisional: true,
  }),
  staff_history_days: def({
    schema: z.number().int().min(1).max(366),
    default: 30,
    scope: 'global',
    editableBy: 'hq_admin',
    station: false,
    unit: 'days',
    source: 'DOC-017 §9: Center Staff view history of the last 30 days',
    provisional: true,
  }),

  // --- Retention (global, DOC-013 §18 / DOC-017 §17; all pending BKL and counsel, OQ-016) --------
  retention_attendance_years: def({
    schema: z.number().int().min(1).max(20),
    default: 3,
    scope: 'global',
    editableBy: 'hq_admin',
    station: false,
    unit: 'years',
    source: 'DOC-013 §18: 3 years online then archive (CNF-27 placeholder)',
    provisional: true,
  }),
  retention_audit_years: def({
    schema: z.number().int().min(1).max(20),
    default: 5,
    scope: 'global',
    editableBy: 'hq_admin',
    station: false,
    unit: 'years',
    source: 'DOC-013 §18 / DOC-017 §15: 5 years proposed (OQ-016)',
    provisional: true,
  }),
  retention_rejected_scans_days: def({
    schema: z.number().int().min(7).max(3650),
    default: 90,
    scope: 'global',
    editableBy: 'hq_admin',
    station: false,
    unit: 'days',
    source: 'DOC-013 §18: rejected scans shorter (e.g. 90 days)',
    provisional: true,
  }),
  retention_export_log_days: def({
    schema: z.number().int().min(365).max(3650),
    default: 365,
    scope: 'global',
    editableBy: 'hq_admin',
    station: false,
    unit: 'days',
    source: 'DOC-013 §18: export/access log at least 1 year',
    provisional: true,
  }),
  export_link_ttl_h: def({
    schema: z.number().int().min(1).max(168),
    default: 24,
    scope: 'global',
    editableBy: 'hq_admin',
    station: false,
    unit: 'h',
    source: 'IMP-017 / API-020: downloads expire (default 24 h)',
    provisional: true,
  }),
  live_feed_retention_h: def({
    schema: z.number().int().min(1).max(168),
    default: 24,
    scope: 'global',
    editableBy: 'system',
    station: false,
    unit: 'h',
    source: 'IMP-012: live_feed replay retention 24 h',
    provisional: false,
  }),

  // --- Student register (seeded by migration 0020) -----------------------------------------------
  consent_gate: def({
    schema: z.boolean(),
    default: false,
    scope: 'global',
    editableBy: 'hq_admin',
    station: false,
    source:
      'FR-114 / PRV-002: a student without a consent reference cannot be activated or scanned when ON',
    provisional: true,
  }),

  // --- Station monitoring (seeded by migration 0030, WP-C8) --------------------------------------
  class_hours: def({
    // Weekly class windows (ISO weekday 1 = Monday .. 7 = Sunday, local time). null = not configured:
    // a class session is then the time while at least one child is present (OQ-017 open).
    schema: z
      .array(
        z
          .strictObject({
            days: z.array(z.number().int().min(1).max(7)).min(1).max(7),
            from: hhmm,
            to: hhmm,
          })
          .refine((w) => w.from < w.to, 'A class window ends after it starts (same day)'),
      )
      .max(14)
      .nullable(),
    default: null,
    scope: 'center',
    editableBy: 'center_lead',
    station: false,
    source:
      'FR-082 / NFR-105: silence and readiness alerts only during class sessions; class hours are a BKL input (OQ-017)',
    provisional: true,
  }),
  unsent_alert_min: def({
    schema: z.number().int().min(5).max(240),
    default: 30,
    scope: 'global',
    editableBy: 'system',
    station: true,
    unit: 'min',
    source: 'FR-100 / NFR-031 / NFR-106: alert when the oldest unsent scan is older than 30 min',
    provisional: false,
  }),
  test_card_valid_min: def({
    schema: z.number().int().min(15).max(1440),
    default: 240,
    scope: 'center',
    editableBy: 'hq_admin',
    station: true,
    unit: 'min',
    source:
      "FR-081 / DOC-016 §9: readiness 'Verified' for the configured window after a test-card scan (window not fixed by the documents)",
    provisional: true,
  }),

  // --- Corrections and reporting periods (seeded by migration 0040, WP-C10/C11) ------------------
  correction_undo_s: def({
    schema: z.number().int().min(5).max(60),
    default: 10,
    scope: 'global',
    editableBy: 'hq_admin',
    station: false,
    unit: 's',
    source: 'FR-052 / DOC-027 §4: routine corrections offer a 10-second undo',
    provisional: true,
  }),
  period_lock_reminder_day: def({
    schema: z.number().int().min(1).max(28),
    default: 5,
    scope: 'global',
    editableBy: 'hq_admin',
    station: false,
    unit: 'day of month',
    source:
      'FR-051 / BR-ATT-027: remind to lock the previous month from this day (reminder day per BKL)',
    provisional: true,
  }),

  // --- Reporting (seeded by migration 0050, WP-C13/C14) ------------------------------------------
  summary_incomplete_counts_as_attended: def({
    schema: z.boolean(),
    default: true,
    scope: 'global',
    editableBy: 'hq_admin',
    station: false,
    source:
      'BR-ATT-036 / FR-056 / DOC-019 §16: an Incomplete visit counts as an attended day unless BKL decides otherwise (OQ-020)',
    provisional: true,
  }),

  // --- Privacy and retention operations (seeded by migration 0060, WP-C15) -----------------------
  retention_purge_enabled: def({
    schema: z.boolean(),
    default: false,
    scope: 'global',
    editableBy: 'hq_admin',
    station: false,
    source:
      'OPS-027 / NFR-060: purge jobs delete only after BKL sets the periods (OQ-016); until then they report',
    provisional: true,
  }),
  retention_station_log_days: def({
    schema: z.number().int().min(30).max(365),
    default: 90,
    scope: 'global',
    editableBy: 'hq_admin',
    station: false,
    unit: 'days',
    source: 'DOC-013 §18: application and station logs 30-90 days',
    provisional: true,
  }),
  dsr_response_days: def({
    schema: z.number().int().min(1).max(30),
    default: 30,
    scope: 'global',
    editableBy: 'hq_admin',
    station: false,
    unit: 'days',
    source: 'NFR-061 / PRV-006 / DOC-050 §13: data-subject requests answered within 30 days',
    provisional: true,
  }),

  // --- Station version compatibility and updates (seeded by migration 0100) ---------------------
  station_min_version: def({
    // Semantic version (see ./station-version.ts). Raised only when the whole fleet has moved and
    // the server no longer needs the older format (OPS-004: at least two releases).
    schema: z
      .string()
      .max(40)
      .regex(
        /^(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/,
        'Expected a semantic version such as 1.4.0',
      ),
    default: '0.1.0',
    scope: 'global',
    editableBy: 'system',
    station: true,
    source:
      'NFR-094 / OPS-015 / Track 20 NFR-MNT-002: a station older than the minimum supported version cannot submit scans',
    provisional: false,
  }),
  station_update_from: def({
    schema: hhmm,
    default: '21:30',
    scope: 'global',
    editableBy: 'system',
    station: true,
    source:
      'OPS-015: stations apply optional updates only inside the update window, never during operating hours (infra/release/station-versions.json)',
    provisional: true,
  }),
  station_update_to: def({
    schema: hhmm,
    default: '07:30',
    scope: 'global',
    editableBy: 'system',
    station: true,
    source: 'OPS-015: end of the station update window (local time; may span midnight)',
    provisional: true,
  }),

  // --- Visiting (seeded by migration 0202) -----------------------------------------------------
  visiting_allowed: def({
    // BR-ATT-004 / FR-017 / OQ-019: when on, staff may record a guest visit (manual arrival and
    // departure) for an active student of another center, with a mandatory reason; the visit is
    // flagged 'guest' and needs review. Scans of other-center students stay rejected either way.
    schema: z.boolean(),
    default: false,
    scope: 'center',
    editableBy: 'hq_admin',
    station: false,
    source: 'BR-ATT-004 / FR-017: Visiting allowed: No (default) until BKL decides (OQ-019)',
    provisional: true,
  }),

  // --- Staff interface (seeded by migration 0140) -----------------------------------------------
  staff_default_locale: def({
    // FR-106: language of the staff interface for a user who has not chosen one yet. A user's own
    // choice (sign-in page or header, PATCH /users/me) always wins over this default.
    schema: z.enum(LOCALES),
    default: 'bn',
    scope: 'center',
    editableBy: 'center_lead',
    station: false,
    source: 'FR-106 / DOC-052: Bangla and English staff interface with a per-center default',
    provisional: true,
  }),
} as const;

export type SettingKey = keyof typeof SETTINGS;
export const SETTING_KEYS = Object.keys(SETTINGS) as SettingKey[];
export type SettingValue<K extends SettingKey> = z.infer<(typeof SETTINGS)[K]['schema']>;
export type SettingValues = { [K in SettingKey]: SettingValue<K> };

export const CENTER_SETTING_KEYS = SETTING_KEYS.filter((k) => SETTINGS[k].scope === 'center');
export const GLOBAL_SETTING_KEYS = SETTING_KEYS.filter((k) => SETTINGS[k].scope === 'global');
export const STATION_SETTING_KEYS = SETTING_KEYS.filter((k) => SETTINGS[k].station);

export function defaultSettings(): SettingValues {
  const out: Record<string, unknown> = {};
  for (const k of SETTING_KEYS) out[k] = JSON.parse(JSON.stringify(SETTINGS[k].default)) as unknown;
  return out as SettingValues;
}

export function isSettingKey(key: string): key is SettingKey {
  return Object.prototype.hasOwnProperty.call(SETTINGS, key);
}
