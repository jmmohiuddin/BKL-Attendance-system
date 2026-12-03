import type { FastifyBaseLogger } from 'fastify';
import {
  RETENTION_POLICIES,
  type RetentionMode,
  type RetentionPolicy,
  type SettingValues,
} from '@bkl/contracts';
import { writeAudit } from '../../core/audit/index.ts';
import { quoteIdent, type Db } from '../../core/db/pool.ts';
import { SYSTEM_SCOPE, withTransaction, type Tx } from '../../core/db/tx.ts';
import type { SettingsService } from '../../core/settings/service.ts';
import { localMonth, zonedLocalToInstant } from '../../core/time/index.ts';

/**
 * Retention jobs (DATA-019, NFR-060, NFR-109, OPS-027, BR-ATT-034, DOC-013 §18, DOC-017 §17).
 *
 * Every period is configuration (IMP-019: placeholders until BKL and counsel decide, OQ-016), and the
 * job only deletes once `retention_purge_enabled` is ON (OPS-027 "run monthly once BKL sets periods");
 * until then each run REPORTS what it would remove. Every policy run is recorded in `retention_run`
 * and audited in the same transaction as its change.
 *
 * Ledger tables (raw_scan_event, audit_event) are append-only for the application role: rows leave
 * them only through the owner connection with `bkl.retention_purge = 'on'` set for the transaction
 * (migrations 0001/0005, bkl_reject_ledger_change). The application role never gains DELETE.
 *
 *  - rejected_scans     : non-attendance scans older than retention_rejected_scans_days (BR-ATT-034),
 *                         except scans other evidence still points to (re-interpretations, an
 *                         attendance event, a correction's targets or any foreign key).
 *  - audit_events       : audit rows older than max(retention_audit_years, retention_attendance_years)
 *                         - audit lives at least as long as the records it explains - removed only as
 *                         a prefix in global seq order. seq increases along every hash chain (one per
 *                         center plus the global chain, migration 0160), so this removes a prefix of
 *                         each chain; verification anchors each chain on its first kept row and a
 *                         chain whose rows are all gone keeps only its head (modules/audit verifyAll).
 *  - station_status_log : station heartbeats and status history older than retention_station_log_days.
 *  - export_log         : export access-log rows older than retention_export_log_days whose download
 *                         has expired and whose stored file is gone (the reporting module purges files).
 *  - attendance_archive : attendance older than retention_attendance_years is COUNTED only. The policy is
 *                         "3 years online, then archive" and the archive is not designed or approved
 *                         (CNF-27, OQ-016), so nothing is deleted (blocked on BKL / counsel).
 *
 * live_feed (24 h), idempotency keys, staff sessions and sign-in attempts are purged by the core
 * housekeeping jobs; the retention report shows their last runs.
 */

export interface RetentionDeps {
  /** Application-role pool (bkl_app). */
  db: Db;
  /** Owner-role pool for ledger purges; created lazily (DATABASE_MIGRATION_URL). */
  ownerDb: () => Db;
  settings: SettingsService;
  log?: FastifyBaseLogger;
}

export interface RetentionRunResult {
  run_id: string;
  policy: RetentionPolicy;
  mode: RetentionMode;
  cutoff: string;
  rows_affected: number;
  eligible: number;
  status: 'succeeded' | 'failed';
  error?: string;
}

export interface RetentionOptions {
  now?: Date;
  /** Force report-only even when purging is enabled. */
  mode?: RetentionMode;
  trigger: 'schedule' | 'manual' | 'test';
  requestedBy?: string | null;
}

interface PolicyPlan {
  policy: RetentionPolicy;
  /** Delete in this mode; 'report' policies never delete. */
  mode: RetentionMode;
  cutoff: Date;
  /** Owner connection required (append-only ledger). */
  owner: boolean;
  /** SQL predicate on alias `t` selecting the rows that may go, with $1 = cutoff. */
  table: string;
  key: string;
  /** Skip rows other tables still reference (always, except for a count-only report). */
  checkReferences: boolean;
  where: string;
  note: string;
  setting: Record<string, unknown>;
}

const DAY_MS = 86_400_000;

function yearsBefore(now: Date, years: number): Date {
  const d = new Date(now.getTime());
  d.setUTCFullYear(d.getUTCFullYear() - years);
  return d;
}

/** Rows still referenced by a foreign key from another table are never removed. */
async function referencedExclusions(tx: Tx, table: string, key: string): Promise<string> {
  const { rows } = await tx.query<{ tbl: string; col: string }>(
    `SELECT c.conrelid::regclass::text AS tbl, a.attname AS col
       FROM pg_constraint c
       JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
       JOIN pg_attribute k ON k.attrelid = c.confrelid AND k.attnum = c.confkey[1]
      WHERE c.contype = 'f' AND c.confrelid = $1::regclass AND array_length(c.conkey, 1) = 1
        AND k.attname = $2 AND c.conrelid <> c.confrelid
      ORDER BY 1, 2`,
    [table, key],
  );
  return rows
    .map((r) => {
      // regclass::text is already quoted where needed; reject anything unexpected.
      if (!/^("[^"]+"|[a-z_][a-z0-9_]*)(\.("[^"]+"|[a-z_][a-z0-9_]*))?$/.test(r.tbl)) {
        throw new Error('unexpected referencing table name');
      }
      return ` AND NOT EXISTS (SELECT 1 FROM ${r.tbl} x WHERE x.${quoteIdent(r.col)} = t.${quoteIdent(key)})`;
    })
    .join('');
}

