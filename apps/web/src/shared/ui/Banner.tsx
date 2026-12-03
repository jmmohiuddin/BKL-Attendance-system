import type { ReactNode } from 'react';
import type { FreshnessState } from '@bkl/contracts';
import { useFormat, useT } from '../i18n/index.ts';
import { cx } from './cx.ts';
import { Icon, type IconName } from './Icon.tsx';

/**
 * Banner (DOC-010 §14, §21): persists while a condition lasts (stale, offline, provisional
 * report); says what still works. Warning/danger banners are announced politely via role=status
 * (role=alert only for 'danger' that needs immediate attention).
 */
export type BannerTone = 'info' | 'attention' | 'danger' | 'neutral' | 'success';

const TONE_ICON: Record<BannerTone, IconName> = {
  info: 'info',
  attention: 'warning',
  danger: 'cloud-off',
  neutral: 'info',
  success: 'check',
};

export interface BannerProps {
  tone?: BannerTone;
  title?: ReactNode;
  children?: ReactNode;
  icon?: IconName;
  action?: ReactNode;
  /** 'alert' interrupts screen readers; default 'status' is polite. */
  live?: 'status' | 'alert' | 'off';
  className?: string;
}

export function Banner({
  tone = 'info',
  title,
  children,
  icon,
  action,
  live = 'status',
  className,
}: BannerProps) {
  return (
    <div
      className={cx('bkl-banner', `bkl-banner--${tone}`, className)}
      role={live === 'off' ? undefined : live}
    >
      <Icon name={icon ?? TONE_ICON[tone]} size={20} className="bkl-banner__icon" />
      <div className="bkl-banner__content">
        {title ? <p className="bkl-banner__title">{title}</p> : null}
        {children ? <div className="bkl-banner__body">{children}</div> : null}
      </div>
      {action ? <div className="bkl-banner__action">{action}</div> : null}
    </div>
  );
}

const FRESHNESS_ICON: Record<FreshnessState, IconName> = {
  live: 'dot',
  delayed: 'clock',
  stale: 'warning',
  offline: 'cloud-off',
};

export interface FreshnessProps {
  state: FreshnessState;
  /** When data was last confirmed current (ms epoch or ISO), null if never. */
  updatedAt: number | string | Date | null;
  timeZone?: string;
}

/**
 * Compact freshness indicator for the status strip (FR-038, DOC-010 §5): dot + words + time;
 * never colour alone.
 */
export function FreshnessIndicator({ state, updatedAt, timeZone }: FreshnessProps) {
  const t = useT();
  const f = useFormat(timeZone);
  const detail =
    state === 'delayed'
      ? t('stf.fresh.delayed_detail')
      : updatedAt === null
        ? t('stf.fresh.never')
        : t('stf.fresh.updated_at', { time: f.time(updatedAt, state === 'live') });
  return (
    <span className={cx('bkl-freshness', `bkl-freshness--${state}`)}>
      <Icon name={FRESHNESS_ICON[state]} size={14} />
      <span className="bkl-visually-hidden">{t('stf.fresh.label')}: </span>
      {/* Only the state word is a live region, so the ticking time is not read out repeatedly. */}
      <span className="bkl-freshness__label" role="status">
        {t(`stf.fresh.${state}`)}
      </span>
      <span className="bkl-freshness__detail">{detail}</span>
    </span>
  );
}

/**
 * Freshness banner (W10: stale banner after 30 s; offline banner after 2 min). Renders nothing
 * while Live or Delayed (the status strip shows those).
 */
export function FreshnessBanner({
  state,
  updatedAt,
  timeZone,
  action,
}: FreshnessProps & { action?: ReactNode }) {
  const t = useT();
  const f = useFormat(timeZone);
  if (state === 'live' || state === 'delayed') return null;
  if (state === 'stale') {
    return (
      <Banner tone="attention" icon="warning" title={t('stf.fresh.stale')} action={action}>
        {t('stf.fresh.stale_detail', {
          time: updatedAt === null ? t('stf.fresh.never') : f.time(updatedAt),
        })}
      </Banner>
    );
  }
  return (
    <Banner tone="danger" icon="cloud-off" title={t('stf.fresh.offline')} action={action}>
      {t('stf.fresh.offline_detail')}
    </Banner>
  );
}
