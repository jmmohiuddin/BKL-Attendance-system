import { useId, type ReactNode } from 'react';
import {
  CONFIRMATION_MODES,
  isMessageKey,
  STUDENT_SYMBOLS,
  scanPatternSchema,
  SETTINGS,
  type MessageKey,
  type SettingKey,
} from '@bkl/contracts';
import { useT, type TFunction } from '../../../shared/i18n/index.ts';
import { Button, Checkbox, FieldError, Select, TextField } from '../../../shared/ui/index.ts';
import { isStudentSymbol, symbolLabelKey, SymbolIcon } from '../students/symbols.tsx';

/**
 * Value editors for configuration keys (DOC-013 21.18, FR-034, FR-069). Plain keys are edited by
 * their schema type (number, choice, yes/no, time); structured keys (scan pattern, class hours,
 * HQ ranges, allowed modes) have their own small forms so nobody edits raw JSON.
 */

type SchemaLike = {
  type?: string;
  minValue?: number | null;
  maxValue?: number | null;
  options?: readonly string[];
};

function schemaOf(key: SettingKey): SchemaLike {
  return SETTINGS[key].schema;
}

/** Catalogue label of a key, or the key itself for keys added after this screen was written. */
export function settingLabel(t: TFunction, key: string): string {
  const k = `set.key.${key}`;
  return isMessageKey(k) ? t(k) : key;
}

export function unitLabel(t: TFunction, unit: string | undefined): string | null {
  if (!unit) return null;
  const k = `set.unit.${unit.replace(/\s+/g, '_')}`;
  return isMessageKey(k) ? t(k) : unit;
}

export function optionLabel(t: TFunction, key: string, value: string): string {
  // FR-034: personal symbols are named by their sym.<code> label (the same in every screen).
  if (key === 'allowed_student_symbols' && isStudentSymbol(value)) return t(symbolLabelKey(value));
  const k = `set.opt.${key}.${value.replace(/,/g, '_')}`;
  return isMessageKey(k) ? t(k) : value;
}

/** Number range of a numeric key, when the schema has one. */
export function rangeOf(key: SettingKey): { min?: number; max?: number } {
  const s = schemaOf(key);
  if (s.type !== 'number') return {};
  return {
    ...(typeof s.minValue === 'number' && Number.isFinite(s.minValue) ? { min: s.minValue } : {}),
    ...(typeof s.maxValue === 'number' && Number.isFinite(s.maxValue) ? { max: s.maxValue } : {}),
  };
}

/** Short human text for a stored value (used for "default" and read-only display). */
export function valueText(t: TFunction, key: SettingKey, value: unknown): string {
  if (value === null || value === undefined) return t('set.not_set');
  const unit = unitLabel(t, SETTINGS[key].unit);
  if (typeof value === 'boolean') return value ? t('set.on') : t('set.off');
  if (typeof value === 'number') return unit ? `${value} ${unit}` : String(value);
  if (typeof value === 'string')
    return schemaOf(key).type === 'enum' ? optionLabel(t, key, value) : value;
  if (Array.isArray(value) && value.every((v) => typeof v === 'string')) {
    return value.map((v) => optionLabel(t, key, v)).join(', ');
  }
  if (isRange(value)) return `${value.min}–${value.max}${unit ? ` ${unit}` : ''}`;
  if (key === 'class_hours' && Array.isArray(value)) {
    return t('set.class_hours_count', { n: value.length });
  }
  return t('set.structured');
}

function isRange(v: unknown): v is { min: number; max: number } {
  return (
    typeof v === 'object' &&
    v !== null &&
    typeof (v as { min?: unknown }).min === 'number' &&
    typeof (v as { max?: unknown }).max === 'number'
  );
}

function numberOrBlank(raw: string): number | '' {
  if (raw.trim() === '') return '';
  const n = Number(raw);
  return Number.isFinite(n) ? n : '';
}

