import {
  EXPORT_REPORTS,
  EXPORT_SCHEMA_VERSION,
  MONTHLY_SUMMARY_SCHEMA_VERSION,
  type ExportFormat,
  type ExportReport,
  type ExportRequest,
  type ExportResource,
  type ExportsListQuery,
  type ExportsListResponse,
  type HistorySession,
  type Permission,
} from '@bkl/contracts';
import type { AppConfig } from '../../config.ts';
import type { UserPrincipal } from '../../core/auth/types.ts';
import { writeAudit, type AuditEntry } from '../../core/audit/writer.ts';
import { decrypt, encrypt, sha256 } from '../../core/crypto/index.ts';
import { SYSTEM_SCOPE, withTransaction, type Tx } from '../../core/db/tx.ts';
import type { Db } from '../../core/db/pool.ts';
import { AppError, notFound, unprocessable } from '../../core/errors/problem.ts';
import { page } from '../../core/http/pagination.ts';
import type { SettingsService } from '../../core/settings/service.ts';
import { localTime, toIsoWithOffset } from '../../core/time/index.ts';
import {
  centerInfo,
  dayBounds,
  dayRange,
  instantCursor,
  todayAt,
  type CenterInfo,
} from './common.ts';
import {
  CSV_CONTENT_TYPE,
  safeFilePart,
  toCsv,
  toXlsx,
  XLSX_CONTENT_TYPE,
  type CellValue,
  type ExportTable,
} from './format.ts';
import { changedAfterReporting } from '../corrections/changes.ts';
import { hasPermission } from '../../core/rbac/authorize.ts';
import { queryCorrections } from './history.ts';
import { readSummary } from './monthly.ts';
import { dailyRegister, rejectedScans, unresolvedReport } from './reports.ts';

/**
 * Safe exports (WP-C14; FR-088, FR-089, API-020, DATA-021, SEC-009, IMP-017).
 *
 *  - Only users holding `exports.create` (MFA-verified session, IMP-006) AND the report's own read
 *    permission at the center may export; Center Staff cannot (DOC-019 §14). Out-of-scope center 404.
 *  - Every export is logged in export_log (who, when, report, filters, row count, file name) and
 *    audited in the same transaction; the file is stored encrypted and expires after
 *    `export_link_ttl_h` (default 24 h); downloads after expiry are refused and the purge job deletes
 *    the content.
 *  - File names carry center, report, period and 'provisional' (DOC-019 §11:
 *    CENTER_monthly-summary_YYYY-MM_provisional.csv). Files carry schema_version (API-015).
 *  - Downloads are limited to the user who created the export.
 */

export const EXPORT_PURGE_JOB = 'reporting.export_purge';
export const MAX_EXPORT_ROWS = 100_000;

const REPORT_SLUG: Record<ExportReport, string> = {
  daily_register: 'daily-register',
  unresolved_visits: 'unresolved-visits',
  corrections_log: 'corrections-log',
  rejected_scans: 'rejected-scans',
  monthly_summary: 'monthly-summary',
  changed_after_reporting: 'changed-after-reporting',
};

const REPORT_PERMISSION: Record<ExportReport, Permission> = {
  daily_register: 'reports.daily',
  unresolved_visits: 'reports.read',
  corrections_log: 'reports.read',
  rejected_scans: 'reports.read',
  monthly_summary: 'reports.read',
  changed_after_reporting: 'reports.read',
};

export function reportPermission(report: ExportReport): Permission {
  return REPORT_PERMISSION[report];
}

export interface ExportDeps {
  db: Db;
  settings: SettingsService;
  config: AppConfig;
}

interface BuiltReport {
  table: ExportTable;
  period: string;
  provisional: boolean;
  schemaVersion: string;
  filters: Record<string, unknown>;
  meta: Array<[string, CellValue]>;
  /** More rows exist than MAX_EXPORT_ROWS (the export is refused, nothing is stored). */
  truncated: boolean;
}

const fileAad = (exportId: string) => `export_file:${exportId}`;

