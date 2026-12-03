import {
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type Ref,
  type SelectHTMLAttributes,
} from 'react';
import { useT } from '../i18n/index.ts';
import { cx } from './cx.ts';
import { Icon } from './Icon.tsx';

/**
 * Form inputs (DOC-010 §10, §20, §21): label above the field; required marked with the words
 * '(required)', not colour; inline error next to the field with an icon AND text, saying how to
 * fix it; states empty, filled, focus, invalid, read-only. Bangla input is never transliterated.
 */

interface FieldFrameProps {
  id: string;
  label: ReactNode;
  hint?: ReactNode | undefined;
  error?: ReactNode | undefined;
  required?: boolean | undefined;
  optional?: boolean | undefined;
  className?: string | undefined;
  children: ReactNode;
}

export function fieldDescribedBy(id: string, hint: unknown, error: unknown): string | undefined {
  const ids = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean);
  return ids.length ? ids.join(' ') : undefined;
}

function FieldFrame({
  id,
  label,
  hint,
  error,
  required,
  optional,
  className,
  children,
}: FieldFrameProps) {
  const t = useT();
  return (
    <div className={cx('bkl-field', error ? 'is-invalid' : null, className)}>
      <label className="bkl-field__label" htmlFor={id}>
        {label}
        {required ? <span className="bkl-field__marker"> {t('common.required')}</span> : null}
        {optional ? <span className="bkl-field__marker"> {t('common.optional')}</span> : null}
      </label>
      {hint ? (
        <p className="bkl-field__hint" id={`${id}-hint`}>
          {hint}
        </p>
      ) : null}
      {children}
      {error ? <FieldError id={`${id}-error`}>{error}</FieldError> : null}
    </div>
  );
}

export function FieldError({ id, children }: { id: string; children: ReactNode }) {
  const t = useT();
  return (
    <p className="bkl-field__error" id={id}>
      <Icon name="alert-circle" size={16} />
      <span className="bkl-visually-hidden">{t('common.error_prefix')} </span>
      <span>{children}</span>
    </p>
  );
}

export interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  optional?: boolean;
  id?: string;
  /** Element shown at the end of the input (e.g. a show-password IconButton). */
  endAdornment?: ReactNode;
  ref?: Ref<HTMLInputElement>;
}

export function TextField({
  label,
  hint,
  error,
  optional,
  required,
  id,
  className,
  endAdornment,
  ref,
  type = 'text',
  ...rest
}: TextFieldProps) {
  const autoId = useId();
  const inputId = id ?? `f${autoId}`;
  return (
    <FieldFrame
      id={inputId}
      label={label}
      hint={hint}
      error={error}
      required={required}
      optional={optional}
      className={className}
    >
      <div className={cx('bkl-input-wrap', endAdornment ? 'has-adornment' : null)}>
        <input
          ref={ref}
          id={inputId}
          type={type}
          className="bkl-input"
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={fieldDescribedBy(inputId, hint, error)}
          {...rest}
        />
        {endAdornment ? <div className="bkl-input-wrap__end">{endAdornment}</div> : null}
      </div>
    </FieldFrame>
  );
}

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id'> {
  label: ReactNode;
  options: readonly SelectOption[];
  hint?: ReactNode;
  error?: ReactNode;
  optional?: boolean;
  /** Adds an empty first option with this text (or the default 'Choose…'). */
  placeholder?: string | boolean;
  id?: string;
  ref?: Ref<HTMLSelectElement>;
}

/** Native select: best keyboard, screen-reader and phone support. */
export function Select({
  label,
  options,
  hint,
  error,
  optional,
  required,
  placeholder,
  id,
  className,
  ref,
  ...rest
}: SelectProps) {
  const t = useT();
  const autoId = useId();
  const selectId = id ?? `f${autoId}`;
  return (
    <FieldFrame
      id={selectId}
      label={label}
      hint={hint}
      error={error}
      required={required}
      optional={optional}
      className={className}
    >
      <div className="bkl-select-wrap">
        <select
          ref={ref}
          id={selectId}
          className="bkl-input bkl-select"
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={fieldDescribedBy(selectId, hint, error)}
          {...rest}
        >
          {placeholder ? (
            <option value="">
              {typeof placeholder === 'string' ? placeholder : t('common.select_placeholder')}
            </option>
          ) : null}
          {options.map((o) => (
            <option key={o.value} value={o.value} disabled={o.disabled}>
              {o.label}
            </option>
          ))}
        </select>
        <span className="bkl-select-wrap__chevron" aria-hidden="true">
          <Icon name="chevron-down" size={16} />
        </span>
      </div>
    </FieldFrame>
  );
}

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'id'> {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  id?: string;
  ref?: Ref<HTMLInputElement>;
}

