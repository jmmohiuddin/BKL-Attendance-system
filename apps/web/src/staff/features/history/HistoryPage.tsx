import { useCallback, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  correctionLogItemSchema,
  historyActivityItemSchema,
  historySessionSchema,
  SESSION_FLAGS,
  SESSION_STATES,
  SOURCE_MARKS,
  type CorrectionLogItem,
  type HistoryActivityItem,
  type HistorySession,
} from '@bkl/contracts';
import { addDays } from '@bkl/domain';
import { useAuth } from '../../../app/providers/AuthProvider.tsx';
import { useCenter, useCenterTimeZone } from '../../../app/providers/CenterProvider.tsx';
import { useCursorPagination, type Query } from '../../../shared/api/index.ts';
import { useFormat, useT } from '../../../shared/i18n/index.ts';
import {
  Button,
  DateInput,
  EmptyState,
  PageHeader,
  Pagination,
  Select,
  SidePanel,
  Table,
  Tabs,
  TextField,
  type TableColumn,
} from '../../../shared/ui/index.ts';
import { ChangeSummary } from '../corrections/ChangeSummary.tsx';
import {
  ApprovalBadge,
  ChangedAfterReportingBadge,
  correctionProblemText,
  deviceEventLabel,
  flagLabel,
  FlagList,
  middayOf,
  outcomeLabel,
  reasonLabel,
  sourceMarkLabel,
  visitSourceLabel,
  StateBadge,
  todayIn,
  typeLabel,
  useOnline,
} from '../corrections/common.tsx';
import { CorrectionPanel } from '../corrections/CorrectionPanel.tsx';
import { useCorrectionResult } from '../corrections/useCorrectionResult.ts';
import '../corrections/corrections.css';
import { programParam, usePrograms } from '../reports/usePrograms.ts';
import { SessionDetail } from './SessionDetail.tsx';

/**
 * Attendance history (DOC-009 W14; FR-042..FR-044, UX-023 "review history in 3 steps"): tabs
 * Sessions, Corrections and Activity log over a date range of the selected center, a filter bar
 * and the session detail drawer with the original evidence. Durations are whole minutes rounded
 * down and '- no data' differs from zero. Center Staff see the last days the center allows
 * (`staff_history_days`); the server refuses older ranges with `history_limit`.
 */

const TABS = ['sessions', 'corrections', 'activity'] as const;
type TabId = (typeof TABS)[number];

/** Default range: the last 7 attendance days. */
const DEFAULT_SPAN_DAYS = 6;

export function HistoryPage() {
  const t = useT();
  const { center } = useCenter();
  const timeZone = useCenterTimeZone();
  const [params, setParams] = useSearchParams();
  const today = todayIn(timeZone);

  const tab: TabId = (TABS as readonly string[]).includes(params.get('tab') ?? '')
    ? (params.get('tab') as TabId)
    : 'sessions';
  const from = params.get('from') ?? addDays(today, -DEFAULT_SPAN_DAYS);
  const to = params.get('to') ?? today;
  const openId = params.get('open');
  /** Bumped when the drawer saves a correction: the list behind remounts and reloads. */
  const [listToken, setListToken] = useState(0);
  const listChanged = useCallback(() => setListToken((n) => n + 1), []);

  const update = useCallback(
    (patch: Record<string, string | null>) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [k, v] of Object.entries(patch)) {
            if (v === null || v === '') next.delete(k);
            else next.set(k, v);
          }
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  if (!center) {
    return (
      <>
        <PageHeader title={t('stf.nav.history')} />
        <EmptyState icon="history" title={t('hist.no_center')} />
      </>
    );
  }

  return (
    <>
      <PageHeader title={t('stf.nav.history')} description={t('hist.description')} />
      <Tabs
        label={t('hist.tabs')}
        selectedId={tab}
        onSelect={(id) => update({ tab: id === 'sessions' ? null : id, open: null })}
        items={[
          {
            id: 'sessions',
            label: t('hist.tab.sessions'),
            panel:
              tab === 'sessions' ? (
                <SessionsTab
                  key={listToken}
                  centerId={center.center_id}
                  timeZone={timeZone}
                  from={from}
                  to={to}
                  params={params}
                  update={update}
                />
              ) : null,
          },
          {
            id: 'corrections',
            label: t('hist.tab.corrections'),
            panel:
              tab === 'corrections' ? (
                <CorrectionsTab
                  key={listToken}
                  centerId={center.center_id}
                  timeZone={timeZone}
                  from={from}
                  to={to}
                  params={params}
                  update={update}
                />
              ) : null,
          },
          {
            id: 'activity',
            label: t('hist.tab.activity'),
            panel:
              tab === 'activity' ? (
                <ActivityTab
                  centerId={center.center_id}
                  timeZone={timeZone}
                  from={from}
                  to={to}
                  params={params}
                  update={update}
                />
              ) : null,
          },
        ]}
      />
      <SidePanel
        open={openId !== null}
        title={t('hist.detail.title')}
        onClose={() => update({ open: null })}
      >
        {openId ? (
          <SessionDetail sessionId={openId} timeZone={timeZone} onChanged={listChanged} />
        ) : null}
      </SidePanel>
    </>
  );
}

