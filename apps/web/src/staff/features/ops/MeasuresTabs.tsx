import { useState } from 'react';
import type { AvailabilityResponse, LatencyResponse } from '@bkl/contracts';
import { useMe } from '../../../app/providers/AuthProvider.tsx';
import { useFormat, useT } from '../../../shared/i18n/index.ts';
import { Badge, DateInput, Select, Table, type TableColumn } from '../../../shared/ui/index.ts';
import { LoadError, useResource } from '../admin/common.tsx';
import { addDays, dhakaToday, opsApi } from './api.ts';

type LatencyRow = LatencyResponse['items'][number];
type AvailabilityRow = AvailabilityResponse['items'][number];

function CenterFilter({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const t = useT();
  const me = useMe();
  if (me.centers.length < 2) return null;
  return (
    <Select
      label={t('prv.filter.center')}
      value={value}
      onChange={(e) => onChange(e.currentTarget.value)}
      options={[
        { value: '', label: t('prv.filter.all_centers') },
        ...me.centers.map((c) => ({ value: c.center_id, label: `${c.center_code} ${c.name}` })),
      ]}
    />
  );
}

/** Capture-to-record latency per center for one business date (NFR-108, TC-NFR-054). */
export function LatencyTab() {
  const t = useT();
  const f = useFormat();
  const [date, setDate] = useState(dhakaToday());
  const [center, setCenter] = useState('');
  const res = useResource(date ? `latency:${date}:${center}` : null, (signal) =>
    opsApi.latency({ date, centerId: center || null }, signal),
  );
  const ms = (v: number | null) => (v === null ? '-' : t('ops.ms', { n: f.number(Math.round(v)) }));
  const columns: TableColumn<LatencyRow>[] = [
    { key: 'center', header: t('prv.col.center'), isRowHeader: true, cell: (r) => r.center_code },
    { key: 'scans', header: t('ops.lat.scans'), align: 'end', cell: (r) => f.number(r.scans) },
    { key: 'p50', header: 'p50', align: 'end', cell: (r) => ms(r.p50_ms) },
    { key: 'p95', header: 'p95', align: 'end', cell: (r) => ms(r.p95_ms) },
    { key: 'p99', header: 'p99', align: 'end', cell: (r) => ms(r.p99_ms) },
    { key: 'max', header: t('ops.lat.max'), align: 'end', cell: (r) => ms(r.max_ms) },
  ];
  return (
    <div className="adm-stack">
      <p className="adm-muted">{t('ops.lat.help')}</p>
      <div className="prv-filters">
        <DateInput label={t('ops.date')} value={date} max={dhakaToday()} onChange={setDate} />
        <CenterFilter value={center} onChange={setCenter} />
      </div>
      {res.status === 'error' ? <LoadError error={res.error} onRetry={res.reload} /> : null}
      <Table
        caption={t('ops.tab.latency')}
        columns={columns}
        rows={res.data?.items ?? []}
        rowKey={(r) => r.center_id}
        status={res.status === 'loading' && !res.data ? 'loading' : 'ready'}
        emptyText={t('ops.empty')}
      />
    </div>
  );
}

/** Capture availability per center over a date range (NFR-020, TC-NFR-005; target provisional). */
export function AvailabilityTab() {
  const t = useT();
  const f = useFormat();
  const today = dhakaToday();
  const [from, setFrom] = useState(addDays(today, -6));
  const [to, setTo] = useState(today);
  const [center, setCenter] = useState('');
  const valid = Boolean(from && to && from <= to);
  const res = useResource(valid ? `avail:${from}:${to}:${center}` : null, (signal) =>
    opsApi.availability({ from, to, centerId: center || null }, signal),
  );
  const pct = (v: number | null) => (v === null ? '-' : `${f.number(Math.round(v * 100) / 100)}%`);
  const columns: TableColumn<AvailabilityRow>[] = [
    { key: 'center', header: t('prv.col.center'), isRowHeader: true, cell: (r) => r.center_code },
    {
      key: 'pct',
      header: t('ops.av.availability'),
      align: 'end',
      cell: (r) => pct(r.availability_pct),
    },
    { key: 'target', header: t('ops.av.target'), align: 'end', cell: (r) => pct(r.target_pct) },
    {
      key: 'met',
      header: t('ops.state'),
      cell: (r) =>
        r.target_met === null ? (
          <Badge tone="neutral">{t('ops.av.no_data')}</Badge>
        ) : r.target_met ? (
          <Badge tone="arrival">{t('ops.av.met')}</Badge>
        ) : (
          <Badge tone="danger" icon="warning">
            {t('ops.av.missed')}
          </Badge>
        ),
    },
    {
      key: 'basis',
      header: t('ops.av.basis'),
      cell: (r) =>
        t(r.basis === 'class_hours' ? 'ops.av.basis.class_hours' : 'ops.av.basis.activity'),
    },
  ];
  return (
    <div className="adm-stack">
      <p className="adm-muted">{t('ops.av.help')}</p>
      <div className="prv-filters">
        <DateInput label={t('ops.from')} value={from} max={to || today} onChange={setFrom} />
        <DateInput
          label={t('ops.to')}
          value={to}
          max={today}
          onChange={setTo}
          error={!valid ? t('ops.range_invalid') : undefined}
        />
        <CenterFilter value={center} onChange={setCenter} />
      </div>
      {res.status === 'error' ? <LoadError error={res.error} onRetry={res.reload} /> : null}
      <Table
        caption={t('ops.tab.availability')}
        columns={columns}
        rows={res.data?.items ?? []}
        rowKey={(r) => r.center_id}
        status={valid && res.status === 'loading' && !res.data ? 'loading' : 'ready'}
        emptyText={t('ops.empty')}
      />
    </div>
  );
}
