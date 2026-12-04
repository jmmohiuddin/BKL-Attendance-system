#!/usr/bin/env node
/**
 * Generate docs/admin/settings-reference.md from the settings catalogue in
 * packages/contracts/src/settings.ts (WP-J3: "settings with every key + default + who may change it").
 *
 *   node docs/admin/generate-settings-reference.mjs           # write settings-reference.md
 *   node docs/admin/generate-settings-reference.mjs --check   # exit 1 when it is stale
 *
 * Keys, defaults, ranges, scope, editor, station flag, unit, source and provisional status come from
 * the catalogue itself. Only the plain-language description and the grouping are written here; the
 * script fails when a catalogue key has no description (a new setting must be documented) or a
 * description names a key that no longer exists.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const CONTRACTS = join(ROOT, 'packages/contracts');
const OUT = join(HERE, 'settings-reference.md');

const GROUPS = [
  ['attendance', 'Attendance rules'],
  ['station', 'Station behaviour'],
  ['limits', 'HQ limits for Center Leads'],
  ['security', 'Sign-in and sessions'],
  ['workflow', 'Corrections, reporting and exports'],
  ['privacy', 'Privacy and retention'],
  ['technical', 'Technical'],
];

/** key -> [group, description]. Descriptions say what the setting changes, in plain language. */
const DESCRIPTIONS = {
  arrival_guard_s: [
    'attendance',
    'After an arrival, a second scan of the same student within this time is ignored as a repeat instead of being read as a departure.',
  ],
  departure_guard_s: [
    'attendance',
    'After a departure, a new scan within this time is ignored as a repeat instead of opening a new visit.',
  ],
  debounce_ms: [
    'station',
    'The station suppresses identical reads of the same code within this time (scanner double reads). Suppressed reads are still sent and logged.',
  ],
  multi_visit_policy: [
    'attendance',
    'How a student who leaves and comes back on the same day is recorded: P1 one visit per day, P2 several visits, P3 re-entry within `reentry_gap_s` merged into one visit, P4 several visits, each later one flagged for review (BR-ATT-011).',
  ],
  reentry_gap_s: [
    'attendance',
    'With policy P3: a new arrival within this time after a departure continues the earlier visit.',
  ],
  day_close_local: [
    'attendance',
    'Local time (Asia/Dhaka) at which the day is closed: visits still open become Incomplete and are flagged for review.',
  ],
  long_stay_min: [
    'attendance',
    'A visit open longer than this appears in Needs attention as a long stay.',
  ],
  closing_time_local: [
    'attendance',
    "The center's closing time (local time, HH:MM). Past it, a visit still open on that day shows 'Presence not certain' on Today, as it does after `long_stay_min`. Empty: no closing time, only `long_stay_min` applies (center hours are a BKL input, OQ-017).",
  ],
  visiting_allowed: [
    'attendance',
    "On: staff may record a guest visit (arrival and departure entered by hand, with a reason) for an active student of another center; the visit is flagged as a guest visit for review. Scans of another center's students are refused either way. Off by default until BKL decides (OQ-019).",
  ],
  max_stay_min: [
    'attendance',
    'A departure that makes the visit longer than this is still recorded, but the visit is flagged `long_stay` and needs review.',
  ],
  silence_min: [
    'station',
    'During class hours, an online station that has received no scan and no test-card scan for this long raises a silent-station alert (a station without heartbeats is reported offline instead).',
  ],
  clock_tolerance_s: [
    'station',
    'A station clock that differs from server time by more than this flags its scans `clock_offset` for review.',
  ],
  confirmation_mode: [
    'station',
    'What the station shows after a scan: `short_name` (short display name), `symbol` (personal symbol) or `generic` (no personal data).',
  ],
  language_order: [
    'station',
    'Language order of station messages: Bangla and English, either first, or one language only.',
  ],
  volume: ['station', 'Station sound volume; 0 is silent.'],
  confirmation_display_ms: ['station', 'How long the station shows the scan result.'],
  scan_pattern: [
    'station',
    'Accepted code format: allowed characters, length, prefix and suffix to strip, case rule and check digit. Values that do not match are refused at the station and at the server.',
  ],
  scanner_frame_timeout_ms: [
    'station',
    'Keyboard-wedge scanners type a code as keystrokes; a frame not completed within this time is discarded as partial.',
  ],
  heartbeat_interval_s: [
    'station',
    'How often a station reports its status. Alerting station events are sent at once.',
  ],
  station_stale_after_s: [
    'station',
    'During class hours, a station without a heartbeat for this long is reported offline on staff screens.',
  ],
  roster_refresh_s: [
    'station',
    'How often a station refreshes its hashed roster for offline feedback.',
  ],
  offline_queue_warn_pct: [
    'station',
    'The station warns when its offline queue uses this share of the browser storage quota.',
  ],
  unsent_alert_min: [
    'station',
    'An alert is raised when the oldest unsent scan on a station is older than this.',
  ],
  test_card_valid_min: [
    'station',
    'After a test-card scan the station shows its readiness as Verified for this long.',
  ],
  station_min_version: [
    'station',
    'Oldest station software version allowed to submit scans. Older stations get 426 `station-outdated` and keep their queue until updated.',
  ],
  station_update_from: [
    'station',
    'Start of the daily window (local time) in which stations may apply updates.',
  ],
  station_update_to: [
    'station',
    'End of the station update window (local time; the window may span midnight).',
  ],
  class_hours: [
    'station',
    'Class sessions of the center (days and times). Silence and readiness alerts are raised only inside class hours; empty means no hours are configured.',
  ],
  allowed_confirmation_modes: [
    'limits',
    'Confirmation modes a Center Lead may choose for the own center.',
  ],
  allowed_student_symbols: [
    'limits',
    'Personal symbols staff may give a student (confirmation mode `symbol`). A student keeps a symbol removed here until it is changed, but it can no longer be chosen.',
  ],
  staff_default_locale: [
    'technical',
    'Language of the staff interface for a user who has not chosen one yet. A user’s own choice always wins.',
  ],
  volume_max: ['limits', 'Highest volume a Center Lead may set.'],
  long_stay_min_range: ['limits', 'Range within which a Center Lead may set `long_stay_min`.'],
  silence_min_range: ['limits', 'Range within which a Center Lead may set `silence_min`.'],
  session_idle_timeout_min: [
    'security',
    'A staff session is ended after this long without activity. It may only be shortened (FR-074).',
  ],
  session_absolute_timeout_h: [
    'security',
    'A staff session ends this long after sign-in, whatever the activity.',
  ],
  lockout_threshold: [
    'security',
    'Failed sign-ins on one account within `lockout_window_min` that lock the account.',
  ],
  lockout_window_min: ['security', 'Window in which failed sign-ins are counted.'],
  lockout_duration_min: ['security', 'How long a locked account stays locked.'],
  ip_failure_limit: [
    'security',
    'Failed sign-ins from one network address within the lockout window before that address is throttled.',
  ],
  break_glass_max_min: [
    'security',
    'Longest break-glass grant an HQ Administrator can give (hard ceiling 240 minutes in code).',
  ],
  staff_history_days: ['workflow', 'How far back Center Staff may view attendance history.'],
  correction_undo_s: ['workflow', 'How long a routine correction can be undone by its author.'],
  period_lock_reminder_day: [
    'workflow',
    'From this day of the month, Center Leads are reminded to lock the previous month.',
  ],
  summary_incomplete_counts_as_attended: [
    'workflow',
    'Whether an Incomplete visit (no departure) counts as an attended day in the Monthly Student Summary.',
  ],
  export_link_ttl_h: ['workflow', 'How long an export file can be downloaded.'],
  consent_gate: [
    'privacy',
    'When on, a student without a consent reference cannot be activated and is not scannable.',
  ],
  dsr_response_days: ['privacy', 'Due date of a data-subject request, counted from receipt.'],
  retention_purge_enabled: [
    'privacy',
    'When off, retention jobs only report what they would delete. Turn on only after BKL has set the retention periods.',
  ],
  retention_attendance_years: ['privacy', 'How long attendance records are kept.'],
  retention_audit_years: ['privacy', 'How long the audit log is kept.'],
  retention_rejected_scans_days: ['privacy', 'How long rejected scans are kept.'],
  retention_export_log_days: ['privacy', 'How long the export and access log is kept.'],
  retention_station_log_days: ['privacy', 'How long station status logs are kept.'],
  idempotency_ttl_h: [
    'technical',
    'How long the server remembers request keys, so a resent scan or correction is not applied twice.',
  ],
  live_feed_retention_h: [
    'technical',
    'How long live events are kept for replay to reconnecting staff screens.',
  ],
};

