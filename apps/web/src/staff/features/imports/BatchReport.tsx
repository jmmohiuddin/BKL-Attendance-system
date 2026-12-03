import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import {
  isMessageKey,
  type ImportBatch,
  type ImportBatchStatus,
  type ImportRowIssue,
  type ImportRowOutcome,
  type ImportRowPreview,
  type ImportRowReport,
  type MessageKey,
} from '@bkl/contracts';
import { useFormat, useT, type TFunction } from '../../../shared/i18n/index.ts';
import {
  Badge,
  Button,
  Checkbox,
  Pagination,
  Table,
  type BadgeTone,
  type TableColumn,
} from '../../../shared/ui/index.ts';
import { downloadText } from '../admin/common.tsx';
import { errorReportCsv } from './importFile.ts';

/** Dry-run / batch report (W18; FR-093, FR-094): counts, row-level problems, preview. */

const PAGE = 100;

const OUTCOME: Record<ImportRowOutcome, { key: MessageKey; tone: BadgeTone }> = {
  ok: { key: 'imp.outcome.ok', tone: 'arrival' },
  error: { key: 'imp.outcome.error', tone: 'danger' },
  duplicate: { key: 'imp.outcome.duplicate', tone: 'attention' },
  imported: { key: 'imp.outcome.imported', tone: 'arrival' },
  rejected: { key: 'imp.outcome.rejected', tone: 'danger' },
  removed: { key: 'imp.outcome.removed', tone: 'neutral' },
  kept: { key: 'imp.outcome.kept', tone: 'info' },
};

const STATUS: Record<ImportBatchStatus, { key: MessageKey; tone: BadgeTone }> = {
  dry_run: { key: 'imp.status.dry_run', tone: 'info' },
  committed: { key: 'imp.status.committed', tone: 'arrival' },
  reversed: { key: 'imp.status.reversed', tone: 'neutral' },
};

export function BatchStatusBadge({ status }: { status: ImportBatchStatus }) {
  const t = useT();
  return <Badge tone={STATUS[status].tone}>{t(STATUS[status].key)}</Badge>;
}

export function OutcomeBadge({ outcome }: { outcome: ImportRowOutcome }) {
  const t = useT();
  return <Badge tone={OUTCOME[outcome].tone}>{t(OUTCOME[outcome].key)}</Badge>;
}

/** Localised issue text; falls back to the server's words for codes without a catalogue entry. */
export function issueText(t: TFunction, issue: ImportRowIssue): string {
  const key = `imp.issue.${issue.code}`;
  const text = isMessageKey(key) ? t(key) : issue.message;
  return issue.field ? `${issue.field}: ${text}` : text;
}