/**
 * FR-108 (SRS "Times in exports: ISO 8601 with offset; Latin digits"): an instant column is written
 * as ISO 8601 with the center offset, e.g. 2026-12-01T16:05:10+06:00, never as a locale string.
 * Dates are YYYY-MM-DD and the time-of-day columns of the visit registers are local HH:MM
 * (ISO 8601 extended time, read by tools/pilot) next to their date column.
 */
function isoInstant(iso: string | null, tz: string): string | null {
  return iso ? toIsoWithOffset(new Date(iso), tz) : null;
}

function sessionCells(s: HistorySession, tz: string): Record<string, CellValue> {
  return {
    business_date: s.business_date,
    student_name: s.display_name,
    student_number: s.student_number,
    arrival: localTime(new Date(s.arrival.time), tz),
    departure: s.departure ? localTime(new Date(s.departure.time), tz) : null,
    duration_minutes: s.duration_minutes,
    state: s.state,
    source: s.source_mark,
    assisted: s.assisted,
    flags: s.flags.join(' '),
    corrections: s.correction_count,
    session_id: s.session_id,
    student_id: s.student_id,
  };
}

const SESSION_COLUMNS = [
  { key: 'schema_version', header: 'schema_version' },
  { key: 'business_date', header: 'date' },
  { key: 'student_name', header: 'student_name' },
  { key: 'student_number', header: 'student_number' },
  { key: 'arrival', header: 'arrival' },
  { key: 'departure', header: 'departure' },
  { key: 'duration_minutes', header: 'duration_minutes' },
  { key: 'state', header: 'status' },
  { key: 'source', header: 'source' },
  { key: 'assisted', header: 'assisted' },
  { key: 'flags', header: 'flags' },
  { key: 'corrections', header: 'corrections' },
  { key: 'session_id', header: 'session_id' },
  { key: 'student_id', header: 'student_id' },
];

