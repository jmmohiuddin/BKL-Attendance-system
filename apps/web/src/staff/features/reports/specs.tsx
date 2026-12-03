import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { z } from 'zod';
import {
  attendanceSummaryResponseSchema,
  changedAfterReportingResponseSchema,
  correctionsListResponseSchema,
  dailyRegisterResponseSchema,
  REJECTED_SCAN_OUTCOMES,
  rejectedScansResponseSchema,
  SOURCE_MARKS,
  unresolvedReportResponseSchema,
  type AttendanceSummaryItem,
  type ChangedAfterReportingItem,
  type ChangedAfterReportingResponse,
  type CorrectionLogItem,
  type HistorySession,
  type RejectedScanItem,
  type UnresolvedReportItem,
} from '@bkl/contracts';
import type { Query } from '../../../shared/api/index.ts';
import { Badge, type TableColumn } from '../../../shared/ui/index.ts';
import type { ReportFilters, ReportId } from './catalog.ts';
import {
  APPROVAL_KEY,
  APPROVAL_TONE,
  CORRECTION_TYPE_KEY,
  OUTCOME_KEY,
  REASON_KEY,
  SOURCE_KEY,
} from './labels.ts';
import {
  MarkList,
  SourceChip,
  StateChip,
  StudentName,
  type CellContext,
  type TotalItem,
} from './parts.tsx';

/**
 * How each report is fetched and shown (FR-084..FR-090, DOC-019 §10-§11). The same spec drives the
 * on-screen table (sortable, paged), the phone cards and the print view, so every view of a report
 * shows the same columns, totals and provisional status.
 *
 * Durations: per-visit time uses the raw seconds and is shown in whole minutes rounded down;
 * totals use the server's `total_minutes` (seconds summed, rounded once, BR-ATT-012) - never a sum
 * of rounded rows. A missing time is '- no data', distinct from 0 min (DOC-010 §11).
 */

type Paged = { items: unknown[]; next_cursor: string | null };

export interface ReportSpec<R extends Paged, Row> {
  id: ReportId;
  path: string;
  schema: z.ZodType<R>;
  query: (centerId: string, f: ReportFilters) => Query;
  rowKey: (row: Row) => string;
  columns: (ctx: CellContext) => TableColumn<Row>[];
  /** Value of a sortable column for client-side sorting of the loaded rows. */
  sortValue: (row: Row, key: string) => string | number | null;
  /** Name and number searched by the "find a student on this page" filter; null = no filter. */
  searchText: ((row: Row) => string) | null;
  totals: (data: R, ctx: CellContext) => TotalItem[];
  /** Provisional figures (DOC-019 §9) and the banner explaining why; null when not applicable. */
  provisional: (data: R, ctx: CellContext) => string | null;
  /** Marks shown in the legend (all flags by default). */
  legend: boolean;
}

const ms = (iso: string | null | undefined) => (iso ? new Date(iso).getTime() : null);

function sessionDurationSeconds(s: HistorySession): number | null {
  return s.state === 'closed' ? s.duration_seconds : null;
}

function sessionColumns(
  ctx: CellContext,
  opts: { day?: boolean } = {},
): TableColumn<HistorySession>[] {
  const { t, f } = ctx;
  return [
    {
      key: 'student',
      header: t('rpt.col.student'),
      sortable: true,
      isRowHeader: true,
      cell: (s) => (
        <StudentName
          ctx={ctx}
          studentId={s.student_id}
          name={s.display_name}
          number={s.student_number}
        />
      ),
    },
    ...(opts.day
      ? [
          {
            key: 'day',
            header: t('rpt.col.day'),
            sortable: true,
            cell: (s: HistorySession) => f.date(s.business_date),
          },
        ]
      : []),
    {
      key: 'checkin',
      header: t('stf.term.checkin'),
      sortable: true,
      cell: (s) => f.time(s.arrival.time),
    },
    {
      key: 'checkout',
      header: t('stf.term.checkout'),
      sortable: true,
      cell: (s) => (s.departure ? f.time(s.departure.time) : t('common.no_data')),
    },
    {
      key: 'duration',
      header: t('rpt.col.duration'),
      sortable: true,
      align: 'end',
      cell: (s) => f.duration(sessionDurationSeconds(s)),
    },
    {
      key: 'state',
      header: t('rpt.col.status'),
      sortable: true,
      cell: (s) => <StateChip ctx={ctx} state={s.state} />,
    },
  ];
}

