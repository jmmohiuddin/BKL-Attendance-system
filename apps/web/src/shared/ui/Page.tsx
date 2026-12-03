import type { ReactNode } from 'react';
import { cx } from './cx.ts';
import { Icon, type IconName } from './Icon.tsx';

/** Page title row: one h1 per page, optional description and actions (one primary action). */
export function PageHeader({
  title,
  description,
  actions,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cx('bkl-page-header', className)}>
      <div className="bkl-page-header__text">
        <h1 className="bkl-page-header__title">{title}</h1>
        {description ? <p className="bkl-page-header__description">{description}</p> : null}
      </div>
      {actions ? <div className="bkl-page-header__actions">{actions}</div> : null}
    </header>
  );
}

/** Empty state: icon + plain words + optional next step. */
export function EmptyState({
  title,
  body,
  icon = 'info',
  action,
  headingLevel = 2,
}: {
  title: ReactNode;
  body?: ReactNode;
  icon?: IconName;
  action?: ReactNode;
  headingLevel?: 2 | 3;
}) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <div className="bkl-empty">
      <Icon name={icon} size={32} className="bkl-empty__icon" />
      <Heading className="bkl-empty__title">{title}</Heading>
      {body ? <p className="bkl-empty__body">{body}</p> : null}
      {action ? <div className="bkl-empty__action">{action}</div> : null}
    </div>
  );
}

/** Card: one entity's facts with a heading and at most one primary action (DOC-010 §12). */
export function Card({
  title,
  children,
  action,
  className,
}: {
  title: ReactNode;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <section className={cx('bkl-card', className)}>
      <div className="bkl-card__header">
        <h2 className="bkl-card__title">{title}</h2>
        {action ? <div className="bkl-card__action">{action}</div> : null}
      </div>
      <div className="bkl-card__body">{children}</div>
    </section>
  );
}
