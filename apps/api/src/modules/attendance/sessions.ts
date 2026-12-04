import {
  businessDate as toBusinessDate,
  correctionAuthority,
  displayMinutes,
  elapsedSoFar,
  gapSecondsOf,
  isPresenceUncertain,
  isUnresolved,
  transitionSession,
  validateManualDeparture,
  yearMonthOf,
  type CorrectionType,
  type Role,
  type SessionSnapshot,
} from '@bkl/domain';
import type {
  PresentItem,
  PresentListResponse,
  ScanLogItem,
  Session,
  SessionResolutionBody,
  SessionsQuery,
} from '@bkl/contracts';
import type { UserPrincipal } from '../../core/auth/types.ts';
import { writeAudit, type AuditEntry } from '../../core/audit/writer.ts';
import type { Tx } from '../../core/db/tx.ts';
import {
  AppError,
  assertVersion,
  badRequest,
  conflict,
  forbidden,
  notFound,
} from '../../core/errors/problem.ts';
import { decodeCursor, page, type Cursor } from '../../core/http/pagination.ts';
import { publishLive } from '../../core/live/feed.ts';
import type { SettingsService } from '../../core/settings/service.ts';
import {
  insertEvent,
  loadCenterConfig,
  lockedSessions,
  lockStudent,
  newId,
  SESSION_COLUMNS,
  UNRESOLVED_SQL,
  sessionLiveData,
  setEventStatus,
  toSnapshot,
  writeOutbox,
  writeSnapshot,
  type CenterAttendanceConfig,
  type SessionRow,
} from './repo.ts';

/**
 * Staff session queries and unresolved-visit resolution (WP-C2/C3; FR-018..FR-022, FR-025, FR-026,
 * FR-055, FR-056, DATA-006/007).
 */

interface SessionViewRow extends SessionRow {
  display_name: string;
  short_display_name: string;
  arrival_source: Session['arrival']['source'];
  departure_source: Session['arrival']['source'] | null;
}

const VIEW_SELECT = `SELECT ${SESSION_COLUMNS}, st.display_name, st.short_display_name,
         ae.source AS arrival_source, de.source AS departure_source
    FROM attendance_session s
    JOIN student st ON st.student_id = s.student_id
    JOIN attendance_event ae ON ae.attendance_event_id = s.arrival_event_id
    LEFT JOIN attendance_event de ON de.attendance_event_id = s.departure_event_id`;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A (time, id) keyset cursor; anything else is a 400 rather than a database cast error. */
function instantCursor(raw: string | undefined): Cursor | null {
  const c = decodeCursor(raw);
  if (c && (typeof c.k !== 'string' || Number.isNaN(Date.parse(c.k)) || !UUID_RE.test(c.id))) {
    throw badRequest('Invalid cursor', [{ path: 'query.cursor', message: 'Invalid cursor' }]);
  }
  return c;
}

/** Elapsed whole minutes of an Open visit, merged re-entry gaps removed (BR-ATT-012). */
function soFarMinutes(s: SessionSnapshot, now: Date): number {
  const elapsed = elapsedSoFar(s.arrivalAt, now).seconds - gapSecondsOf(s.gaps);
  return displayMinutes(Math.max(0, elapsed));
}

export function toSessionDto(r: SessionViewRow, cfg: CenterAttendanceConfig, now: Date): Session {
  const snap = toSnapshot(r);
  return {
    session_id: r.session_id,
    student_id: r.student_id,
    center_id: r.center_id,
    business_date: r.business_date,
    display_name: r.display_name,
    short_display_name: r.short_display_name,
    arrival: {
      event_id: r.arrival_event_id,
      time: r.arrival_time.toISOString(),
      source: r.arrival_source,
    },
    departure:
      r.departure_event_id && r.departure_time && r.departure_source
        ? {
            event_id: r.departure_event_id,
            time: r.departure_time.toISOString(),
            source: r.departure_source,
          }
        : null,
    state: r.state,
    flags: r.flags,
    // DATA-006 / BR-ATT-012: whole minutes rounded down, only for Closed sessions with valid times.
    duration_minutes:
      r.state === 'closed' && r.duration_seconds !== null
        ? displayMinutes(r.duration_seconds)
        : null,
    so_far_min: r.state === 'open' ? soFarMinutes(snap, now) : null,
    departure_unknown: r.departure_unknown,
    presence_uncertain: isPresenceUncertain(snap, now, {
      longStayS: cfg.rule.longStayS,
      closingTimeLocal: cfg.closingTimeLocal,
      timeZone: cfg.timeZone,
    }),
    gaps: r.gaps,
    version: r.version,
    updated_at: r.updated_at.toISOString(),
  };
}