function sessionSort(s: HistorySession, key: string): string | number | null {
  switch (key) {
    case 'student':
      return s.display_name;
    case 'day':
      return s.business_date;
    case 'checkin':
      return ms(s.arrival.time);
    case 'checkout':
      return ms(s.departure?.time);
    case 'duration':
      return sessionDurationSeconds(s);
    case 'state':
      return s.state;
    case 'source':
      return s.source_mark;
    default:
      return null;
  }
}

const studentSearch = (s: { display_name: string; student_number: string | null }) =>
  `${s.display_name} ${s.student_number ?? ''}`;

// ---- R2 Daily Register (FR-084) -----------------------------------------------------------------

type DailyRegister = z.infer<typeof dailyRegisterResponseSchema>;

const dailyRegister: ReportSpec<DailyRegister, HistorySession> = {
  id: 'daily_register',
  path: '/reports/daily-register',
  schema: dailyRegisterResponseSchema,
  query: (center_id, f) => ({ center_id, date: f.date, program_id: f.program ?? undefined }),
  rowKey: (s) => s.session_id,
  columns: (ctx) => [
    ...sessionColumns(ctx),
    {
      key: 'source',
      header: ctx.t('rpt.col.source'),
      sortable: true,
      cell: (s) => <SourceChip ctx={ctx} mark={s.source_mark} assisted={s.assisted} />,
    },
    {
      key: 'marks',
      header: ctx.t('rpt.col.marks'),
      cell: (s) => <MarkList ctx={ctx} marks={s.flags} />,
    },
  ],
  sortValue: sessionSort,
  searchText: studentSearch,
  totals: (d, { t, f }) => [
    { label: t('rpt.total.visits'), value: f.number(d.totals.visits) },
    { label: t('rpt.total.unique'), value: f.number(d.totals.unique_students) },
    {
      label: t('rpt.total.closed'),
      value: t('rpt.total.of', {
        n: f.number(d.totals.closed),
        d: f.number(d.totals.visits),
      }),
    },
    { label: t('rpt.total.open'), value: f.number(d.totals.open) },
    { label: t('rpt.total.incomplete'), value: f.number(d.totals.incomplete) },
    { label: t('rpt.total.unresolved'), value: f.number(d.totals.unresolved) },
    { label: t('rpt.total.voided'), value: f.number(d.totals.voided) },
    { label: t('rpt.total.minutes'), value: f.duration(d.totals.total_minutes * 60) },
    ...SOURCE_MARKS.map((m) => ({
      label: t(SOURCE_KEY[m]),
      value: f.number(d.totals.by_source[m] ?? 0),
    })),
    // UX-024: visits a staff member helped with (still ordinary check-ins, never failures).
    { label: t('stf.flag.assisted'), value: f.number(d.totals.assisted) },
  ],
  provisional: (d, { t, f }) =>
    d.provisional ? t('rpt.provisional_daily', { n: f.number(d.totals.unresolved) }) : null,
  legend: true,
};

// ---- R3 Unresolved Visits (FR-085) --------------------------------------------------------------

type Unresolved = z.infer<typeof unresolvedReportResponseSchema>;

