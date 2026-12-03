import { useEffect, useId, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import type { MessageKey } from '@bkl/contracts';
import { useFormat, useT } from '../../shared/i18n/index.ts';
import { PREF_SIDEBAR, readPreference, writePreference } from '../../shared/storage/index.ts';
import {
  Banner,
  Button,
  cx,
  ErrorBoundary,
  FreshnessIndicator,
  FreshnessBanner,
  Icon,
  IconButton,
  Select,
} from '../../shared/ui/index.ts';
import { permittedFeatures, type NavGroup, type StaffFeature } from '../../staff/routes.tsx';
import { useAuth, useMe } from '../providers/AuthProvider.tsx';
import { useCenter, useCenterTimeZone } from '../providers/CenterProvider.tsx';
import { useLiveSnapshot } from '../providers/LiveProvider.tsx';
import { IdleTimeout } from './IdleTimeout.tsx';
import { LanguageSwitcher } from './LanguageSwitcher.tsx';
import { useUnsentCount } from './useUnsentCount.ts';

/**
 * Authenticated staff shell (DOC-008 §5, DOC-010 §7, §17):
 *  - >= 1366 px: sidebar + header with status strip;
 *  - 768-1365 px: collapsible sidebar;
 *  - < 768 px: bottom bar with five items (four pages + More); "More" opens the full menu.
 * The header always shows the center scope (FR-070), the language switch (FR-106), Help in the
 * same place on every screen (WCAG 3.2.6) and sign-out.
 */

const GROUP_LABEL: Record<NavGroup, MessageKey> = {
  daily: 'stf.nav.group_daily',
  admin: 'stf.nav.group_admin',
};

function NavItems({
  features,
  onNavigate,
}: {
  features: readonly StaffFeature[];
  onNavigate?: () => void;
}) {
  const t = useT();
  const groups: NavGroup[] = ['daily', 'admin'];
  return (
    <>
      {groups.map((group) => {
        const items = features.filter((f) => f.group === group);
        if (items.length === 0) return null;
        const headingId = `nav-group-${group}`;
        return (
          <div key={group} className="bkl-nav__group">
            <h2 id={headingId} className="bkl-nav__heading">
              {t(GROUP_LABEL[group])}
            </h2>
            <ul aria-labelledby={headingId} className="bkl-nav__list">
              {items.map((f) => (
                <li key={f.id}>
                  <NavLink
                    to={`/staff/${f.path}`}
                    className={({ isActive }) => cx('bkl-nav__link', isActive && 'is-active')}
                    onClick={onNavigate}
                    title={t(f.labelKey)}
                  >
                    <Icon name={f.icon} />
                    <span className="bkl-nav__label">{t(f.labelKey)}</span>
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </>
  );
}

function CenterSwitcher() {
  const t = useT();
  const { centers, center, selectCenter } = useCenter();
  if (!center) {
    return (
      <span className="bkl-header__scope">
        <Icon name="building" />
        {t('shell.no_center')}
      </span>
    );
  }
  const label = (c: { center_code: string; name: string }) => `${c.name} (${c.center_code})`;
  if (centers.length === 1) {
    return (
      <span
        className="bkl-header__scope"
        title={t('shell.center_scope', { center: label(center) })}
      >
        <Icon name="building" />
        <span className="bkl-visually-hidden">{t('shell.center_label')}: </span>
        <span className="bkl-header__scope-name">{label(center)}</span>
      </span>
    );
  }
  return (
    <Select
      className="bkl-header__center-select"
      label={
        <span className="bkl-header__center-label">
          <Icon name="building" size={16} />
          {t('shell.center_label')}
        </span>
      }
      value={center.center_id}
      onChange={(e) => selectCenter(e.currentTarget.value)}
      options={centers.map((c) => ({ value: c.center_id, label: label(c) }))}
    />
  );
}

function StatusStrip() {
  const live = useLiveSnapshot();
  const timeZone = useCenterTimeZone();
  if (!live.enabled) return null;
  return (
    <div className="bkl-header__status">
      <FreshnessIndicator
        state={live.freshness}
        updatedAt={live.lastUpdatedAt}
        timeZone={timeZone}
      />
    </div>
  );
}

function UserBlock() {
  const t = useT();
  const me = useMe();
  const { signOut } = useAuth();
  const roles = [...new Set(me.roles.map((r) => r.role))].map((r) => t(`role.${r}`)).join(', ');
  return (
    <div className="bkl-header__user">
      <span className="bkl-header__user-name">
        <span className="bkl-visually-hidden">
          {t('shell.signed_in_as', { name: me.display_name })}
        </span>
        <span aria-hidden="true">{me.display_name}</span>
        {roles ? <span className="bkl-header__user-roles">{roles}</span> : null}
      </span>
      <Button variant="ghost" icon="sign-out" onClick={() => void signOut('signed_out')}>
        <span className="bkl-header__collapsible-label">{t('shell.sign_out')}</span>
      </Button>
    </div>
  );
}

export function StaffLayout() {
  const t = useT();
  const me = useMe();
  const { hasAnyPermission, hasPermission, changeLocale } = useAuth();
  const location = useLocation();
  const live = useLiveSnapshot();
  const { center } = useCenter();
  const timeZone = useCenterTimeZone();
  const unsent = useUnsentCount(
    center?.center_id ?? null,
    live.enabled && center !== null && hasPermission('stations.status'),
  );
  const notLive = live.freshness === 'offline' || live.freshness === 'stale';
  // FR-100: every staff screen says how many scans the stations still hold. Today already shows
  // the live figure in its status strip, so there the banner appears only while offline / stale.
  const onToday = location.pathname.startsWith('/staff/today');
  const showUnsent = live.enabled && unsent !== null && (notLive || (unsent.count > 0 && !onToday));
  const f = useFormat(timeZone);
  const features = permittedFeatures(hasAnyPermission);
  const mobileFeatures = features.filter((x) => x.mobile).slice(0, 4);
  const [collapsed, setCollapsed] = useState(() => readPreference(PREF_SIDEBAR) === 'collapsed');
  const [menuOpen, setMenuOpen] = useState(false);
  const sidebarId = useId();

  // Close the phone menu on navigation.
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  const toggleCollapsed = () => {
    setCollapsed((c) => {
      writePreference(PREF_SIDEBAR, c ? 'expanded' : 'collapsed');
      return !c;
    });
  };

  return (
    <div className={cx('bkl-shell', collapsed && 'is-collapsed', menuOpen && 'is-menu-open')}>
      <a className="bkl-skip-link" href="#main">
        {t('app.skip_to_content')}
      </a>
      <header className="bkl-header">
        <div className="bkl-header__start">
          <IconButton
            className="bkl-header__collapse"
            icon="menu"
            label={collapsed ? t('shell.sidebar_expand') : t('shell.sidebar_collapse')}
            aria-expanded={!collapsed}
            aria-controls={sidebarId}
            onClick={toggleCollapsed}
          />
          <span className="bkl-header__brand">{t('app.name')}</span>
          <CenterSwitcher />
        </div>
        <StatusStrip />
        <div className="bkl-header__end">
          <LanguageSwitcher onChange={changeLocale} compact />
          <NavLink to="/staff/help" className="bkl-header__help">
            <Icon name="help" />
            <span className="bkl-header__collapsible-label">{t('shell.help')}</span>
          </NavLink>
          <UserBlock />
        </div>
      </header>

      <nav id={sidebarId} className="bkl-sidebar" aria-label={t('shell.nav_label')}>
        <div className="bkl-sidebar__mobile-head">
          <span className="bkl-header__brand">{t('app.name')}</span>
          <IconButton
            icon="close"
            label={t('shell.menu_close')}
            onClick={() => setMenuOpen(false)}
          />
        </div>
        <NavItems features={features} onNavigate={() => setMenuOpen(false)} />
      </nav>
      {menuOpen ? (
        <div className="bkl-shell__scrim" aria-hidden="true" onClick={() => setMenuOpen(false)} />
      ) : null}

      <main id="main" className="bkl-main" tabIndex={-1}>
        {me.break_glass ? (
          <Banner tone="attention" icon="lock">
            {t('shell.break_glass_active', { time: f.dateTime(me.break_glass.expires_at) })}
          </Banner>
        ) : null}
        {live.enabled ? (
          <FreshnessBanner
            state={live.freshness}
            updatedAt={live.lastUpdatedAt}
            timeZone={timeZone}
          />
        ) : null}
        {showUnsent ? (
          // FR-100: scans saved on the stations and not yet sent, with the time of the reading
          // (while this device is offline or stale it is the last known figure).
          <Banner tone="info" icon="upload" live="off" className="bkl-unsent-banner">
            {t('stf.offline.queue', { n: f.number(unsent.count) })}
            {' · '}
            {t('stf.fresh.updated_at', { time: f.time(unsent.at) })}
          </Banner>
        ) : null}
        <ErrorBoundary resetKey={location.pathname}>
          <Outlet />
        </ErrorBoundary>
      </main>

      <nav className="bkl-bottom-bar" aria-label={t('shell.mobile_nav_label')}>
        <ul>
          {mobileFeatures.map((x) => (
            <li key={x.id}>
              <NavLink
                to={`/staff/${x.path}`}
                className={({ isActive }) => cx('bkl-bottom-bar__link', isActive && 'is-active')}
              >
                <Icon name={x.icon} />
                <span>{t(x.labelKey)}</span>
              </NavLink>
            </li>
          ))}
          <li>
            <button
              type="button"
              className="bkl-bottom-bar__link"
              aria-expanded={menuOpen}
              aria-controls={sidebarId}
              onClick={() => setMenuOpen((o) => !o)}
            >
              <Icon name="more" />
              <span>{t('shell.more')}</span>
            </button>
          </li>
        </ul>
      </nav>

      <IdleTimeout />
    </div>
  );
}