export function Checkbox({ label, hint, error, id, className, ref, ...rest }: CheckboxProps) {
  const autoId = useId();
  const inputId = id ?? `f${autoId}`;
  return (
    <div className={cx('bkl-check', error ? 'is-invalid' : null, className)}>
      <div className="bkl-check__row">
        <input
          ref={ref}
          id={inputId}
          type="checkbox"
          className="bkl-check__input"
          aria-invalid={error ? true : undefined}
          aria-describedby={fieldDescribedBy(inputId, hint, error)}
          {...rest}
        />
        <label htmlFor={inputId} className="bkl-check__label">
          {label}
        </label>
      </div>
      {hint ? (
        <p className="bkl-field__hint" id={`${inputId}-hint`}>
          {hint}
        </p>
      ) : null}
      {error ? <FieldError id={`${inputId}-error`}>{error}</FieldError> : null}
    </div>
  );
}

export interface RadioGroupProps {
  legend: ReactNode;
  name: string;
  options: readonly SelectOption[];
  value: string | null;
  onChange: (value: string) => void;
  hint?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  /** Lay options out in a row on wide screens. */
  inline?: boolean;
  className?: string;
}

/** Radio buttons in a fieldset with a legend (WCAG 1.3.1); arrow keys move natively. */
export function RadioGroup({
  legend,
  name,
  options,
  value,
  onChange,
  hint,
  error,
  required,
  inline,
  className,
}: RadioGroupProps) {
  const t = useT();
  const autoId = useId();
  const groupId = `g${autoId}`;
  return (
    <fieldset
      className={cx(
        'bkl-radio-group',
        inline && 'bkl-radio-group--inline',
        error ? 'is-invalid' : null,
        className,
      )}
      aria-describedby={fieldDescribedBy(groupId, hint, error)}
      aria-invalid={error ? true : undefined}
    >
      <legend className="bkl-field__label">
        {legend}
        {required ? <span className="bkl-field__marker"> {t('common.required')}</span> : null}
      </legend>
      {hint ? (
        <p className="bkl-field__hint" id={`${groupId}-hint`}>
          {hint}
        </p>
      ) : null}
      <div className="bkl-radio-group__options">
        {options.map((o) => {
          const optionId = `${groupId}-${o.value}`;
          return (
            <div key={o.value} className="bkl-check__row">
              <input
                id={optionId}
                type="radio"
                className="bkl-check__input"
                name={name}
                value={o.value}
                checked={value === o.value}
                disabled={o.disabled}
                required={required}
                onChange={() => onChange(o.value)}
              />
              <label htmlFor={optionId} className="bkl-check__label">
                {o.label}
              </label>
            </div>
          );
        })}
      </div>
      {error ? <FieldError id={`${groupId}-error`}>{error}</FieldError> : null}
    </fieldset>
  );
}

export interface DateInputProps extends Omit<
  TextFieldProps,
  'type' | 'value' | 'onChange' | 'min' | 'max'
> {
  /** Business date 'YYYY-MM-DD' or '' when empty. */
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
}

/**
 * Calendar date input ('YYYY-MM-DD' business dates, Asia/Dhaka calendar). Uses the native date
 * picker so it is keyboard and screen-reader accessible and localised by the browser.
 */
export function DateInput({ value, onChange, min, max, hint, ...rest }: DateInputProps) {
  const t = useT();
  return (
    <TextField
      {...rest}
      type="date"
      value={value}
      min={min}
      max={max}
      hint={hint ?? t('common.date_format_hint')}
      onChange={(e) => onChange(e.currentTarget.value)}
    />
  );
}
