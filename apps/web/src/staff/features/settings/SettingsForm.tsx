import { useMemo, useState, type FormEvent } from 'react';
import {
  isSettingKey,
  SETTINGS,
  type MessageKey,
  type SettingEntry,
  type SettingKey,
} from '@bkl/contracts';
import { ProblemError } from '../../../shared/api/index.ts';
import { useFormat, useT, type TFunction } from '../../../shared/i18n/index.ts';
import { Badge, Banner, Button, Card, Skeleton, useToast } from '../../../shared/ui/index.ts';
import {
  ConflictDialog,
  fieldErrorText,
  FormError,
  isVersionConflict,
  LoadError,
  ReasonField,
  reasonError,
  type Resource,
} from '../admin/common.tsx';
import { rangeOf, SettingEditor, settingLabel, valueText } from './SettingEditor.tsx';

/**
 * Versioned settings form (FR-034, FR-053, FR-069, DOC-013 21.18). Shows the effective value, where it
 * comes from (center override / global default / built-in default), whether it is provisional, and
 * lets the user change only keys the server marked `editable`. Every save needs a reason, sends the
 * configuration version it was based on and is refused with a conflict when someone saved first.
 */

export interface SettingsData {
  config_version: number;
  settings: SettingEntry[];
}

export interface SettingsSaveBody {
  values: Record<string, unknown>;
  reset: string[];
  expected_config_version: number;
  reason: string;
}

const GROUPS: readonly { title: MessageKey; keys: readonly string[] }[] = [
  {
    title: 'set.group.attendance',
    keys: [
      'arrival_guard_s',
      'departure_guard_s',
      'debounce_ms',
      'multi_visit_policy',
      'reentry_gap_s',
      'day_close_local',
      'long_stay_min',
      'max_stay_min',
      'silence_min',
      'clock_tolerance_s',
      'class_hours',
      'test_card_valid_min',
    ],
  },
  {
    title: 'set.group.station',
    keys: [
      'confirmation_mode',
      'language_order',
      'volume',
      'confirmation_display_ms',
      'scan_pattern',
      'scanner_frame_timeout_ms',
      'heartbeat_interval_s',
      'station_stale_after_s',
      'roster_refresh_s',
      'offline_queue_warn_pct',
      'idempotency_ttl_h',
      'unsent_alert_min',
      'station_min_version',
      'station_update_from',
      'station_update_to',
    ],
  },
  {
    title: 'set.group.limits',
    keys: [
      'allowed_confirmation_modes',
      'allowed_student_symbols',
      'volume_max',
      'long_stay_min_range',
      'silence_min_range',
    ],
  },
  {
    title: 'set.group.security',
    keys: [
      'session_idle_timeout_min',
      'session_absolute_timeout_h',
      'lockout_threshold',
      'lockout_window_min',
      'lockout_duration_min',
      'ip_failure_limit',
      'break_glass_max_min',
      'staff_history_days',
    ],
  },
  {
    title: 'set.group.records',
    keys: [
      'consent_gate',
      'correction_undo_s',
      'period_lock_reminder_day',
      'summary_incomplete_counts_as_attended',
      'export_link_ttl_h',
      'live_feed_retention_h',
      'retention_attendance_years',
      'retention_audit_years',
      'retention_rejected_scans_days',
      'retention_export_log_days',
      'retention_station_log_days',
      'retention_purge_enabled',
      'dsr_response_days',
    ],
  },
];

const ORIGIN: Record<SettingEntry['origin'], MessageKey> = {
  center: 'set.origin.center',
  global: 'set.origin.global',
  default: 'set.origin.default',
};

interface Limits {
  modes: readonly string[];
  volumeMax: number;
  longStay: { min: number; max: number };
  silence: { min: number; max: number };
}

function limitsOf(entries: readonly SettingEntry[]): Limits | null {
  const get = (k: string) => entries.find((e) => e.key === k)?.value;
  const modes = get('allowed_confirmation_modes');
  const volumeMax = get('volume_max');
  const longStay = get('long_stay_min_range') as Limits['longStay'] | undefined;
  const silence = get('silence_min_range') as Limits['silence'] | undefined;
  if (!Array.isArray(modes) || typeof volumeMax !== 'number' || !longStay || !silence) return null;
  return { modes: modes as string[], volumeMax, longStay, silence };
}