function usePaged<T>(rows: readonly T[]) {
  const [page, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const current = Math.min(page, pages);
  return {
    rows: rows.slice((current - 1) * PAGE, current * PAGE),
    page: current,
    hasPrevious: current > 1,
    hasNext: current < pages,
    previous: () => setPage(Math.max(1, current - 1)),
    next: () => setPage(Math.min(pages, current + 1)),
  };
}

export function BatchCounts({ batch }: { batch: ImportBatch }) {
  const t = useT();
  const f = useFormat();
  const imported = batch.rows.filter((r) => r.outcome === 'imported').length;
  return (
    <dl className="adm-counts">
      <div>
        <dt>{t('imp.count.total')}</dt>
        <dd>{f.number(batch.rows_total)}</dd>
      </div>
      <div>
        <dt>{t('imp.count.ok')}</dt>
        <dd>{f.number(batch.rows_ok)}</dd>
      </div>
      <div>
        <dt>{t('imp.count.error')}</dt>
        <dd>{f.number(batch.rows_error)}</dd>
      </div>
      <div>
        <dt>{t('imp.count.duplicate')}</dt>
        <dd>{f.number(batch.rows_duplicate)}</dd>
      </div>
      {batch.status !== 'dry_run' ? (
        <div>
          <dt>{t('imp.count.imported')}</dt>
          <dd>{f.number(imported)}</dd>
        </div>
      ) : null}
    </dl>
  );
}

export function BatchFacts({ batch }: { batch: ImportBatch }) {
  const t = useT();
  const f = useFormat();
  return (
    <dl className="adm-dl">
      <dt>{t('imp.batch_id')}</dt>
      <dd className="adm-mono">{batch.batch_id}</dd>
      <dt>{t('imp.file')}</dt>
      <dd>{batch.file_name}</dd>
      <dt>{t('imp.file_hash')}</dt>
      <dd className="adm-mono">{batch.file_sha256}</dd>
      <dt>{t('stu.status')}</dt>
      <dd>
        <BatchStatusBadge status={batch.status} />
      </dd>
      <dt>{t('imp.created')}</dt>
      <dd>{f.dateTime(batch.created_at)}</dd>
      {batch.committed_at ? (
        <>
          <dt>{t('imp.committed')}</dt>
          <dd>{f.dateTime(batch.committed_at)}</dd>
        </>
      ) : null}
      {batch.reversed_at ? (
        <>
          <dt>{t('imp.reversed')}</dt>
          <dd>{f.dateTime(batch.reversed_at)}</dd>
        </>
      ) : null}
    </dl>
  );
}

/**
 * Row-level report. In a dry run, rows flagged as possible duplicates can be confirmed as different
 * students (`confirmRows`), so they are imported on commit (FR-058: never merged automatically).
 */
export function RowReport({
  batch,
  confirmRows,
  onConfirmRowsChange,
}: {
  batch: ImportBatch;
  confirmRows?: ReadonlySet<number>;
  onConfirmRowsChange?: (rows: Set<number>) => void;
}) {
  const t = useT();
  const [onlyProblems, setOnlyProblems] = useState(true);
  const rows = useMemo(
    () =>
      onlyProblems
        ? batch.rows.filter((r) => r.outcome !== 'ok' && r.outcome !== 'imported')
        : batch.rows,
    [batch.rows, onlyProblems],
  );
  const paged = usePaged(rows);
  const canConfirm = batch.status === 'dry_run' && confirmRows && onConfirmRowsChange;

  const columns: TableColumn<ImportRowReport>[] = [
    {
      key: 'row',
      header: t('imp.row'),
      isRowHeader: true,
      cell: (r) => t('imp.row_line', { row: r.row, line: r.row + 1 }),
    },
    { key: 'outcome', header: t('imp.outcome'), cell: (r) => <OutcomeBadge outcome={r.outcome} /> },
    {
      key: 'issues',
      header: t('imp.issues'),
      cell: (r) =>
        r.issues.length === 0 && r.duplicate_of.length === 0 && r.duplicate_rows.length === 0 ? (
          ''
        ) : (
          <ul
            className="adm-stack adm-stack--tight"
            style={{ margin: 0, paddingInlineStart: '1.2em' }}
          >
            {r.issues.map((i, n) => (
              <li key={n}>{issueText(t, i)}</li>
            ))}
            {r.duplicate_of.map((id) => (
              <li key={id}>
                <Link to={`/staff/students/${id}`} target="_blank" rel="noopener">
                  {t('imp.dup_existing')}
                </Link>
              </li>
            ))}
            {r.duplicate_rows.length > 0 ? (
              <li>{t('imp.dup_rows', { rows: r.duplicate_rows.join(', ') })}</li>
            ) : null}
          </ul>
        ),
    },
    ...(canConfirm
      ? [
          {
            key: 'confirm',
            header: t('imp.confirm_col'),
            cell: (r: ImportRowReport) =>
              r.outcome === 'duplicate' ? (
                <Checkbox
                  label={t('imp.confirm_row', { row: r.row })}
                  checked={confirmRows.has(r.row)}
                  onChange={(e) => {
                    const next = new Set(confirmRows);
                    if (e.currentTarget.checked) next.add(r.row);
                    else next.delete(r.row);
                    onConfirmRowsChange(next);
                  }}
                />
              ) : null,
          },
        ]
      : []),
  ];

  return (
    <section className="adm-stack" aria-labelledby="imp-rows-title">
      <div className="adm-actions" style={{ justifyContent: 'space-between' }}>
        <h2 id="imp-rows-title">{t('imp.rows_title')}</h2>
        <Button
          variant="secondary"
          icon="reports"
          onClick={() =>
            downloadText(`import-errors-${batch.batch_id}.csv`, errorReportCsv(batch.rows))
          }
        >
          {t('imp.download_errors')}
        </Button>
      </div>
      <Checkbox
        label={t('imp.only_problems')}
        checked={onlyProblems}
        onChange={(e) => setOnlyProblems(e.currentTarget.checked)}
      />
      <Table
        caption={t('imp.rows_title')}
        columns={columns}
        rows={paged.rows}
        rowKey={(r) => String(r.row)}
        emptyText={onlyProblems ? t('imp.no_problems') : t('table.empty')}
      />
      <Pagination
        page={paged.page}
        hasPrevious={paged.hasPrevious}
        hasNext={paged.hasNext}
        onPrevious={paged.previous}
        onNext={paged.next}
      />
    </section>
  );
}

/** Preview of parsed rows (FR-093: at least 500 rows), shown only right after the dry run. */
export function PreviewTable({ preview }: { preview: readonly ImportRowPreview[] }) {
  const t = useT();
  const paged = usePaged(preview);
  const yesNo = (v: boolean) => (v ? t('common.yes') : t('common.no'));
  return (
    <section className="adm-stack" aria-labelledby="imp-preview-title">
      <h2 id="imp-preview-title">{t('imp.preview_title', { n: preview.length })}</h2>
      <Table
        caption={t('imp.preview_title', { n: preview.length })}
        rows={paged.rows}
        rowKey={(r) => String(r.row)}
        columns={[
          { key: 'row', header: t('imp.row'), cell: (r) => r.row },
          {
            key: 'name',
            header: t('stu.field.name'),
            isRowHeader: true,
            cell: (r) => r.display_name ?? t('common.no_data'),
          },
          { key: 'alt', header: t('stu.field.name_alt'), cell: (r) => r.display_name_alt ?? '' },
          { key: 'short', header: t('stu.field.short'), cell: (r) => r.short_display_name ?? '' },
          { key: 'center', header: t('stu.center'), cell: (r) => r.center_code ?? '' },
          { key: 'status', header: t('stu.status'), cell: (r) => r.status ?? '' },
          { key: 'programs', header: t('stu.field.programs'), cell: (r) => r.programs.join(', ') },
          {
            key: 'number',
            header: t('stu.field.number'),
            cell: (r) => yesNo(r.has_student_number),
          },
          {
            key: 'consent',
            header: t('stu.field.consent'),
            cell: (r) => yesNo(r.has_consent_reference),
          },
          { key: 'code', header: t('stf.term.code'), cell: (r) => r.code_masked ?? '' },
        ]}
      />
      <Pagination
        page={paged.page}
        hasPrevious={paged.hasPrevious}
        hasNext={paged.hasNext}
        onPrevious={paged.previous}
        onNext={paged.next}
      />
    </section>
  );
}
