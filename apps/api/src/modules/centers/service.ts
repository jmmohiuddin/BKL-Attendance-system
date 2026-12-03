import type { FastifyRequest } from 'fastify';
import {
  checkScanValuePattern,
  ruleConfigFromSettings,
  scanValuePatternFromSettings,
  validateRuleConfig,
  type ScanValuePattern,
} from '@bkl/domain';
import {
  PERMISSIONS,
  SETTINGS,
  SETTING_KEYS,
  type Center,
  type CenterSettingsResponse,
  type CreateCenterBody,
  type Program,
  type ProblemFieldError,
  type SettingKey,
  type SettingValues,
  type UpdateCenterBody,
} from '@bkl/contracts';
import type { UserPrincipal } from '../../core/auth/types.ts';
import { requestActor } from '../../core/audit/context.ts';
import { writeAudit } from '../../core/audit/writer.ts';
import type { Tx } from '../../core/db/tx.ts';
import {
  assertVersion,
  conflict,
  forbidden,
  mfaRequired,
  notFound,
  unprocessable,
} from '../../core/errors/problem.ts';
import { decodeCursor, page } from '../../core/http/pagination.ts';
import { hasPermission } from '../../core/rbac/authorize.ts';
import type { ResolvedSettings, SettingsService } from '../../core/settings/service.ts';
import { isValidTimeZone } from '../../core/time/index.ts';

/** Centers, programs and versioned settings (FR-069, FR-034; DOC-013 21.1, 21.2, 21.18). */

interface CenterRow {
  center_id: string;
  center_code: string;
  name: string;
  time_zone: string;
  status: 'active' | 'inactive';
  created_at: Date;
  updated_at: Date;
  version: number;
}

const CENTER_COLUMNS =
  'center_id, center_code, name, time_zone, status, created_at, updated_at, version';

function toCenter(r: CenterRow): Center {
  return {
    center_id: r.center_id,
    center_code: r.center_code,
    name: r.name,
    time_zone: r.time_zone,
    status: r.status,
    created_at: r.created_at.toISOString(),
    updated_at: r.updated_at.toISOString(),
    version: r.version,
  };
}

function assertTimeZone(tz: string): void {
  if (!isValidTimeZone(tz)) {
    throw unprocessable('Unknown time zone', [
      { path: 'time_zone', message: 'Unknown IANA time zone', code: 'invalid_time_zone' },
    ]);
  }
}

export async function listCenters(
  tx: Tx,
  q: { limit: number; cursor?: string | undefined; status?: 'active' | 'inactive' | undefined },
  scope: { all: boolean; centerIds: string[] },
): Promise<{ items: Center[]; next_cursor: string | null }> {
  const cursor = decodeCursor(q.cursor);
  const params: unknown[] = [];
  const where: string[] = [];
  const p = (v: unknown) => {
    params.push(v);
    return `$${params.length}`;
  };
  if (!scope.all) where.push(`center_id = ANY(${p(scope.centerIds)}::uuid[])`);
  if (q.status) where.push(`status = ${p(q.status)}`);
  if (cursor)
    where.push(`(center_code, center_id) > (${p(String(cursor.k))}, ${p(cursor.id)}::uuid)`);
  const { rows } = await tx.query<CenterRow>(
    `SELECT ${CENTER_COLUMNS} FROM center ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
      ORDER BY center_code, center_id LIMIT ${p(q.limit + 1)}`,
    params,
  );
  const result = page(rows, q.limit, (c) => ({ k: c.center_code, id: c.center_id }));
  return { items: result.items.map(toCenter), next_cursor: result.next_cursor };
}

export async function getCenter(
  tx: Tx,
  centerId: string,
  forUpdate = false,
): Promise<Center | null> {
  const { rows } = await tx.query<CenterRow>(
    `SELECT ${CENTER_COLUMNS} FROM center WHERE center_id = $1 ${forUpdate ? 'FOR UPDATE' : ''}`,
    [centerId],
  );
  return rows[0] ? toCenter(rows[0]) : null;
}