function limitHint(t: TFunction, key: string, l: Limits): string | null {
  switch (key) {
    case 'confirmation_mode':
      return t('set.hq_limit_modes');
    case 'volume':
      return t('set.hq_limit_max', { max: l.volumeMax });
    case 'long_stay_min':
      return t('set.hq_limit_range', { min: l.longStay.min, max: l.longStay.max });
    case 'silence_min':
      return t('set.hq_limit_range', { min: l.silence.min, max: l.silence.max });
    default:
      return null;
  }
}

function limitBreached(key: string, value: unknown, l: Limits): boolean {
  if (key === 'confirmation_mode') return typeof value === 'string' && !l.modes.includes(value);
  if (typeof value !== 'number') return false;
  if (key === 'volume') return value > l.volumeMax;
  if (key === 'long_stay_min') return value < l.longStay.min || value > l.longStay.max;
  if (key === 'silence_min') return value < l.silence.min || value > l.silence.max;
  return false;
}

/** Client check against the key's schema (the server checks again). */
function localError(t: TFunction, key: SettingKey, value: unknown): string | undefined {
  if (value === '') return t('set.required');
  const parsed = SETTINGS[key].schema.safeParse(value);
  if (parsed.success) return undefined;
  const r = rangeOf(key);
  if (r.min !== undefined && r.max !== undefined) {
    return t('set.out_of_range', { min: r.min, max: r.max });
  }
  return parsed.error.issues[0]?.message ?? t('set.invalid');
}