export interface EditorProps {
  settingKey: SettingKey;
  value: unknown;
  onChange: (value: unknown) => void;
  disabled: boolean;
  label: string;
  hint?: ReactNode;
  error?: string | undefined;
  /** HQ limit: only these confirmation modes may be chosen (Center Lead, FR-034). */
  allowedOptions?: readonly string[] | undefined;
}

export function SettingEditor(props: EditorProps) {
  const { settingKey: key, value, onChange, disabled, label, hint, error, allowedOptions } = props;
  const t = useT();
  const s = schemaOf(key);
  const unit = unitLabel(t, SETTINGS[key].unit);

  if (key === 'scan_pattern') return <ScanPatternEditor {...props} />;
  if (key === 'class_hours') return <ClassHoursEditor {...props} />;
  if (isRange(SETTINGS[key].default)) return <RangeEditor {...props} />;
  if (key === 'allowed_confirmation_modes') {
    return (
      <ChoiceList
        label={label}
        hint={hint}
        error={error}
        disabled={disabled}
        options={CONFIRMATION_MODES.map((m) => ({
          value: m,
          label: optionLabel(t, 'confirmation_mode', m),
        }))}
        value={Array.isArray(value) ? (value as string[]) : []}
        onChange={onChange}
      />
    );
  }

  if (key === 'allowed_student_symbols') {
    // FR-034 / OQ-021: HQ narrows the symbols staff may give; picture and name on every choice.
    return (
      <ChoiceList
        label={label}
        hint={hint}
        error={error}
        disabled={disabled}
        options={STUDENT_SYMBOLS.map((sym) => ({
          value: sym,
          label: (
            <span className="stu-symbol-inline">
              <SymbolIcon symbol={sym} />
              {t(symbolLabelKey(sym))}
            </span>
          ),
        }))}
        value={Array.isArray(value) ? (value as string[]) : []}
        onChange={onChange}
      />
    );
  }

  if (s.type === 'boolean') {
    return (
      <Checkbox
        label={label}
        hint={hint}
        error={error}
        disabled={disabled}
        checked={value === true}
        onChange={(e) => onChange(e.currentTarget.checked)}
      />
    );
  }
  if (s.type === 'enum' && s.options) {
    const optKey = key === 'confirmation_mode' ? 'confirmation_mode' : key;
    return (
      <Select
        label={label}
        hint={hint}
        error={error}
        disabled={disabled}
        value={typeof value === 'string' ? value : ''}
        onChange={(e) => onChange(e.currentTarget.value)}
        options={s.options.map((o) => ({
          value: o,
          label: optionLabel(t, optKey, o),
          disabled: allowedOptions ? !allowedOptions.includes(o) : false,
        }))}
      />
    );
  }
  if (s.type === 'number') {
    const r = rangeOf(key);
    return (
      <TextField
        label={unit ? `${label} (${unit})` : label}
        hint={hint}
        error={error}
        disabled={disabled}
        type="number"
        inputMode="numeric"
        step={1}
        min={r.min}
        max={r.max}
        value={typeof value === 'number' ? String(value) : ''}
        onChange={(e) => onChange(numberOrBlank(e.currentTarget.value))}
      />
    );
  }
  if (s.type === 'string' && key === 'station_min_version') {
    // Semantic version (NFR-094), e.g. 1.4.0.
    return (
      <TextField
        label={label}
        hint={hint}
        error={error}
        disabled={disabled}
        spellCheck={false}
        autoComplete="off"
        value={typeof value === 'string' ? value : ''}
        onChange={(e) => onChange(e.currentTarget.value)}
      />
    );
  }
  if (s.type === 'string') {
    // The other plain string keys are local times (HH:MM).
    return (
      <TextField
        label={label}
        hint={hint}
        error={error}
        disabled={disabled}
        type="time"
        value={typeof value === 'string' ? value : ''}
        onChange={(e) => onChange(e.currentTarget.value)}
      />
    );
  }
  return (
    <div className="bkl-field">
      <p className="bkl-field__label">{label}</p>
      <p>{valueText(t, key, value)}</p>
      <p className="adm-muted">{t('set.structured_hint')}</p>
    </div>
  );
}

