import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import {
  attendanceSummaryRevisionSchema,
  reportingPeriodSchema,
  type AttendanceSummaryResponse,
} from '@bkl/contracts';
import { z } from 'zod';
import { useAuth } from '../../../app/providers/AuthProvider.tsx';
import type { MeCenter } from '../../../app/providers/CenterProvider.tsx';
import { api, apiRequest, isApiError } from '../../../shared/api/index.ts';
import { useFormat, useLocale, useT, type TFunction } from '../../../shared/i18n/index.ts';
import {
  Badge,
  Banner,
  Button,
  Pagination,
  Select,
  sortRows,
  Table,
  TextField,
  useToast,
  type SortState,
} from '../../../shared/ui/index.ts';
import { exportRequest, filtersToParams, type ReportDef, type ReportFilters } from './catalog.ts';
import { ExportDialog, useExportAccess } from './ExportDialog.tsx';
import { Legend, Totals, type CellContext, type Formatters } from './parts.tsx';
import { SPECS } from './specs.tsx';
import { useReport } from './useReport.ts';

/**
 * One report on screen (DOC-009 W19): status of the figures (provisional / final, month lock,
 * revision), totals with whole minutes and numerator / denominator, the table (caption, column
 * headers with scope, sortable columns, row headers; cards on phones), cursor pages, the legend,
 * and the export and print actions. Empty, loading and error states come from the table.
 */

/** The period of a report in words: a day, a range, a month, or "as of today". */
export function periodText(
  def: ReportDef,
  f: ReportFilters,
  fmt: Formatters,
  t: TFunction,
  today: string,
): string {
  switch (def.period) {
    case 'date':
      return fmt.date(f.date);
    case 'range':
      return t('rpt.print.range', { from: fmt.date(f.from), to: fmt.date(f.to) });
    case 'month':
      return fmt.month(f.month);
    case 'none':
      return fmt.date(today);
  }
}

export interface ReportViewProps {
  def: ReportDef;
  filters: ReportFilters;
  center: MeCenter;
  today: string;
  onRevisionChange: (revision: number | null) => void;
}

export function ReportView({ def, filters, center, today, onRevisionChange }: ReportViewProps) {
  const t = useT();
  const locale = useLocale();
  const f = useFormat(center.time_zone);
  const { hasPermission } = useAuth();
  const toast = useToast();
  const spec = SPECS[def.id];
  const query = useMemo(() => spec.query(center.center_id, filters), [spec, center, filters]);
  const report = useReport(spec.path, spec.schema, query);
  const [sort, setSort] = useState<SortState | null>(null);
  const [name, setName] = useState('');
  const [exportOpen, setExportOpen] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const exportAccess = useExportAccess();

  const ctx: CellContext = { t, f, linkStudents: hasPermission('students.read') };
  const columns = spec.columns(ctx);
  const data = report.data;
  const items = useMemo(() => (data ? data.items : []), [data]);
  const needle = name.trim().toLocaleLowerCase();
  const search = spec.searchText;
  const rows = useMemo(() => {
    const filtered =
      needle && search
        ? items.filter((r) => search(r).toLocaleLowerCase().includes(needle))
        : items;
    return sortRows(filtered, sort, spec.sortValue, locale);
  }, [items, needle, search, sort, spec, locale]);

  const provisionalText = data ? spec.provisional(data, ctx) : null;
  const summary =
    def.id === 'monthly_summary' && data ? (data as unknown as AttendanceSummaryResponse) : null;
  const period = periodText(def, filters, f, t, today);
  const caption = t('rpt.caption', { report: t(def.labelKey), period, center: center.name });
  const request = exportRequest(center.center_id, filters);
  // The export takes fewer filters than the screen: say where the file will differ.
  const exportNotes: string[] = [];
  if (def.id === 'corrections_log' && filters.approval) {
    exportNotes.push(t('rpt.export.note_all_approvals'));
  }
  if (summary && summary.revision < summary.latest_revision) {
    exportNotes.push(t('rpt.export.note_latest_revision'));
  }
  const printHref = `/staff/reports/print?${filtersToParams(filters).toString()}`;

  const regenerate = () => {
    setRegenerating(true);
    api
      .post(
        '/attendance-summaries/regeneration',
        { center_id: center.center_id, month: filters.month },
        { schema: attendanceSummaryRevisionSchema },
      )
      .then((r) => {
        toast.show({
          tone: 'success',
          message: t(r.changed ? 'rpt.regenerated' : 'rpt.regenerate_unchanged', {
            n: f.number(r.revision),
          }),
        });
        onRevisionChange(null);
        report.reload();
      })
      .catch((e: unknown) => {
        toast.show({ tone: 'danger', message: t(isApiError(e) ? e.messageKey : 'err.unknown') });
      })
      .finally(() => setRegenerating(false));
  };

  return (
    <div className="rpt-view">
      <p className="rpt-muted">{t(def.descriptionKey)}</p>

      <div className="rpt-actions rpt-no-print">
        {request && exportAccess !== 'no_permission' ? (
          <Button variant="primary" onClick={() => setExportOpen(true)}>
            {t('rpt.action.export')}
          </Button>
        ) : null}
        <Link className="bkl-button bkl-button--secondary" to={printHref}>
          {t('rpt.action.print')}
        </Link>
        {hasPermission('exports.create') ? (
          <Link className="bkl-button bkl-button--ghost" to="/staff/reports/exports">
            {t('rpt.action.exports')}
          </Link>
        ) : null}
        {summary && hasPermission('periods.lock') ? (
          <Button variant="secondary" onClick={regenerate} busy={regenerating}>
            {t('rpt.action.regenerate')}
          </Button>
        ) : null}
      </div>

      {data ? (
        <div className="rpt-status">
          {def.id === 'daily_register' ||
          def.id === 'monthly_summary' ||
          def.id === 'corrections_log' ? (
            <Badge tone={provisionalText ? 'attention' : 'departure'}>
              {t(provisionalText ? 'rpt.provisional' : 'rpt.final')}
            </Badge>
          ) : null}
          {summary ? (
            <>
              <Badge tone={summary.period_state === 'locked' ? 'info' : 'neutral'} icon="lock">
                {t(summary.period_state === 'locked' ? 'rpt.period.locked' : 'rpt.period.open')}
              </Badge>
              <span>
                {t('rpt.revision_line', {
                  n: f.number(summary.revision),
                  latest: f.number(summary.latest_revision),
                })}
              </span>
              <span>{t('rpt.generated', { time: f.dateTime(summary.generated_at) })}</span>
            </>
          ) : null}
          {'generated_at' in data && !summary && typeof data.generated_at === 'string' ? (
            <span>{t('rpt.generated', { time: f.dateTime(data.generated_at) })}</span>
          ) : null}
        </div>
      ) : null}

      {provisionalText ? (
        <Banner tone="attention" title={t('rpt.provisional')}>
          {provisionalText}
        </Banner>
      ) : null}

      {summary ? (
        <MonthlyMeta summary={summary} onRevisionChange={onRevisionChange} filters={filters} />
      ) : null}

      {def.id === 'changed_after_reporting' && hasPermission('periods.read') ? (
        <PeriodLockNote centerId={center.center_id} month={filters.month} />
      ) : null}

      {data && spec.totals(data, ctx).length > 0 ? (
        <Totals title={t('rpt.totals')} items={spec.totals(data, ctx)} />
      ) : null}

      {spec.searchText ? (
        <TextField
          className="rpt-name-filter rpt-no-print"
          label={t('rpt.filter.name')}
          hint={t('rpt.filter.name_hint')}
          type="search"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="off"
        />
      ) : null}

      <Table
        caption={caption}
        captionVisible
        columns={columns}
        rows={rows}
        rowKey={spec.rowKey}
        status={report.status}
        errorText={
          report.error
            ? `${t('rpt.load_failed')} ${t(report.error.messageKey)}`
            : t('rpt.load_failed')
        }
        onRetry={report.reload}
        emptyText={
          needle && items.length > 0 ? t('rpt.empty.filtered', { q: name }) : t(def.emptyKey)
        }
        sort={sort}
        onSortChange={setSort}
        className="rpt-table"
      />
      <Pagination
        page={report.page}
        hasPrevious={report.hasPrevious}
        hasNext={report.hasNext}
        onPrevious={report.previous}
        onNext={report.next}
        busy={report.status === 'loading'}
      />

      {spec.legend ? <Legend ctx={ctx} /> : null}

      {request ? (
        <ExportDialog
          open={exportOpen}
          onClose={() => setExportOpen(false)}
          reportLabel={t(def.labelKey)}
          request={request}
          centerCode={center.center_code}
          provisional={provisionalText !== null}
          today={today}
          timeZone={center.time_zone}
          notes={exportNotes}
        />
      ) : null}
    </div>
  );
}