/** FR-037 / BR-ATT-006: who is present now (Open sessions of today), arrival order. */
export async function presentList(
  tx: Tx,
  settings: SettingsService,
  centerId: string,
): Promise<PresentListResponse> {
  const cfg = await loadCenterConfig(tx, settings, centerId);
  const now = new Date();
  const today = toBusinessDate(now, cfg.timeZone);
  const { rows } = await tx.query<SessionViewRow>(
    `${VIEW_SELECT}
      WHERE s.center_id = $1 AND s.state = 'open' AND s.business_date = $2
      ORDER BY s.arrival_time, s.session_id`,
    [centerId, today],
  );
  const items: PresentItem[] = rows.map((r) => {
    const snap = toSnapshot(r);
    return {
      session_id: r.session_id,
      student_id: r.student_id,
      display_name: r.display_name,
      short_display_name: r.short_display_name,
      arrived_at: r.arrival_time.toISOString(),
      so_far_min: soFarMinutes(snap, now),
      source: r.arrival_source,
      flags: r.flags,
      presence_uncertain: isPresenceUncertain(snap, now, {
        longStayS: cfg.rule.longStayS,
        closingTimeLocal: cfg.closingTimeLocal,
        timeZone: cfg.timeZone,
      }),
      version: r.version,
    };
  });
  return {
    center_id: centerId,
    business_date: today,
    count: items.length,
    items,
    updated_at: now.toISOString(),
  };
}

/**
 * Center Staff read attendance of the last `staff_history_days` days only (DOC-017 §9); Center Lead
 * and HQ roles are not limited.
 */
export function historyLimited(user: UserPrincipal, centerId: string): boolean {
  const roles = user.roles.filter((r) => r.centerId === null || r.centerId === centerId);
  return !roles.some((r) => r.role !== 'center_staff') && roles.length > 0;
}

export async function assertHistoryAllowed(
  tx: Tx,
  settings: SettingsService,
  user: UserPrincipal,
  centerId: string,
  date: string,
  cfg: CenterAttendanceConfig,
): Promise<void> {
  if (!historyLimited(user, centerId)) return;
  const days = (await settings.resolve(tx, centerId)).values.staff_history_days;
  const today = toBusinessDate(new Date(), cfg.timeZone);
  const oldest = new Date(`${today}T00:00:00Z`);
  oldest.setUTCDate(oldest.getUTCDate() - days);
  if (date < oldest.toISOString().slice(0, 10)) {
    throw forbidden(`Center staff can see the last ${days} days only`, 'history_limit');
  }
}

/** FR-018..FR-022: sessions of a center on one attendance day (stable cursor pagination). */
export async function listSessions(
  tx: Tx,
  settings: SettingsService,
  user: UserPrincipal,
  centerId: string,
  q: SessionsQuery,
): Promise<{ items: Session[]; next_cursor: string | null; business_date: string }> {
  const cfg = await loadCenterConfig(tx, settings, centerId);
  const now = new Date();
  const date = q.date ?? toBusinessDate(now, cfg.timeZone);
  await assertHistoryAllowed(tx, settings, user, centerId, date, cfg);
  const cursor = instantCursor(q.cursor);
  const params: unknown[] = [centerId, date];
  const where = ['s.center_id = $1', 's.business_date = $2'];
  if (q.state) {
    params.push(q.state);
    where.push(`s.state = $${params.length}`);
  }
  if (q.student_id) {
    params.push(q.student_id);
    where.push(`s.student_id = $${params.length}`);
  }
  if (cursor) {
    params.push(String(cursor.k), cursor.id);
    where.push(
      `(s.arrival_time, s.session_id) > ($${params.length - 1}::timestamptz, $${params.length}::uuid)`,
    );
  }
  params.push(q.limit + 1);
  const { rows } = await tx.query<SessionViewRow>(
    `${VIEW_SELECT} WHERE ${where.join(' AND ')}
      ORDER BY s.arrival_time, s.session_id LIMIT $${params.length}`,
    params,
  );
  const p = page(rows, q.limit, (r) => ({ k: r.arrival_time.toISOString(), id: r.session_id }));
  return {
    items: p.items.map((r) => toSessionDto(r, cfg, now)),
    next_cursor: p.next_cursor,
    business_date: date,
  };
}

