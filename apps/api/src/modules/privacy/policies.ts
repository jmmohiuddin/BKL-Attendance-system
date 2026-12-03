import type { RetentionPoliciesResponse, SettingValues } from '@bkl/contracts';
import { SETTINGS } from '@bkl/contracts';
import type { Tx } from '../../core/db/tx.ts';
import { effectiveMode } from './retention.ts';

/**
 * Retention schedule as configured (DATA-019 "retention set per data type", NFR-109 configuration
 * review, TC-DATA-010, TC-NFR-055) with the last runs of the core housekeeping jobs that apply the
 * short technical retentions (live feed, idempotency keys, staff sessions, sign-in attempts).
 */

const CORE_JOBS = [
  'core.live_feed_purge',
  'core.idempotency_expiry',
  'core.session_cleanup',
  'core.login_attempt_purge',
  'core.job_purge',
] as const;

export async function retentionPolicies(
  tx: Tx,
  values: SettingValues,
): Promise<RetentionPoliciesResponse> {
  const mode = effectiveMode(values);
  const auditYears = Math.max(values.retention_audit_years, values.retention_attendance_years);
  const policies: RetentionPoliciesResponse['policies'] = [
    {
      policy: 'rejected_scans',
      data: 'raw_scan_event (outcomes other than arrival/departure)',
      setting_key: 'retention_rejected_scans_days',
      period: values.retention_rejected_scans_days,
      unit: 'days',
      mode,
      executed_by: 'privacy.retention',
      provisional: SETTINGS.retention_rejected_scans_days.provisional,
      note: 'BR-ATT-034; owner-only ledger purge; scans still referenced by other evidence are kept',
    },
    {
      policy: 'audit_events',
      data: 'audit_event (oldest part of the hash chain)',
      setting_key: 'retention_audit_years',
      period: auditYears,
      unit: 'years',
      mode,
      executed_by: 'privacy.retention',
      provisional: SETTINGS.retention_audit_years.provisional,
      note: 'NFR-109 / OQ-016: never shorter than attendance retention; audit rows are never edited',
    },
    {
      policy: 'station_status_log',
      data: 'station_status_log (heartbeats, readiness history)',
      setting_key: 'retention_station_log_days',
      period: values.retention_station_log_days,
      unit: 'days',
      mode,
      executed_by: 'privacy.retention',
      provisional: SETTINGS.retention_station_log_days.provisional,
      note: 'DOC-013 §18 application logs 30-90 days',
    },
    {
      policy: 'export_log',
      data: 'export_log (export / access log)',
      setting_key: 'retention_export_log_days',
      period: values.retention_export_log_days,
      unit: 'days',
      mode,
      executed_by: 'privacy.retention',
      provisional: SETTINGS.retention_export_log_days.provisional,
      note: 'At least 1 year; stored export files expire with the download link (reporting module)',
    },
    {
      policy: 'attendance_archive',
      data: 'attendance_event, attendance_session, correction, monthly_summary',
      setting_key: 'retention_attendance_years',
      period: values.retention_attendance_years,
      unit: 'years',
      mode: 'report',
      executed_by: 'privacy.retention',
      provisional: SETTINGS.retention_attendance_years.provisional,
      note: 'Counted only: "3 years online, then archive" awaits the archive decision (CNF-27, OQ-016)',
    },
    {
      policy: 'live_feed',
      data: 'live_feed (SSE replay)',
      setting_key: 'live_feed_retention_h',
      period: values.live_feed_retention_h,
      unit: 'hours',
      mode: 'purge',
      executed_by: 'core.housekeeping',
      provisional: SETTINGS.live_feed_retention_h.provisional,
      note: 'core.live_feed_purge, hourly',
    },
    {
      policy: 'idempotency_keys',
      data: 'idempotency_key',
      setting_key: 'idempotency_ttl_h',
      period: values.idempotency_ttl_h,
      unit: 'hours',
      mode: 'purge',
      executed_by: 'core.housekeeping',
      provisional: SETTINGS.idempotency_ttl_h.provisional,
      note: 'core.idempotency_expiry, hourly',
    },
    {
      policy: 'staff_sessions',
      data: 'staff_session (ended sessions)',
      setting_key: null,
      period: 90,
      unit: 'days',
      mode: 'purge',
      executed_by: 'core.housekeeping',
      provisional: true,
      note: 'core.session_cleanup; period fixed in the core job',
    },
    {
      policy: 'login_attempts',
      data: 'login_attempt',
      setting_key: null,
      period: 90,
      unit: 'days',
      mode: 'purge',
      executed_by: 'core.housekeeping',
      provisional: true,
      note: 'core.login_attempt_purge; sign-ins remain in the audit log',
    },
  ];
  const { rows } = await tx.query<{
    name: string;
    status: string;
    finished_at: Date | null;
    result: unknown;
  }>(
    `SELECT DISTINCT ON (name) name, status, finished_at, result
       FROM job WHERE name = ANY($1::text[]) AND status IN ('succeeded', 'failed', 'dead')
      ORDER BY name, coalesce(finished_at, created_at) DESC`,
    [CORE_JOBS],
  );
  return {
    purge_enabled: values.retention_purge_enabled,
    policies,
    last_runs: rows.map((r) => ({
      job: r.name,
      status: r.status,
      finished_at: r.finished_at ? r.finished_at.toISOString() : null,
      result: r.result,
    })),
  };
}