/** Monthly summary: revision picker, older-revision warning and the attended-day rule (FR-115). */
function MonthlyMeta({
  summary,
  filters,
  onRevisionChange,
}: {
  summary: AttendanceSummaryResponse;
  filters: ReportFilters;
  onRevisionChange: (revision: number | null) => void;
}) {
  const t = useT();
  const f = useFormat();
  const options = [
    { value: '', label: t('rpt.filter.revision_latest') },
    ...Array.from({ length: summary.latest_revision }, (_, i) => summary.latest_revision - i).map(
      (n) => ({ value: String(n), label: t('rpt.filter.revision_n', { n: f.number(n) }) }),
    ),
  ];
  return (
    <div className="rpt-meta">
      {summary.revision < summary.latest_revision ? (
        <Banner tone="info">
          {t('rpt.older_revision', { n: f.number(summary.latest_revision) })}
        </Banner>
      ) : null}
      <p className="rpt-muted">
        {t(
          summary.count_incomplete_as_attended
            ? 'rpt.incomplete_counted'
            : 'rpt.incomplete_not_counted',
        )}
      </p>
      <Select
        className="rpt-revision rpt-no-print"
        label={t('rpt.filter.revision')}
        options={options}
        value={filters.revision ? String(filters.revision) : ''}
        onChange={(e) => onRevisionChange(e.target.value ? Number(e.target.value) : null)}
      />
    </div>
  );
}

const periodsResponseSchema = z.object({ items: z.array(reportingPeriodSchema) });

/** FR-090: changes are only listed once the month is locked; say so for an open month. */
function PeriodLockNote({ centerId, month }: { centerId: string; month: string }) {
  const t = useT();
  const [state, setState] = useState<'open' | 'locked' | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    setState(null);
    apiRequest('/reporting-periods', {
      query: { center_id: centerId, from: month, to: month },
      schema: periodsResponseSchema,
      signal: controller.signal,
    })
      .then((r) => {
        if (!controller.signal.aborted) setState(r.items[0]?.state ?? 'open');
      })
      .catch(() => {
        // The lock state is a hint only; the report itself shows its own errors.
      });
    return () => controller.abort();
  }, [centerId, month]);
  if (state !== 'open') return null;
  return <Banner tone="info">{t('rpt.not_locked')}</Banner>;
}
