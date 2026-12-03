import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import {
  APPROVAL_STATUSES,
  MAX_REPORT_RANGE_DAYS,
  REJECTED_SCAN_OUTCOMES,
  type Program,
} from '@bkl/contracts';
import { useAuth } from '../../../app/providers/AuthProvider.tsx';
import { useCenter, type MeCenter } from '../../../app/providers/CenterProvider.tsx';
import { todayBusinessDate } from '../../../shared/format/index.ts';
import { useFormat, useT } from '../../../shared/i18n/index.ts';
import {
  Button,
  EmptyState,
  PageHeader,
  Select,
  Tabs,
  TextField,
} from '../../../shared/ui/index.ts';
import {
  filtersToParams,
  isDate,
  isMonth,
  permittedReports,
  rangeDays,
  readFilters,
  REPORTS,
  type ReportFilters,
} from './catalog.ts';
import { APPROVAL_KEY, OUTCOME_KEY } from './labels.ts';
import { ReportView } from './ReportView.tsx';
import { usePrograms } from './usePrograms.ts';

/**
 * Reports page (DOC-009 W19, DOC-008 S-08): report tabs, the center and period pickers, then the
 * chosen report. The report and its filters live in the URL so the print view, a bookmark and the
 * back button all show the same report. Only reports the user's role allows are offered (FR-072);
 * an HQ viewer, whose aggregate view is deferred (FR-091, P2), is told so.
 */
export function ReportsHome() {
  const t = useT();
  const { hasPermission } = useAuth();
  const { center, centers, selectCenter } = useCenter();
  const [params, setParams] = useSearchParams();
  const reports = permittedReports(hasPermission);
  const programs = usePrograms(hasPermission('centers.read'));
  const timeZone = center?.time_zone ?? 'Asia/Dhaka';
  const today = todayBusinessDate(new Date(), timeZone);
  const first = reports[0];

  if (!first) {
    return (
      <>
        <PageHeader title={t('stf.nav.reports')} />
        <EmptyState icon="reports" title={t('rpt.none_title')} body={t('rpt.none_body')} />
      </>
    );
  }
  if (!center) {
    return (
      <>
        <PageHeader title={t('stf.nav.reports')} />
        <EmptyState icon="building" title={t('rpt.no_center')} />
      </>
    );
  }

  const parsed = readFilters(params, today, first.id);
  // A report id in the URL that the role may not open falls back to the first permitted one.
  const filters: ReportFilters = reports.some((r) => r.id === parsed.report)
    ? parsed
    : { ...parsed, report: first.id };

  const apply = (next: ReportFilters) => setParams(filtersToParams(next));

  return (
    <>
      <PageHeader title={t('stf.nav.reports')} description={t('rpt.description')} />
      <Tabs
        label={t('rpt.picker_label')}
        selectedId={filters.report}
        onSelect={(id) => apply({ ...filters, report: id as ReportFilters['report'] })}
        items={reports.map((r) => ({
          id: r.id,
          label: t(r.labelKey),
          panel:
            r.id === filters.report ? (
              <div className="rpt-panel">
                <FilterForm
                  key={`${r.id}|${center.center_id}`}
                  filters={filters}
                  today={today}
                  centers={centers}
                  center={center}
                  programs={programs}
                  onCenterChange={selectCenter}
                  onApply={apply}
                />
                <ReportView
                  key={r.id}
                  def={r}
                  filters={filters}
                  center={center}
                  today={today}
                  onRevisionChange={(revision) => apply({ ...filters, revision })}
                />
              </div>
            ) : null,
        }))}
      />
    </>
  );
}

interface FilterFormProps {
  filters: ReportFilters;
  today: string;
  centers: readonly MeCenter[];
  center: MeCenter;
  programs: readonly Program[];
  onCenterChange: (centerId: string) => void;
  onApply: (filters: ReportFilters) => void;
}