async function buildReport(
  tx: Tx,
  deps: ExportDeps,
  user: UserPrincipal,
  body: ExportRequest,
  center: CenterInfo,
  actor: Pick<AuditEntry, 'actorType' | 'actorId' | 'ipOrDevice' | 'requestId'>,
  now: Date,
  /**
   * Row cap: reports are read with LIMIT `limit` (+1 to detect more), so an oversized export is
   * refused without loading every row into memory first.
   */
  limit: number,
): Promise<BuiltReport> {
  const tz = center.timeZone;
  const sv = EXPORT_SCHEMA_VERSION;
  switch (body.report) {
    case 'daily_register': {
      const r = await dailyRegister(
        tx,
        deps.settings,
        user,
        { center_id: center.centerId, date: body.date, program_id: body.program_id, limit },
        now,
      );
      return {
        table: {
          columns: SESSION_COLUMNS,
          rows: r.items.map((s) => ({ schema_version: sv, ...sessionCells(s, tz) })),
        },
        period: r.business_date,
        provisional: r.provisional,
        schemaVersion: sv,
        filters: { date: r.business_date, ...programFilter(body.program_id) },
        truncated: r.next_cursor !== null,
        meta: [
          ['visits', r.totals.visits],
          ['unique_students', r.totals.unique_students],
          ['unresolved', r.totals.unresolved],
          ['total_minutes', r.totals.total_minutes],
          ['assisted', r.totals.assisted],
          ...programMeta(body.program_id),
        ],
      };
    }
    case 'unresolved_visits': {
      const r = await unresolvedReport(
        tx,
        deps.settings,
        { center_id: center.centerId, program_id: body.program_id, limit },
        now,
      );
      return {
        table: {
          columns: [
            ...SESSION_COLUMNS.slice(0, 5),
            { key: 'state', header: 'status' },
            { key: 'age_days', header: 'age_days' },
            { key: 'age_hours', header: 'age_hours' },
            { key: 'reasons', header: 'reasons' },
            { key: 'session_id', header: 'session_id' },
            { key: 'student_id', header: 'student_id' },
          ],
          rows: r.items.map((s) => ({
            schema_version: sv,
            ...sessionCells(s, tz),
            age_days: s.age_days,
            age_hours: s.age_hours,
            reasons: s.reasons.join(' '),
          })),
        },
        period: todayAt(tz, now),
        provisional: r.total > 0,
        schemaVersion: sv,
        filters: { as_of: todayAt(tz, now), ...programFilter(body.program_id) },
        truncated: r.next_cursor !== null,
        meta: [['unresolved', r.total], ...programMeta(body.program_id)],
      };
    }
    case 'corrections_log': {
      const range = dayRange(body, tz);
      const { start, end } = dayBounds(range.from, range.to, tz);
      const r = await queryCorrections(
        tx,
        { centerId: center.centerId, start, end, programId: body.program_id },
        { limit },
      );
      return {
        table: {
          columns: [
            { key: 'schema_version', header: 'schema_version' },
            { key: 'created_at', header: 'corrected_at' },
            { key: 'business_date', header: 'record_date' },
            { key: 'student_name', header: 'student_name' },
            { key: 'type', header: 'type' },
            { key: 'before', header: 'before' },
            { key: 'after', header: 'after' },
            { key: 'reason_code', header: 'reason' },
            { key: 'note', header: 'note' },
            { key: 'source', header: 'source' },
            { key: 'source_ref', header: 'source_ref' },
            { key: 'actor', header: 'corrected_by' },
            { key: 'approval_status', header: 'approval' },
            { key: 'approver', header: 'approved_by' },
            { key: 'decided_at', header: 'decided_at' },
            { key: 'period_state', header: 'period_state' },
            { key: 'correction_id', header: 'correction_id' },
            { key: 'session_id', header: 'session_id' },
          ],
          rows: r.items.map((c) => ({
            schema_version: sv,
            created_at: isoInstant(c.created_at, tz),
            business_date: c.business_date,
            student_name: c.student_display_name,
            type: c.type,
            before: JSON.stringify(c.before),
            after: JSON.stringify(c.after),
            reason_code: c.reason_code,
            note: c.note,
            source: c.source,
            source_ref: c.source_ref,
            actor: c.actor?.display_name ?? null,
            approval_status: c.approval_status,
            approver: c.approver?.display_name ?? null,
            decided_at: isoInstant(c.decided_at, tz),
            period_state: c.period_state,
            correction_id: c.correction_id,
            session_id: c.session_id,
          })),
        },
        period: `${range.from}_${range.to}`,
        provisional: r.items.some((c) => c.approval_status === 'pending'),
        schemaVersion: sv,
        filters: { from: range.from, to: range.to, ...programFilter(body.program_id) },
        truncated: r.next_cursor !== null,
        meta: [['corrections', r.items.length], ...programMeta(body.program_id)],
      };
    }
    case 'rejected_scans': {
      const r = await rejectedScans(tx, deps.settings, user, {
        center_id: center.centerId,
        from: body.from,
        to: body.to,
        outcome: body.outcome,
        limit,
      });
      return {
        table: {
          columns: [
            { key: 'schema_version', header: 'schema_version' },
            { key: 'occurred_at', header: 'time' },
            { key: 'device', header: 'station' },
            { key: 'outcome', header: 'outcome' },
            { key: 'reason', header: 'reason' },
            { key: 'value_masked', header: 'code_masked' },
            { key: 'offline', header: 'offline' },
            { key: 'scan_id', header: 'scan_id' },
          ],
          rows: r.items.map((x) => ({
            schema_version: sv,
            occurred_at: isoInstant(x.occurred_at, tz),
            device: x.device_label,
            outcome: x.outcome,
            reason: x.reason,
            value_masked: x.value_masked,
            offline: x.offline,
            scan_id: x.scan_id,
          })),
        },
        period: `${r.from}_${r.to}`,
        provisional: false,
        schemaVersion: sv,
        filters: { from: r.from, to: r.to, ...(body.outcome ? { outcome: body.outcome } : {}) },
        truncated: r.next_cursor !== null,
        meta: Object.entries(r.counts),
      };
    }
    case 'monthly_summary': {
      const r = await readSummary(tx, deps.settings, center.centerId, body.month, {
        programId: body.program_id,
        limit,
        trigger: 'export',
        actor,
      });
      return {
        table: {
          columns: [
            { key: 'schema_version', header: 'schema_version' },
            { key: 'month', header: 'month' },
            { key: 'revision', header: 'revision' },
            { key: 'student_name', header: 'student_name' },
            { key: 'student_number', header: 'student_number' },
            { key: 'attended_days', header: 'attended_days' },
            { key: 'sessions', header: 'sessions' },
            { key: 'total_minutes', header: 'total_minutes' },
            { key: 'unresolved', header: 'unresolved' },
            { key: 'provisional', header: 'provisional' },
            { key: 'student_id', header: 'student_id' },
            { key: 'generated_at', header: 'generated_at' },
          ],
          rows: r.items.map((i) => ({
            schema_version: MONTHLY_SUMMARY_SCHEMA_VERSION,
            month: r.month,
            revision: r.revision,
            student_name: i.display_name,
            student_number: i.student_number,
            attended_days: i.attended_days,
            sessions: i.sessions,
            total_minutes: i.total_minutes,
            unresolved: i.unresolved,
            provisional: i.provisional,
            student_id: i.student_id,
            generated_at: isoInstant(r.generated_at, tz),
          })),
        },
        period: r.month,
        provisional: r.provisional,
        schemaVersion: MONTHLY_SUMMARY_SCHEMA_VERSION,
        filters: { month: r.month, revision: r.revision, ...programFilter(body.program_id) },
        truncated: r.next_cursor !== null,
        meta: [
          ['revision', r.revision],
          ['generated_at', isoInstant(r.generated_at, tz)],
          ['status', r.status],
          ['period_state', r.period_state],
          ['students', r.totals.students],
          ['unresolved', r.totals.unresolved],
          ['count_incomplete_as_attended', r.count_incomplete_as_attended],
          ...programMeta(body.program_id),
        ],
      };
    }
    case 'changed_after_reporting': {
      // FR-090: every correction applied to the month while it was locked. Exporters hold
      // reports.read at the center; the name and number follow the same rule as the report.
      // One keyset page of `limit` rows (the query reads limit + 1 to detect more): an oversized
      // month is truncated like the other exports instead of being read whole into memory.
      const r = await changedAfterReporting(tx, deps, {
        centerId: center.centerId,
        month: body.month,
        limit,
        showStudent: hasPermission(user, 'attendance.read', center.centerId),
      });
      const rows = r.items;
      return {
        table: {
          columns: [
            { key: 'schema_version', header: 'schema_version' },
            { key: 'applied_at', header: 'applied_at' },
            { key: 'business_date', header: 'record_date' },
            { key: 'student_name', header: 'student_name' },
            { key: 'student_number', header: 'student_number' },
            { key: 'type', header: 'type' },
            { key: 'before', header: 'before' },
            { key: 'after', header: 'after' },
            { key: 'reason_code', header: 'reason' },
            { key: 'note', header: 'note' },
            { key: 'source', header: 'source' },
            { key: 'actor', header: 'corrected_by' },
            { key: 'approval_status', header: 'approval' },
            { key: 'approver', header: 'approved_by' },
            { key: 'decided_at', header: 'decided_at' },
            { key: 'correction_id', header: 'correction_id' },
            { key: 'session_id', header: 'session_id' },
            { key: 'student_id', header: 'student_id' },
          ],
          rows: rows.map((c) => ({
            schema_version: sv,
            applied_at: isoInstant(c.application?.applied_at ?? null, tz),
            business_date: c.business_date,
            student_name: c.student_display_name,
            student_number: c.student_number,
            type: c.type,
            before: JSON.stringify(c.before),
            after: JSON.stringify(c.after),
            reason_code: c.reason_code,
            note: c.note,
            source: c.source,
            actor: c.actor_name,
            approval_status: c.approval_status,
            approver: c.approval?.approver_name ?? null,
            decided_at: isoInstant(c.approval?.decided_at ?? null, tz),
            correction_id: c.correction_id,
            session_id: c.application?.session_id ?? c.session_id,
            student_id: c.student_id,
          })),
        },
        period: body.month,
        provisional: false,
        schemaVersion: sv,
        filters: { month: body.month },
        truncated: r.next_cursor !== null,
        meta: [['changes', rows.length]],
      };
    }
  }
}