export function retentionPlans(
  values: SettingValues,
  now: Date,
  mode: RetentionMode,
): PolicyPlan[] {
  const auditYears = Math.max(values.retention_audit_years, values.retention_attendance_years);
  return [
    {
      policy: 'rejected_scans',
      mode,
      checkReferences: true,
      cutoff: new Date(now.getTime() - values.retention_rejected_scans_days * DAY_MS),
      owner: true,
      table: 'raw_scan_event',
      key: 'scan_id',
      where: `t.outcome NOT IN ('arrival', 'departure') AND t.recorded_at < $1
              AND NOT EXISTS (SELECT 1 FROM correction c WHERE c.target_ids @> ARRAY[t.scan_id])`,
      note: 'BR-ATT-034: rejected scans kept shorter than attendance',
      setting: { retention_rejected_scans_days: values.retention_rejected_scans_days },
    },
    {
      policy: 'audit_events',
      mode,
      checkReferences: true,
      cutoff: yearsBefore(now, auditYears),
      owner: true,
      table: 'audit_event',
      key: 'audit_id',
      // Prefix only (of every chain, as seq increases along each chain): everything before the first
      // row that is still inside the period, and never the newest row (it anchors the global order).
      where: `t.seq < coalesce((SELECT min(seq) FROM audit_event WHERE occurred_at >= $1),
                               (SELECT max(seq) FROM audit_event))`,
      note: 'NFR-109: audit kept at least as long as the records it explains (OQ-016)',
      setting: {
        retention_audit_years: values.retention_audit_years,
        retention_attendance_years: values.retention_attendance_years,
        effective_years: auditYears,
      },
    },
    {
      policy: 'station_status_log',
      mode,
      checkReferences: true,
      cutoff: new Date(now.getTime() - values.retention_station_log_days * DAY_MS),
      owner: false,
      table: 'station_status_log',
      key: 'id',
      where: 't.at < $1',
      note: 'DOC-013 §18: application and station logs 30-90 days',
      setting: { retention_station_log_days: values.retention_station_log_days },
    },
    {
      policy: 'export_log',
      mode,
      checkReferences: true,
      cutoff: new Date(now.getTime() - values.retention_export_log_days * DAY_MS),
      owner: false,
      table: 'export_log',
      key: 'export_id',
      where: 't.created_at < $1 AND t.expires_at < now()',
      note: 'DOC-013 §18: export / access log at least 1 year',
      setting: { retention_export_log_days: values.retention_export_log_days },
    },
    {
      policy: 'attendance_archive',
      mode: 'report',
      checkReferences: false,
      cutoff: yearsBefore(now, values.retention_attendance_years),
      owner: false,
      table: 'attendance_event',
      key: 'attendance_event_id',
      where: 't.effective_time < $1',
      note: 'DOC-013 §18 "3 years online, then archive": archive not approved (CNF-27, OQ-016); counted only',
      setting: { retention_attendance_years: values.retention_attendance_years },
    },
  ];
}

async function loadSettings(deps: RetentionDeps): Promise<SettingValues> {
  return withTransaction(
    deps.db,
    SYSTEM_SCOPE,
    async (tx) => (await deps.settings.resolve(tx, null)).values,
    {
      readOnly: true,
    },
  );
}

