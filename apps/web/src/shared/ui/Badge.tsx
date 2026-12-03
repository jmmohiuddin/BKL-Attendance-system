import type { ReactNode } from 'react';
import { cx } from './cx.ts';
import { Icon, type IconName } from './Icon.tsx';

/**
 * Status chip (DOC-010 §5, §22): colour family + icon + words. Colour never carries meaning alone
 * (UX-018, WCAG 1.4.1). Tones map to DOC-010 colour roles.
 */
export type BadgeTone = 'neutral' | 'arrival' | 'departure' | 'attention' | 'danger' | 'info';

const DEFAULT_ICON: Record<BadgeTone, IconName> = {
  neutral: 'dot',
  arrival: 'arrow-in',
  departure: 'wave',
  attention: 'warning',
  danger: 'alert-circle',
  info: 'info',
};

export interface BadgeProps {
  tone?: BadgeTone;
  /** Icon shown before the text; pass null to use text only (text alone is still not colour-only). */
  icon?: IconName | null;
  children: ReactNode;
  className?: string;
}

export function Badge({ tone = 'neutral', icon, children, className }: BadgeProps) {
  const iconName = icon === undefined ? DEFAULT_ICON[tone] : icon;
  return (
    <span className={cx('bkl-badge', `bkl-badge--${tone}`, className)}>
      {iconName ? <Icon name={iconName} size={14} /> : null}
      <span>{children}</span>
    </span>
  );
}

/** Alias used by feature screens for visit/session states. */
export const StatusChip = Badge;
