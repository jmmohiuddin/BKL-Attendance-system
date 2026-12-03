import { useState } from 'react';
import { retentionRunSchema, type RetentionMode, type RetentionRun } from '@bkl/contracts';
import { useAuth } from '../../../app/providers/AuthProvider.tsx';
import { useCursorPagination } from '../../../shared/api/index.ts';
import { useFormat, useT } from '../../../shared/i18n/index.ts';
import {
  Badge,
  Banner,
  Button,
  Card,
  ConfirmDialog,
  Pagination,
  Table,
  useToast,
  type BadgeTone,
  type TableColumn,
} from '../../../shared/ui/index.ts';
import { LoadError, problemText, useResource } from '../admin/common.tsx';
import { RETENTION_RUNS_PATH, privacyApi } from './api.ts';

type Policy = NonNullable<ReturnType<typeof usePolicies>['data']>['policies'][number];

const RUN_TONE: Record<RetentionRun['status'], BadgeTone> = {
  running: 'info',
  succeeded: 'arrival',
  failed: 'danger',
};

function usePolicies() {
  return useResource('retention-policies', (signal) => privacyApi.retentionPolicies(signal));
}

/**
 * Retention schedule and runs (DATA-019, NFR-060, NFR-109, OPS-027). Shared by Privacy and
 * Operations: viewing needs privacy.manage or ops.read; starting a run needs privacy.manage or
 * ops.manage. A purge run is only offered while purging is enabled in settings; a report run only
 * counts what would be removed. Both are audited by the server.
 */
export function RetentionPanel() {
  const t = useT();
  const f = useFormat();
  const toast = useToast();
  const { hasAnyPermission } = useAuth();
  const canRun = hasAnyPermission(['privacy.manage', 'ops.manage']);
  const policies = usePolicies();
  const runs = useCursorPagination(RETENTION_RUNS_PATH, retentionRunSchema, { limit: 20 });
  const [confirm, setConfirm] = useState<RetentionMode | null>(null);
  const [error, setError] = useState<unknown>(null);

  const start = async (mode: RetentionMode) => {
    setError(null);
    try {
      const r = await privacyApi.startRetentionRun(mode);
      setConfirm(null);
      toast.show({
        message: r.queued ? t('prv.ret.queued') : t('prv.ret.not_queued'),
        tone: r.queued ? 'success' : 'attention',
      });
      runs.reload();
      policies.reload();
    } catch (e) {
      setError(e);
    }
  };

  const policyColumns: TableColumn<Policy>[] = [
    { key: 'data', header: t('prv.ret.data'), isRowHeader: true, cell: (p) => p.data },
    {
      key: 'period',
      header: t('prv.ret.period'),
      cell: (p) =>
        p.period !== null && p.unit
          ? t(`prv.ret.unit.${p.unit}`, { n: f.number(p.period) })
          : t('prv.ret.no_period'),
    },
    {
      key: 'mode',
      header: t('prv.ret.mode'),
      cell: (p) => (
        <span className="prv-badges">
          <Badge tone={p.mode === 'purge' ? 'attention' : 'neutral'}>
            {t(p.mode === 'purge' ? 'prv.ret.mode.purge' : 'prv.ret.mode.report')}
          </Badge>
          {p.provisional ? <Badge tone="info">{t('prv.ret.provisional')}</Badge> : null}
        </span>
      ),
    },
    {
      key: 'by',
      header: t('prv.ret.executed_by'),
      cell: (p) => (
        <span className="adm-muted">
          {t(p.executed_by === 'core.housekeeping' ? 'prv.ret.by.core' : 'prv.ret.by.privacy')}
        </span>
      ),
    },
    { key: 'note', header: t('prv.ret.note'), cell: (p) => p.note },
  ];

  const runColumns: TableColumn<RetentionRun>[] = [
    {
      key: 'started',
      header: t('prv.ret.started'),
      isRowHeader: true,
      cell: (r) => f.dateTime(r.started_at),
    },
    {
      key: 'policy',
      header: t('prv.ret.policy'),
      cell: (r) => <span className="adm-mono">{r.policy}</span>,
    },
    { key: 'cutoff', header: t('prv.ret.cutoff'), cell: (r) => f.dateTime(r.cutoff) },
    {
      key: 'rows',
      header: t('prv.ret.rows'),
      align: 'end',
      cell: (r) => f.number(r.rows_affected),
    },
    {
      key: 'status',
      header: t('prv.col.status'),
      cell: (r) => <Badge tone={RUN_TONE[r.status]}>{t(`prv.ret.status.${r.status}`)}</Badge>,
    },
  ];

  const data = policies.data;
  return (
    <div className="adm-stack">
      {policies.status === 'error' ? (
        <LoadError error={policies.error} onRetry={policies.reload} />
      ) : null}
      {data ? (
        <Banner
          tone={data.purge_enabled ? 'attention' : 'info'}
          title={t(data.purge_enabled ? 'prv.ret.purge_on' : 'prv.ret.purge_off')}
          action={
            canRun ? (
              <div className="prv-actions">
                <Button variant="secondary" onClick={() => setConfirm('report')}>
                  {t('prv.ret.run_report')}
                </Button>
                {data.purge_enabled ? (
                  <Button variant="danger" onClick={() => setConfirm('purge')}>
                    {t('prv.ret.run_purge')}
                  </Button>
                ) : null}
              </div>
            ) : undefined
          }
        />
      ) : null}
      <Card title={t('prv.ret.schedule')}>
        <Table
          caption={t('prv.ret.schedule')}
          columns={policyColumns}
          rows={data?.policies ?? []}
          rowKey={(p) => p.policy}
          status={policies.status === 'loading' && !data ? 'loading' : 'ready'}
          emptyText={t('prv.ret.empty')}
        />
        {data && data.last_runs.length > 0 ? (
          <ul className="prv-last-runs">
            {data.last_runs.map((j) => (
              <li key={j.job}>
                <span className="adm-mono">{j.job}</span> {j.status}
                {j.finished_at ? ` · ${f.dateTime(j.finished_at)}` : ''}
              </li>
            ))}
          </ul>
        ) : null}
      </Card>
      <Card title={t('prv.ret.runs')}>
        <Table
          caption={t('prv.ret.runs')}
          columns={runColumns}
          rows={runs.items}
          rowKey={(r) => r.run_id}
          status={runs.status}
          onRetry={runs.reload}
          emptyText={t('prv.ret.runs_empty')}
        />
        <Pagination
          page={runs.page}
          hasPrevious={runs.hasPrevious}
          hasNext={runs.hasNext}
          onPrevious={runs.previous}
          onNext={runs.next}
          busy={runs.status === 'loading'}
        />
      </Card>
      <ConfirmDialog
        open={confirm !== null}
        title={t(confirm === 'purge' ? 'prv.ret.confirm_purge' : 'prv.ret.confirm_report')}
        confirmLabel={t(confirm === 'purge' ? 'prv.ret.run_purge' : 'prv.ret.run_report')}
        tone={confirm === 'purge' ? 'danger' : 'default'}
        errorText={error ? problemText(t, error) : undefined}
        onConfirm={() => (confirm ? start(confirm) : undefined)}
        onCancel={() => {
          setConfirm(null);
          setError(null);
        }}
      >
        <p>
          {t(confirm === 'purge' ? 'prv.ret.confirm_purge_body' : 'prv.ret.confirm_report_body')}
        </p>
      </ConfirmDialog>
    </div>
  );
}
