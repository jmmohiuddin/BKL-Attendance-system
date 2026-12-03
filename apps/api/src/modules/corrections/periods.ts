import { businessDate as toBusinessDate, isYearMonth, previousYearMonth } from '@bkl/domain';
import type { ReportingPeriod } from '@bkl/contracts';
import { writeAudit } from '../../core/audit/writer.ts';
import { SYSTEM_SCOPE, withTransaction, type Tx } from '../../core/db/tx.ts';
import {
  assertVersion,
  badRequest,
  conflict,
  forbidden,
  notFound,
  unprocessable,
} from '../../core/errors/problem.ts';
import { publishLive } from '../../core/live/feed.ts';
import type { AppServices } from '../../core/services.ts';
import type { SettingsService } from '../../core/settings/service.ts';
import { periodLockKey } from './repo.ts';
import type { AuditActor } from './service.ts';

/**
 * Reporting periods (WP-C11; FR-051, FR-090, BR-ATT-027). A month is locked manually after the AB
 * Report step by a Center Lead or HQ; corrections to a locked month then always need approval and
 * are flagged 'changed after reporting'. Reopening a locked month is an HQ decision with a reason.
 * A reminder is raised from the configured day of the following month while the month is open.
 */

interface PeriodRow {
  period_id: string;
  center_id: string;
  month: string;
  state: 'open' | 'locked';
  locked_by: string | null;
  locked_at: Date | null;
  unlocked_by: string | null;
  unlocked_at: Date | null;
  version: number;
}

const MAX_MONTHS = 36;

function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const idx = y * 12 + (m - 1) + n;
  return `${String(Math.floor(idx / 12)).padStart(4, '0')}-${String((idx % 12) + 1).padStart(2, '0')}`;
}

async function centerToday(tx: Tx, centerId: string): Promise<string> {
  const { rows } = await tx.query<{ time_zone: string }>(
    'SELECT time_zone FROM center WHERE center_id = $1',
    [centerId],
  );
  if (!rows[0]) throw notFound();
  return toBusinessDate(new Date(), rows[0].time_zone);
}

/** FR-051 reminder: the month has ended, is open and the reminder day of a later month passed. */
function lockDue(month: string, state: string, today: string, reminderDay: number): boolean {
  if (state === 'locked') return false;
  const current = today.slice(0, 7);
  if (month >= current) return false;
  if (month < previousYearMonth(current)) return true;
  return Number(today.slice(8, 10)) >= reminderDay;
}

export async function listPeriods(
  tx: Tx,
  settings: SettingsService,
  centerId: string,
  q: { from?: string | undefined; to?: string | undefined },
): Promise<ReportingPeriod[]> {
  const today = await centerToday(tx, centerId);
  const current = today.slice(0, 7);
  const to = q.to ?? current;
  const from = q.from ?? addMonths(to, -11);
  if (!isYearMonth(from) || !isYearMonth(to) || from > to) {
    throw badRequest('from must not be after to', [
      { path: 'query.from', message: 'invalid range' },
    ]);
  }
  const months: string[] = [];
  for (let m = from; m <= to; m = addMonths(m, 1)) {
    months.push(m);
    if (months.length > MAX_MONTHS) {
      throw badRequest(`At most ${MAX_MONTHS} months per request`, [
        { path: 'query.from', message: 'range too long' },
      ]);
    }
  }
  const { rows } = await tx.query<PeriodRow>(
    `SELECT period_id, center_id, month, state, locked_by, locked_at, unlocked_by, unlocked_at, version
       FROM reporting_period WHERE center_id = $1 AND month BETWEEN $2 AND $3`,
    [centerId, from, to],
  );
  const { rows: changes } = await tx.query<{ month: string; n: number }>(
    `SELECT c.period_month AS month, count(*)::int AS n
       FROM correction_application ap JOIN correction c ON c.correction_id = ap.correction_id
      WHERE ap.center_id = $1 AND ap.period_state = 'locked' AND c.period_month BETWEEN $2 AND $3
      GROUP BY c.period_month`,
    [centerId, from, to],
  );
  const reminderDay = await settings.globalValue('period_lock_reminder_day');
  const byMonth = new Map(rows.map((r) => [r.month, r]));
  const changed = new Map(changes.map((r) => [r.month, r.n]));
  return months.reverse().map((month) => {
    const r = byMonth.get(month);
    return {
      period_id: r?.period_id ?? null,
      center_id: centerId,
      month,
      state: r?.state ?? 'open',
      locked_by: r?.locked_by ?? null,
      locked_at: r?.locked_at?.toISOString() ?? null,
      unlocked_by: r?.unlocked_by ?? null,
      unlocked_at: r?.unlocked_at?.toISOString() ?? null,
      lock_due: lockDue(month, r?.state ?? 'open', today, reminderDay),
      changed_after_reporting: changed.get(month) ?? 0,
      version: r?.version ?? 1,
    };
  });
}

