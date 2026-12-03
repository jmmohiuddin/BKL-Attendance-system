import type { ReactNode } from 'react';
import { Link, isRouteErrorResponse, useRouteError } from 'react-router';
import { I18nProvider, useT } from '../../shared/i18n/index.ts';
import { Button, ErrorPage, Icon, Spinner, type IconName } from '../../shared/ui/index.ts';

/** Shared frame for 403 / 404 / offline / no-access pages (plain words + one action). */
function SystemPage({
  icon,
  title,
  body,
  action,
}: {
  icon: IconName;
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="bkl-system-page">
      <Icon name={icon} size={40} className="bkl-system-page__icon" />
      <h1>{title}</h1>
      <p>{body}</p>
      {action ? <div className="bkl-system-page__actions">{action}</div> : null}
    </div>
  );
}

function HomeLink() {
  const t = useT();
  return (
    <Link className="bkl-button bkl-button--primary" to="/staff">
      {t('page.go_home')}
    </Link>
  );
}

/** 403: the user's role does not include this page (deny by default, FR-072). */
export function ForbiddenPage() {
  const t = useT();
  return (
    <SystemPage
      icon="lock"
      title={t('page.forbidden_title')}
      body={t('page.forbidden_body')}
      action={<HomeLink />}
    />
  );
}

export function NotFoundPage() {
  const t = useT();
  return (
    <SystemPage
      icon="search"
      title={t('page.not_found_title')}
      body={t('page.not_found_body')}
      action={<HomeLink />}
    />
  );
}

/** The server cannot be reached (cold start without network). Honest about what still works. */
export function OfflinePage({ onRetry }: { onRetry: () => void }) {
  const t = useT();
  return (
    <main id="main" className="bkl-standalone">
      <SystemPage
        icon="cloud-off"
        title={t('page.offline_title')}
        body={t('page.offline_body')}
        action={
          <Button variant="primary" onClick={onRetry}>
            {t('common.retry')}
          </Button>
        }
      />
    </main>
  );
}

/** Signed in, but no role grants any page yet. */
export function NoAccessPage() {
  const t = useT();
  return (
    <SystemPage
      icon="user-shield"
      title={t('page.no_access_title')}
      body={t('page.no_access_body')}
    />
  );
}

export function FullPageSpinner() {
  return (
    <div className="bkl-full-page-spinner">
      <Spinner />
    </div>
  );
}

/** Help (S-19, UX-029): reachable from the same place on every screen (WCAG 3.2.6). */
export function HelpPage() {
  const t = useT();
  const tasks = [
    'help.task_readiness',
    'help.task_present',
    'help.task_missing',
    'help.task_close',
    'help.task_report',
  ] as const;
  return (
    <article className="bkl-help">
      <h1>{t('help.title')}</h1>
      <p>{t('help.intro')}</p>
      <ol className="bkl-help__tasks">
        {tasks.map((k) => (
          <li key={k}>{t(k)}</li>
        ))}
      </ol>
      <p>{t('help.fallback')}</p>
      <p>{t('help.support')}</p>
    </article>
  );
}

/**
 * Router error element: rendered in place of the failed route tree, so it brings its own
 * I18nProvider. 404 responses show the not-found page; anything else the generic error page.
 */
export function RouteErrorPage() {
  const error = useRouteError();
  const notFound = isRouteErrorResponse(error) && error.status === 404;
  if (!notFound) console.error('Route error', error instanceof Error ? error.message : error);
  return (
    <I18nProvider>
      <main id="main" className="bkl-standalone">
        {notFound ? <NotFoundPage /> : <ErrorPage />}
      </main>
    </I18nProvider>
  );
}