const unresolvedVisits: ReportSpec<Unresolved, UnresolvedReportItem> = {
  id: 'unresolved_visits',
  path: '/reports/unresolved-visits',
  schema: unresolvedReportResponseSchema,
  query: (center_id, f) => ({ center_id, program_id: f.program ?? undefined }),
  rowKey: (s) => s.session_id,
  columns: (ctx) => [
    ...(sessionColumns(ctx, { day: true }) as TableColumn<UnresolvedReportItem>[]),
    {
      key: 'reasons',
      header: ctx.t('rpt.col.reason'),
      cell: (s) => <MarkList ctx={ctx} marks={s.reasons} />,
    },
    {
      key: 'waiting',
      header: ctx.t('rpt.col.waiting'),
      sortable: true,
      align: 'end',
      cell: (s) =>
        ctx.t('rpt.waiting', { days: ctx.f.number(s.age_days), hours: ctx.f.number(s.age_hours) }),
    },
  ],
  sortValue: (s, key) => (key === 'waiting' ? s.age_hours : sessionSort(s, key)),
  searchText: studentSearch,
  totals: (d, { t, f }) => [{ label: t('rpt.total.waiting'), value: f.number(d.total) }],
  provisional: () => null,
  legend: true,
};

// ---- Before / after values of a correction (FR-086) -----------------------------------------------

function pickSession(v: Record<string, unknown>): Record<string, unknown> | null {
  if ('session' in v) {
    const s = v['session'];
    return s && typeof s === 'object' ? (s as Record<string, unknown>) : null;
  }
  return 'arrival_time' in v || 'state' in v ? v : null;
}

function str(v: unknown): string | null {
  return typeof v === 'string' && v.length > 0 ? v : null;
}

/** A correction's before / after session summary as check-in, check-out and status. */
export function SessionValues({
  ctx,
  value,
}: {
  ctx: CellContext;
  value: Record<string, unknown>;
}) {
  const { t, f } = ctx;
  const s = pickSession(value);
  if (!s) return <span>{t('rpt.no_visit')}</span>;
  const arrival = str(s['arrival_time']);
  const departure = str(s['departure_time']);
  const state = str(s['state']);
  return (
    <dl className="rpt-values">
      <div>
        <dt>{t('stf.term.checkin')}</dt>
        <dd>{arrival ? f.time(arrival) : t('common.no_data')}</dd>
      </div>
      <div>
        <dt>{t('stf.term.checkout')}</dt>
        <dd>{departure ? f.time(departure) : t('common.no_data')}</dd>
      </div>
      {state ? (
        <div>
          <dt>{t('rpt.col.status')}</dt>
          <dd>
            <StateChip ctx={ctx} state={state} />
          </dd>
        </div>
      ) : null}
    </dl>
  );
}

function ReasonCell({
  ctx,
  code,
  note,
}: {
  ctx: CellContext;
  code: keyof typeof REASON_KEY;
  note: string | null;
}) {
  return (
    <span className="rpt-stack">
      <span>{ctx.t(REASON_KEY[code])}</span>
      {note ? <span className="rpt-muted">{note}</span> : null}
    </span>
  );
}

function ApprovalCell({
  ctx,
  status,
  by,
  at,
  self,
}: {
  ctx: CellContext;
  status: keyof typeof APPROVAL_KEY;
  by: string | null;
  at: string | null;
  self: boolean;
}): ReactNode {
  return (
    <span className="rpt-stack">
      <Badge tone={APPROVAL_TONE[status]}>{ctx.t(APPROVAL_KEY[status])}</Badge>
      {at && (status === 'approved' || status === 'rejected') ? (
        <span className="rpt-muted">
          {ctx.t('rpt.approval.by', {
            name: by ?? ctx.t('rpt.unknown_person'),
            time: ctx.f.dateTime(at),
          })}
        </span>
      ) : null}
      {self ? <span className="rpt-muted">{ctx.t('rpt.self_approved')}</span> : null}
    </span>
  );
}

// ---- R4 Corrections Log (FR-086) ----------------------------------------------------------------

type CorrectionsLog = z.infer<typeof correctionsListResponseSchema>;