export function SettingsForm({
  resource,
  keys,
  mode,
  limited,
  onSave,
  intro,
}: {
  resource: Resource<SettingsData>;
  /** Keys shown in this form (center form: center-scope keys; global form: every key). */
  keys: readonly string[];
  mode: 'center' | 'global';
  /** True when the user may change center settings only within HQ limits (Center Lead). */
  limited: boolean;
  onSave: (body: SettingsSaveBody) => Promise<SettingsData>;
  intro: string;
}) {
  const t = useT();
  const f = useFormat();
  const { show } = useToast();
  const [drafts, setDrafts] = useState<Record<string, unknown>>({});
  const [resets, setResets] = useState<Set<string>>(new Set());
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [conflict, setConflict] = useState(false);
  const data = resource.data;

  const entries = useMemo(() => {
    const map = new Map<string, SettingEntry>();
    for (const e of data?.settings ?? []) if (keys.includes(e.key)) map.set(e.key, e);
    return map;
  }, [data, keys]);

  const limits = useMemo(
    () => (mode === 'center' && data ? limitsOf(data.settings) : null),
    [data, mode],
  );

  const serverErrors = useMemo(() => {
    const out: Record<string, string> = {};
    if (!(error instanceof ProblemError)) return out;
    for (const fe of error.fieldErrors) {
      const m = /^(?:body\.)?values\.([a-z0-9_]+)/.exec(fe.path);
      if (m?.[1] && !(m[1] in out)) out[m[1]] = fieldErrorText(t, fe);
    }
    return out;
  }, [error, t]);

  if (!data) {
    return resource.status === 'error' ? (
      <LoadError error={resource.error} onRetry={resource.reload} />
    ) : (
      <Skeleton lines={8} />
    );
  }

  const changedKeys = Object.keys(drafts);
  const dirty = changedKeys.length > 0 || resets.size > 0;
  const editableCount = [...entries.values()].filter((e) => e.editable).length;

  /** Problem found in the browser for a changed key (schema range, HQ limit). */
  const localProblem = (key: string): string | undefined => {
    if (!(key in drafts) || !isSettingKey(key)) return undefined;
    const local = localError(t, key, drafts[key]);
    if (local) return local;
    if (limited && limits && limitBreached(key, drafts[key], limits)) {
      return t('adm.code.outside_hq_limits');
    }
    return undefined;
  };
  const errorFor = (key: string): string | undefined => localProblem(key) ?? serverErrors[key];
  const invalid = changedKeys.some((k) => localProblem(k) !== undefined);

  const discard = () => {
    setDrafts({});
    setResets(new Set());
    setReason('');
    setTouched(false);
    setError(null);
  };

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    setTouched(true);
    if (!dirty || invalid || reasonError(t, reason) || busy) return;
    setBusy(true);
    setError(null);
    onSave({
      values: drafts,
      reset: [...resets],
      expected_config_version: data.config_version,
      reason: reason.trim(),
    })
      .then((next) => {
        resource.setData(next);
        discard();
        show({ message: t('set.saved') });
      })
      .catch((err: unknown) => {
        if (isVersionConflict(err)) setConflict(true);
        else setError(err);
      })
      .finally(() => setBusy(false));
  };

  const setValue = (key: string, value: unknown) => {
    setDrafts((d) => ({ ...d, [key]: value }));
    setResets((r) => {
      if (!r.has(key)) return r;
      const next = new Set(r);
      next.delete(key);
      return next;
    });
  };

  const toggleReset = (key: string) => {
    setResets((r) => {
      const next = new Set(r);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
    setDrafts((d) => {
      if (!(key in d)) return d;
      const next = { ...d };
      delete next[key];
      return next;
    });
  };

  const grouped = GROUPS.map((g) => ({
    title: t(g.title),
    keys: g.keys.filter((k) => entries.has(k)),
  }));
  const known = new Set(GROUPS.flatMap((g) => g.keys));
  const others = [...entries.keys()].filter((k) => !known.has(k));
  if (others.length > 0) grouped.push({ title: t('set.group.other'), keys: others });

  return (
    <form className="adm-stack" onSubmit={submit} noValidate aria-busy={busy || undefined}>
      <p>{intro}</p>
      <p className="adm-muted">
        {t('set.config_version', { n: data.config_version })}
        {editableCount === 0 ? ` ${t('set.read_only')}` : ''}
      </p>
      {grouped
        .filter((g) => g.keys.length > 0)
        .map((g) => (
          <Card key={g.title} title={g.title}>
            <div className="adm-stack">
              {g.keys.map((key) => {
                const entry = entries.get(key)!;
                if (!isSettingKey(key)) return null;
                const value = key in drafts ? drafts[key] : entry.value;
                const resetting = resets.has(key);
                const hint = [
                  limits ? limitHint(t, key, limits) : null,
                  entry.effective_from
                    ? t('set.effective_from', { at: f.dateTime(entry.effective_from) })
                    : null,
                ]
                  .filter(Boolean)
                  .join(' ');
                return (
                  <div key={key} className="adm-stack adm-stack--tight">
                    <div className="adm-actions">
                      <Badge tone={entry.origin === 'center' ? 'info' : 'neutral'}>
                        {t(ORIGIN[entry.origin])}
                      </Badge>
                      {entry.provisional ? (
                        <Badge tone="attention">{t('set.provisional')}</Badge>
                      ) : null}
                      {key in drafts ? <Badge tone="info">{t('set.changed')}</Badge> : null}
                      {resetting ? <Badge tone="attention">{t('set.will_reset')}</Badge> : null}
                    </div>
                    <SettingEditor
                      settingKey={key}
                      value={value}
                      onChange={(v) => setValue(key, v)}
                      disabled={!entry.editable || busy || resetting}
                      label={settingLabel(t, key)}
                      hint={hint || undefined}
                      error={touched || key in drafts ? errorFor(key) : undefined}
                      allowedOptions={
                        limited && limits && key === 'confirmation_mode' ? limits.modes : undefined
                      }
                    />
                    {!entry.editable ? <p className="adm-muted">{t('set.not_editable')}</p> : null}
                    {mode === 'center' && entry.editable && entry.origin === 'center' ? (
                      <div>
                        <Button variant="ghost" onClick={() => toggleReset(key)} disabled={busy}>
                          {resetting
                            ? t('set.keep_override')
                            : t('set.reset_to_default', { label: settingLabel(t, key) })}
                        </Button>
                      </div>
                    ) : null}
                    {key in drafts ? (
                      <p className="adm-muted">
                        {t('set.was', { value: valueText(t, key, entry.value) })}
                      </p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </Card>
        ))}
      {editableCount > 0 ? (
        <Card title={t('set.save_title')}>
          <div className="adm-stack">
            {dirty ? (
              <Banner tone="info" live="status">
                {t('set.pending', { n: changedKeys.length + resets.size })}
              </Banner>
            ) : (
              <p className="adm-muted">{t('set.no_changes')}</p>
            )}
            {invalid ? (
              <Banner tone="danger" icon="alert-circle">
                {t('set.fix_errors')}
              </Banner>
            ) : null}
            <FormError error={error} />
            <ReasonField
              value={reason}
              onChange={setReason}
              hint={t('set.reason_hint')}
              error={touched && dirty ? reasonError(t, reason) : undefined}
            />
            <div className="adm-actions">
              <Button variant="secondary" onClick={discard} disabled={!dirty || busy}>
                {t('set.discard')}
              </Button>
              <Button type="submit" variant="primary" busy={busy} disabled={!dirty}>
                {t('set.save')}
              </Button>
            </div>
          </div>
        </Card>
      ) : null}
      <ConflictDialog
        open={conflict}
        onClose={() => setConflict(false)}
        onReload={() => {
          setConflict(false);
          discard();
          resource.reload();
        }}
      />
    </form>
  );
}