async function runPolicy(
  deps: RetentionDeps,
  plan: PolicyPlan,
  opts: RetentionOptions,
): Promise<RetentionRunResult> {
  const runId = await withTransaction(deps.db, SYSTEM_SCOPE, async (tx) => {
    const { rows } = await tx.query<{ run_id: string }>(
      `INSERT INTO retention_run (policy, cutoff, status, detail)
       VALUES ($1, $2, 'running', $3) RETURNING run_id`,
      [plan.policy, plan.cutoff, JSON.stringify({ mode: plan.mode, trigger: opts.trigger })],
    );
    return rows[0]!.run_id;
  });
  const db = plan.owner && plan.mode === 'purge' ? deps.ownerDb() : deps.db;
  try {
    const result = await withTransaction(
      db,
      { ...SYSTEM_SCOPE, actor: 'system:retention' },
      async (tx) => {
        if (plan.owner && plan.mode === 'purge') {
          await tx.query(`SELECT set_config('bkl.retention_purge', 'on', true)`);
        }
        const exclusions = plan.checkReferences
          ? await referencedExclusions(tx, plan.table, plan.key)
          : '';
        const predicate = `${plan.where}${exclusions}`;
        const { rows: counted } = await tx.query<{ n: number }>(
          `SELECT count(*)::int AS n FROM ${quoteIdent(plan.table)} t WHERE ${predicate}`,
          [plan.cutoff],
        );
        const eligible = counted[0]!.n;
        let deleted = 0;
        if (plan.mode === 'purge' && eligible > 0) {
          const del = await tx.query(`DELETE FROM ${quoteIdent(plan.table)} t WHERE ${predicate}`, [
            plan.cutoff,
          ]);
          deleted = del.rowCount ?? 0;
        }
        const detail = {
          mode: plan.mode,
          trigger: opts.trigger,
          eligible,
          settings: plan.setting,
          note: plan.note,
          ...(plan.owner ? { path: 'owner_retention_purge' } : {}),
        };
        await tx.query(
          `UPDATE retention_run SET status = 'succeeded', rows_affected = $2, detail = $3, finished_at = now()
            WHERE run_id = $1`,
          [runId, deleted, JSON.stringify(detail)],
        );
        await writeAudit(tx, {
          actorType: opts.requestedBy ? 'user' : 'system',
          actorId: opts.requestedBy ?? null,
          action: plan.mode === 'purge' ? 'retention.purged' : 'retention.reported',
          objectType: 'retention_run',
          objectId: runId,
          after: {
            policy: plan.policy,
            cutoff: plan.cutoff.toISOString(),
            rows_affected: deleted,
            eligible,
            mode: plan.mode,
            trigger: opts.trigger,
          },
        });
        return { deleted, eligible };
      },
      { retries: 1 },
    );
    return {
      run_id: runId,
      policy: plan.policy,
      mode: plan.mode,
      cutoff: plan.cutoff.toISOString(),
      rows_affected: result.deleted,
      eligible: result.eligible,
      status: 'succeeded',
    };
  } catch (err) {
    const message = (err as Error).message.slice(0, 300);
    deps.log?.error({ policy: plan.policy, err: { message } }, 'retention policy failed');
    await withTransaction(deps.db, SYSTEM_SCOPE, async (tx) => {
      await tx.query(
        `UPDATE retention_run SET status = 'failed', detail = detail || $2::jsonb, finished_at = now()
          WHERE run_id = $1`,
        [runId, JSON.stringify({ error: message })],
      );
      await writeAudit(tx, {
        actorType: opts.requestedBy ? 'user' : 'system',
        actorId: opts.requestedBy ?? null,
        action: 'retention.failed',
        objectType: 'retention_run',
        objectId: runId,
        after: { policy: plan.policy, mode: plan.mode, error: message },
      });
    }).catch(() => undefined);
    return {
      run_id: runId,
      policy: plan.policy,
      mode: plan.mode,
      cutoff: plan.cutoff.toISOString(),
      rows_affected: 0,
      eligible: 0,
      status: 'failed',
      error: message,
    };
  }
}

/** Configured mode: purge only when BKL has switched purging on and the caller did not ask to report. */
export function effectiveMode(values: SettingValues, requested?: RetentionMode): RetentionMode {
  if (requested === 'report') return 'report';
  return values.retention_purge_enabled ? 'purge' : 'report';
}

/** Run every retention policy once. Policies are independent: one failure does not stop the others. */
export async function runRetention(
  deps: RetentionDeps,
  opts: RetentionOptions,
): Promise<RetentionRunResult[]> {
  const values = await loadSettings(deps);
  const now = opts.now ?? new Date();
  const mode = effectiveMode(values, opts.mode);
  const results: RetentionRunResult[] = [];
  for (const plan of retentionPlans(values, now, mode)) {
    results.push(await runPolicy(deps, plan, opts));
  }
  return results;
}

/** Time zone of the retention schedule (02:30 Asia/Dhaka) and of its calendar month. */
export const RETENTION_TIME_ZONE = 'Asia/Dhaka';

/**
 * Scheduled runs are monthly (OPS-027): the daily schedule only runs while some policy has no successful
 * scheduled run since the first day of the current calendar month in Asia/Dhaka (the schedule's own
 * zone; a UTC month would start at 06:00 local time and move the run to the 2nd of the month). A policy
 * that failed is therefore retried by the next daily evaluation instead of waiting a month.
 */
export async function scheduledRunDue(db: Db, now: Date = new Date()): Promise<boolean> {
  const monthStart = zonedLocalToInstant(
    `${localMonth(now, RETENTION_TIME_ZONE)}-01`,
    '00:00',
    RETENTION_TIME_ZONE,
  );
  return withTransaction(
    db,
    SYSTEM_SCOPE,
    async (tx) => {
      const { rows } = await tx.query<{ n: number }>(
        `SELECT count(DISTINCT policy)::int AS n FROM retention_run
          WHERE started_at >= $1 AND status = 'succeeded' AND detail ->> 'trigger' = 'schedule'
            AND policy = ANY($2::text[])`,
        [monthStart, RETENTION_POLICIES],
      );
      return rows[0]!.n < RETENTION_POLICIES.length;
    },
    { readOnly: true },
  );
}
