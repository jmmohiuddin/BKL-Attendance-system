import { useEffect, useId, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useAuth } from '../../../app/providers/AuthProvider.tsx';
import { useCenter } from '../../../app/providers/CenterProvider.tsx';
import { AbortedError, isApiError, type ApiError } from '../../../shared/api/index.ts';
import { todayBusinessDate } from '../../../shared/format/index.ts';
import { useFormat, useLocale, useT } from '../../../shared/i18n/index.ts';
import { Banner, Button, EmptyState, Spinner } from '../../../shared/ui/index.ts';
import { filtersToParams, permittedReports, readFilters, REPORTS } from './catalog.ts';
import { Totals, type CellContext } from './parts.tsx';
import { periodText } from './ReportView.tsx';
import { SPECS } from './specs.tsx';
import { fetchAllPages } from './useReport.ts';

/**
 * Print view of a report (FR-088 "CSV and print", DOC-019 §11): A4, the active language (bn or en,
 * switchable in the header before printing), no navigation chrome when printed, every row up to a
 * limit, the center, period, provisional status, totals and a signature line for the paper file.
 * Rows are plain table rows (never phone cards) with column headers repeated on each printed page.
 */

export const PRINT_MAX_ROWS = 2000;

type Paged = { items: unknown[]; next_cursor: string | null };

export function PrintView() {
  const t = useT();
  const captionId = useId();
  const locale = useLocale();
  const { hasPermission } = useAuth();
  const { center } = useCenter();
  const [params] = useSearchParams();
  const timeZone = center?.time_zone ?? 'Asia/Dhaka';
  const f = useFormat(timeZone);
  const today = todayBusinessDate(new Date(), timeZone);
  const reports = permittedReports(hasPermission);
  const filters = readFilters(params, today, reports[0]?.id ?? 'daily_register');
  const allowed = reports.some((r) => r.id === filters.report);
  const def = REPORTS[filters.report];
  const spec = SPECS[filters.report];
  const queryKey = JSON.stringify(center ? spec.query(center.center_id, filters) : null);
  const [state, setState] = useState<{
    status: 'loading' | 'ready' | 'error';
    first: Paged | null;
    items: unknown[];
    truncated: boolean;
    error: ApiError | null;
  }>({ status: 'loading', first: null, items: [], truncated: false, error: null });
  const [printedAt, setPrintedAt] = useState(() => new Date());

  useEffect(() => {
    if (!center || !allowed) return undefined;
    const controller = new AbortController();
    setState({ status: 'loading', first: null, items: [], truncated: false, error: null });
    fetchAllPages(
      spec.path,
      spec.schema,
      JSON.parse(queryKey) as Record<string, string>,
      PRINT_MAX_ROWS,
      controller.signal,
    )
      .then((r) => {
        setPrintedAt(new Date());
        setState({
          status: 'ready',
          first: r.first,
          items: r.items,
          truncated: r.truncated,
          error: null,
        });
      })
      .catch((e: unknown) => {
        if (e instanceof AbortedError || controller.signal.aborted) return;
        setState({
          status: 'error',
          first: null,
          items: [],
          truncated: false,
          error: isApiError(e) ? e : null,
        });
      });
    return () => controller.abort();
  }, [center, allowed, spec, queryKey]);

  const ctx: CellContext = useMemo(() => ({ t, f, linkStudents: false }), [t, f]);
  const backHref = `/staff/reports?${filtersToParams(filters).toString()}`;

  if (!center || !allowed) {
    return <EmptyState icon="reports" title={t('rpt.none_title')} body={t('rpt.none_body')} />;
  }

  const label = t(def.labelKey);
  const period = periodText(def, filters, f, t, today);
  const columns = spec.columns(ctx);
  const first = state.first;
  const merged = first ? { ...first, items: state.items } : null;
  const provisional = merged ? spec.provisional(merged, ctx) : null;
  const totals = merged ? spec.totals(merged, ctx) : [];
  const rowHeader = columns.find((c) => c.isRowHeader)?.key ?? columns[0]?.key;

  return (
    <article className="rpt-print" lang={locale}>
      <div className="rpt-print__toolbar rpt-no-print">
        <Link className="bkl-button bkl-button--secondary" to={backHref}>
          {t('rpt.print.back')}
        </Link>
        <Button
          variant="primary"
          onClick={() => window.print()}
          disabled={state.status !== 'ready'}
        >
          {t('rpt.print.button')}
        </Button>
        <p className="rpt-muted">{t('rpt.print.language')}</p>
      </div>

      <header className="rpt-print__header">
        <p className="rpt-print__org">{t('app.name')}</p>
        <h1 className="rpt-print__title">{label}</h1>
        <p>{t('rpt.print.center', { name: center.name, code: center.center_code })}</p>
        <p>{t('rpt.print.period', { period })}</p>
        <p>{t('rpt.print.printed', { time: f.dateTime(printedAt) })}</p>
        {state.status === 'ready' &&
        def.id !== 'unresolved_visits' &&
        def.id !== 'rejected_scans' ? (
          <p className="rpt-print__status">
            <strong>{t(provisional ? 'rpt.provisional' : 'rpt.final')}</strong>
            {provisional ? ` - ${provisional}` : null}
          </p>
        ) : null}
      </header>

      {state.status === 'loading' ? (
        <p className="rpt-print__loading" role="status">
          <Spinner /> {t('common.loading')}
        </p>
      ) : null}
      {state.status === 'error' ? (
        <Banner tone="danger" live="alert" title={t('rpt.load_failed')}>
          {t(state.error?.messageKey ?? 'err.unknown')}
        </Banner>
      ) : null}

      {state.status === 'ready' ? (
        <>
          {totals.length > 0 ? <Totals title={t('rpt.totals')} items={totals} /> : null}
          {state.truncated ? (
            <Banner tone="attention">
              {t('rpt.print.truncated', { n: f.number(PRINT_MAX_ROWS) })}
            </Banner>
          ) : null}
          {state.items.length === 0 ? (
            <p>{t(def.emptyKey)}</p>
          ) : (
            // On a narrow screen (200%/400% zoom) the wide table scrolls inside its own keyboard-
            // reachable region instead of the page (WCAG 1.4.10, 2.1.1); printing is unaffected.
            <div
              className="rpt-print__scroll"
              role="region"
              tabIndex={0}
              aria-labelledby={captionId}
            >
              <table className="rpt-print__table">
                <caption id={captionId}>
                  {t('rpt.caption', { report: label, period, center: center.name })}
                </caption>
                <thead>
                  <tr>
                    {columns.map((c) => (
                      <th key={c.key} scope="col">
                        {c.header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {state.items.map((row) => (
                    <tr key={spec.rowKey(row)}>
                      {columns.map((c) =>
                        c.key === rowHeader ? (
                          <th key={c.key} scope="row">
                            {c.cell(row)}
                          </th>
                        ) : (
                          <td key={c.key} className={c.align === 'end' ? 'is-end' : undefined}>
                            {c.cell(row)}
                          </td>
                        ),
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="rpt-print__signature">{t('rpt.print.signature')}</p>
        </>
      ) : null}
    </article>
  );
}