export async function createCenter(
  tx: Tx,
  request: FastifyRequest,
  body: CreateCenterBody,
): Promise<Center> {
  assertTimeZone(body.time_zone);
  const dup = await tx.query('SELECT 1 FROM center WHERE center_code = $1', [body.center_code]);
  if (dup.rows.length > 0)
    throw conflict('A center with this code already exists', 'center_code_taken');
  const { rows } = await tx.query<CenterRow>(
    `INSERT INTO center (center_code, name, time_zone, status) VALUES ($1, $2, $3, $4) RETURNING ${CENTER_COLUMNS}`,
    [body.center_code, body.name, body.time_zone, body.status],
  );
  const c = rows[0]!;
  await writeAudit(tx, {
    ...requestActor(request),
    action: 'center.created',
    objectType: 'center',
    objectId: c.center_id,
    centerId: c.center_id,
    after: { center_code: c.center_code, time_zone: c.time_zone, status: c.status },
  });
  return toCenter(c);
}

export async function updateCenter(
  tx: Tx,
  request: FastifyRequest,
  centerId: string,
  body: UpdateCenterBody,
): Promise<Center> {
  const current = await getCenter(tx, centerId, true);
  if (!current) throw notFound();
  assertVersion(body.version, current.version);
  if (body.time_zone !== undefined) assertTimeZone(body.time_zone);
  const changes: Record<string, [unknown, unknown]> = {};
  if (body.name !== undefined && body.name !== current.name)
    changes.name = [current.name, body.name];
  if (body.time_zone !== undefined && body.time_zone !== current.time_zone) {
    changes.time_zone = [current.time_zone, body.time_zone];
  }
  if (body.status !== undefined && body.status !== current.status)
    changes.status = [current.status, body.status];
  if (Object.keys(changes).length === 0) return current;
  const { rows } = await tx.query<CenterRow>(
    `UPDATE center SET name = coalesce($2, name), time_zone = coalesce($3, time_zone), status = coalesce($4, status)
      WHERE center_id = $1 RETURNING ${CENTER_COLUMNS}`,
    [centerId, body.name ?? null, body.time_zone ?? null, body.status ?? null],
  );
  const before: Record<string, unknown> = {};
  const after: Record<string, unknown> = {};
  for (const [k, [b, a]] of Object.entries(changes)) {
    // Names are not personal data, but keep the audit summary to codes and flags.
    before[k] = k === 'name' ? '[changed]' : b;
    after[k] = k === 'name' ? '[changed]' : a;
  }
  await writeAudit(tx, {
    ...requestActor(request),
    action: changes.status && body.status === 'inactive' ? 'center.deactivated' : 'center.updated',
    objectType: 'center',
    objectId: centerId,
    centerId,
    before,
    after,
  });
  return toCenter(rows[0]!);
}

export async function listPrograms(tx: Tx): Promise<Program[]> {
  const { rows } = await tx.query<Program>(
    'SELECT program_id, program_code, name FROM program ORDER BY program_code',
  );
  return rows;
}

// ---------------------------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------------------------

type Writer = 'full' | 'limited' | 'system' | 'none';

/** Whether `user` may change `key` for `centerId` (null = global defaults). */
export function canEditSetting(
  user: UserPrincipal,
  key: SettingKey,
  centerId: string | null,
): boolean {
  const def = SETTINGS[key];
  const at = centerId ?? undefined;
  if (centerId === null) {
    // Global rows need an all-centers grant.
    if (def.editableBy === 'system') {
      return isAll(user, 'settings.system') || isAll(user, 'settings.write');
    }
    return isAll(user, 'settings.write');
  }
  if (def.scope !== 'center') return false;
  if (hasPermission(user, 'settings.write', at)) return true;
  if (def.editableBy === 'center_lead') return hasPermission(user, 'settings.write_limited', at);
  if (def.editableBy === 'system') return hasPermission(user, 'settings.system', at);
  return false;
}

