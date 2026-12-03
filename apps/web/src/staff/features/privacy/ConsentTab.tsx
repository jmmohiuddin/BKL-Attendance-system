import { useState } from 'react';
import type { ConsentReport } from '@bkl/contracts';
import { useMe } from '../../../app/providers/AuthProvider.tsx';
import { useFormat, useT } from '../../../shared/i18n/index.ts';
import { Banner, Button, Select, Table, type TableColumn } from '../../../shared/ui/index.ts';
import { LoadError, useResource } from '../admin/common.tsx';
import { privacyApi } from './api.ts';

type Row = ConsentReport['centers'][number];

/**
 * Consent-reference data check (FR-114, NFR-057, TC-NFR-022): per center, active students without a
 * consent reference and how many of them can still be checked in by scan (target 0 while the consent
 * gate is on). Counts only - no student names leave the server here.
 */
export function ConsentTab() {
  const t = useT();
  const f = useFormat();
  const me = useMe();
  const [center, setCenter] = useState('');
  const report = useResource(`consent:${center}`, (signal) =>
    privacyApi.consentReport(center || null, signal),
  );

  const columns: TableColumn<Row>[] = [
    { key: 'center', header: t('prv.col.center'), isRowHeader: true, cell: (r) => r.center_code },
    {
      key: 'active',
      header: t('prv.consent.active'),
      align: 'end',
      cell: (r) => f.number(r.active_students),
    },
    {
      key: 'missing',
      header: t('prv.consent.missing'),
      align: 'end',
      cell: (r) => f.number(r.missing_consent_reference),
    },
    {
      key: 'scannable',
      header: t('prv.consent.scannable'),
      align: 'end',
      cell: (r) =>
        r.scannable_without_consent > 0 ? (
          <strong className="prv-bad">{f.number(r.scannable_without_consent)}</strong>
        ) : (
          f.number(0)
        ),
    },
  ];

  const data = report.data;
  return (
    <div className="adm-stack">
      <p className="adm-muted">{t('prv.consent.help')}</p>
      <div className="prv-toolbar">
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
        ) : (
          <span />
        )}
        <Button variant="secondary" onClick={report.reload} busy={report.status === 'loading'}>
          {t('prv.refresh')}
        </Button>
      </div>
      {report.status === 'error' ? (
        <LoadError error={report.error} onRetry={report.reload} />
      ) : null}
      {data ? (
        <>
          {!data.consent_gate ? (
            <Banner tone="info" title={t('prv.consent.gate_off_title')}>
              <p>{t('prv.consent.gate_off_body')}</p>
            </Banner>
          ) : data.target_met ? (
            <Banner tone="success" title={t('prv.consent.met')} />
          ) : (
            <Banner tone="danger" icon="warning" title={t('prv.consent.not_met')}>
              <p>{t('prv.consent.not_met_body')}</p>
            </Banner>
          )}
          <p className="adm-muted">{t('prv.generated', { at: f.dateTime(data.generated_at) })}</p>
        </>
      ) : null}
      <Table
        caption={t('prv.consent.caption')}
        columns={columns}
        rows={data?.centers ?? []}
        rowKey={(r) => r.center_id}
        status={report.status === 'loading' && !data ? 'loading' : 'ready'}
        emptyText={t('prv.consent.empty')}
      />
    </div>
  );
}