/** Period and report-specific filters; applied on submit and validated before (DOC-010 §21). */
function FilterForm({
  filters,
  today,
  centers,
  center,
  programs,
  onCenterChange,
  onApply,
}: FilterFormProps) {
  const t = useT();
  const f = useFormat(center.time_zone);
  const def = REPORTS[filters.report];
  const [draft, setDraft] = useState(filters);
  const [errors, setErrors] = useState<Partial<Record<'date' | 'month' | 'range', string>>>({});
  // Reset the draft only when the applied filters really change (the URL), not on every render of
  // the page: `filters` is a new object each render, and a re-render (a session refresh after an
  // MFA prompt, a language switch) must not throw away what the user is typing.
  const appliedKey = filtersToParams(filters).toString();
  const appliedRef = useRef(filters);
  appliedRef.current = filters;
  useEffect(() => {
    setDraft(appliedRef.current);
    setErrors({});
  }, [appliedKey]);

  const programFilter = def.programFilter && programs.length > 1;
  const hasFields =
    centers.length > 1 ||
    programFilter ||
    def.period !== 'none' ||
    filters.report === 'rejected_scans' ||
    filters.report === 'corrections_log';
  if (!hasFields) return null;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next: typeof errors = {};
    if (def.period === 'date' && !isDate(draft.date)) next.date = t('rpt.filter.date_required');
    if (def.period === 'month' && !isMonth(draft.month)) {
      next.month = t('rpt.filter.month_required');
    }
    if (def.period === 'range') {
      if (!isDate(draft.from) || !isDate(draft.to) || draft.from > draft.to) {
        next.range = t('rpt.filter.range_invalid');
      } else if (rangeDays(draft.from, draft.to) > MAX_REPORT_RANGE_DAYS) {
        // Same limit as the server (400 otherwise): say so before asking.
        next.range = t('rpt.filter.range_too_long', { n: f.number(MAX_REPORT_RANGE_DAYS) });
      }
    }
    setErrors(next);
    if (Object.keys(next).length === 0) onApply({ ...draft, revision: null });
  };

  return (
    <form className="rpt-filters rpt-no-print" onSubmit={submit} noValidate>
      <fieldset className="rpt-filters__set">
        <legend className="rpt-filters__legend">{t('rpt.filter.legend')}</legend>
        <div className="rpt-filters__row">
          {centers.length > 1 ? (
            <Select
              label={t('rpt.filter.center')}
              value={center.center_id}
              onChange={(e) => onCenterChange(e.target.value)}
              options={centers.map((c) => ({
                value: c.center_id,
                label: `${c.name} (${c.center_code})`,
              }))}
            />
          ) : null}
          {def.period === 'date' ? (
            <TextField
              type="date"
              label={t('rpt.filter.date')}
              value={draft.date}
              max={today}
              required
              error={errors.date}
              onChange={(e) => setDraft({ ...draft, date: e.target.value })}
            />
          ) : null}
          {def.period === 'month' ? (
            <TextField
              type="month"
              label={t('rpt.filter.month')}
              value={draft.month}
              max={today.slice(0, 7)}
              placeholder="YYYY-MM"
              required
              error={errors.month}
              onChange={(e) => setDraft({ ...draft, month: e.target.value })}
            />
          ) : null}
          {def.period === 'range' ? (
            <>
              <TextField
                type="date"
                label={t('rpt.filter.from')}
                value={draft.from}
                max={today}
                required
                error={errors.range}
                onChange={(e) => setDraft({ ...draft, from: e.target.value })}
              />
              <TextField
                type="date"
                label={t('rpt.filter.to')}
                value={draft.to}
                max={today}
                required
                onChange={(e) => setDraft({ ...draft, to: e.target.value })}
              />
            </>
          ) : null}
          {filters.report === 'rejected_scans' ? (
            <Select
              label={t('rpt.filter.outcome')}
              value={draft.outcome ?? ''}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  outcome: (e.target.value || null) as ReportFilters['outcome'],
                })
              }
              options={[
                { value: '', label: t('rpt.filter.outcome_all') },
                ...REJECTED_SCAN_OUTCOMES.map((o) => ({ value: o, label: t(OUTCOME_KEY[o]) })),
              ]}
            />
          ) : null}
          {filters.report === 'corrections_log' ? (
            <Select
              label={t('rpt.filter.approval')}
              value={draft.approval ?? ''}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  approval: (e.target.value || null) as ReportFilters['approval'],
                })
              }
              options={[
                { value: '', label: t('rpt.filter.approval_all') },
                ...APPROVAL_STATUSES.map((a) => ({ value: a, label: t(APPROVAL_KEY[a]) })),
              ]}
            />
          ) : null}
          {programFilter ? (
            <Select
              label={t('stu.enr.program')}
              value={draft.program ?? ''}
              onChange={(e) => setDraft({ ...draft, program: e.target.value || null })}
              options={[
                { value: '', label: t('rpt.filter.program_all') },
                ...programs.map((p) => ({ value: p.program_id, label: p.name })),
              ]}
            />
          ) : null}
        </div>
        {def.period !== 'none' || filters.report === 'rejected_scans' || programFilter ? (
          <div className="rpt-filters__actions">
            <Button type="submit" variant="secondary">
              {t('rpt.filter.apply')}
            </Button>
          </div>
        ) : null}
      </fieldset>
    </form>
  );
}