function isAll(user: UserPrincipal, perm: 'settings.write' | 'settings.system'): boolean {
  return user.access.permissions.get(perm) === 'all';
}

function writerKind(user: UserPrincipal, centerId: string | null): Writer {
  const at = centerId ?? undefined;
  if (centerId === null ? isAll(user, 'settings.write') : hasPermission(user, 'settings.write', at))
    return 'full';
  if (centerId !== null && hasPermission(user, 'settings.write_limited', at)) return 'limited';
  if (
    centerId === null ? isAll(user, 'settings.system') : hasPermission(user, 'settings.system', at)
  )
    return 'system';
  return 'none';
}

export function settingsResponse(
  user: UserPrincipal,
  centerId: string,
  resolved: ResolvedSettings,
): CenterSettingsResponse {
  return {
    center_id: centerId,
    config_version: resolved.configVersion,
    settings: SETTING_KEYS.map((key) => {
      const e = resolved.entries.get(key)!;
      return {
        key,
        value: e.value,
        origin: e.origin,
        version: e.seq,
        effective_from: e.effectiveFrom?.toISOString() ?? null,
        changed_by: e.changedBy,
        editable: canEditSetting(user, key, centerId),
        scope: SETTINGS[key].scope,
        provisional: SETTINGS[key].provisional,
      };
    }),
  };
}

export function globalSettingsResponse(user: UserPrincipal, resolved: ResolvedSettings) {
  return {
    config_version: resolved.configVersion,
    settings: SETTING_KEYS.map((key) => {
      const e = resolved.entries.get(key)!;
      return {
        key,
        value: e.value,
        origin: e.origin === 'center' ? ('global' as const) : e.origin,
        version: e.seq,
        effective_from: e.effectiveFrom?.toISOString() ?? null,
        changed_by: e.changedBy,
        editable: canEditSetting(user, key, null),
        scope: SETTINGS[key].scope,
        provisional: SETTINGS[key].provisional,
      };
    }),
  };
}

/** HQ limits for settings a Center Lead may change (FR-034 "within limits set by HQ"). */
function limitErrors(values: Partial<SettingValues>, limits: SettingValues): ProblemFieldError[] {
  const errors: ProblemFieldError[] = [];
  if (
    values.confirmation_mode !== undefined &&
    !limits.allowed_confirmation_modes.includes(values.confirmation_mode)
  ) {
    errors.push({
      path: 'values.confirmation_mode',
      message: 'Not allowed by HQ limits',
      code: 'outside_hq_limits',
    });
  }
  if (values.volume !== undefined && values.volume > limits.volume_max) {
    errors.push({
      path: 'values.volume',
      message: `At most ${limits.volume_max}`,
      code: 'outside_hq_limits',
    });
  }
  if (
    values.long_stay_min !== undefined &&
    (values.long_stay_min < limits.long_stay_min_range.min ||
      values.long_stay_min > limits.long_stay_min_range.max)
  ) {
    errors.push({
      path: 'values.long_stay_min',
      message: `Between ${limits.long_stay_min_range.min} and ${limits.long_stay_min_range.max}`,
      code: 'outside_hq_limits',
    });
  }
  if (
    values.silence_min !== undefined &&
    (values.silence_min < limits.silence_min_range.min ||
      values.silence_min > limits.silence_min_range.max)
  ) {
    errors.push({
      path: 'values.silence_min',
      message: `Between ${limits.silence_min_range.min} and ${limits.silence_min_range.max}`,
      code: 'outside_hq_limits',
    });
  }
  return errors;
}

export interface SettingsChange {
  values: Record<string, unknown>;
  reset: string[];
  expected_config_version?: number | undefined;
  reason: string;
  effective_from?: string | undefined;
}