/** Filters recorded in export_log for a program-filtered export (DOC-019 §12). */
function programFilter(programId: string | undefined): Record<string, unknown> {
  return programId ? { program_id: programId } : {};
}

function programMeta(programId: string | undefined): Array<[string, CellValue]> {
  return programId ? [['program_id', programId]] : [];
}

interface ExportLogRow {
  export_id: string;
  user_id: string;
  center_id: string;
  report: ExportReport;
  filters: Record<string, unknown>;
  format: ExportFormat;
  schema_version: string;
  row_count: number;
  file_name: string;
  provisional: boolean;
  created_at: Date;
  expires_at: Date;
  download_count: number;
  purged_at: Date | null;
}

const LOG_COLUMNS = `export_id, user_id, center_id, report, filters, format, schema_version, row_count,
  file_name, provisional, created_at, expires_at, download_count, purged_at`;

function toResource(r: ExportLogRow, now: Date): ExportResource {
  const expired = r.purged_at !== null || r.expires_at.getTime() <= now.getTime();
  return {
    export_id: r.export_id,
    report: r.report,
    center_id: r.center_id,
    format: r.format,
    schema_version: r.schema_version,
    filters: r.filters,
    file_name: r.file_name,
    row_count: r.row_count,
    provisional: r.provisional,
    created_at: r.created_at.toISOString(),
    expires_at: r.expires_at.toISOString(),
    expired,
    download_count: r.download_count,
    download_url: expired ? null : `/api/v1/exports/${r.export_id}/file`,
  };
}

