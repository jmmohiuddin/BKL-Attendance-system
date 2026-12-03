import { useState } from 'react';
import type { FleetStation } from '@bkl/contracts';
import { useMe } from '../../../app/providers/AuthProvider.tsx';
import { useFormat, useT } from '../../../shared/i18n/index.ts';
import {
  Badge,
  Banner,
  Button,
  Checkbox,
  Select,
  Table,
  type BadgeTone,
  type TableColumn,
} from '../../../shared/ui/index.ts';
import { LoadError, useResource } from '../admin/common.tsx';
import { opsApi } from './api.ts';

type VersionStatus = NonNullable<FleetStation['version_status']>;

const CONNECTION_TONE: Record<FleetStation['connection'], BadgeTone> = {
  online: 'arrival',
  not_connected: 'attention',
  never_seen: 'neutral',
};
const VERSION_TONE: Record<VersionStatus, BadgeTone> = {
  supported: 'neutral',
  outdated: 'danger',
  unknown: 'info',
};

/**
 * Station fleet (FR-083 support, NFR-020, NFR-094, OPS-015): connection, queue, scanner and the app
 * version against the minimum supported version. Outdated stations are refused when they send scans
 * (HTTP 426) and keep their scans until they update. Center scoped by the server.
 */
export function FleetTab() {
  const t = useT();
  const f = useFormat();
  const me = useMe();
  const [center, setCenter] = useState('');
  const [includeRevoked, setIncludeRevoked] = useState(false);
  const res = useResource(`fleet:${center}:${String(includeRevoked)}`, (signal) =>
    opsApi.fleet({ centerId: center || null, includeRevoked }, signal),
  );
  const data = res.data;

  const columns: TableColumn<FleetStation>[] = [
    {
      key: 'label',
      header: t('ops.fleet.station'),
      isRowHeader: true,
      cell: (s) => (
        <span>
          {s.label} <span className="adm-muted">{s.center_code}</span>
        </span>
      ),
    },
    {
      key: 'connection',
      header: t('ops.fleet.connection'),
      cell: (s) =>
        s.status === 'revoked' ? (
          <Badge tone="neutral">{t('ops.fleet.revoked')}</Badge>
        ) : (
          <Badge tone={CONNECTION_TONE[s.connection]}>{t(`ops.fleet.conn.${s.connection}`)}</Badge>
        ),
    },
    {
      key: 'heartbeat',
      header: t('ops.fleet.heartbeat'),
      cell: (s) => (s.last_heartbeat_at ? f.dateTime(s.last_heartbeat_at) : t('ops.never')),
    },
    {
      key: 'version',
      header: t('ops.fleet.version'),
      cell: (s) => (
        <span className="prv-badges">
          <span className="adm-mono">{s.app_version ?? '-'}</span>
          {s.version_status && s.version_status !== 'supported' ? (
            <Badge
              tone={VERSION_TONE[s.version_status]}
              {...(s.version_status === 'outdated' ? { icon: 'warning' as const } : {})}
            >
              {t(`ops.fleet.ver.${s.version_status}`)}
            </Badge>
          ) : null}
        </span>
      ),
    },
    {
      key: 'queue',
      header: t('ops.fleet.queue'),
      align: 'end',
      cell: (s) => (s.queue_depth === null ? '-' : f.number(s.queue_depth)),
    },
    {
      key: 'scanner',
      header: t('ops.fleet.scanner'),
      cell: (s) => s.scanner_readiness ?? '-',
    },
    {
      key: 'clock',
      header: t('ops.fleet.clock'),
      align: 'end',
      cell: (s) =>
        s.clock_offset_s === null ? '-' : t('ops.seconds', { n: f.number(s.clock_offset_s) }),
    },
  ];

  return (
    <div className="adm-stack">
      <div className="prv-toolbar">
        <div className="prv-filters">
          {me.centers.length > 1 ? (
            <Select
              label={t('prv.filter.center')}
              value={center}
              onChange={(e) => setCenter(e.currentTarget.value)}
              options={[
                { value: '', label: t('prv.filter.all_centers') },
                ...me.centers.map((c) => ({
                  value: c.center_id,
                  label: `${c.center_code} ${c.name}`,
                })),
              ]}
            />
          ) : null}
          <Checkbox
            label={t('ops.fleet.include_revoked')}
            checked={includeRevoked}
            onChange={(e) => setIncludeRevoked(e.currentTarget.checked)}
          />
        </div>
        <Button variant="secondary" onClick={res.reload} busy={res.status === 'loading'}>
          {t('prv.refresh')}
        </Button>
      </div>
      {res.status === 'error' ? <LoadError error={res.error} onRetry={res.reload} /> : null}
      {data ? (
        <>
          {data.summary.outdated ? (
            <Banner
              tone="danger"
              icon="warning"
              title={t('ops.fleet.outdated_title', {
                n: f.number(data.summary.outdated),
              })}
            >
              <p>{t('ops.fleet.outdated_body', { v: data.min_supported_version ?? '' })}</p>
            </Banner>
          ) : null}
          <ul className="ops-summary" aria-label={t('ops.fleet.summary')}>
            <li>{t('ops.fleet.sum.stations', { n: f.number(data.summary.stations) })}</li>
            <li>{t('ops.fleet.sum.online', { n: f.number(data.summary.online) })}</li>
            <li>{t('ops.fleet.sum.not_connected', { n: f.number(data.summary.not_connected) })}</li>
            <li>{t('ops.fleet.sum.queued', { n: f.number(data.summary.queued_scans) })}</li>
            {data.min_supported_version ? (
              <li>{t('ops.fleet.sum.min_version', { v: data.min_supported_version })}</li>
            ) : null}
          </ul>
          {data.summary.versions.length > 0 ? (
            // NFR-092 evidence ("100% of stations on the release channel", fleet board): how many
            // active stations run each version.
            <ul className="ops-summary" aria-label={t('ops.fleet.versions')}>
              {data.summary.versions.map((v) => (
                <li key={v.app_version ?? ''}>
                  {t('ops.fleet.version_count', {
                    v: v.app_version ?? t('ops.fleet.version_unknown'),
                    n: f.number(v.stations),
                  })}
                </li>
              ))}
            </ul>
          ) : null}
        </>
      ) : null}
      <Table
        caption={t('ops.fleet.caption')}
        columns={columns}
        rows={data?.items ?? []}
        rowKey={(s) => s.device_id}
        status={res.status === 'loading' && !data ? 'loading' : 'ready'}
        emptyText={t('ops.fleet.empty')}
        rowState={(s) => (s.version_status === 'outdated' ? 'stale' : undefined)}
      />
      {data ? (
        <p className="adm-muted">{t('prv.generated', { at: f.dateTime(data.generated_at) })}</p>
      ) : null}
    </div>
  );
}