interface TabProps {
  centerId: string;
  timeZone: string;
  from: string;
  to: string;
  params: URLSearchParams;
  update: (patch: Record<string, string | null>) => void;
}

/** Date range with an Apply button (dates are applied together, never mid-typing). */
function RangeFilter({
  from,
  to,
  today,
  extra,
  onApply,
  onReset,
}: {
  from: string;
  to: string;
  today: string;
  extra?: (draft: Record<string, string>, set: (k: string, v: string) => void) => ReactNode;
  onApply: (values: Record<string, string>) => void;
  onReset: () => void;
}) {
  const t = useT();
  const [draft, setDraft] = useState<Record<string, string>>({ from, to });
  const [rangeError, setRangeError] = useState<string | undefined>(undefined);
  const set = (k: string, v: string) => setDraft((d) => ({ ...d, [k]: v }));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    // An inverted range would only come back as a server 400; say it next to the field instead.
    const f = draft['from'] ?? '';
    const to = draft['to'] ?? '';
    if (f && to && f > to) {
      setRangeError(t('aud.err.range'));
      return;
    }
    setRangeError(undefined);
    onApply(draft);
  };
  return (
    <form className="cor-filters" onSubmit={submit} aria-label={t('hist.filters')}>
      <DateInput
        label={t('hist.filter.from')}
        value={draft['from'] ?? ''}
        max={today}
        onChange={(v) => set('from', v)}
      />
      <DateInput
        label={t('hist.filter.to')}
        value={draft['to'] ?? ''}
        max={today}
        error={rangeError}
        onChange={(v) => set('to', v)}
      />
      {extra?.(draft, set)}
      <div className="cor-filters__actions">
        <Button type="submit" variant="primary" icon="search">
          {t('hist.filter.apply')}
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            setDraft({ from, to });
            onReset();
          }}
        >
          {t('hist.filter.reset')}
        </Button>
      </div>
    </form>
  );
}

function rangeQuery(from: string, to: string): Query {
  return { from, to };
}