/**
 * FR-115 / DOC-051 export ledger: for monthly_summary exports, the month's current revision and
 * whether it is newer than the exported one ("Changed after export"). One query for the whole page.
 */
async function withRevisionStatus(tx: Tx, resources: ExportResource[]): Promise<ExportResource[]> {
  const monthly = resources.filter(
    (r) => r.report === 'monthly_summary' && typeof r.filters.month === 'string',
  );
  if (monthly.length === 0) return resources;
  const { rows } = await tx.query<{ center_id: string; month: string; latest: number }>(
    `SELECT k.center_id, k.month, max(m.revision)::int AS latest
       FROM unnest($1::uuid[], $2::text[]) AS k (center_id, month)
       JOIN monthly_summary_run m ON m.center_id = k.center_id AND m.month = k.month
      GROUP BY k.center_id, k.month`,
    [monthly.map((r) => r.center_id), monthly.map((r) => r.filters.month as string)],
  );
  const latest = new Map(rows.map((r) => [`${r.center_id}|${r.month}`, r.latest]));
  return resources.map((r) => {
    if (r.report !== 'monthly_summary' || typeof r.filters.month !== 'string') return r;
    const current = latest.get(`${r.center_id}|${r.filters.month}`) ?? null;
    const exported = typeof r.filters.revision === 'number' ? r.filters.revision : null;
    return {
      ...r,
      latest_revision: current,
      changed_after_export: current !== null && exported !== null && current > exported,
    };
  });
}