const ROLE = {
  center_lead: 'Center Lead',
  hq_admin: 'HQ Administrator',
  technical_admin: 'Technical Administrator',
};

function whoMayChange(def) {
  if (def.scope === 'center') {
    if (def.editableBy === 'center_lead') {
      return `${ROLE.center_lead} (own center, within HQ limits); ${ROLE.hq_admin} (global default and any center)`;
    }
    if (def.editableBy === 'system') {
      return `${ROLE.technical_admin} or ${ROLE.hq_admin} (global default and any center)`;
    }
    return `${ROLE.hq_admin} (global default and any center)`;
  }
  if (def.editableBy === 'system') return `${ROLE.technical_admin} or ${ROLE.hq_admin}`;
  return ROLE.hq_admin;
}

const code = (v) => `\`${String(v).replace(/\|/g, '\\|')}\``;

function allowed(js) {
  if (js.enum) return js.enum.map(code).join(', ');
  if (js.type === 'boolean') return '`true`, `false`';
  if (js.type === 'integer' || js.type === 'number') {
    const max = js.maximum >= Number.MAX_SAFE_INTEGER ? null : js.maximum;
    if (js.minimum !== undefined && max !== null && max !== undefined)
      return `${js.minimum} to ${max}`;
    if (js.minimum !== undefined) return `at least ${js.minimum}`;
    return 'integer';
  }
  if (js.type === 'string' && /\[01\]\\d\|2\[0-3\]/.test(js.pattern ?? '')) return 'HH:MM (24 h)';
  if (js.type === 'string' && js.maxLength)
    return `version \`MAJOR.MINOR.PATCH\`, at most ${js.maxLength} characters`;
  if (js.type === 'array' && js.items?.enum)
    return `one or more of ${js.items.enum.map(code).join(', ')}`;
  if (js.anyOf?.some((s) => s.type === 'null')) return 'list of class sessions, or `null`';
  if (js.type === 'object' && js.properties?.min && js.properties?.max) {
    return `\`{min, max}\`, ${js.properties.min.minimum} to ${js.properties.max.maximum}`;
  }
  if (js.type === 'object') return 'object (see below)';
  return js.type ?? 'value';
}