async function lockedRow(tx: Tx, centerId: string, month: string): Promise<PeriodRow | null> {
  const { rows } = await tx.query<PeriodRow>(
    `SELECT period_id, center_id, month, state, locked_by, locked_at, unlocked_by, unlocked_at, version
       FROM reporting_period WHERE center_id = $1 AND month = $2 FOR UPDATE`,
    [centerId, month],
  );
  return rows[0] ?? null;
}

/** FR-051: lock an ended month (Center Lead or HQ, `periods.lock`). */
export async function lockPeriod(
  tx: Tx,
  settings: SettingsService,
  actor: AuditActor & { actorId: string },
  centerId: string,
  month: string,
  body: { version: number; note?: string | undefined },
): Promise<ReportingPeriod> {
  const today = await centerToday(tx, centerId);
  if (month >= today.slice(0, 7)) {
    throw unprocessable(
      'Only a month that has ended can be locked',
      [{ path: 'params.month', message: 'month_not_ended' }],
      'month_not_ended',
    );
  }
  // Serialise the first lock of a month (no row yet) with concurrent requests, and wait for
  // corrections of that month in flight (they hold the shared lock, repo.periodStateOf).
  await tx.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 43))', [
    periodLockKey(centerId, month),
  ]);
  const row = await lockedRow(tx, centerId, month);
  assertVersion(body.version, row?.version ?? 1);
  if (row?.state === 'locked') throw conflict('The month is already locked', 'already_locked');
  if (row) {
    await tx.query(
      `UPDATE reporting_period SET state = 'locked', locked_by = $2, locked_at = now()
        WHERE period_id = $1`,
      [row.period_id, actor.actorId],
    );
  } else {
    await tx.query(
      `INSERT INTO reporting_period (center_id, month, state, locked_by, locked_at)
       VALUES ($1, $2, 'locked', $3, now())`,
      [centerId, month, actor.actorId],
    );
  }
  const after = (await lockedRow(tx, centerId, month))!;
  await writeAudit(tx, {
    ...actor,
    action: 'period.locked',
    objectType: 'reporting_period',
    objectId: after.period_id,
    objectRef: month,
    centerId,
    before: { state: row?.state ?? 'open', version: row?.version ?? 1 },
    after: { state: 'locked', version: after.version },
    reason: body.note ?? null,
  });
  return (await listPeriods(tx, settings, centerId, { from: month, to: month }))[0]!;
}

/**
 * Reopen a locked month (BR-ATT-027 lock authority): an HQ decision (all-centers `periods.lock`)
 * with a reason; it is audited and the month's earlier 'changed after reporting' rows remain.
 */
export async function unlockPeriod(
  tx: Tx,
  settings: SettingsService,
  actor: AuditActor & { actorId: string },
  hqScope: boolean,
  centerId: string,
  month: string,
  body: { version: number; note: string },
): Promise<ReportingPeriod> {
  if (!hqScope) throw forbidden('Only HQ can reopen a locked month', 'unlock_requires_hq');
  await tx.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 43))', [
    periodLockKey(centerId, month),
  ]);
  const row = await lockedRow(tx, centerId, month);
  if (!row || row.state !== 'locked') throw conflict('The month is not locked', 'not_locked');
  assertVersion(body.version, row.version);
  await tx.query(
    `UPDATE reporting_period SET state = 'open', unlocked_by = $2, unlocked_at = now()
      WHERE period_id = $1`,
    [row.period_id, actor.actorId],
  );
  const after = (await lockedRow(tx, centerId, month))!;
  await writeAudit(tx, {
    ...actor,
    action: 'period.unlocked',
    objectType: 'reporting_period',
    objectId: row.period_id,
    objectRef: month,
    centerId,
    before: { state: 'locked', version: row.version },
    after: { state: 'open', version: after.version },
    reason: body.note,
  });
  return (await listPeriods(tx, settings, centerId, { from: month, to: month }))[0]!;
}

/**
 * FR-051 reminder job: once a day per center (local 09:00), when the previous month is still open
 * and the reminder day has been reached, staff screens get an attention notice.
 */
export function registerPeriodJobs(services: AppServices): void {
  const { jobs, scheduler, settings } = services;
  jobs.register('corrections.period_lock_reminder', async ({ db, job }) => {
    const centerId = job.payload.center_id;
    if (typeof centerId !== 'string') throw new Error('period reminder job without center_id');
    return withTransaction(db, SYSTEM_SCOPE, async (tx) => {
      const today = await centerToday(tx, centerId);
      const previous = previousYearMonth(today.slice(0, 7));
      const { rows } = await tx.query<{ state: string }>(
        'SELECT state FROM reporting_period WHERE center_id = $1 AND month = $2',
        [centerId, previous],
      );
      const reminderDay = await settings.globalValue('period_lock_reminder_day');
      if (!lockDue(previous, rows[0]?.state ?? 'open', today, reminderDay)) {
        return { reminded: false };
      }
      await publishLive(tx, centerId, 'attention.changed', {
        reason: 'period_lock_due',
        month: previous,
      });
      return { reminded: true, month: previous };
    });
  });
  scheduler.add({
    kind: 'daily_per_center',
    name: 'corrections.period_lock_reminder',
    jobName: 'corrections.period_lock_reminder',
    localTime: () => Promise.resolve('09:00'),
  });
}