const correctionsLog: ReportSpec<CorrectionsLog, CorrectionLogItem> = {
  id: 'corrections_log',
  path: '/reports/corrections-log',
  schema: correctionsListResponseSchema,
  query: (center_id, f) => ({
    center_id,
    from: f.from,
    to: f.to,
    approval_status: f.approval ?? undefined,
    program_id: f.program ?? undefined,
  }),
  rowKey: (c) => c.correction_id,
  columns: (ctx) => {
    const { t, f } = ctx;
    return [
      {
        key: 'made_at',
        header: t('rpt.col.made_at'),
        sortable: true,
        cell: (c) => f.dateTime(c.created_at),
      },
      {
        key: 'student',
        header: t('rpt.col.student'),
        sortable: true,
        isRowHeader: true,
        cell: (c) => (
          <StudentName ctx={ctx} studentId={c.student_id} name={c.student_display_name} />
        ),
      },
      {
        key: 'day',
        header: t('rpt.col.day'),
        sortable: true,
        cell: (c) => (c.business_date ? f.date(c.business_date) : t('common.no_data')),
      },
      {
        key: 'change',
        header: t('rpt.col.change'),
        sortable: true,
        cell: (c) => (
          <span className="rpt-stack">
            <span>{t(CORRECTION_TYPE_KEY[c.type])}</span>
            {c.source === 'paper' && c.source_ref ? (
              <span className="rpt-muted">{t('rpt.paper_ref', { ref: c.source_ref })}</span>
            ) : null}
            {c.reverses ? <span className="rpt-muted">{t('rpt.reverses')}</span> : null}
            {c.period_state === 'locked' ? (
              <Badge tone="attention">{t('stf.flag.changed_after_reporting')}</Badge>
            ) : null}
          </span>
        ),
      },
      {
        key: 'before',
        header: t('rpt.col.before'),
        cell: (c) => <SessionValues ctx={ctx} value={c.before} />,
      },
      {
        key: 'after',
        header: t('rpt.col.after'),
        cell: (c) => <SessionValues ctx={ctx} value={c.after} />,
      },
      {
        key: 'reason',
        header: t('rpt.col.reason'),
        sortable: true,
        cell: (c) => <ReasonCell ctx={ctx} code={c.reason_code} note={c.note} />,
      },
      {
        key: 'made_by',
        header: t('rpt.col.made_by'),
        sortable: true,
        cell: (c) => c.actor?.display_name ?? t('rpt.unknown_person'),
      },
      {
        key: 'approval',
        header: t('rpt.col.approval'),
        sortable: true,
        cell: (c) => (
          <ApprovalCell
            ctx={ctx}
            status={c.approval_status}
            by={c.approver?.display_name ?? null}
            at={c.decided_at}
            self={c.self_approval}
          />
        ),
      },
    ];
  },
  sortValue: (c, key) => {
    switch (key) {
      case 'made_at':
        return ms(c.created_at);
      case 'student':
        return c.student_display_name;
      case 'day':
        return c.business_date;
      case 'change':
        return c.type;
      case 'reason':
        return c.reason_code;
      case 'made_by':
        return c.actor?.display_name ?? null;
      case 'approval':
        return c.approval_status;
      default:
        return null;
    }
  },
  searchText: (c) => c.student_display_name ?? '',
  // Corrections are paged without a server total: no totals rather than a page count.
  totals: () => [],
  provisional: (d, { t }) =>
    d.items.some((c) => c.approval_status === 'pending') ? t('rpt.provisional_corrections') : null,
  legend: true,
};

// ---- Rejected Scans (FR-087) ----------------------------------------------------------------------

type RejectedScans = z.infer<typeof rejectedScansResponseSchema>;