/** Load a session visible to the caller (RLS scope) or 404. */
export async function findSession(tx: Tx, sessionId: string): Promise<SessionViewRow> {
  const { rows } = await tx.query<SessionViewRow>(`${VIEW_SELECT} WHERE s.session_id = $1`, [
    sessionId,
  ]);
  const r = rows[0];
  if (!r) throw notFound();
  return r;
}

export async function sessionDto(
  tx: Tx,
  settings: SettingsService,
  row: SessionViewRow,
): Promise<Session> {
  const cfg = await loadCenterConfig(tx, settings, row.center_id);
  return toSessionDto(row, cfg, new Date());
}

/** FR-056 / FR-085: unresolved visits of a center, oldest first. */
export async function unresolvedVisits(
  tx: Tx,
  settings: SettingsService,
  centerId: string,
  q: { limit: number; cursor?: string | undefined },
): Promise<{ items: Session[]; next_cursor: string | null }> {
  const cfg = await loadCenterConfig(tx, settings, centerId);
  const cursor = instantCursor(q.cursor);
  const params: unknown[] = [centerId];
  let after = '';
  if (cursor) {
    params.push(String(cursor.k), cursor.id);
    after = `AND (s.arrival_time, s.session_id) > ($2::timestamptz, $3::uuid)`;
  }
  params.push(q.limit + 1);
  const { rows } = await tx.query<SessionViewRow>(
    `${VIEW_SELECT}
      WHERE s.center_id = $1 AND ${UNRESOLVED_SQL} ${after}
      ORDER BY s.arrival_time, s.session_id LIMIT $${params.length}`,
    params,
  );
  const now = new Date();
  const p = page(rows, q.limit, (r) => ({ k: r.arrival_time.toISOString(), id: r.session_id }));
  return { items: p.items.map((r) => toSessionDto(r, cfg, now)), next_cursor: p.next_cursor };
}

// ---------------------------------------------------------------------------------------------
// FR-056 resolution of an unresolved visit
// ---------------------------------------------------------------------------------------------

const ROLE_ORDER: readonly Role[] = ['center_lead', 'center_staff', 'hq_admin'];

/** The role the user acts in at the center, for the BR-ATT-026 authority matrix. */
export function actingRole(user: UserPrincipal, centerId: string): Role | null {
  const held = new Set(
    user.roles.filter((r) => r.centerId === null || r.centerId === centerId).map((r) => r.role),
  );
  return ROLE_ORDER.find((r) => held.has(r)) ?? null;
}

/**
 * Lock state of the record's month, read under the SHARED month lock that the corrections module
 * also takes (key space 43, `period:<center>:<YYYY-MM>`, see corrections/repo.ts `periodStateOf`):
 * a month lock or unlock (exclusive, corrections/periods.ts) cannot commit between this read and
 * the commit of the resolution (BR-ATT-027).
 */
async function periodLocked(tx: Tx, centerId: string, date: string): Promise<boolean> {
  const month = yearMonthOf(date);
  await tx.query('SELECT pg_advisory_xact_lock_shared(hashtextextended($1, 43))', [
    `period:${centerId}:${month}`,
  ]);
  const { rows } = await tx.query<{ state: string }>(
    'SELECT state FROM reporting_period WHERE center_id = $1 AND month = $2',
    [centerId, month],
  );
  return rows[0]?.state === 'locked';
}

