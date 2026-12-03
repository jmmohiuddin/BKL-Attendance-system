import { useState } from 'react';
import {
  CENTER_SETTING_KEYS,
  centerSettingsResponseSchema,
  SETTING_KEYS,
  settingEntrySchema,
} from '@bkl/contracts';
import { z } from 'zod';
import { api } from '../../../shared/api/index.ts';
import { useT } from '../../../shared/i18n/index.ts';
import { EmptyState, PageHeader, Select, Tabs } from '../../../shared/ui/index.ts';
import { useAuth } from '../../../app/providers/AuthProvider.tsx';
import { useCenter } from '../../../app/providers/CenterProvider.tsx';
import { useResource } from '../admin/common.tsx';
import { CentersAdmin } from './CentersAdmin.tsx';
import { SettingsForm, type SettingsData, type SettingsSaveBody } from './SettingsForm.tsx';

/**
 * Centers and settings (WP-D8; DOC-008 S-10, FR-034, FR-069), mounted at /staff/settings/*:
 *   Center settings   effective values of one center; Center Lead within HQ limits, HQ all keys
 *   Global defaults   defaults for every center and system-wide values (HQ / technical admin)
 *   Centers           add and edit centers (centers.manage)
 */

const globalSettingsSchema = z.object({
  config_version: z.number().int(),
  settings: z.array(settingEntrySchema),
});

export const settingsApi = {
  center(id: string, signal?: AbortSignal): Promise<SettingsData> {
    return api.get(`/centers/${encodeURIComponent(id)}/settings`, {
      schema: centerSettingsResponseSchema,
      signal,
    });
  },
  saveCenter(id: string, body: SettingsSaveBody): Promise<SettingsData> {
    return api.patch(`/centers/${encodeURIComponent(id)}/settings`, body, {
      schema: centerSettingsResponseSchema,
    });
  },
  global(signal?: AbortSignal): Promise<SettingsData> {
    return api.get('/settings/global', { schema: globalSettingsSchema, signal });
  },
  saveGlobal(body: SettingsSaveBody): Promise<SettingsData> {
    const { values, expected_config_version, reason } = body;
    return api.patch(
      '/settings/global',
      { values, expected_config_version, reason },
      { schema: globalSettingsSchema },
    );
  },
};

type TabId = 'center' | 'global' | 'centers';

export default function SettingsPage() {
  const t = useT();
  const { hasPermission, hasAnyPermission } = useAuth();
  const tabs: { id: TabId; label: string; allowed: boolean }[] = [
    { id: 'center', label: t('set.tab.center'), allowed: hasPermission('settings.read') },
    {
      id: 'global',
      label: t('set.tab.global'),
      allowed:
        hasPermission('settings.read') && hasAnyPermission(['settings.write', 'settings.system']),
    },
    { id: 'centers', label: t('set.tab.centers'), allowed: hasPermission('centers.manage') },
  ];
  const allowed = tabs.filter((x) => x.allowed);
  const [selected, setSelected] = useState<TabId>(allowed[0]?.id ?? 'center');

  const panel = (id: TabId) =>
    id === 'center' ? (
      <CenterSettingsTab />
    ) : id === 'global' ? (
      <GlobalSettingsTab />
    ) : (
      <CentersAdmin />
    );

  return (
    <div className="adm-stack">
      <PageHeader title={t('stf.nav.settings')} description={t('set.intro')} />
      {allowed.length === 0 ? (
        <EmptyState icon="lock" title={t('err.forbidden')} />
      ) : allowed.length === 1 ? (
        panel(allowed[0]!.id)
      ) : (
        <Tabs
          label={t('stf.nav.settings')}
          selectedId={selected}
          onSelect={(id) => setSelected(id as TabId)}
          items={allowed.map((x) => ({ id: x.id, label: x.label, panel: panel(x.id) }))}
        />
      )}
    </div>
  );
}

function CenterSettingsTab() {
  const t = useT();
  const { hasPermission } = useAuth();
  const { centers, center } = useCenter();
  const shellCenterId = center?.center_id ?? null;
  const [centerId, setCenterId] = useState<string | null>(shellCenterId);
  // FR-070: switching center in the shell switches this view too (the picker below still lets an
  // administrator look at another center without leaving the page).
  const [followed, setFollowed] = useState(shellCenterId);
  if (followed !== shellCenterId) {
    setFollowed(shellCenterId);
    setCenterId(shellCenterId);
  }
  const current = centers.find((c) => c.center_id === centerId) ?? null;
  const resource = useResource(current?.center_id ?? null, (signal) =>
    settingsApi.center(current!.center_id, signal),
  );

  if (centers.length === 0) {
    return <EmptyState icon="building" title={t('shell.no_center')} />;
  }

  return (
    <div className="adm-stack">
      <Select
        label={t('set.center_select')}
        value={centerId ?? ''}
        placeholder={centerId ? false : true}
        onChange={(e) => setCenterId(e.currentTarget.value || null)}
        options={centers.map((c) => ({
          value: c.center_id,
          label: `${c.name} (${c.center_code})`,
        }))}
      />
      {current ? (
        <SettingsForm
          key={current.center_id}
          resource={resource}
          keys={CENTER_SETTING_KEYS}
          mode="center"
          limited={!hasPermission('settings.write') && hasPermission('settings.write_limited')}
          intro={t('set.center_intro', { center: current.name })}
          onSave={(body) => settingsApi.saveCenter(current.center_id, body)}
        />
      ) : null}
    </div>
  );
}

function GlobalSettingsTab() {
  const t = useT();
  const resource = useResource('global', (signal) => settingsApi.global(signal));
  return (
    <SettingsForm
      resource={resource}
      keys={SETTING_KEYS}
      mode="global"
      limited={false}
      intro={t('set.global_intro')}
      onSave={(body) => settingsApi.saveGlobal(body)}
    />
  );
}