/**
 * Write a versioned settings change for a center (centerId) or the global defaults (null).
 * Validates permission per key, value ranges (SETTINGS[key].schema), HQ limits for limited writers and
 * the expected configuration version; inserts configuration rows (never updates) and audits.
 */
export async function changeSettings(
  tx: Tx,
  request: FastifyRequest,
  user: UserPrincipal,
  settings: SettingsService,
  centerId: string | null,
  change: SettingsChange,
): Promise<ResolvedSettings> {
  const writer = writerKind(user, centerId);
  if (writer === 'none') throw forbidden(undefined, 'missing_permission');
  const perm =
    writer === 'full'
      ? 'settings.write'
      : writer === 'limited'
        ? 'settings.write_limited'
        : 'settings.system';
  if (PERMISSIONS[perm].requiresMfa && user.mfaState !== 'verified')
    throw mfaRequired('mfa_step_up_required');

  // Serialise configuration writes per center (and globally) so version checks are exact.
  await tx.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [
    `bkl:config:${centerId ?? 'global'}`,
  ]);
  const current = await settings.resolve(tx, centerId);
  if (
    change.expected_config_version !== undefined &&
    change.expected_config_version !== current.configVersion
  ) {
    throw conflict(
      `Settings changed meanwhile: expected version ${change.expected_config_version}, current ${current.configVersion}`,
      'version_mismatch',
    );
  }

  const errors: ProblemFieldError[] = [];
  const parsed: Partial<Record<SettingKey, unknown>> = {};
  const keys = [...Object.keys(change.values), ...change.reset];
  const forbiddenKeys: string[] = [];
  for (const key of keys) {
    if (!(SETTING_KEYS as string[]).includes(key)) {
      errors.push({ path: `values.${key}`, message: 'Unknown setting', code: 'unknown_setting' });
      continue;
    }
    const k = key as SettingKey;
    if (centerId !== null && SETTINGS[k].scope !== 'center') {
      errors.push({
        path: `values.${key}`,
        message: 'Global setting: change it in the global settings',
        code: 'global_setting',
      });
      continue;
    }
    if (!canEditSetting(user, k, centerId)) forbiddenKeys.push(key);
  }
  if (forbiddenKeys.length > 0) {
    throw forbidden(`Not allowed to change: ${forbiddenKeys.join(', ')}`, 'setting_not_editable');
  }
  for (const [key, value] of Object.entries(change.values)) {
    if (!(SETTING_KEYS as string[]).includes(key)) continue;
    const k = key as SettingKey;
    const result = SETTINGS[k].schema.safeParse(value);
    if (!result.success) {
      for (const issue of result.error.issues) {
        errors.push({
          path: ['values', key, ...issue.path.map(String)].join('.'),
          message: issue.message,
          code: 'invalid_value',
        });
      }
    } else {
      parsed[k] = result.data;
    }
  }
  if (change.reset.some((k) => k in change.values)) {
    errors.push({
      path: 'reset',
      message: 'A key cannot be both set and reset',
      code: 'conflicting_change',
    });
  }
  if (centerId === null && change.reset.length > 0) {
    errors.push({
      path: 'reset',
      message: 'Global defaults cannot be reset',
      code: 'invalid_reset',
    });
  }
  // Cross-field checks on the resulting values.
  const effective = { ...current.values, ...parsed } as SettingValues;
  if (writer === 'limited')
    errors.push(...limitErrors(parsed as Partial<SettingValues>, effective));
  if (effective.long_stay_min_range.min > effective.long_stay_min_range.max) {
    errors.push({
      path: 'values.long_stay_min_range',
      message: 'min must not exceed max',
      code: 'invalid_value',
    });
  }
  if (effective.silence_min_range.min > effective.silence_min_range.max) {
    errors.push({
      path: 'values.silence_min_range',
      message: 'min must not exceed max',
      code: 'invalid_value',
    });
  }
  errors.push(...ruleEngineErrors(parsed, effective));
  if (errors.length > 0) throw unprocessable('Invalid settings change', errors, 'invalid_settings');

  const before: Record<string, unknown> = {};
  const after: Record<string, unknown> = {};
  const effectiveFrom = change.effective_from ?? null;
  for (const [k, v] of Object.entries(parsed) as [SettingKey, unknown][]) {
    before[k] = current.values[k];
    after[k] = v;
    await tx.query(
      `INSERT INTO configuration (center_id, key, value, effective_from, changed_by, source, reason)
       VALUES ($1, $2, $3::jsonb, coalesce($4::timestamptz, now()), $5, 'user', $6)`,
      [centerId, k, JSON.stringify(v), effectiveFrom, user.userId, change.reason],
    );
  }
  for (const k of change.reset as SettingKey[]) {
    before[k] = current.values[k];
    after[k] = null;
    await tx.query(
      `INSERT INTO configuration (center_id, key, value, effective_from, changed_by, source, reason)
       VALUES ($1, $2, NULL, coalesce($3::timestamptz, now()), $4, 'user', $5)`,
      [centerId, k, effectiveFrom, user.userId, change.reason],
    );
  }
  await writeAudit(tx, {
    ...requestActor(request),
    action: 'settings.changed',
    objectType: 'configuration',
    objectId: null,
    objectRef: centerId ? `center:${centerId}` : 'global',
    centerId,
    before,
    after: { ...after, effective_from: effectiveFrom },
    reason: change.reason,
  });
  tx.onCommit(() => settings.invalidate());
  return settings.resolve(tx, centerId);
}