async function insertCorrection(
  tx: Tx,
  c: {
    centerId: string;
    type: CorrectionType;
    row: SessionRow;
    before: unknown;
    after: unknown;
    body: SessionResolutionBody;
    userId: string;
    locked: boolean;
  },
): Promise<string> {
  const { rows } = await tx.query<{ correction_id: string }>(
    `INSERT INTO correction (center_id, type, target_ids, student_id, session_id, business_date,
            before_value, after_value, reason_code, note, source, source_ref, actor_id, approval_status,
            period_state, period_month)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'not_required', $14, $15)
     RETURNING correction_id`,
    [
      c.centerId,
      c.type,
      [c.row.session_id],
      c.row.student_id,
      c.row.session_id,
      c.row.business_date,
      JSON.stringify(c.before),
      JSON.stringify(c.after),
      c.body.reason_code,
      c.body.note ?? null,
      c.body.source ?? 'staff',
      c.body.source_ref ?? null,
      c.userId,
      c.locked ? 'locked' : 'open',
      yearMonthOf(c.row.business_date),
    ],
  );
  return rows[0]!.correction_id;
}

function summary(r: SessionRow): Record<string, unknown> {
  return {
    state: r.state,
    arrival_time: r.arrival_time.toISOString(),
    departure_time: r.departure_time ? r.departure_time.toISOString() : null,
    departure_event_id: r.departure_event_id,
    flags: r.flags,
    departure_unknown: r.departure_unknown,
    version: r.version,
  };
}

/**
 * Resolve an unresolved visit (FR-056): a known departure with its source, departure unknown
 * (Incomplete, no duration, never a guessed time - BR-ATT-015), void with reason, or confirm a
 * reviewed Closed/Incomplete visit as correct. Authority follows BR-ATT-026/027; a resolution that
 * would need approval is refused here (409 approval_required) and goes through the corrections
 * workflow instead.
 */
