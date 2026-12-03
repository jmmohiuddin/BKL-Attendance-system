import { useState } from 'react';
import { Route, Routes } from 'react-router';
import { useAuth } from '../../../app/providers/AuthProvider.tsx';
import { NotFoundPage } from '../../../app/pages/SystemPages.tsx';
import { useT } from '../../../shared/i18n/index.ts';
import { PageHeader, Tabs } from '../../../shared/ui/index.ts';
import { ConsentTab } from './ConsentTab.tsx';
import { RequestDetailPage } from './RequestDetailPage.tsx';
import { RequestsTab } from './RequestsTab.tsx';
import { RetentionPanel } from './RetentionPanel.tsx';
import './privacy.css';

/**
 * Privacy (WP-D8 privacy part; DOC-008 S-21): data-subject requests with due dates (FR-113,
 * NFR-061), the consent-reference check (FR-114, NFR-057) and the retention schedule and runs
 * (DATA-019, NFR-060, NFR-109, OPS-027). Reached with `privacy.manage` (HQ Administrator, MFA);
 * the server enforces every permission and the center scope again on each call.
 */
export default function PrivacyFeature() {
  return (
    <Routes>
      <Route index element={<PrivacyHome />} />
      <Route path="requests/:id" element={<RequestDetailPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

function PrivacyHome() {
  const t = useT();
  const { hasPermission } = useAuth();
  const [tab, setTab] = useState('requests');
  const items = [
    { id: 'requests', label: t('prv.tab.requests'), panel: <RequestsTab /> },
    ...(hasPermission('students.read')
      ? [{ id: 'consent', label: t('prv.tab.consent'), panel: <ConsentTab /> }]
      : []),
    { id: 'retention', label: t('prv.tab.retention'), panel: <RetentionPanel /> },
  ];
  return (
    <>
      <PageHeader title={t('stf.nav.privacy')} description={t('prv.description')} />
      <Tabs label={t('prv.tabs')} items={items} selectedId={tab} onSelect={setTab} />
    </>
  );
}
