import {
  isDayCloseDueFor,
  refreshOpenSessionFlags,
  transitionSession,
  type SessionSnapshot,
} from '@bkl/domain';
import type { FastifyBaseLogger } from 'fastify';
import { writeAudit } from '../../core/audit/writer.ts';
import type { Db } from '../../core/db/pool.ts';
import { scopeFor, SYSTEM_SCOPE, withTransaction, type Tx } from '../../core/db/tx.ts';
import { publishLive } from '../../core/live/feed.ts';
import type { SettingsService } from '../../core/settings/service.ts';
import {
  ConfigurationError,
  loadCenterConfig,
  lockedSessions,
  lockStudent,
  sessionLiveData,
  SYSTEM_ACTOR,
  toSnapshot,
  writeOutbox,
  writeSnapshot,
  type CenterAttendanceConfig,
  type ChangeActor,
  type SessionRow,
} from './repo.ts';

/**
 * Day close and presence monitoring (WP-C3: FR-026, FR-054, FR-055; BR-ATT-013/014/015).
 *
 * At the center's configured day-close time every Open session of the closed attendance day becomes
 * Incomplete, Needs review, "departure not recorded" - never with an invented departure (BR-ATT-015).
 * Open sessions past the long-stay threshold are flagged Presence uncertain without being closed
 * (BR-ATT-014, FR-026). Each session is changed in its own transaction under the student lock.
 */

/** Apply the day-close transform to one locked Open session (same transaction as the caller). */
export async function dayCloseSession(
  tx: Tx,
  row: SessionRow,
  actor: ChangeActor,
): Promise<SessionRow | null> {
  const t = transitionSession(toSnapshot(row), { type: 'day_close' });
  if (!t.ok) return null;
  const updated = await writeSnapshot(tx, t.session, { departureEventId: null });
  await writeOutbox(tx, {
    eventType: 'attendance.session.corrected',
    centerId: row.center_id,
    session: updated,
    source: 'system',
    occurredAt: new Date(),
  });
  await publishLive(tx, row.center_id, 'session.updated', {
    ...sessionLiveData(updated),
    change: 'day_closed',
  });
  await publishLive(tx, row.center_id, 'attention.changed', {
    session_id: updated.session_id,
    reason: 'departure_not_recorded',
  });
  await writeAudit(tx, {
    ...actor,
    action: 'session.day_closed',
    objectType: 'attendance_session',
    objectId: row.session_id,
    centerId: row.center_id,
    before: { state: row.state, flags: row.flags, version: row.version },
    after: { state: updated.state, flags: updated.flags, version: updated.version },
    reason: 'BR-ATT-015',
  });
  return updated;
}

/**
 * Day-close every Open session of `studentId` at the center whose attendance day has closed at
 * `now` (called under the student lock before a scan or correction is applied).
 */
export async function closeOverdueSessions(
  tx: Tx,
  cfg: CenterAttendanceConfig,
  studentId: string,
  now: Date,
  actor: ChangeActor = SYSTEM_ACTOR,
): Promise<number> {
  const open = await lockedSessions(tx, studentId, cfg.centerId, `s.state = 'open'`);
  let n = 0;
  for (const row of open) {
    if (
      isDayCloseDueFor(toSnapshot(row), now, {
        timeZone: cfg.timeZone,
        dayCloseLocal: cfg.dayCloseLocal,
      })
    ) {
      if (await dayCloseSession(tx, row, actor)) n++;
    }
  }
  return n;
}

interface OpenRef {
  session_id: string;
  student_id: string;
}

async function openSessionsOfCenter(db: Db, centerId: string): Promise<OpenRef[]> {
  return withTransaction(
    db,
    scopeFor([centerId], 'system:attendance'),
    async (tx) =>
      (
        await tx.query<OpenRef>(
          `SELECT session_id, student_id FROM attendance_session
            WHERE center_id = $1 AND state = 'open' ORDER BY arrival_time, session_id`,
          [centerId],
        )
      ).rows,
    { readOnly: true },
  );
}

export interface SweepResult {
  dayClosed: number;
  flagged: number;
}

/**
 * Day close (FR-054) and long-stay presence flags (FR-026) for one center at `now`. Idempotent: a
 * second run changes nothing. Used by the per-center day-close job and the periodic sweep (which also
 * catches sessions missed while the process was down).
 */
export async function sweepCenter(
  db: Db,
  settings: SettingsService,
  centerId: string,
  now: Date,
  opts: { flagLongStays: boolean },
): Promise<SweepResult> {
  const result: SweepResult = { dayClosed: 0, flagged: 0 };
  const refs = await openSessionsOfCenter(db, centerId);
  for (const ref of refs) {
    await withTransaction(db, scopeFor([centerId], 'system:attendance'), async (tx) => {
      const cfg = await loadCenterConfig(tx, settings, centerId);
      await lockStudent(tx, ref.student_id);
      const rows = await lockedSessions(
        tx,
        ref.student_id,
        centerId,
        `s.session_id = $3 AND s.state = 'open'`,
        [ref.session_id],
      );
      const row = rows[0];
      if (!row) return;
      const snap = toSnapshot(row);
      if (
        isDayCloseDueFor(snap, now, { timeZone: cfg.timeZone, dayCloseLocal: cfg.dayCloseLocal })
      ) {
        if (await dayCloseSession(tx, row, SYSTEM_ACTOR)) result.dayClosed++;
        return;
      }
      if (!opts.flagLongStays) return;
      const refreshed: SessionSnapshot = refreshOpenSessionFlags(snap, now, {
        longStayS: cfg.rule.longStayS,
        closingTimeLocal: cfg.closingTimeLocal,
        timeZone: cfg.timeZone,
      });
      if (refreshed === snap) return;
      const updated = await writeSnapshot(tx, refreshed, { departureEventId: null });
      await publishLive(tx, centerId, 'session.updated', {
        ...sessionLiveData(updated),
        change: 'presence_uncertain',
      });
      await publishLive(tx, centerId, 'attention.changed', {
        session_id: updated.session_id,
        reason: 'presence_uncertain',
      });
      await writeAudit(tx, {
        ...SYSTEM_ACTOR,
        action: 'session.flagged',
        objectType: 'attendance_session',
        objectId: row.session_id,
        centerId,
        before: { flags: row.flags, version: row.version },
        after: { flags: updated.flags, version: updated.version },
        reason: 'BR-ATT-014',
      });
      result.flagged++;
    });
  }
  return result;
}

/** Active centers (system scope). */
export async function activeCenters(db: Db): Promise<string[]> {
  return withTransaction(
    db,
    SYSTEM_SCOPE,
    async (tx) =>
      (
        await tx.query<{ center_id: string }>(
          `SELECT center_id FROM center WHERE status = 'active' ORDER BY center_id`,
        )
      ).rows.map((r) => r.center_id),
    { readOnly: true },
  );
}

/** Sweep all active centers; a misconfigured center is logged and skipped, never blocks others. */
export async function sweepAllCenters(
  db: Db,
  settings: SettingsService,
  log: FastifyBaseLogger,
  now: Date,
): Promise<SweepResult> {
  const total: SweepResult = { dayClosed: 0, flagged: 0 };
  for (const centerId of await activeCenters(db)) {
    try {
      const r = await sweepCenter(db, settings, centerId, now, { flagLongStays: true });
      total.dayClosed += r.dayClosed;
      total.flagged += r.flagged;
    } catch (err) {
      if (!(err instanceof ConfigurationError)) throw err;
      log.error({ centerId, err: { message: err.message } }, 'attendance sweep skipped center');
    }
  }
  return total;
}