export async function resolveSession(
  tx: Tx,
  settings: SettingsService,
  user: UserPrincipal,
  audit: Pick<AuditEntry, 'actorType' | 'actorId' | 'ipOrDevice' | 'requestId'>,
  sessionId: string,
  body: SessionResolutionBody,
): Promise<{ row: SessionRow; cfg: CenterAttendanceConfig }> {
  const probe = await findSession(tx, sessionId);
  const centerId = probe.center_id;
  await lockStudent(tx, probe.student_id);
  const row = (
    await lockedSessions(tx, probe.student_id, centerId, 's.session_id = $3', [sessionId])
  )[0];
  if (!row) throw notFound();
  assertVersion(body.version, row.version);
  const cfg = await loadCenterConfig(tx, settings, centerId);
  const snap = toSnapshot(row);
  if (row.state === 'voided') throw conflict('The visit is voided', 'session_voided');
  if (body.resolution === 'leave_for_review') {
    return { row: await leaveForReview(tx, user, audit, row, snap, body), cfg };
  }
  // FR-055 close-the-day review: a child still in the center (Open visit) is resolved individually
  // by recording the known departure or marking it unknown, even before anything flagged it.
  const closeTheDay =
    row.state === 'open' &&
    (body.resolution === 'departure_known' || body.resolution === 'departure_unknown');
  if (!closeTheDay && !isUnresolved(snap)) {
    throw conflict('The visit needs no resolution', 'not_unresolved');
  }

  const now = new Date();
  const today = toBusinessDate(now, cfg.timeZone);
  const locked = await periodLocked(tx, centerId, row.business_date);
  const role = actingRole(user, centerId);
  if (!role) throw forbidden(undefined, 'role_cannot_correct');
  const correctionType: CorrectionType =
    body.resolution === 'void'
      ? 'void'
      : body.resolution === 'confirm'
        ? 'replace_time'
        : 'add_departure';
  const authority = correctionAuthority({
    actorRole: role,
    correctionType,
    recordDate: row.business_date,
    today,
    periodLocked: locked,
  });
  if (authority.decision === 'forbidden') throw forbidden(undefined, authority.reason);
  if (authority.decision === 'needs_approval') {
    throw new AppError('conflict', {
      code: 'approval_required',
      detail: `This change needs approval (${authority.reason}); propose it as a correction`,
    });
  }
  const options = { periodLocked: locked };

  let updated: SessionRow;
  let action: string;
  let correctionId: string | null = null;
  switch (body.resolution) {
    case 'departure_known': {
      const check = validateManualDeparture({
        session: { state: snap.state, arrivalAt: snap.arrivalAt, businessDate: snap.businessDate },
        departureAt: body.departure_time!,
        now,
        timeZone: cfg.timeZone,
        dayCloseLocal: cfg.dayCloseLocal,
        maxStayS: cfg.rule.maxStayS,
      });
      if (!check.ok || !check.value) {
        throw new AppError('validation-error', {
          status: 422,
          code: check.errors[0],
          errors: check.errors.map((e) => ({ path: 'body.departure_time', message: e })),
        });
      }
      const source = body.source ?? 'staff';
      const t = transitionSession(
        snap,
        {
          type: 'staff_departure',
          departureAt: check.value.departureAt,
          maxStayS: cfg.rule.maxStayS,
          source,
        },
        options,
      );
      if (!t.ok) throw conflict(`The visit cannot be closed (${t.error})`, t.error);
      correctionId = await insertCorrection(tx, {
        centerId,
        type: 'add_departure',
        row,
        before: summary(row),
        after: { departure_time: check.value.departureAt.toISOString(), source },
        body,
        userId: user.userId,
        locked,
      });
      const eventId = newId();
      await insertEvent(tx, {
        id: eventId,
        studentId: row.student_id,
        centerId,
        type: 'departure',
        effectiveTime: check.value.departureAt,
        businessDate: row.business_date,
        source,
        sourceRef: body.source_ref ?? null,
        correctionId,
        createdBy: user.userId,
        flags: ['manual'],
        ruleConfigVersion: cfg.configVersion,
      });
      updated = await writeSnapshot(tx, t.session, {
        departureEventId: eventId,
        departureUnknown: false,
      });
      action = 'session.departure_recorded';
      break;
    }
    case 'departure_unknown': {
      let s = snap;
      if (s.state === 'Open') {
        const closed = transitionSession(s, { type: 'day_close' });
        if (!closed.ok)
          throw conflict(`The visit cannot be closed (${closed.error})`, closed.error);
        s = closed.session;
      }
      if (s.state !== 'Incomplete') {
        throw conflict(
          'Only an open or incomplete visit can have an unknown departure',
          'invalid_transition',
        );
      }
      const t = transitionSession(s, { type: 'resolve_review' }, options);
      if (!t.ok) throw conflict(`The visit cannot be resolved (${t.error})`, t.error);
      updated = await writeSnapshot(tx, t.session, {
        departureEventId: null,
        departureUnknown: true,
      });
      action = 'session.departure_unknown';
      break;
    }
    case 'void': {
      const t = transitionSession(snap, { type: 'void' }, options);
      if (!t.ok) throw conflict(`The visit cannot be voided (${t.error})`, t.error);
      correctionId = await insertCorrection(tx, {
        centerId,
        type: 'void',
        row,
        before: summary(row),
        after: { state: 'voided' },
        body,
        userId: user.userId,
        locked,
      });
      // The visit's events are voided with it, so that the session can be rebuilt from events.
      const { rows: reentries } = await tx.query<{ attendance_event_id: string }>(
        `SELECT e.attendance_event_id
           FROM attendance_event e JOIN attendance_event d ON d.attendance_event_id = e.supersedes
          WHERE e.student_id = $1 AND e.center_id = $2 AND e.business_date = $3 AND e.type = 'arrival'
            AND e.status = 'effective' AND d.type = 'departure'
            AND d.effective_time >= $4 AND ($5::timestamptz IS NULL OR d.effective_time <= $5)`,
        [row.student_id, centerId, row.business_date, row.arrival_time, row.departure_time],
      );
      const eventIds = [
        row.arrival_event_id,
        ...(row.departure_event_id ? [row.departure_event_id] : []),
        ...reentries.map((r) => r.attendance_event_id),
      ];
      for (const id of eventIds) await setEventStatus(tx, id, 'voided', correctionId);
      updated = await writeSnapshot(tx, t.session, { departureEventId: row.departure_event_id });
      action = 'session.voided';
      break;
    }
    case 'confirm': {
      if (snap.state === 'Open') {
        throw conflict('An open visit is resolved by recording its departure', 'session_open');
      }
      // FR-056 / FR-085: confirming cannot settle a missing departure; the visit would leave the
      // queue but stay Unresolved in the report. Record the departure or mark it unknown instead.
      // An Incomplete visit whose departure is already marked unknown (re-flagged later, e.g. by a
      // sync conflict) may be confirmed: it then counts as resolved in the queue and the report.
      if (snap.state === 'Incomplete' && !row.departure_unknown) {
        throw conflict(
          'An incomplete visit is resolved by recording its departure or marking it unknown',
          'departure_required',
        );
      }
      const t = transitionSession(snap, { type: 'resolve_review' }, options);
      if (!t.ok) throw conflict(`The visit cannot be resolved (${t.error})`, t.error);
      updated = await writeSnapshot(tx, t.session, { departureEventId: row.departure_event_id });
      action = 'session.review_confirmed';
      break;
    }
  }

  await writeOutbox(tx, {
    eventType:
      body.resolution === 'departure_known' && row.state === 'open'
        ? 'attendance.session.closed'
        : 'attendance.session.corrected',
    centerId,
    session: updated,
    source: body.resolution === 'departure_known' ? (body.source ?? 'staff') : 'staff',
    occurredAt: now,
  });
  await publishLive(tx, centerId, 'session.updated', {
    ...sessionLiveData(updated),
    change: body.resolution,
  });
  await publishLive(tx, centerId, 'attention.changed', {
    session_id: updated.session_id,
    reason: 'resolved',
  });
  await writeAudit(tx, {
    ...audit,
    action,
    objectType: 'attendance_session',
    objectId: row.session_id,
    centerId,
    before: summary(row),
    after: { ...summary(updated), correction_id: correctionId, resolution: body.resolution },
    reason: body.note ? `${body.reason_code}: ${body.note}` : body.reason_code,
  });
  return { row: updated, cfg };
}