/** RuleConfig field (@bkl/domain) -> setting key that supplies it. */
const RULE_FIELD_SETTING: Readonly<Record<string, SettingKey>> = {
  arrivalGuardS: 'arrival_guard_s',
  departureGuardS: 'departure_guard_s',
  multiVisitPolicy: 'multi_visit_policy',
  reentryGapS: 'reentry_gap_s',
  maxStayS: 'max_stay_min',
  longStayS: 'long_stay_min',
  clockToleranceS: 'clock_tolerance_s',
};

/** ScanValuePattern field (@bkl/domain) -> scan_pattern setting field. */
const PATTERN_FIELD_SETTING = {
  pattern: 'allowed',
  minLength: 'min_length',
  maxLength: 'max_length',
  prefix: 'strip_prefix',
  suffix: 'strip_suffix',
  caseRule: 'case_rule',
  checkDigit: 'check_digit',
  trim: 'allowed',
} as const satisfies Record<keyof ScanValuePattern, keyof SettingValues['scan_pattern']>;

/**
 * Checks owned by the rules engine (FR-003, FR-069): the resulting rule parameters must be usable
 * by `interpretScan` (including the P3 re-entry/departure-guard cross check) and the scan pattern
 * must compile in the capture validator, so a settings change can never break scan processing.
 * Only keys touched by this change are reported.
 */
function ruleEngineErrors(
  parsed: Partial<Record<SettingKey, unknown>>,
  effective: SettingValues,
): ProblemFieldError[] {
  const errors: ProblemFieldError[] = [];
  const touched = new Set(Object.keys(parsed));
  const ruleKeys = new Set(Object.values(RULE_FIELD_SETTING));
  if ([...touched].some((k) => ruleKeys.has(k as SettingKey))) {
    for (const issue of validateRuleConfig(ruleConfigFromSettings(effective))) {
      const key = RULE_FIELD_SETTING[issue.field] ?? issue.field;
      errors.push({ path: `values.${key}`, message: issue.message, code: 'invalid_value' });
    }
  }
  if (touched.has('scan_pattern')) {
    for (const issue of checkScanValuePattern(
      scanValuePatternFromSettings(effective.scan_pattern),
    )) {
      errors.push({
        path: `values.scan_pattern.${PATTERN_FIELD_SETTING[issue.field]}`,
        message: issue.message,
        code: 'invalid_value',
      });
    }
  }
  return errors;
}
