import { randomUUID } from 'node:crypto';
import type { Db } from '../db/pool.ts';
import { SYSTEM_SCOPE, withTransaction } from '../db/tx.ts';
import type { TestContext } from './app.ts';
import { createCenter, createDevice, createUser, type TestUser } from './factories.ts';
import { signIn, type TestSession } from './session.ts';
import { addDays, localDate, zonedLocalToInstant } from '../time/index.ts';
import { newId } from '../../modules/attendance/repo.ts';

/**
 * Test-only data builders for the reporting tests (never imported by production code). They write
 * with the OWNER connection (no RLS) the same rows the attendance pipeline writes: raw scans,
 * attendance events and derived sessions, so reports can be checked against known figures.
 */

let sequence = 1;

export interface SeedSession {
  centerId: string;
  studentId: string;
  deviceId: string;
  arrival: Date;
  departure?: Date | null;
  state?: 'open' | 'closed' | 'incomplete' | 'voided';
  flags?: string[];
  /** 'scan' (default) writes raw scans; 'staff' / 'paper' write manual events by `actorId`. */
  source?: 'scan' | 'staff' | 'paper';
  actorId?: string;
  departureUnknown?: boolean;
  timeZone?: string;
}

export interface SeededSession {
  sessionId: string;
  arrivalEventId: string;
  departureEventId: string | null;
  arrivalScanId: string | null;
  businessDate: string;
}