function SessionsTab({ centerId, timeZone, from, to, params, update }: TabProps) {
  const t = useT();
  const f = useFormat(timeZone);
  const { hasAnyPermission, hasPermission } = useAuth();
  const online = useOnline();
  const today = todayIn(timeZone);
  const [adding, setAdding] = useState(false);
  const q = params.get('q') ?? '';
  const state = params.get('state') ?? '';
  const source = params.get('source') ?? '';
  const flag = params.get('flag') ?? '';
  // DOC-019 §12 program filter (offered when there is more than one program).
  const program = programParam(params.get('program'));
  const programs = usePrograms(hasPermission('centers.read'));
  const query = useMemo<Query>(
    () => ({
      center_id: centerId,
      ...rangeQuery(from, to),
      q: q || undefined,
      state: state || undefined,
      source: source || undefined,
      flag: flag || undefined,
      program_id: program || undefined,
    }),
    [centerId, from, to, q, state, source, flag, program],
  );
  const page = useCursorPagination('/history/sessions', historySessionSchema, { query });
  const onSaved = useCorrectionResult(page.reload);
  const canAdd = hasAnyPermission([
    'corrections.create',
    'corrections.propose',
    'attendance.manual_entry',
  ]);

  const columns: TableColumn<HistorySession>[] = [
    {
      key: 'student',
      header: t('hist.col.student'),
      isRowHeader: true,
      cell: (r) => (
        <Button variant="row" onClick={() => update({ open: r.session_id })}>
          {r.display_name}
        </Button>
      ),
    },
    { key: 'date', header: t('hist.col.date'), cell: (r) => f.date(middayOf(r.business_date)) },
    { key: 'arrival', header: t('hist.col.arrival'), cell: (r) => f.time(r.arrival.time) },
    {
      key: 'departure',
      header: t('hist.col.departure'),
      cell: (r) =>
        r.departure
          ? f.time(r.departure.time)
          : r.departure_unknown
            ? t('hist.departure_unknown')
            : t('common.no_data'),
    },
    {
      key: 'duration',
      header: t('hist.col.duration'),
      align: 'end',
      cell: (r) => f.duration(r.duration_seconds),
    },
    { key: 'state', header: t('hist.col.state'), cell: (r) => <StateBadge state={r.state} /> },
    { key: 'source', header: t('hist.col.source'), cell: (r) => visitSourceLabel(t, r) },
    { key: 'flags', header: t('hist.col.flags'), cell: (r) => <FlagList flags={r.flags} /> },
    {
      key: 'actions',
      header: t('common.actions'),
      hideHeader: true,
      cell: (r) => (
        <Link to={`sessions/${r.session_id}`} className="cor-link-button">
          {t('hist.open_page', { name: r.display_name })}
        </Link>
      ),
    },
  ];

  return (
    <div className="cor-stack">
      <RangeFilter
        key={`${from}|${to}|${q}|${state}|${source}|${flag}|${program}`}
        from={from}
        to={to}
        today={today}
        onApply={(d) =>
          // Untouched filters keep their current value (the draft holds only edited fields).
          update({
            from: d['from'] ?? null,
            to: d['to'] ?? null,
            q: (d['q'] ?? q).trim() || null,
            state: d['state'] ?? (state || null),
            source: d['source'] ?? (source || null),
            flag: d['flag'] ?? (flag || null),
            program: d['program'] ?? (program || null),
          })
        }
        onReset={() =>
          update({
            from: null,
            to: null,
            q: null,
            state: null,
            source: null,
            flag: null,
            program: null,
          })
        }
        extra={(draft, set) => (
          <>
            <TextField
              label={t('hist.filter.search')}
              hint={t('hist.filter.search_hint')}
              maxLength={64}
              value={draft['q'] ?? q}
              onChange={(e) => set('q', e.currentTarget.value)}
            />
            <Select
              label={t('hist.col.state')}
              placeholder={t('hist.filter.any')}
              value={draft['state'] ?? state}
              options={SESSION_STATES.map((s) => ({ value: s, label: t(`stf.session.${s}`) }))}
              onChange={(e) => set('state', e.currentTarget.value)}
            />
            <Select
              label={t('hist.col.source')}
              placeholder={t('hist.filter.any')}
              value={draft['source'] ?? source}
              options={SOURCE_MARKS.map((s) => ({ value: s, label: sourceMarkLabel(t, s) }))}
              onChange={(e) => set('source', e.currentTarget.value)}
            />
            <Select
              label={t('hist.filter.flag')}
              placeholder={t('hist.filter.any')}
              value={draft['flag'] ?? flag}
              options={SESSION_FLAGS.map((s) => ({ value: s, label: flagLabel(t, s) }))}
              onChange={(e) => set('flag', e.currentTarget.value)}
            />
            {programs.length > 1 ? (
              <Select
                label={t('stu.enr.program')}
                placeholder={t('rpt.filter.program_all')}
                value={draft['program'] ?? program}
                options={programs.map((p) => ({ value: p.program_id, label: p.name }))}
                onChange={(e) => set('program', e.currentTarget.value)}
              />
            ) : null}
          </>
        )}
      />
      {canAdd ? (
        <div className="cor-row">
          <Button variant="secondary" disabled={!online} onClick={() => setAdding(true)}>
            {t('cor.action.add_arrival')}
          </Button>
          {!online ? <span className="cor-muted">{t('cor.offline_title')}</span> : null}
        </div>
      ) : null}
      <Table
        caption={t('hist.sessions_caption', {
          from: f.date(middayOf(from)),
          to: f.date(middayOf(to)),
        })}
        columns={columns}
        rows={page.items}
        rowKey={(r) => r.session_id}
        status={page.status}
        errorText={page.error ? correctionProblemText(t, page.error) : undefined}
        onRetry={page.reload}
        emptyText={t('hist.sessions_empty')}
        rowState={(r) => (r.session_id === params.get('open') ? 'selected' : undefined)}
      />
      <Pagination
        page={page.page}
        hasPrevious={page.hasPrevious}
        hasNext={page.hasNext}
        onPrevious={page.previous}
        onNext={page.next}
        busy={page.status === 'loading'}
      />
      <CorrectionPanel
        open={adding}
        mode="add_arrival"
        centerId={centerId}
        timeZone={timeZone}
        defaultDate={today}
        onClose={() => setAdding(false)}
        onSaved={onSaved}
        onReload={page.reload}
      />
    </div>
  );
}

