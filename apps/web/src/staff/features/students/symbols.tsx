import { useId, type ReactNode } from 'react';
import { z } from 'zod';
import {
  settingEntrySchema,
  STUDENT_SYMBOLS,
  type MessageKey,
  type StudentSymbol,
} from '@bkl/contracts';
import { api } from '../../../shared/api/index.ts';
import { useT } from '../../../shared/i18n/index.ts';
import { FieldError } from '../../../shared/ui/index.ts';
import { SYMBOL_PICTURES } from '../../../station/ui/symbols.tsx';
import { useResource } from '../admin/common.tsx';
import './symbols.css';

/**
 * Personal symbol (FR-034 confirmation mode 'symbol', OQ-021) in the staff screens: the picture is
 * the station's own artwork (station/ui/symbols.tsx, one source for both apps) and always comes
 * with its name (sym.<code>), so the choice never depends on the picture alone (UX-018).
 *
 * Staff may only choose symbols in HQ's `allowed_student_symbols` setting (the server checks it
 * again: 422 `symbol_not_allowed`). A student keeps a symbol HQ has since removed until it is
 * changed; the picker shows it as the current choice, marked "no longer offered".
 */

export function symbolLabelKey(symbol: StudentSymbol): MessageKey {
  return `sym.${symbol}`;
}

export function isStudentSymbol(value: unknown): value is StudentSymbol {
  return typeof value === 'string' && (STUDENT_SYMBOLS as readonly string[]).includes(value);
}

/** The picture of a symbol, decorative (its name is always written next to it). */
export function SymbolIcon({ symbol }: { symbol: StudentSymbol }) {
  return (
    <svg
      className="stu-symbol-icon"
      viewBox="0 0 96 96"
      aria-hidden="true"
      focusable="false"
      data-symbol={symbol}
    >
      {SYMBOL_PICTURES[symbol]}
    </svg>
  );
}

/** Picture + name, for read-only display (student profile, settings values). */
export function SymbolName({ symbol }: { symbol: StudentSymbol }) {
  const t = useT();
  return (
    <span className="stu-symbol-inline">
      <SymbolIcon symbol={symbol} />
      {t(symbolLabelKey(symbol))}
    </span>
  );
}

/** GET /settings/global (the server checks a chosen symbol against the same global value). */
const globalSettingsSchema = z.object({
  config_version: z.number().int(),
  settings: z.array(settingEntrySchema),
});

/**
 * HQ's allowed symbols. `allowed_student_symbols` is a global key and the server checks a chosen
 * symbol against the global value, so it is read from `GET /settings/global` (`settings.read`,
 * which every role with `students.write` holds). Reading it there, not from one center, keeps the
 * picker working for a record without a home center and for a home center outside the user's
 * scope. `null` while loading or when the list cannot be read.
 */
export function useAllowedSymbols(): {
  allowed: readonly StudentSymbol[] | null;
  status: 'loading' | 'ready' | 'error';
} {
  const resource = useResource('allowed-student-symbols', (signal) =>
    api.get('/settings/global', { schema: globalSettingsSchema, signal }),
  );
  if (resource.status === 'error') return { allowed: null, status: 'error' };
  if (resource.status !== 'ready' || !resource.data) return { allowed: null, status: 'loading' };
  const entry = resource.data.settings.find((s) => s.key === 'allowed_student_symbols');
  const value: unknown = entry?.value;
  if (!Array.isArray(value)) return { allowed: null, status: 'error' };
  // Keep the documented order of STUDENT_SYMBOLS, whatever order HQ saved.
  const set = new Set(value.filter(isStudentSymbol));
  return { allowed: STUDENT_SYMBOLS.filter((s) => set.has(s)), status: 'ready' };
}

/**
 * Radio group of the allowed symbols plus "No symbol". Each option is a native radio button with
 * a visible label (picture + name), so screen readers announce the name and arrow keys move
 * between options.
 */
export function SymbolPicker({
  name,
  value,
  current,
  allowed,
  status,
  onChange,
  error,
  disabled,
}: {
  /** Radio group name (unique per form). */
  name: string;
  value: StudentSymbol | null;
  /** The symbol the record has now (edit form), kept selectable even if HQ removed it. */
  current?: StudentSymbol | null;
  allowed: readonly StudentSymbol[] | null;
  status: 'loading' | 'ready' | 'error';
  onChange: (symbol: StudentSymbol | null) => void;
  error?: string | undefined;
  disabled?: boolean;
}) {
  const t = useT();
  const id = `sym${useId()}`;
  const legend = (
    <legend className="bkl-field__label">
      {t('stu.field.symbol')} <span className="adm-muted">{t('common.optional')}</span>
    </legend>
  );
  const hint = (
    <p className="bkl-field__hint" id={`${id}-hint`}>
      {t('stu.field.symbol_hint')}
    </p>
  );

  if (allowed === null) {
    return (
      <fieldset className="stu-symbols" aria-describedby={`${id}-hint`}>
        {legend}
        {hint}
        {current ? (
          <p>
            <SymbolName symbol={current} />
          </p>
        ) : null}
        <p className="adm-muted" role={status === 'error' ? 'alert' : 'status'}>
          {status === 'error' ? t('stu.symbol.unavailable') : t('stu.symbol.loading')}
        </p>
      </fieldset>
    );
  }

  const choices: { symbol: StudentSymbol; offered: boolean }[] = allowed.map((s) => ({
    symbol: s,
    offered: true,
  }));
  if (current && !allowed.includes(current)) choices.unshift({ symbol: current, offered: false });

  const option = (key: string, checked: boolean, select: () => void, label: ReactNode) => {
    const optionId = `${id}-${key}`;
    return (
      <div key={key} className="stu-symbols__option">
        <input
          id={optionId}
          type="radio"
          className="stu-symbols__input"
          name={name}
          value={key}
          checked={checked}
          disabled={disabled}
          onChange={select}
        />
        <label htmlFor={optionId} className="stu-symbols__label">
          {label}
        </label>
      </div>
    );
  };

  return (
    <fieldset
      className="stu-symbols"
      aria-describedby={[`${id}-hint`, error ? `${id}-error` : null].filter(Boolean).join(' ')}
      aria-invalid={error ? true : undefined}
    >
      {legend}
      {hint}
      <div className="stu-symbols__options">
        {option('none', value === null, () => onChange(null), t('stu.symbol.none'))}
        {choices.map(({ symbol, offered }) =>
          option(
            symbol,
            value === symbol,
            () => onChange(symbol),
            <>
              <SymbolIcon symbol={symbol} />
              {offered
                ? t(symbolLabelKey(symbol))
                : t('stu.symbol.not_offered', { name: t(symbolLabelKey(symbol)) })}
            </>,
          ),
        )}
      </div>
      {error ? <FieldError id={`${id}-error`}>{error}</FieldError> : null}
    </fieldset>
  );
}