const rejectedScans: ReportSpec<RejectedScans, RejectedScanItem> = {
  id: 'rejected_scans',
  path: '/reports/rejected-scans',
  schema: rejectedScansResponseSchema,
  query: (center_id, f) => ({ center_id, from: f.from, to: f.to, outcome: f.outcome ?? undefined }),
  rowKey: (s) => s.scan_id,
  columns: ({ t, f }) => [
    {
      key: 'time',
      header: t('rpt.col.time'),
      sortable: true,
      isRowHeader: true,
      cell: (s) => f.dateTime(s.occurred_at),
    },
    {
      key: 'station',
      header: t('rpt.col.station'),
      sortable: true,
      cell: (s) => s.device_label ?? t('rpt.station_unnamed'),
    },
    {
      key: 'reason',
      header: t('rpt.col.reason'),
      sortable: true,
      cell: (s) => <Badge tone="danger">{t(OUTCOME_KEY[s.outcome])}</Badge>,
    },
    {
      key: 'code',
      header: t('rpt.col.code'),
      cell: (s) => <span className="rpt-code">{s.value_masked}</span>,
    },
    {
      key: 'offline',
      header: t('rpt.col.offline'),
      sortable: true,
      cell: (s) => (s.offline ? t('common.yes') : t('common.no')),
    },
  ],
  sortValue: (s, key) => {
    switch (key) {
      case 'time':
        return ms(s.occurred_at);
      case 'station':
        return s.device_label;
      case 'reason':
        return s.outcome;
      case 'offline':
        return s.offline ? 1 : 0;
      default:
        return null;
    }
  },
  searchText: null,
  totals: (d, { t, f }) => {
    const total = REJECTED_SCAN_OUTCOMES.reduce((n, o) => n + (d.counts[o] ?? 0), 0);
    return [
      { label: t('rpt.total.rejected'), value: f.number(total) },
      ...REJECTED_SCAN_OUTCOMES.map((o) => ({
        label: t(OUTCOME_KEY[o]),
        value: f.number(d.counts[o] ?? 0),
      })),
    ];
  },
  provisional: () => null,
  legend: false,
};

// ---- R5 Monthly Student Summary (FR-088, FR-115) ----------------------------------------------------

type MonthlySummary = z.infer<typeof attendanceSummaryResponseSchema>;

const monthlySummary: ReportSpec<MonthlySummary, AttendanceSummaryItem> = {
  id: 'monthly_summary',
  path: '/attendance-summaries',
  schema: attendanceSummaryResponseSchema,
  query: (center_id, f) => ({
    center_id,
    month: f.month,
    revision: f.revision ?? undefined,
    program_id: f.program ?? undefined,
  }),
  rowKey: (s) => s.student_id,
  columns: (ctx) => {
    const { t, f } = ctx;
    return [
      {
        key: 'student',
        header: t('rpt.col.student'),
        sortable: true,
        isRowHeader: true,
        cell: (s) => (
          <StudentName
            ctx={ctx}
            studentId={s.student_id}
            name={s.display_name}
            number={s.student_number}
          />
        ),
      },
      {
        key: 'attended_days',
        header: t('rpt.col.attended_days'),
        sortable: true,
        align: 'end',
        cell: (s) => f.number(s.attended_days),
      },
      {
        key: 'visits',
        header: t('rpt.col.visits'),
        sortable: true,
        align: 'end',
        cell: (s) => f.number(s.sessions),
      },
      {
        key: 'total_time',
        header: t('rpt.col.total_time'),
        sortable: true,
        align: 'end',
        cell: (s) => f.duration(s.total_minutes * 60),
      },
      {
        key: 'unresolved',
        header: t('rpt.col.unresolved'),
        sortable: true,
        align: 'end',
        cell: (s) =>
          s.unresolved > 0 ? (
            <Badge tone="attention">{f.number(s.unresolved)}</Badge>
          ) : (
            f.number(s.unresolved)
          ),
      },
    ];
  },
  sortValue: (s, key) => {
    switch (key) {
      case 'student':
        return s.display_name;
      case 'attended_days':
        return s.attended_days;
      case 'visits':
        return s.sessions;
      case 'total_time':
        return s.total_minutes;
      case 'unresolved':
        return s.unresolved;
      default:
        return null;
    }
  },
  searchText: studentSearch,
  totals: (d, { t, f }) => [
    { label: t('rpt.total.students'), value: f.number(d.totals.students) },
    { label: t('rpt.total.visits'), value: f.number(d.totals.sessions) },
    { label: t('rpt.total.minutes'), value: f.duration(d.totals.total_minutes * 60) },
    {
      label: t('rpt.total.unresolved'),
      value: t('rpt.total.of', {
        n: f.number(d.totals.unresolved),
        d: f.number(d.totals.sessions),
      }),
    },
  ],
  provisional: (d, { t, f }) =>
    d.status === 'provisional'
      ? t('rpt.provisional_month', { n: f.number(d.totals.unresolved) })
      : null,
  legend: false,
};

