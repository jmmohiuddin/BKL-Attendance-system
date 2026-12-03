import { useT } from '../i18n/index.ts';
import { cx } from './cx.ts';

export function Spinner({ label, className }: { label?: string; className?: string }) {
  const t = useT();
  return (
    <span className={cx('bkl-spinner-wrap', className)} role="status">
      <span className="bkl-spinner" aria-hidden="true" />
      <span className="bkl-visually-hidden">{label ?? t('common.loading')}</span>
    </span>
  );
}

/** Placeholder block while content loads (decorative; the container sets aria-busy). */
export function Skeleton({
  width,
  height = '1em',
  className,
  lines = 1,
}: {
  width?: string;
  height?: string;
  className?: string;
  lines?: number;
}) {
  return (
    <span className={cx('bkl-skeleton-group', className)} aria-hidden="true">
      {Array.from({ length: lines }, (_, i) => (
        <span
          key={i}
          className="bkl-skeleton"
          style={{ width: width ?? (lines > 1 && i === lines - 1 ? '60%' : '100%'), height }}
        />
      ))}
    </span>
  );
}
