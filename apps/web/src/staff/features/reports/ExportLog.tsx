import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import {
  exportsListResponseSchema,
  REJECTED_SCAN_OUTCOMES,
  type ExportResource,
  type RejectedScanOutcome,
} from '@bkl/contracts';
import { useAuth } from '../../../app/providers/AuthProvider.tsx';
import { useCenter, useCenterTimeZone } from '../../../app/providers/CenterProvider.tsx';
import { useFormat, useT, type TFunction } from '../../../shared/i18n/index.ts';
import {
  Badge,
  Checkbox,
  EmptyState,
  PageHeader,
  Pagination,
  Table,
  type TableColumn,
} from '../../../shared/ui/index.ts';
import { isDate, isMonth, REPORTS } from './catalog.ts';
import { OUTCOME_KEY } from './labels.ts';
import type { Formatters } from './parts.tsx';
import { useReport } from './useReport.ts';

/**
 * "My exports" (FR-089, API-020, DATA-021): the files the signed-in user exported, newest first,
 * with report, rows, provisional mark, expiry and a download link that exists only while the file
 * has not expired (the server refuses expired downloads too). Expired files can be listed on
 * request; their link is gone.
 */
export function ExportLog() {
  const t = useT();
  const f = useFormat(useCenterTimeZone());
  const { hasPermission } = useAuth();
  const { centers } = useCenter();
  const [includeExpired, setIncludeExpired] = useState(false);
  const query = useMemo(
    () => ({ include_expired: includeExpired ? 'true' : undefined }),
    [includeExpired],
  );
  const allowed = hasPermission('exports.create');
  const list = useReport(allowed ? '/exports' : null, exportsListResponseSchema, query, 50);
  const now = Date.now();
  const centerCode = (id: string) => centers.find((c) => c.center_id === id)?.center_code ?? null;

  const header = (
    <PageHeader
      title={t('rpt.exports.title')}
      description={t('rpt.exports.description')}
      actions={
        <Link className="bkl-button bkl-button--secondary" to="/staff/reports">
          {t('rpt.exports.back')}
        </Link>
      }
    />
  );
  if (!allowed) {
    return (
      <>
        {header}
        <EmptyState icon="lock" title={t('rpt.export.no_permission')} />
      </>
    );
  }

  const isExpired = (x: ExportResource) =>
    x.expired || x.download_url === null || new Date(x.expires_at).getTime() <= now;

  const columns: TableColumn<ExportResource>[] = [
    {
      key: 'file',
      header: t('rpt.exports.col.file'),
      isRowHeader: true,
      cell: (x) => (
        <span className="rpt-stack">
          <code className="rpt-code">{x.file_name}</code>
          {x.provisional ? <Badge tone="attention">{t('rpt.provisional')}</Badge> : null}
        </span>
      ),
    },
    {
      key: 'report',
      header: t('rpt.exports.col.report'),
      cell: (x) => t(REPORTS[x.report].labelKey),
    },
    {
      key: 'filters',
      header: t('rpt.exports.col.filters'),
      cell: (x) => (
        <span className="rpt-stack">
          {exportScope(x, centerCode, f, t).map((line) => (
            <span key={line}>{line}</span>
          ))}
        </span>
      ),
    },
    { key: 'made', header: t('rpt.exports.col.made'), cell: (x) => f.dateTime(x.created_at) },
    {
      key: 'rows',
      header: t('rpt.exports.col.rows'),
      align: 'end',
      cell: (x) => f.number(x.row_count),
    },
    {
      key: 'expires',
      header: t('rpt.exports.col.expires'),
      cell: (x) =>
        isExpired(x) ? (
          <Badge tone="neutral" icon="clock">
            {t('rpt.exports.expired')}
          </Badge>
        ) : (
          f.dateTime(x.expires_at)
        ),
    },
    {
      key: 'downloads',
      header: t('rpt.exports.col.downloads'),
      align: 'end',
      cell: (x) => f.number(x.download_count),
    },
    {
      key: 'download',
      header: t('rpt.exports.col.download'),
      cell: (x) =>
        isExpired(x) || !x.download_url ? (
          t('common.no_data')
        ) : (
          <a href={x.download_url} download={x.file_name}>
            {t('rpt.export.download', { name: x.file_name })}
          </a>
        ),
    },
  ];

  return (
    <>
      {header}
      <div className="rpt-view">
        <Checkbox
          label={t('rpt.exports.include_expired')}
          checked={includeExpired}
          onChange={(e) => setIncludeExpired(e.target.checked)}
        />
        <Table
          caption={t('rpt.exports.caption')}
          columns={columns}
          rows={list.data?.items ?? []}
          rowKey={(x) => x.export_id}
          status={list.status}
          errorText={list.error ? t(list.error.messageKey) : undefined}
          onRetry={list.reload}
          emptyText={t('rpt.exports.empty')}
        />
        <Pagination
          page={list.page}
          hasPrevious={list.hasPrevious}
          hasNext={list.hasNext}
          onPrevious={list.previous}
          onNext={list.next}
          busy={list.status === 'loading'}
        />
      </div>
    </>
  );
}

const text = (v: unknown): string | null => (typeof v === 'string' ? v : null);

/**
 * The center and filters an export was made with (DATA-021: the log keeps who, when, report,
 * filters, rows and file name), from the `filters` the server stored with it.
 */
export function exportScope(
  x: ExportResource,
  centerCode: (id: string) => string | null,
  f: Formatters,
  t: TFunction,
): string[] {
  const lines: string[] = [];
  const code = centerCode(x.center_id);
  if (code) lines.push(code);
  const fl = x.filters;
  const date = text(fl['date']);
  const asOf = text(fl['as_of']);
  const from = text(fl['from']);
  const to = text(fl['to']);
  const month = text(fl['month']);
  const outcome = text(fl['outcome']);
  const revision = fl['revision'];
  if (isDate(date)) lines.push(f.date(date));
  if (isDate(asOf)) lines.push(t('rpt.exports.as_of', { date: f.date(asOf) }));
  if (isDate(from) && isDate(to)) {
    lines.push(t('rpt.print.range', { from: f.date(from), to: f.date(to) }));
  }
  if (isMonth(month)) lines.push(f.month(month));
  if (typeof revision === 'number' && Number.isInteger(revision)) {
    lines.push(t('rpt.filter.revision_n', { n: f.number(revision) }));
  }
  // FR-115: the month was regenerated after this file was made (server-computed flag).
  if (x.changed_after_export === true && typeof x.latest_revision === 'number') {
    lines.push(t('rpt.export.changed_after_export', { revision: f.number(x.latest_revision) }));
  }
  if (outcome && (REJECTED_SCAN_OUTCOMES as readonly string[]).includes(outcome)) {
    lines.push(
      t('rpt.exports.outcome', { reason: t(OUTCOME_KEY[outcome as RejectedScanOutcome]) }),
    );
  }
  return lines;
}