// ---- Changed after reporting (FR-090) --------------------------------------------------------------

const changedAfterReporting: ReportSpec<ChangedAfterReportingResponse, ChangedAfterReportingItem> =
  {
    id: 'changed_after_reporting',
    path: '/reporting-periods/changes',
    schema: changedAfterReportingResponseSchema,
    query: (center_id, f) => ({ center_id, month: f.month }),
    rowKey: (c) => c.correction_id,
    columns: (ctx) => {
      const { t, f } = ctx;
      return [
        {
          key: 'applied',
          header: t('rpt.col.applied'),
          sortable: true,
          isRowHeader: true,
          cell: (c) => (c.application ? f.dateTime(c.application.applied_at) : t('common.no_data')),
        },
        // FR-090: the student's name and number (withheld by the server from roles that may not
        // read attendance); on screen the name links to the student record.
        {
          key: 'student',
          header: t('rpt.col.student'),
          sortable: true,
          cell: (c) =>
            c.student_display_name === null && ctx.linkStudents && c.student_id ? (
              <Link to={`/staff/students/${c.student_id}`}>{t('rpt.view_student')}</Link>
            ) : (
              <StudentName
                ctx={ctx}
                studentId={c.student_id}
                name={c.student_display_name}
                number={c.student_number}
              />
            ),
        },
        {
          key: 'day',
          header: t('rpt.col.day'),
          sortable: true,
          cell: (c) => (c.business_date ? f.date(c.business_date) : t('common.no_data')),
        },
        {
          key: 'change',
          header: t('rpt.col.change'),
          sortable: true,
          cell: (c) => t(CORRECTION_TYPE_KEY[c.type]),
        },
        {
          key: 'before',
          header: t('rpt.col.before'),
          cell: (c) => <SessionValues ctx={ctx} value={c.before} />,
        },
        {
          key: 'after',
          header: t('rpt.col.after'),
          cell: (c) => <SessionValues ctx={ctx} value={c.after} />,
        },
        {
          key: 'reason',
          header: t('rpt.col.reason'),
          sortable: true,
          cell: (c) => <ReasonCell ctx={ctx} code={c.reason_code} note={c.note} />,
        },
        {
          key: 'made_by',
          header: t('rpt.col.made_by'),
          sortable: true,
          cell: (c) => c.actor_name ?? t('rpt.unknown_person'),
        },
        {
          key: 'approval',
          header: t('rpt.col.approval'),
          sortable: true,
          cell: (c) => (
            <ApprovalCell
              ctx={ctx}
              status={c.approval_status}
              by={c.approval?.approver_name ?? null}
              at={c.approval?.decided_at ?? null}
              self={c.approval?.self_approval ?? false}
            />
          ),
        },
      ];
    },
    sortValue: (c, key) => {
      switch (key) {
        case 'applied':
          return ms(c.application?.applied_at);
        case 'student':
          return c.student_display_name;
        case 'day':
          return c.business_date;
        case 'change':
          return c.type;
        case 'reason':
          return c.reason_code;
        case 'made_by':
          return c.actor_name;
        case 'approval':
          return c.approval_status;
        default:
          return null;
      }
    },
    searchText: (c) => `${c.student_display_name ?? ''} ${c.student_number ?? ''}`,
    totals: () => [],
    provisional: () => null,
    legend: false,
  };

/** Specs by report id (type-erased for the generic screens). */
export const SPECS: Readonly<Record<ReportId, ReportSpec<Paged, unknown>>> = {
  daily_register: dailyRegister as unknown as ReportSpec<Paged, unknown>,
  unresolved_visits: unresolvedVisits as unknown as ReportSpec<Paged, unknown>,
  corrections_log: correctionsLog as unknown as ReportSpec<Paged, unknown>,
  rejected_scans: rejectedScans as unknown as ReportSpec<Paged, unknown>,
  monthly_summary: monthlySummary as unknown as ReportSpec<Paged, unknown>,
  changed_after_reporting: changedAfterReporting as unknown as ReportSpec<Paged, unknown>,
};