export async function seedSession(db: Db, s: SeedSession): Promise<SeededSession> {
  const tz = s.timeZone ?? 'Asia/Dhaka';
  const businessDate = localDate(s.arrival, tz);
  const state = s.state ?? (s.departure ? 'closed' : 'open');
  const source = s.source ?? 'scan';
  const sessionId = newId();
  const arrivalEventId = newId();
  const departureEventId = s.departure ? newId() : null;
  let arrivalScanId: string | null = null;
  await withTransaction(db, SYSTEM_SCOPE, async (tx) => {
    const edge = async (eventId: string, type: 'arrival' | 'departure', at: Date) => {
      let scanId: string | null = null;
      if (source === 'scan') {
        scanId = randomUUID();
        await tx.query(
          `INSERT INTO raw_scan_event (scan_id, device_id, center_id, student_id, value_masked, occurred_at,
                                       sequence, outcome, rule_config_version, attendance_event_id, session_id)
           VALUES ($1, $2, $3, $4, '***123', $5, $6, $7, 1, $8, $9)`,
          [scanId, s.deviceId, s.centerId, s.studentId, at, sequence++, type, eventId, sessionId],
        );
      }
      const voided = state === 'voided';
      await tx.query(
        `INSERT INTO attendance_event (attendance_event_id, student_id, center_id, type, effective_time,
                                       business_date, source, source_ref, status, scan_id, created_by,
                                       status_changed_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [
          eventId,
          s.studentId,
          s.centerId,
          type,
          at,
          businessDate,
          source,
          source === 'paper' ? 'PAPER-1' : null,
          voided ? 'voided' : 'effective',
          scanId,
          source === 'scan' ? null : s.actorId,
          voided ? new Date() : null,
        ],
      );
      return scanId;
    };
    arrivalScanId = await edge(arrivalEventId, 'arrival', s.arrival);
    if (s.departure && departureEventId) await edge(departureEventId, 'departure', s.departure);
    const duration =
      state === 'closed' && s.departure
        ? Math.floor((s.departure.getTime() - s.arrival.getTime()) / 1000)
        : null;
    await tx.query(
      `INSERT INTO attendance_session (session_id, student_id, center_id, business_date, arrival_event_id,
                                       departure_event_id, arrival_time, departure_time, state, flags,
                                       duration_seconds, departure_unknown, state_before_void)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
      [
        sessionId,
        s.studentId,
        s.centerId,
        businessDate,
        arrivalEventId,
        departureEventId,
        s.arrival,
        s.departure ?? null,
        state,
        s.flags ?? (source === 'scan' ? [] : ['manual']),
        duration,
        s.departureUnknown ?? false,
        state === 'voided' ? (s.departure ? 'closed' : 'open') : null,
      ],
    );
  });
  return { sessionId, arrivalEventId, departureEventId, arrivalScanId, businessDate };
}

export async function seedRejectedScan(
  db: Db,
  s: {
    centerId: string;
    deviceId: string;
    outcome: 'unknown' | 'revoked' | 'inactive' | 'other_center' | 'ignored_repeat';
    at: Date;
    reason?: string;
    valueMasked?: string;
  },
): Promise<string> {
  const scanId = randomUUID();
  await db.query(
    `INSERT INTO raw_scan_event (scan_id, device_id, center_id, value_masked, occurred_at, sequence,
                                 outcome, rule_config_version, reason)
     VALUES ($1, $2, $3, $4, $5, $6, $7, 1, $8)`,
    [
      scanId,
      s.deviceId,
      s.centerId,
      s.valueMasked ?? '***9Z1',
      s.at,
      sequence++,
      s.outcome,
      s.reason ?? null,
    ],
  );
  return scanId;
}

export async function seedCorrection(
  db: Db,
  c: {
    centerId: string;
    studentId: string;
    sessionId: string;
    businessDate: string;
    actorId: string;
    type?: 'void' | 'replace_time' | 'add_departure';
    before?: Record<string, unknown>;
    after?: Record<string, unknown>;
    reasonCode?: string;
    note?: string;
    pending?: boolean;
    createdAt?: Date;
  },
): Promise<string> {
  const { rows } = await db.query<{ correction_id: string }>(
    `INSERT INTO correction (center_id, type, target_ids, student_id, session_id, business_date, before_value,
                             after_value, reason_code, note, actor_id, approval_status, period_state,
                             period_month, approval_reason, approver_roles, created_at)
     VALUES ($1, $2, ARRAY[$3::uuid], $4, $3, $5, $6, $7, $8, $9, $10, $11, 'open', $12, $13, $14, $15)
     RETURNING correction_id`,
    [
      c.centerId,
      c.type ?? 'replace_time',
      c.sessionId,
      c.studentId,
      c.businessDate,
      JSON.stringify(c.before ?? { departure_time: null }),
      JSON.stringify(c.after ?? { departure_time: '2026-11-03T11:00:00Z' }),
      c.reasonCode ?? 'missed_scan',
      c.note ?? null,
      c.actorId,
      c.pending ? 'pending' : 'not_required',
      c.businessDate.slice(0, 7),
      c.pending ? 'propose_only' : null,
      c.pending ? ['center_lead'] : [],
      c.createdAt ?? new Date(),
    ],
  );
  return rows[0]!.correction_id;
}

export async function decideCorrection(
  db: Db,
  correctionId: string,
  centerId: string,
  approverId: string,
  decision: 'approved' | 'rejected',
): Promise<void> {
  await db.query(
    `INSERT INTO correction_approval (correction_id, center_id, decision, approver_id) VALUES ($1, $2, $3, $4)`,
    [correctionId, centerId, decision, approverId],
  );
}

// ---------------------------------------------------------------------------------------------
// Center + people for one test file
// ---------------------------------------------------------------------------------------------

export interface ReportCenter {
  centerId: string;
  code: string;
  deviceId: string;
  deviceToken: string;
  lead: TestSession;
  leadUser: TestUser;
  staff: TestSession;
  staffUser: TestUser;
}

export async function setupCenter(
  ctx: TestContext,
  opts: { code?: string; timeZone?: string } = {},
): Promise<ReportCenter> {
  const { centerId, code } = await createCenter(ctx.ownerDb, {
    ...(opts.code ? { code: opts.code } : {}),
    timeZone: opts.timeZone ?? 'Asia/Dhaka',
  });
  const device = await createDevice(ctx.ownerDb, { centerId, label: 'Front desk' });
  const leadUser = await createUser(ctx.ownerDb, ctx.config, {
    roles: [{ role: 'center_lead', centerId }],
    mfa: true,
    displayName: 'Lead Person',
  });
  const staffUser = await createUser(ctx.ownerDb, ctx.config, {
    roles: [{ role: 'center_staff', centerId }],
    displayName: 'Staff Person',
  });
  return {
    centerId,
    code,
    deviceId: device.deviceId,
    deviceToken: device.token!,
    lead: await signIn(ctx.app, ctx.ownerDb, leadUser),
    leadUser,
    staff: await signIn(ctx.app, ctx.ownerDb, staffUser),
    staffUser,
  };
}

/** Instant of a local wall-clock time on a local date (Asia/Dhaka by default). */
export function at(date: string, time: string, timeZone = 'Asia/Dhaka'): Date {
  return zonedLocalToInstant(date, time, timeZone);
}

/** Local date `days` before today (Asia/Dhaka by default). */
export function daysAgo(days: number, timeZone = 'Asia/Dhaka'): string {
  return addDays(localDate(new Date(), timeZone), -days);
}
