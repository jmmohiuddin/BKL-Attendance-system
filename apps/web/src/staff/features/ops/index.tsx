import { useState } from 'react';
import { Route, Routes } from 'react-router';
import { useAuth } from '../../../app/providers/AuthProvider.tsx';
import { NotFoundPage } from '../../../app/pages/SystemPages.tsx';
import { useT } from '../../../shared/i18n/index.ts';
import { PageHeader, Tabs } from '../../../shared/ui/index.ts';
import { RetentionPanel } from '../privacy/RetentionPanel.tsx';
import { AvailabilityTab, LatencyTab } from './MeasuresTabs.tsx';
import { FleetTab } from './FleetTab.tsx';
import { StatusTab } from './StatusTab.tsx';
import '../privacy/privacy.css';
import './ops.css';

/**
 * Operations (WP-D8 ops part; OPS-004, OPS-015, NFR-020, NFR-094, NFR-108): server status and
 * background jobs, the station fleet with versions (outdated stations are blocked from sending,
 * NFR-094), latency and availability measures, and the retention runs. Reached with `ops.read`;
 * the fleet tab additionally needs `stations.status`. Read-only apart from starting a retention run.
 */
export default function OpsFeature() {
  return (
    <Routes>
      <Route index element={<OpsHome />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

function OpsHome() {
  const t = useT();
  const { hasPermission } = useAuth();
  const [tab, setTab] = useState('status');
  const items = [
    { id: 'status', label: t('ops.tab.status'), panel: <StatusTab /> },
    ...(hasPermission('stations.status')
      ? [{ id: 'fleet', label: t('ops.tab.fleet'), panel: <FleetTab /> }]
      : []),
    { id: 'latency', label: t('ops.tab.latency'), panel: <LatencyTab /> },
    { id: 'availability', label: t('ops.tab.availability'), panel: <AvailabilityTab /> },
    { id: 'retention', label: t('ops.tab.retention'), panel: <RetentionPanel /> },
  ];
  return (
    <>
      <PageHeader title={t('stf.nav.ops')} description={t('ops.description')} />
      <Tabs label={t('ops.tabs')} items={items} selectedId={tab} onSelect={setTab} />
    </>
  );
}