/** POST /exports: build, store (encrypted), log and audit one export in one transaction. */
export async function createExport(
  tx: Tx,
  deps: ExportDeps,
  user: UserPrincipal,
  body: ExportRequest,
  actor: Pick<AuditEntry, 'actorType' | 'actorId' | 'ipOrDevice' | 'requestId'>,
  now: Date = new Date(),
  maxRows: number = MAX_EXPORT_ROWS,
): Promise<ExportResource> {
  const center = await centerInfo(tx, body.center_id);
  const built = await buildReport(tx, deps, user, body, center, actor, now, maxRows);
  if (built.truncated || built.table.rows.length > maxRows) {
    throw unprocessable(
      `The export has more than ${maxRows} rows; choose a shorter period`,
      undefined,
      'export_too_large',
    );
  }
  const fileName = [
    safeFilePart(center.code),
    REPORT_SLUG[body.report],
    safeFilePart(built.period),
    ...(built.provisional ? ['provisional'] : []),
  ]
    .join('_')
    .concat(`.${body.format}`);
  const content =
    body.format === 'csv'
      ? toCsv(built.table)
      : await toXlsx(built.table, {
          title: `${center.code} ${REPORT_SLUG[body.report]} ${built.period}${built.provisional ? ' (provisional)' : ''}`,
          entries: [
            ['schema_version', built.schemaVersion],
            ['center', center.code],
            ['report', body.report],
            ['period', built.period],
            ['provisional', built.provisional],
            ['generated_at', toIsoWithOffset(now, center.timeZone)],
            ['rows', built.table.rows.length],
            ...built.meta,
          ],
        });
  const ttlHours = (await deps.settings.resolve(tx, body.center_id)).values.export_link_ttl_h;
  const { rows } = await tx.query<ExportLogRow>(
    `INSERT INTO export_log (user_id, center_id, report, filters, format, schema_version, row_count,
                             file_name, file_sha256, storage_ref, provisional, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'export_file', $10, now() + make_interval(hours => $11))
     RETURNING ${LOG_COLUMNS}`,
    [
      user.userId,
      body.center_id,
      body.report,
      JSON.stringify(built.filters),
      body.format,
      built.schemaVersion,
      built.table.rows.length,
      fileName,
      sha256(content),
      built.provisional,
      ttlHours,
    ],
  );
  const log = rows[0]!;
  await tx.query(
    `INSERT INTO export_file (export_id, center_id, content_type, byte_size, content_enc)
     VALUES ($1, $2, $3, $4, $5)`,
    [
      log.export_id,
      body.center_id,
      body.format === 'csv' ? CSV_CONTENT_TYPE : XLSX_CONTENT_TYPE,
      content.length,
      encrypt(deps.config.secrets.dataEncryptionKey, content, fileAad(log.export_id)),
    ],
  );
  await writeAudit(tx, {
    ...actor,
    action: 'export.created',
    objectType: 'export',
    objectId: log.export_id,
    objectRef: fileName.slice(0, 120),
    centerId: body.center_id,
    after: {
      report: body.report,
      format: body.format,
      filters: built.filters,
      row_count: log.row_count,
      provisional: built.provisional,
      expires_at: log.expires_at.toISOString(),
    },
  });
  return toResource(log, now);
}

/** An export of the caller (other users' exports are 404; DSR / audit exports are not listed here). */
async function ownExport(tx: Tx, user: UserPrincipal, exportId: string): Promise<ExportLogRow> {
  const { rows } = await tx.query<ExportLogRow>(
    `SELECT ${LOG_COLUMNS} FROM export_log
      WHERE export_id = $1 AND user_id = $2 AND report = ANY ($3::text[])`,
    [exportId, user.userId, EXPORT_REPORTS],
  );
  const r = rows[0];
  if (!r) throw notFound();
  return r;
}

export async function getExport(
  tx: Tx,
  user: UserPrincipal,
  exportId: string,
  authorize: (centerId: string) => void,
): Promise<ExportResource> {
  const r = await ownExport(tx, user, exportId);
  authorize(r.center_id);
  return (await withRevisionStatus(tx, [toResource(r, new Date())]))[0]!;
}

export async function listExports(
  tx: Tx,
  user: UserPrincipal,
  q: ExportsListQuery,
): Promise<ExportsListResponse> {
  const params: unknown[] = [user.userId, EXPORT_REPORTS];
  const where = ['user_id = $1', 'report = ANY ($2::text[])'];
  if (!q.include_expired) where.push('purged_at IS NULL AND expires_at > now()');
  const cursor = instantCursor(q.cursor);
  if (cursor) {
    params.push(String(cursor.k), cursor.id);
    where.push(
      `(created_at, export_id) < ($${params.length - 1}::timestamptz, $${params.length}::uuid)`,
    );
  }
  params.push(q.limit + 1);
  const { rows } = await tx.query<ExportLogRow>(
    `SELECT ${LOG_COLUMNS} FROM export_log WHERE ${where.join(' AND ')}
      ORDER BY created_at DESC, export_id DESC LIMIT $${params.length}`,
    params,
  );
  const now = new Date();
  const p = page(rows, q.limit, (r) => ({ k: r.created_at.toISOString(), id: r.export_id }));
  return {
    items: await withRevisionStatus(
      tx,
      p.items.map((r) => toResource(r, now)),
    ),
    next_cursor: p.next_cursor,
  };
}

