import type { ReactNode } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useParams } from 'react-router';
import type { MessageKey, Permission } from '@bkl/contracts';
import { NotFoundPage } from '../../../app/pages/SystemPages.tsx';
import { useAuth } from '../../../app/providers/AuthProvider.tsx';
import { useCenter, useCenterTimeZone } from '../../../app/providers/CenterProvider.tsx';
import { useT } from '../../../shared/i18n/index.ts';
import { EmptyState, PageHeader } from '../../../shared/ui/index.ts';
import { ApprovalsPage } from '../approvals/ApprovalsPage.tsx';
import { IncidentPage } from '../paper/IncidentPage.tsx';
import { PaperPage } from '../paper/PaperPage.tsx';
import { CloseDayPage } from './CloseDayPage.tsx';
import './corrections.css';
import { PeriodsPage } from './PeriodsPage.tsx';
import { ReviewQueuePage } from './ReviewQueuePage.tsx';

/**
 * Corrections feature (WP-D5; DOC-008 S-11/S-12, DOC-009 W14-W17), mounted at /staff/corrections/*:
 *   approvals    approval queue with four-eyes messaging (FR-050)
 *   close-day    close the day: who is still here, unresolved visits (FR-055, UX-022)
 *   review       review queue of unresolved visits of earlier days (FR-056)
 *   periods      reporting periods: lock / unlock, changed after reporting (FR-051, FR-090)
 *   paper        paper fallback incidents and back-entry (FR-105)
 * Single-visit corrections are made from History (session detail side panel). Each section is
 * shown only to roles that hold its permission; the server enforces the same rules.
 */
interface Section {
  path: string;
  labelKey: MessageKey;
  permissions: readonly Permission[];
}

const SECTIONS: readonly Section[] = [
  {
    path: 'approvals',
    labelKey: 'cor.nav.approvals',
    permissions: ['corrections.approve', 'corrections.propose', 'corrections.create'],
  },
  { path: 'close-day', labelKey: 'cor.nav.close_day', permissions: ['attendance.day_close'] },
  { path: 'review', labelKey: 'cor.nav.review', permissions: ['attendance.day_close'] },
  { path: 'periods', labelKey: 'cor.nav.periods', permissions: ['periods.read', 'periods.lock'] },
  {
    path: 'paper',
    labelKey: 'cor.nav.paper',
    permissions: ['attendance.manual_entry', 'corrections.create', 'corrections.propose'],
  },
];

export default function CorrectionsFeature() {
  const t = useT();
  const { hasAnyPermission } = useAuth();
  const { center } = useCenter();
  const timeZone = useCenterTimeZone();
  const allowed = SECTIONS.filter((s) => hasAnyPermission(s.permissions));

  if (!center) {
    return (
      <>
        <PageHeader title={t('stf.nav.corrections')} />
        <EmptyState icon="corrections" title={t('hist.no_center')} />
      </>
    );
  }
  const centerId = center.center_id;
  const gate = (path: string, node: ReactNode) =>
    allowed.some((s) => s.path === path) ? node : <NotFoundPage />;

  return (
    <>
      <PageHeader title={t('stf.nav.corrections')} description={t('cor.description')} />
      <SubNav sections={allowed} />
      <Routes>
        <Route
          index
          element={allowed[0] ? <Navigate to={allowed[0].path} replace /> : <NotFoundPage />}
        />
        <Route
          path="approvals"
          element={gate(
            'approvals',
            <ApprovalsPage key={centerId} centerId={centerId} timeZone={timeZone} />,
          )}
        />
        <Route
          path="close-day"
          element={gate(
            'close-day',
            <CloseDayPage key={centerId} centerId={centerId} timeZone={timeZone} />,
          )}
        />
        <Route
          path="review"
          element={gate(
            'review',
            <ReviewQueuePage key={centerId} centerId={centerId} timeZone={timeZone} />,
          )}
        />
        <Route
          path="periods"
          element={gate(
            'periods',
            <PeriodsPage key={centerId} centerId={centerId} timeZone={timeZone} />,
          )}
        />
        <Route
          path="paper"
          element={gate(
            'paper',
            <PaperPage key={centerId} centerId={centerId} timeZone={timeZone} />,
          )}
        />
        <Route
          path="paper/:id"
          element={gate('paper', <IncidentRoute centerId={centerId} timeZone={timeZone} />)}
        />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </>
  );
}

function IncidentRoute({ centerId, timeZone }: { centerId: string; timeZone: string }) {
  const { id = '' } = useParams();
  return <IncidentPage key={id} incidentId={id} centerId={centerId} timeZone={timeZone} />;
}

function SubNav({ sections }: { sections: readonly Section[] }) {
  const t = useT();
  const { pathname } = useLocation();
  if (sections.length < 2) return null;
  return (
    <nav aria-label={t('cor.nav.label')}>
      <ul className="cor-subnav">
        {sections.map((s) => {
          const href = `/staff/corrections/${s.path}`;
          const current = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={s.path}>
              <Link to={href} aria-current={current ? 'page' : undefined}>
                {t(s.labelKey)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
