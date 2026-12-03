import type { OpsStatus } from '@bkl/contracts';
import { useFormat, useT } from '../../../shared/i18n/index.ts';
import {
  Badge,
  Banner,
  Button,
  Card,
  Spinner,
  Table,
  type BadgeTone,
  type TableColumn,
} from '../../../shared/ui/index.ts';
import { LoadError, useResource } from '../admin/common.tsx';
import { opsApi } from './api.ts';

type Component = OpsStatus['components'][number];
type Schedule = OpsStatus['jobs']['schedules'][number];

const OVERALL_TONE: Record<OpsStatus['status'], 'success' | 'attention' | 'danger'> = {
  ready: 'success',
  degraded: 'attention',
  not_ready: 'danger',
};
const COMPONENT_TONE: Record<Component['status'], BadgeTone> = {
  ok: 'arrival',
  degraded: 'attention',
  failed: 'danger',
};

/** Server status (OPS runbooks): components, job queue and schedules, pool, outbox, stations. */
export function StatusTab() {
  const t = useT();
  const f = useFormat();
  const res = useResource('ops-status', (signal) => opsApi.status(signal));
  const s = res.data;
  if (!s) {
    return res.status === 'error' ? (
      <LoadError error={res.error} onRetry={res.reload} />
    ) : (
      <Spinner label={t('common.loading')} />
    );
  }

  const componentColumns: TableColumn<Component>[] = [
    { key: 'name', header: t('ops.component'), isRowHeader: true, cell: (c) => c.name },
    {
      key: 'status',
      header: t('ops.state'),
      cell: (c) => <Badge tone={COMPONENT_TONE[c.status]}>{t(`ops.component.${c.status}`)}</Badge>,
    },
    { key: 'detail', header: t('ops.detail'), cell: (c) => c.detail ?? '' },
  ];
  const scheduleColumns: TableColumn<Schedule>[] = [
    {
      key: 'job',
      header: t('ops.job'),
      isRowHeader: true,
      cell: (j) => <span className="adm-mono">{j.job}</span>,
    },
    { key: 'schedule', header: t('ops.schedule'), cell: (j) => j.schedule },
    {
      key: 'last',
      header: t('ops.last_success'),
      cell: (j) => (j.last_succeeded_at ? f.dateTime(j.last_succeeded_at) : t('ops.never')),
    },
    {
      key: 'late',
      header: t('ops.state'),
      cell: (j) =>
        j.late ? (
          <Badge tone="attention" icon="clock">
            {t('ops.late')}
          </Badge>
        ) : (
          <Badge tone="arrival">{t('ops.on_time')}</Badge>
        ),
    },
  ];

  return (
    <div className="adm-stack">
      <Banner
        tone={OVERALL_TONE[s.status]}
        title={t(`ops.overall.${s.status}`)}
        action={
          <Button variant="secondary" onClick={res.reload} busy={res.status === 'loading'}>
            {t('prv.refresh')}
          </Button>
        }
      >
        <p className="adm-muted">
          {t('ops.checked', { at: f.dateTime(s.checked_at) })} ·{' '}
          {t('ops.version', { v: s.version })}
          {s.schema_version ? ` · ${t('ops.schema', { v: s.schema_version })}` : ''}
        </p>
      </Banner>
      <div className="adm-grid">
        <Card title={t('ops.components')}>
          <Table
            caption={t('ops.components')}
            columns={componentColumns}
            rows={s.components}
            rowKey={(c) => c.name}
          />
        </Card>
        <Card title={t('ops.jobs')}>
          {!s.jobs.enabled ? <Banner tone="attention" title={t('ops.jobs_disabled')} /> : null}
          <dl className="adm-dl">
            <dt>{t('ops.jobs.queued')}</dt>
            <dd>{f.number(s.jobs.queued)}</dd>
            <dt>{t('ops.jobs.due')}</dt>
            <dd>{f.number(s.jobs.due)}</dd>
            <dt>{t('ops.jobs.running')}</dt>
            <dd>{f.number(s.jobs.running)}</dd>
            <dt>{t('ops.jobs.retrying')}</dt>
            <dd>{f.number(s.jobs.failed_retrying)}</dd>
            <dt>{t('ops.jobs.dead')}</dt>
            <dd className={s.jobs.dead_last_24h > 0 ? 'prv-bad' : undefined}>
              {f.number(s.jobs.dead_last_24h)}
            </dd>
            <dt>{t('ops.jobs.lag')}</dt>
            <dd>
              {s.jobs.oldest_due_lag_s === null
                ? t('ops.none')
                : t('ops.seconds', { n: f.number(Math.round(s.jobs.oldest_due_lag_s)) })}
            </dd>
          </dl>
        </Card>
        <Card title={t('ops.resources')}>
          <dl className="adm-dl">
            <dt>{t('ops.pool')}</dt>
            <dd>
              {t('ops.pool_value', {
                total: f.number(s.database.pool_total),
                idle: f.number(s.database.pool_idle),
                waiting: f.number(s.database.pool_waiting),
              })}
            </dd>
            <dt>{t('ops.outbox')}</dt>
            <dd>{f.number(s.outbox.undelivered)}</dd>
            <dt>{t('ops.stations')}</dt>
            <dd>
              {t('ops.stations_value', {
                active: f.number(s.stations.active),
                missing: f.number(s.stations.not_connected),
              })}
            </dd>
          </dl>
        </Card>
      </div>
      <Card title={t('ops.schedules')}>
        <Table
          caption={t('ops.schedules')}
          columns={scheduleColumns}
          rows={s.jobs.schedules}
          rowKey={(j) => j.schedule}
          emptyText={t('ops.none')}
        />
      </Card>
    </div>
  );
}