function defaultText(value) {
  return `\`${JSON.stringify(value).replace(/\|/g, '\\|')}\``;
}

async function loadCatalogue() {
  const requireContracts = createRequire(join(CONTRACTS, 'package.json'));
  const { z } = await import(pathToFileURL(requireContracts.resolve('zod')).href);
  const mod = await import(pathToFileURL(join(CONTRACTS, 'src/settings.ts')).href);
  return { z, SETTINGS: mod.SETTINGS };
}

export async function render() {
  const { z, SETTINGS } = await loadCatalogue();
  const keys = Object.keys(SETTINGS);
  const missing = keys.filter((k) => !DESCRIPTIONS[k]);
  const extra = Object.keys(DESCRIPTIONS).filter((k) => !SETTINGS[k]);
  if (missing.length || extra.length) {
    throw new Error(
      `settings catalogue and descriptions differ: undocumented [${missing.join(', ')}], ` +
        `unknown [${extra.join(', ')}]; edit DESCRIPTIONS in docs/admin/generate-settings-reference.mjs`,
    );
  }
  const provisionalCount = keys.filter((k) => SETTINGS[k].provisional).length;
  const lines = [
    '# Settings reference',
    '',
    '<!-- GENERATED by docs/admin/generate-settings-reference.mjs from packages/contracts/src/settings.ts. Do not edit by hand. -->',
    '',
    `All ${keys.length} configuration keys of the system, from the catalogue in`,
    '`packages/contracts/src/settings.ts`. Read the [administrator manual](README.md#settings) first.',
    '',
    '- **Default** is the value seeded by the migrations. It applies until someone changes it.',
    '- **Scope** `center`: the global value is the default and each center may override it.',
    '  `global`: one value for the whole system.',
    '- **Who may change it** follows the server rule (`canEditSetting` in',
    '  `apps/api/src/modules/centers/service.ts`):',
    '  - HQ Administrator: `settings.write` (MFA).',
    '  - Center Lead: `settings.write_limited`, only for their own center and inside the HQ limits.',
    '  - Technical Administrator: `settings.system` (MFA).',
    '  - Global values always need an all-centers role.',
    '- **Station** `yes`: the value is sent to stations in every heartbeat response.',
    `- **BKL-pending**: ${provisionalCount} of ${keys.length} defaults are provisional proposals. They`,
    '  are not BKL decisions. BKL changes them through settings, not code (IMP-019). The open',
    '  question, where there is one, is named in the source.',
    '',
  ];
  for (const [group, title] of GROUPS) {
    const inGroup = keys.filter((k) => DESCRIPTIONS[k][0] === group);
    if (inGroup.length === 0) continue;
    lines.push(`## ${title}`, '');
    lines.push(
      '| Key | Default | Allowed | Scope | Who may change it | Station | Status |',
      '| --- | --- | --- | --- | --- | --- | --- |',
    );
    for (const k of inGroup) {
      const d = SETTINGS[k];
      const js = z.toJSONSchema(d.schema, { unrepresentable: 'any' });
      const unit = d.unit ? ` ${d.unit}` : '';
      lines.push(
        `| \`${k}\` | ${defaultText(d.default)}${unit} | ${allowed(js)} | ${d.scope} | ${whoMayChange(d)} | ${d.station ? 'yes' : 'no'} | ${d.provisional ? '**BKL-pending**' : 'fixed'} |`,
      );
    }
    lines.push('');
    for (const k of inGroup) {
      const d = SETTINGS[k];
      lines.push(`- \`${k}\`: ${DESCRIPTIONS[k][1]} _Source: ${d.source.replace(/\|/g, '/')}._`);
    }
    lines.push('');
  }
  lines.push(
    '## Scan pattern fields',
    '',
    '`scan_pattern` is an object:',
    '',
    '- `allowed`: an anchored regular expression, at most 200 characters.',
    '- `min_length` and `max_length`: 1 to 64.',
    '- `strip_prefix` and `strip_suffix`: at most 16 characters each.',
    '- `case_rule`: `preserve`, `upper` or `lower`.',
    '- `check_digit`: `none`, `luhn` or `luhn_mod36`.',
    '',
    'The real pattern is set from the BKL card samples (OQ-001, **BKL-pending**).',
    '',
    'Changing the pattern changes the roster hashes. Stations fetch a full roster at their next refresh.',
    '',
  );
  const text = `${lines.join('\n')}\n`;
  const prettier = await import('prettier');
  const options = (await prettier.resolveConfig(OUT)) ?? {};
  return prettier.format(text, { ...options, parser: 'markdown', filepath: OUT });
}

async function main() {
  const text = await render();
  if (process.argv.includes('--check')) {
    const current = await readFile(OUT, 'utf8').catch(() => '');
    if (current !== text) {
      console.error(
        'docs/admin/settings-reference.md is out of date; run node docs/admin/generate-settings-reference.mjs',
      );
      return 1;
    }
    console.warn('docs/admin/settings-reference.md is up to date');
    return 0;
  }
  await writeFile(OUT, text);
  console.warn(`wrote ${OUT}`);
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then(
    (c) => process.exit(c),
    (err) => {
      console.error(err);
      process.exit(1);
    },
  );
}
