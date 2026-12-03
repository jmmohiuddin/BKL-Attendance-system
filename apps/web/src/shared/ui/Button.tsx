import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react';
import { useT } from '../i18n/index.ts';
import { cx } from './cx.ts';
import { Icon, type IconName } from './Icon.tsx';

/**
 * Buttons (DOC-010 §9): Primary (one per screen, filled, verb label), Secondary (outline),
 * Row action (text button, 40 px high), Destructive (danger colour, always confirmed).
 * States: default, hover, focus, pressed, disabled, busy (DOC-010 §20).
 */
export type ButtonVariant = 'primary' | 'secondary' | 'row' | 'danger' | 'ghost';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  /** Shows a busy indicator, sets aria-busy and blocks repeat clicks while an action runs. */
  busy?: boolean;
  icon?: IconName;
  iconPosition?: 'start' | 'end';
  fullWidth?: boolean;
  ref?: Ref<HTMLButtonElement>;
  children: ReactNode;
}

export function Button({
  variant = 'secondary',
  busy = false,
  icon,
  iconPosition = 'start',
  fullWidth = false,
  type = 'button',
  className,
  disabled,
  children,
  onClick,
  ref,
  ...rest
}: ButtonProps) {
  const t = useT();
  return (
    <button
      ref={ref}
      type={type}
      className={cx(
        'bkl-button',
        `bkl-button--${variant}`,
        fullWidth && 'bkl-button--full',
        busy && 'is-busy',
        className,
      )}
      disabled={disabled}
      aria-busy={busy || undefined}
      aria-disabled={busy || undefined}
      onClick={(e) => {
        if (busy) {
          e.preventDefault();
          return;
        }
        onClick?.(e);
      }}
      {...rest}
    >
      {busy ? (
        <span className="bkl-spinner" aria-hidden="true" />
      ) : icon && iconPosition === 'start' ? (
        <Icon name={icon} />
      ) : null}
      <span className="bkl-button__label">{children}</span>
      {!busy && icon && iconPosition === 'end' ? <Icon name={icon} /> : null}
      {busy ? <span className="bkl-visually-hidden">{t('common.busy')}</span> : null}
    </button>
  );
}

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  /** Accessible name (required: the button has no visible text). */
  label: string;
  icon: IconName;
  variant?: 'ghost' | 'secondary';
  ref?: Ref<HTMLButtonElement>;
}

/** Icon-only button; at least 40 × 40 px target (WCAG 2.5.8, DOC-010 §6). */
export function IconButton({
  label,
  icon,
  variant = 'ghost',
  type = 'button',
  className,
  ref,
  ...rest
}: IconButtonProps) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      className={cx('bkl-icon-button', `bkl-icon-button--${variant}`, className)}
      {...rest}
    >
      <Icon name={icon} />
    </button>
  );
}