export interface DownloadedFile {
  fileName: string;
  contentType: string;
  content: Buffer;
}

/** GET /exports/{id}/file: the file while the export has not expired; every download is audited. */
export async function downloadExport(
  tx: Tx,
  deps: ExportDeps,
  user: UserPrincipal,
  exportId: string,
  authorize: (centerId: string) => void,
  actor: Pick<AuditEntry, 'actorType' | 'actorId' | 'ipOrDevice' | 'requestId'>,
): Promise<DownloadedFile> {
  const log = await ownExport(tx, user, exportId);
  authorize(log.center_id);
  const { rows: live } = await tx.query<{ expired: boolean }>(
    `SELECT (purged_at IS NOT NULL OR expires_at <= now()) AS expired FROM export_log WHERE export_id = $1`,
    [exportId],
  );
  const { rows } = await tx.query<{ content_type: string; content_enc: Buffer }>(
    `SELECT content_type, content_enc FROM export_file WHERE export_id = $1`,
    [exportId],
  );
  const file = rows[0];
  if (live[0]?.expired || !file) {
    throw new AppError('not-found', {
      detail: 'This export has expired. Create a new export.',
      code: 'export_expired',
    });
  }
  const content = decrypt(
    deps.config.secrets.dataEncryptionKey,
    file.content_enc,
    fileAad(exportId),
  );
  // Concurrent downloads: the counter is incremented atomically and the audit records its new value.
  const { rows: counted } = await tx.query<{ download_count: number }>(
    `UPDATE export_log SET download_count = download_count + 1, last_downloaded_at = now()
      WHERE export_id = $1 RETURNING download_count`,
    [exportId],
  );
  await writeAudit(tx, {
    ...actor,
    action: 'export.downloaded',
    objectType: 'export',
    objectId: exportId,
    objectRef: log.file_name.slice(0, 120),
    centerId: log.center_id,
    after: { download_count: counted[0]?.download_count ?? log.download_count + 1 },
  });
  return { fileName: log.file_name, contentType: file.content_type, content };
}

/**
 * Purge job: delete the stored content of every expired export and mark the log row purged. The
 * export_log row itself stays (access log, DATA-021; retention_export_log_days).
 */
export async function purgeExpiredExports(db: Db, now: Date = new Date()): Promise<number> {
  return withTransaction(db, SYSTEM_SCOPE, async (tx) => {
    const { rows } = await tx.query<{ export_id: string; center_id: string | null }>(
      `DELETE FROM export_file f
        USING export_log l
        WHERE l.export_id = f.export_id AND l.expires_at <= $1
        RETURNING f.export_id, f.center_id`,
      [now],
    );
    if (rows.length === 0) return 0;
    await tx.query(
      `UPDATE export_log SET purged_at = $2 WHERE export_id = ANY ($1::uuid[]) AND purged_at IS NULL`,
      [rows.map((r) => r.export_id), now],
    );
    const byCenter = new Map<string | null, string[]>();
    for (const r of rows) {
      const list = byCenter.get(r.center_id) ?? [];
      list.push(r.export_id);
      byCenter.set(r.center_id, list);
    }
    for (const [centerId, ids] of byCenter) {
      await writeAudit(tx, {
        actorType: 'system',
        actorId: null,
        action: 'export.purged',
        objectType: 'export',
        centerId,
        after: { count: ids.length, export_ids: ids.slice(0, 50) },
      });
    }
    return rows.length;
  });
}