function CorrectionsTab({ centerId, timeZone, from, to, params, update }: TabProps) {
  const t = useT();
  const f = useFormat(timeZone);
  const today = todayIn(timeZone);
  const approval = params.get('approval') ?? '';
  const program = programParam(params.get('program'));
  const { hasPermission } = useAuth();
  const programs = usePrograms(hasPermission('centers.read'));
  const query = useMemo<Query>(
    () => ({
      center_id: centerId,
      ...rangeQuery(from, to),
      approval_status: approval || undefined,
      program_id: program || undefined,
    }),
    [centerId, from, to, approval, program],
  );
  const page = useCursorPagination('/history/corrections', correctionLogItemSchema, { query });
  const columns: TableColumn<CorrectionLogItem>[] = [
    { key: 'when', header: t('hist.col.when'), cell: (r) => f.dateTime(r.created_at) },
    {
      key: 'student',
      header: t('hist.col.student'),
      isRowHeader: true,
      cell: (r) =>
        r.session_id ? (
          <Button variant="row" onClick={() => update({ open: r.session_id, tab: 'corrections' })}>
            {r.student_display_name ?? t('hist.unknown_student')}
          </Button>
        ) : (
          (r.student_display_name ?? t('hist.unknown_student'))
        ),
    },
    { key: 'type', header: t('hist.col.type'), cell: (r) => typeLabel(t, r.type) },
    {
      key: 'change',
      header: t('hist.col.change'),
      cell: (r) => (
        <ChangeSummary
          before={r.before}
          after={r.after}
          timeZone={timeZone}
          studentName={r.student_display_name}
        />
      ),
    },
    {
      key: 'reason',
      header: t('hist.col.reason'),
      cell: (r) => `${reasonLabel(t, r.reason_code)}${r.note ? ` - ${r.note}` : ''}`,
    },
    {
      key: 'who',
      header: t('hist.col.who'),
      cell: (r) => r.actor?.display_name ?? t('hist.unknown_person'),
    },
    {
      key: 'approval',
      header: t('hist.col.approval'),
      cell: (r) => (
        <div className="cor-chips">
          <ApprovalBadge status={r.approval_status} />
          {r.self_approval ? <span className="cor-muted">{t('cor.self_approved')}</span> : null}
          {r.period_state === 'locked' ? <ChangedAfterReportingBadge /> : null}
        </div>
      ),
    },
  ];
  return (
    <div className="cor-stack">
      <RangeFilter
        key={`${from}|${to}|${approval}|${program}`}
        from={from}
        to={to}
        today={today}
        onApply={(d) =>
          update({
            from: d['from'] ?? null,
            to: d['to'] ?? null,
            approval: d['approval'] ?? (approval || null),
            program: d['program'] ?? (program || null),
          })
        }
        onReset={() => update({ from: null, to: null, approval: null, program: null })}
        extra={(draft, set) => (
          <>
            <Select
              label={t('hist.col.approval')}
              placeholder={t('hist.filter.any')}
              value={draft['approval'] ?? approval}
              options={(['not_required', 'pending', 'approved', 'rejected'] as const).map((s) => ({
                value: s,
                label: t(`cor.approval.${s}`),
              }))}
              onChange={(e) => set('approval', e.currentTarget.value)}
            />
            {programs.length > 1 ? (
              <Select
                label={t('stu.enr.program')}
                placeholder={t('rpt.filter.program_all')}
                value={draft['program'] ?? program}
                options={programs.map((p) => ({ value: p.program_id, label: p.name }))}
                onChange={(e) => set('program', e.currentTarget.value)}
              />
            ) : null}
          </>
        )}
      />
      <p className="cor-muted">{t('hist.corrections_readonly')}</p>
      <Table
        caption={t('hist.corrections_caption')}
        columns={columns}
        rows={page.items}
        rowKey={(r) => r.correction_id}
        status={page.status}
        errorText={page.error ? correctionProblemText(t, page.error) : undefined}
        onRetry={page.reload}
        emptyText={t('hist.corrections_empty')}
      />
      <Pagination
        page={page.page}
        hasPrevious={page.hasPrevious}
        hasNext={page.hasNext}
        onPrevious={page.previous}
        onNext={page.next}
        busy={page.status === 'loading'}
      />
    </div>
  );
}

