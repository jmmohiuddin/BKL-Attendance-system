import { Route, Routes } from 'react-router';
import { useAuth } from '../../../app/providers/AuthProvider.tsx';
import { useCenter } from '../../../app/providers/CenterProvider.tsx';
import { NotFoundPage } from '../../../app/pages/SystemPages.tsx';
import { useT } from '../../../shared/i18n/index.ts';
import { EmptyState, PageHeader } from '../../../shared/ui/index.ts';
import { CloseDayPage } from './CloseDayPage.tsx';
import { StationsStatusOnly } from './StationsStatusOnly.tsx';
import { TodayRoute } from './TodayScreen.tsx';

/**
 * /staff/today/* (S-02 Today, S-03 Close the day; WP-D4). Users with `today.view` get the four
 * zones; roles with station status only (`stations.status`, DOC-008 §8) get the status strip.
 */
function TodayHome() {
  const t = useT();
  const { hasPermission } = useAuth();
  const { center } = useCenter();
  if (hasPermission('today.view')) return <TodayRoute />;
  if (!center) {
    return (
      <>
        <PageHeader title={t('stf.nav.today')} />
        <EmptyState icon="building" title={t('shell.no_center')} />
      </>
    );
  }
  return <StationsStatusOnly key={center.center_id} centerId={center.center_id} />;
}

export default function TodayPage() {
  return (
    <Routes>
      <Route index element={<TodayHome />} />
      <Route path="close-day" element={<CloseDayPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