/**
 * FR-055 close the day: staff deliberately leave a child who is still in the center for the review
 * queue. The decision and its reason are recorded (audit `session.left_for_review`) and the visit is
 * flagged Needs review now, so it is listed in the unresolved-visits queue and survives a reload.
 * The visit stays Open with no time invented (BR-ATT-015): a later scan still checks the child out,
 * and the day close makes it Incomplete as for any open visit (FR-054). This changes no attendance
 * fact, so no correction row and no outbox event are written; it is refused for a visit that is not
 * open or is already in the review queue.
 */
async function leaveForReview(
  tx: Tx,
  user: UserPrincipal,
  audit: Pick<AuditEntry, 'actorType' | 'actorId' | 'ipOrDevice' | 'requestId'>,
  row: SessionRow,
  snap: SessionSnapshot,
  body: SessionResolutionBody,
): Promise<SessionRow> {
  const centerId = row.center_id;
  if (!actingRole(user, centerId)) throw forbidden(undefined, 'role_cannot_correct');
  if (snap.state !== 'Open') {
    throw conflict('Only a visit still in the center can be left for review', 'session_not_open');
  }
  if (snap.flags.includes('needs_review')) {
    throw conflict('The visit is already in the review queue', 'already_in_review');
  }
  const updated = await writeSnapshot(
    tx,
    { ...snap, flags: [...snap.flags, 'needs_review'] },
    { departureEventId: row.departure_event_id },
  );
  await publishLive(tx, centerId, 'session.updated', {
    ...sessionLiveData(updated),
    change: body.resolution,
  });
  await publishLive(tx, centerId, 'attention.changed', {
    session_id: updated.session_id,
    reason: 'left_for_review',
  });
  await writeAudit(tx, {
    ...audit,
    action: 'session.left_for_review',
    objectType: 'attendance_session',
    objectId: row.session_id,
    centerId,
    before: summary(row),
    after: { ...summary(updated), resolution: body.resolution },
    reason: body.note ? `${body.reason_code}: ${body.note}` : body.reason_code,
  });
  return updated;
}