function Group({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: ReactNode;
  error?: string | undefined;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <fieldset
      className="adm-fieldset"
      aria-describedby={
        [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(' ') ||
        undefined
      }
      aria-invalid={error ? true : undefined}
    >
      <legend>{label}</legend>
      <div className="adm-stack adm-stack--tight">
        {hint ? (
          <p className="bkl-field__hint" id={`${id}-hint`}>
            {hint}
          </p>
        ) : null}
        {children}
        {error ? <FieldError id={`${id}-error`}>{error}</FieldError> : null}
      </div>
    </fieldset>
  );
}

function ChoiceList({
  label,
  hint,
  error,
  disabled,
  options,
  value,
  onChange,
}: {
  label: string;
  hint?: ReactNode;
  error?: string | undefined;
  disabled: boolean;
  options: readonly { value: string; label: ReactNode }[];
  value: readonly string[];
  onChange: (v: string[]) => void;
}) {
  return (
    <Group label={label} hint={hint} error={error}>
      <div className="adm-days">
        {options.map((o) => (
          <Checkbox
            key={o.value}
            label={o.label}
            disabled={disabled}
            checked={value.includes(o.value)}
            onChange={(e) => {
              const on = e.currentTarget.checked;
              onChange(
                options.map((x) => x.value).filter((v) => (v === o.value ? on : value.includes(v))),
              );
            }}
          />
        ))}
      </div>
    </Group>
  );
}

function RangeEditor({
  settingKey: key,
  value,
  onChange,
  disabled,
  label,
  hint,
  error,
}: EditorProps) {
  const t = useT();
  const unit = unitLabel(t, SETTINGS[key].unit);
  const v = isRange(value) ? value : { min: '' as number | '', max: '' as number | '' };
  return (
    <Group label={unit ? `${label} (${unit})` : label} hint={hint} error={error}>
      <div className="adm-row">
        <TextField
          label={t('set.range_min')}
          type="number"
          inputMode="numeric"
          disabled={disabled}
          value={v.min === '' ? '' : String(v.min)}
          onChange={(e) => onChange({ ...v, min: numberOrBlank(e.currentTarget.value) })}
        />
        <TextField
          label={t('set.range_max')}
          type="number"
          inputMode="numeric"
          disabled={disabled}
          value={v.max === '' ? '' : String(v.max)}
          onChange={(e) => onChange({ ...v, max: numberOrBlank(e.currentTarget.value) })}
        />
      </div>
    </Group>
  );
}

type Pattern = Record<
  | 'allowed'
  | 'min_length'
  | 'max_length'
  | 'strip_prefix'
  | 'strip_suffix'
  | 'case_rule'
  | 'check_digit',
  unknown
>;

function ScanPatternEditor({ value, onChange, disabled, label, hint, error }: EditorProps) {
  const t = useT();
  const p = (typeof value === 'object' && value !== null ? value : {}) as Pattern;
  const set = (field: keyof Pattern, v: unknown) => onChange({ ...p, [field]: v });
  const text = (field: keyof Pattern) => (typeof p[field] === 'string' ? p[field] : '');
  const num = (field: keyof Pattern) => (typeof p[field] === 'number' ? String(p[field]) : '');
  return (
    <Group label={label} hint={hint} error={error}>
      <TextField
        label={t('set.pattern.allowed')}
        hint={t('set.pattern.allowed_hint')}
        className="adm-mono"
        disabled={disabled}
        maxLength={200}
        spellCheck={false}
        value={text('allowed')}
        onChange={(e) => set('allowed', e.currentTarget.value)}
      />
      <div className="adm-row">
        <TextField
          label={t('set.pattern.min_length')}
          type="number"
          inputMode="numeric"
          min={1}
          max={64}
          disabled={disabled}
          value={num('min_length')}
          onChange={(e) => set('min_length', numberOrBlank(e.currentTarget.value))}
        />
        <TextField
          label={t('set.pattern.max_length')}
          type="number"
          inputMode="numeric"
          min={1}
          max={64}
          disabled={disabled}
          value={num('max_length')}
          onChange={(e) => set('max_length', numberOrBlank(e.currentTarget.value))}
        />
      </div>
      <div className="adm-row">
        <TextField
          label={t('set.pattern.strip_prefix')}
          disabled={disabled}
          maxLength={16}
          spellCheck={false}
          value={text('strip_prefix')}
          onChange={(e) => set('strip_prefix', e.currentTarget.value)}
        />
        <TextField
          label={t('set.pattern.strip_suffix')}
          disabled={disabled}
          maxLength={16}
          spellCheck={false}
          value={text('strip_suffix')}
          onChange={(e) => set('strip_suffix', e.currentTarget.value)}
        />
      </div>
      <div className="adm-row">
        <Select
          label={t('set.pattern.case_rule')}
          disabled={disabled}
          value={text('case_rule')}
          onChange={(e) => set('case_rule', e.currentTarget.value)}
          options={scanPatternSchema.shape.case_rule.options.map((c) => ({
            value: c,
            label: optionLabel(t, 'case_rule', c),
          }))}
        />
        <Select
          label={t('set.pattern.check_digit')}
          disabled={disabled}
          value={text('check_digit')}
          onChange={(e) => set('check_digit', e.currentTarget.value)}
          options={scanPatternSchema.shape.check_digit.options.map((c) => ({
            value: c,
            label: optionLabel(t, 'check_digit', c),
          }))}
        />
      </div>
    </Group>
  );
}

interface Window {
  days: number[];
  from: string;
  to: string;
}

const DAY_KEYS: readonly MessageKey[] = [
  'set.day.1',
  'set.day.2',
  'set.day.3',
  'set.day.4',
  'set.day.5',
  'set.day.6',
  'set.day.7',
];

function ClassHoursEditor({ value, onChange, disabled, label, hint, error }: EditorProps) {
  const t = useT();
  const windows: Window[] = Array.isArray(value) ? (value as Window[]) : [];
  const update = (i: number, w: Window) => onChange(windows.map((x, n) => (n === i ? w : x)));
  return (
    <Group label={label} hint={hint ?? t('set.class_hours_hint')} error={error}>
      {windows.length === 0 ? <p className="adm-muted">{t('set.class_hours_none')}</p> : null}
      {windows.map((w, i) => (
        <fieldset key={i} className="adm-fieldset">
          <legend>{t('set.class_window', { n: i + 1 })}</legend>
          <div className="adm-stack adm-stack--tight">
            <div className="adm-days" role="group" aria-label={t('set.class_days')}>
              {DAY_KEYS.map((dk, d) => (
                <Checkbox
                  key={dk}
                  label={t(dk)}
                  disabled={disabled}
                  checked={w.days.includes(d + 1)}
                  onChange={(e) => {
                    const on = e.currentTarget.checked;
                    const days = [1, 2, 3, 4, 5, 6, 7].filter((x) =>
                      x === d + 1 ? on : w.days.includes(x),
                    );
                    update(i, { ...w, days });
                  }}
                />
              ))}
            </div>
            <div className="adm-row">
              <TextField
                label={t('set.class_from')}
                type="time"
                disabled={disabled}
                value={w.from}
                onChange={(e) => update(i, { ...w, from: e.currentTarget.value })}
              />
              <TextField
                label={t('set.class_to')}
                type="time"
                disabled={disabled}
                value={w.to}
                onChange={(e) => update(i, { ...w, to: e.currentTarget.value })}
              />
              <Button
                variant="ghost"
                disabled={disabled}
                onClick={() => {
                  const next = windows.filter((_, n) => n !== i);
                  onChange(next.length === 0 ? null : next);
                }}
              >
                {t('set.class_remove', { n: i + 1 })}
              </Button>
            </div>
          </div>
        </fieldset>
      ))}
      <div>
        <Button
          variant="secondary"
          disabled={disabled || windows.length >= 14}
          onClick={() => onChange([...windows, { days: [], from: '', to: '' }])}
        >
          {t('set.class_add')}
        </Button>
      </div>
    </Group>
  );
}