function ActivityTab({ centerId, timeZone, from, to, params, update }: TabProps) {
  const t = useT();
  const f = useFormat(timeZone);
  const today = todayIn(timeZone);
  const kind = params.get('kind') ?? '';
  const query = useMemo<Query>(
    () => ({ center_id: centerId, ...rangeQuery(from, to), kind: kind || undefined }),
    [centerId, from, to, kind],
  );
  const page = useCursorPagination('/history/activity', historyActivityItemSchema, { query });
  const eventLabel = (r: HistoryActivityItem) =>
    r.kind === 'scan' ? outcomeLabel(t, r.event) : deviceEventLabel(t, r.event);
  const columns: TableColumn<HistoryActivityItem>[] = [
    { key: 'time', header: t('hist.col.time'), cell: (r) => f.dateTime(r.at) },
    { key: 'event', header: t('hist.col.event'), isRowHeader: true, cell: eventLabel },
    {
      key: 'station',
      header: t('hist.col.station'),
      cell: (r) => r.device_label ?? t('hist.unknown_station'),
    },
    {
      key: 'student',
      header: t('hist.col.student'),
      cell: (r) => r.short_display_name ?? t('common.no_data'),
    },
    {
      key: 'code',
      header: t('hist.col.code'),
      cell: (r) => (r.value_masked ? <span className="cor-mono">{r.value_masked}</span> : null),
    },
    {
      key: 'rejected',
      header: t('hist.col.result'),
      cell: (r) => (r.rejected ? t('hist.activity.rejected') : t('hist.activity.accepted')),
    },
  ];
  return (
    <div className="cor-stack">
      <RangeFilter
        key={`${from}|${to}|${kind}`}
        from={from}
        to={to}
        today={today}
        onApply={(d) =>
          update({
            from: d['from'] ?? null,
            to: d['to'] ?? null,
            kind: d['kind'] ?? (kind || null),
          })
        }
        onReset={() => update({ from: null, to: null, kind: null })}
        extra={(draft, set) => (
          <Select
            label={t('hist.filter.kind')}
            placeholder={t('hist.filter.any')}
            value={draft['kind'] ?? kind}
            options={[
              { value: 'scan', label: t('hist.activity.kind.scan') },
              { value: 'rejected_scan', label: t('hist.activity.kind.rejected_scan') },
              { value: 'device_event', label: t('hist.activity.kind.device_event') },
            ]}
            onChange={(e) => set('kind', e.currentTarget.value)}
          />
        )}
      />
      <Table
        caption={t('hist.activity_caption')}
        columns={columns}
        rows={page.items}
        rowKey={(r) => r.activity_id}
        status={page.status}
        errorText={page.error ? correctionProblemText(t, page.error) : undefined}
        onRetry={page.reload}
        emptyText={t('hist.activity_empty')}
      />
      <Pagination
        page={page.page}
        hasPrevious={page.hasPrevious}
        hasNext={page.hasNext}
        onPrevious={page.previous}
        onNext={page.next}
        busy={page.status === 'loading'}
      />
    </div>
  );
}