// ---------------------------------------------------------------------------------------------
// Raw scan log (FR-013..FR-017, BR-ATT-034): masked values, staff-facing reasons
// ---------------------------------------------------------------------------------------------

export async function scanLog(
  tx: Tx,
  settings: SettingsService,
  user: UserPrincipal,
  centerId: string,
  q: {
    date?: string | undefined;
    outcome?: string | undefined;
    limit: number;
    cursor?: string | undefined;
  },
): Promise<{ items: ScanLogItem[]; next_cursor: string | null; business_date: string }> {
  const cfg = await loadCenterConfig(tx, settings, centerId);
  const date = q.date ?? toBusinessDate(new Date(), cfg.timeZone);
  await assertHistoryAllowed(tx, settings, user, centerId, date, cfg);
  const { rows: bounds } = await tx.query<{ start: Date; end: Date }>(
    `SELECT ($1::date::timestamp AT TIME ZONE $2) AS start,
            (($1::date + 1)::timestamp AT TIME ZONE $2) AS end`,
    [date, cfg.timeZone],
  );
  const params: unknown[] = [centerId, bounds[0]!.start, bounds[0]!.end];
  const where = ['r.center_id = $1', 'r.occurred_at >= $2', 'r.occurred_at < $3'];
  if (q.outcome) {
    params.push(q.outcome);
    where.push(`r.outcome = $${params.length}`);
  }
  const cursor = instantCursor(q.cursor);
  if (cursor) {
    params.push(String(cursor.k), cursor.id);
    where.push(
      `(r.occurred_at, r.scan_id) > ($${params.length - 1}::timestamptz, $${params.length}::uuid)`,
    );
  }
  params.push(q.limit + 1);
  const { rows } = await tx.query<{
    scan_id: string;
    device_id: string;
    occurred_at: Date;
    received_at: Date;
    sequence: number;
    outcome: ScanLogItem['outcome'];
    reason: string | null;
    value_masked: string;
    student_id: string | null;
    short_display_name: string | null;
    offline: boolean;
    provisional_outcome: ScanLogItem['provisional_outcome'];
    flags: string[];
    reinterpreted_as: ScanLogItem['reinterpreted_as'];
  }>(
    `SELECT r.scan_id, r.device_id, r.occurred_at, r.received_at, r.sequence, r.outcome, r.reason,
            r.value_masked, r.student_id, st.short_display_name, r.offline, r.provisional_outcome, r.flags,
            (SELECT x.new_outcome FROM scan_reinterpretation x WHERE x.scan_id = r.scan_id
              ORDER BY x.created_at DESC, x.reinterpretation_id DESC LIMIT 1) AS reinterpreted_as
       FROM raw_scan_event r LEFT JOIN student st ON st.student_id = r.student_id
      WHERE ${where.join(' AND ')}
      ORDER BY r.occurred_at, r.scan_id LIMIT $${params.length}`,
    params,
  );
  const p = page(rows, q.limit, (r) => ({ k: r.occurred_at.toISOString(), id: r.scan_id }));
  return {
    items: p.items.map((r) => ({
      scan_id: r.scan_id,
      device_id: r.device_id,
      occurred_at: r.occurred_at.toISOString(),
      received_at: r.received_at.toISOString(),
      sequence: Number(r.sequence),
      outcome: r.outcome,
      reason: r.reason,
      value_masked: r.value_masked,
      student_id: r.student_id,
      short_display_name: r.short_display_name,
      offline: r.offline,
      provisional_outcome: r.provisional_outcome,
      flags: r.flags,
      reinterpreted_as:
        r.reinterpreted_as && r.reinterpreted_as !== r.outcome ? r.reinterpreted_as : null,
    })),
    next_cursor: p.next_cursor,
    business_date: date,
  };
}
