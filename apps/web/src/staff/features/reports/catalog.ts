import {
  APPROVAL_STATUSES,
  REJECTED_SCAN_OUTCOMES,
  type ApprovalStatus,
  type ExportReport,
  type ExportRequest,
  type MessageKey,
  type Permission,
  type RejectedScanOutcome,
} from '@bkl/contracts';

/**
 * Report catalogue of the staff Reports page (DOC-009 W19, DOC-019 §10-§11, FR-084..FR-090): which
 * reports exist, who may open them, which filters they take, how filters live in the URL (so a
 * report, its print view and a shared link show the same thing) and how an export is requested.
 * The server enforces every permission and the center scope again (IMP-008).
 */

export const REPORT_IDS = [
  'daily_register',
  'unresolved_visits',
  'corrections_log',
  'rejected_scans',
  'monthly_summary',
  'changed_after_reporting',
] as const;
export type ReportId = (typeof REPORT_IDS)[number];

export interface ReportDef {
  id: ReportId;
  labelKey: MessageKey;
  descriptionKey: MessageKey;
  emptyKey: MessageKey;
  /** Permission to open the report (DOC-019 §17 / DOC-008 role matrix). */
  permission: Permission;
  /** Report name in POST /exports; null when the API has no export for it. */
  exportAs: ExportReport | null;
  /** Which period filter the report takes. */
  period: 'date' | 'range' | 'month' | 'none';
  /** The report takes the DOC-019 §12 program filter (`program_id`). */
  programFilter: boolean;
}

export const REPORTS: Readonly<Record<ReportId, ReportDef>> = {
  daily_register: {
    id: 'daily_register',
    labelKey: 'rpt.kind.daily_register',
    descriptionKey: 'rpt.kind_desc.daily_register',
    emptyKey: 'rpt.empty.daily_register',
    permission: 'reports.daily',
    exportAs: 'daily_register',
    period: 'date',
    programFilter: true,
  },
  unresolved_visits: {
    id: 'unresolved_visits',
    labelKey: 'rpt.kind.unresolved_visits',
    descriptionKey: 'rpt.kind_desc.unresolved_visits',
    emptyKey: 'rpt.empty.unresolved_visits',
    permission: 'reports.read',
    exportAs: 'unresolved_visits',
    period: 'none',
    programFilter: true,
  },
  corrections_log: {
    id: 'corrections_log',
    labelKey: 'rpt.kind.corrections_log',
    descriptionKey: 'rpt.kind_desc.corrections_log',
    emptyKey: 'rpt.empty.corrections_log',
    permission: 'reports.read',
    exportAs: 'corrections_log',
    period: 'range',
    programFilter: true,
  },
  rejected_scans: {
    id: 'rejected_scans',
    labelKey: 'rpt.kind.rejected_scans',
    descriptionKey: 'rpt.kind_desc.rejected_scans',
    emptyKey: 'rpt.empty.rejected_scans',
    permission: 'reports.read',
    exportAs: 'rejected_scans',
    period: 'range',
    programFilter: false,
  },
  monthly_summary: {
    id: 'monthly_summary',
    labelKey: 'rpt.kind.monthly_summary',
    descriptionKey: 'rpt.kind_desc.monthly_summary',
    emptyKey: 'rpt.empty.monthly_summary',
    permission: 'reports.read',
    exportAs: 'monthly_summary',
    period: 'month',
    programFilter: true,
  },
  changed_after_reporting: {
    id: 'changed_after_reporting',
    labelKey: 'rpt.kind.changed_after_reporting',
    descriptionKey: 'rpt.kind_desc.changed_after_reporting',
    emptyKey: 'rpt.empty.changed_after_reporting',
    permission: 'reports.read',
    exportAs: 'changed_after_reporting',
    period: 'month',
    programFilter: false,
  },
};

export function isReportId(v: unknown): v is ReportId {
  return typeof v === 'string' && (REPORT_IDS as readonly string[]).includes(v);
}

/** Reports the user may open, in catalogue order. */
export function permittedReports(has: (p: Permission) => boolean): ReportDef[] {
  return REPORT_IDS.map((id) => REPORTS[id]).filter((r) => has(r.permission));
}

// -------------------------------------------------------------------------------------------------
// Dates (attendance days are center-local 'YYYY-MM-DD'; months 'YYYY-MM')
// -------------------------------------------------------------------------------------------------

const DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isDate(v: string | null | undefined): v is string {
  if (!v || !DATE_RE.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

export function isMonth(v: string | null | undefined): v is string {
  return !!v && MONTH_RE.test(v);
}

/** Add whole days to a 'YYYY-MM-DD' date (calendar arithmetic, no zone involved). */
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Number of attendance days in an inclusive 'YYYY-MM-DD' range (1 when from = to). */
export function rangeDays(from: string, to: string): number {
  const ms = new Date(`${to}T00:00:00Z`).getTime() - new Date(`${from}T00:00:00Z`).getTime();
  return Math.round(ms / 86_400_000) + 1;
}

/** Default range of the period reports: the last 30 attendance days including today. */
export const DEFAULT_RANGE_DAYS = 30;

// -------------------------------------------------------------------------------------------------
// Filters in the URL
// -------------------------------------------------------------------------------------------------

export interface ReportFilters {
  report: ReportId;
  date: string;
  month: string;
  from: string;
  to: string;
  outcome: RejectedScanOutcome | null;
  approval: ApprovalStatus | null;
  /** Monthly summary revision; null = the current revision. */
  revision: number | null;
  /** DOC-019 §12 program filter (program_id); null = every program. */
  program: string | null;
}

/** Read filters from search params, filling defaults from today at the center. */
export function readFilters(
  params: URLSearchParams,
  today: string,
  fallbackReport: ReportId,
): ReportFilters {
  const report = params.get('report');
  const date = params.get('date');
  const month = params.get('month');
  const from = params.get('from');
  const to = params.get('to');
  const outcome = params.get('outcome');
  const approval = params.get('approval');
  const revision = Number(params.get('revision'));
  const program = params.get('program');
  return {
    report: isReportId(report) ? report : fallbackReport,
    date: isDate(date) ? date : today,
    month: isMonth(month) ? month : today.slice(0, 7),
    from: isDate(from) ? from : addDays(today, -(DEFAULT_RANGE_DAYS - 1)),
    to: isDate(to) ? to : today,
    outcome:
      outcome && (REJECTED_SCAN_OUTCOMES as readonly string[]).includes(outcome)
        ? (outcome as RejectedScanOutcome)
        : null,
    approval:
      approval && (APPROVAL_STATUSES as readonly string[]).includes(approval)
        ? (approval as ApprovalStatus)
        : null,
    revision: Number.isInteger(revision) && revision >= 1 ? revision : null,
    program: program && UUID_RE.test(program) ? program.toLowerCase() : null,
  };
}

/** Search params that describe one report with the filters it uses (nothing else). */
export function filtersToParams(f: ReportFilters): URLSearchParams {
  const p = new URLSearchParams({ report: f.report });
  const def = REPORTS[f.report];
  if (def.period === 'date') p.set('date', f.date);
  if (def.period === 'month') p.set('month', f.month);
  if (def.period === 'range') {
    p.set('from', f.from);
    p.set('to', f.to);
  }
  if (f.report === 'rejected_scans' && f.outcome) p.set('outcome', f.outcome);
  if (f.report === 'corrections_log' && f.approval) p.set('approval', f.approval);
  if (f.report === 'monthly_summary' && f.revision) p.set('revision', String(f.revision));
  if (def.programFilter && f.program) p.set('program', f.program);
  return p;
}

// -------------------------------------------------------------------------------------------------
// Exports (FR-089, API-020)
// -------------------------------------------------------------------------------------------------

/** POST /exports body without the format (chosen in the dialog); distributes over the union. */
export type ExportBody = ExportRequest extends infer U
  ? U extends ExportRequest
    ? Omit<U, 'format'>
    : never
  : never;

/** The POST /exports body for a report and its filters (format added by the dialog). */
export function exportRequest(centerId: string, f: ReportFilters): ExportBody | null {
  const program = f.program ? { program_id: f.program } : {};
  switch (f.report) {
    case 'daily_register':
      return { report: 'daily_register', center_id: centerId, date: f.date, ...program };
    case 'unresolved_visits':
      return { report: 'unresolved_visits', center_id: centerId, ...program };
    case 'corrections_log':
      return {
        report: 'corrections_log',
        center_id: centerId,
        from: f.from,
        to: f.to,
        ...program,
      };
    case 'rejected_scans':
      return {
        report: 'rejected_scans',
        center_id: centerId,
        from: f.from,
        to: f.to,
        ...(f.outcome ? { outcome: f.outcome } : {}),
      };
    case 'monthly_summary':
      return { report: 'monthly_summary', center_id: centerId, month: f.month, ...program };
    case 'changed_after_reporting':
      return { report: 'changed_after_reporting', center_id: centerId, month: f.month };
  }
}

const EXPORT_SLUG: Record<ExportReport, string> = {
  daily_register: 'daily-register',
  unresolved_visits: 'unresolved-visits',
  corrections_log: 'corrections-log',
  rejected_scans: 'rejected-scans',
  monthly_summary: 'monthly-summary',
  changed_after_reporting: 'changed-after-reporting',
};

/** Same rule as the server's file-name parts (reporting/format.ts safeFilePart). */
function safePart(v: string): string {
  return v.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'x';
}

/**
 * Preview of the export file name (DOC-019 §11: CENTER_monthly-summary_YYYY-MM_provisional.csv).
 * The server decides the final name (period of 'unresolved' is today at the center; 'provisional'
 * follows the data at export time).
 */
export function exportFileName(
  centerCode: string,
  req: ExportBody,
  format: 'csv' | 'xlsx',
  provisional: boolean,
  today: string,
): string {
  let period: string;
  switch (req.report) {
    case 'daily_register':
      period = req.date;
      break;
    case 'unresolved_visits':
      period = today;
      break;
    case 'corrections_log':
    case 'rejected_scans':
      period = `${req.from}_${req.to}`;
      break;
    case 'monthly_summary':
    case 'changed_after_reporting':
      period = req.month;
      break;
  }
  return [safePart(centerCode), EXPORT_SLUG[req.report], safePart(period)]
    .concat(provisional ? ['provisional'] : [])
    .join('_')
    .concat(`.${format}`);
}
