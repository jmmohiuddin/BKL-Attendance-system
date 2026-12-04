import { v7 as uuidv7 } from 'uuid';
import {
  compileScanValuePattern,
  ruleConfigFromSettings,
  scanValuePatternFromSettings,
  toDomainSessionState,
  toWireSessionState,
  validateRuleConfig,
  type RuleConfig,
  type ScanValueValidator,
  type SessionFlag,
  type SessionGap,
  type SessionSnapshot,
} from '@bkl/domain';
import type {
  AttendanceEventSource,
  ConfirmationMode,
  OutboxEventType,
  ScanOutcome,
  SessionState,
} from '@bkl/contracts';
import type { Tx } from '../../core/db/tx.ts';
import type { SettingsService } from '../../core/settings/service.ts';

/**
 * Attendance persistence helpers shared by ingestion, sync, sessions, day close and reconciliation
 * (DOC-013 21.12-21.14, 21.22). All functions run inside the caller's transaction.
 */

export const newId = (): string => uuidv7();

// ---------------------------------------------------------------------------------------------
// Center configuration (FR-069): resolved settings -> rules engine configuration
// ---------------------------------------------------------------------------------------------

export interface CenterAttendanceConfig {
  centerId: string;
  timeZone: string;
  rule: RuleConfig;
  dayCloseLocal: string;
  /** BR-ATT-006: center closing time HH:MM (presence uncertain after it); null = not set. */
  closingTimeLocal: string | null;
  confirmationMode: ConfirmationMode;
  /** FR-114 / PRV-002 global consent gate: a student without a consent reference cannot scan. */
  consentGate: boolean;
  /** BR-ATT-004 / OQ-019: staff may record guest visits of other centers' students (default off). */
  visitingAllowed: boolean;
  validateValue: ScanValueValidator;
  configVersion: number;
}

export class ConfigurationError extends Error {
  override readonly name = 'ConfigurationError';
}

const validatorCache = new Map<string, ScanValueValidator>();

export async function loadCenterConfig(
  tx: Tx,
  settings: SettingsService,
  centerId: string,
): Promise<CenterAttendanceConfig> {
  const center = await tx.query<{ time_zone: string }>(
    'SELECT time_zone FROM center WHERE center_id = $1',
    [centerId],
  );
  if (!center.rows[0]) throw new ConfigurationError('center not visible');
  const resolved = await settings.resolve(tx, centerId);
  const v = resolved.values;
  const rule = ruleConfigFromSettings(v);
  // Settings are validated on the way in; re-check before use (INTEGRATION_CONTRACTS §9).
  const issues = validateRuleConfig(rule);
  if (issues.length > 0) {
    throw new ConfigurationError(
      `invalid rule configuration for center: ${issues.map((i) => i.field).join(', ')}`,
    );
  }
  const patternKey = JSON.stringify(v.scan_pattern);
  let validateValue = validatorCache.get(patternKey);
  if (!validateValue) {
    validateValue = compileScanValuePattern(scanValuePatternFromSettings(v.scan_pattern));
    if (validatorCache.size > 100) validatorCache.clear();
    validatorCache.set(patternKey, validateValue);
  }
  return {
    centerId,
    timeZone: center.rows[0].time_zone,
    rule,
    dayCloseLocal: v.day_close_local,
    closingTimeLocal: v.closing_time_local,
    confirmationMode: v.confirmation_mode,
    consentGate: v.consent_gate,
    visitingAllowed: v.visiting_allowed,
    validateValue,
    configVersion: resolved.configVersion,
  };
}

// ---------------------------------------------------------------------------------------------
// Sessions (DOC-013 21.14)
// ---------------------------------------------------------------------------------------------

export interface SessionRow {
  session_id: string;
  student_id: string;
  center_id: string;
  business_date: string;
  arrival_event_id: string;
  departure_event_id: string | null;
  arrival_time: Date;
  departure_time: Date | null;
  state: SessionState;
  flags: SessionFlag[];
  duration_seconds: number | null;
  gaps: Array<{ from: string; to: string }>;
  last_reentry_at: Date | null;
  departure_unknown: boolean;
  state_before_void: Exclude<SessionState, 'voided'> | null;
  enrollment_ids: string[];
  version: number;
  created_at: Date;
  updated_at: Date;
}

export const SESSION_COLUMNS = `s.session_id, s.student_id, s.center_id, s.business_date, s.arrival_event_id,
  s.departure_event_id, s.arrival_time, s.departure_time, s.state, s.flags, s.duration_seconds, s.gaps,
  s.last_reentry_at, s.departure_unknown, s.state_before_void, s.enrollment_ids, s.version, s.created_at,
  s.updated_at`;

export function toSnapshot(r: SessionRow): SessionSnapshot {
  return {
    id: r.session_id,
    state: toDomainSessionState(r.state),
    businessDate: r.business_date,
    arrivalAt: r.arrival_time,
    departureAt: r.departure_time,
    flags: r.flags,
    gaps: r.gaps.map((g) => ({ from: new Date(g.from), to: new Date(g.to) })),
    lastReentryAt: r.last_reentry_at,
    durationSeconds: r.duration_seconds,
    stateBeforeVoid: r.state_before_void ? toDomainSessionState(r.state_before_void) : null,
  } as SessionSnapshot;
}

export function gapsToJson(gaps: readonly SessionGap[]): string {
  return JSON.stringify(gaps.map((g) => ({ from: g.from.toISOString(), to: g.to.toISOString() })));
}

/** Persist a domain snapshot onto an existing session row (state, times, flags, duration, gaps). */
export async function writeSnapshot(
  tx: Tx,
  s: SessionSnapshot,
  opts: {
    departureEventId: string | null;
    departureUnknown?: boolean;
    /** Replace the arrival event (offline-sync replay re-derived it). */
    arrivalEventId?: string;
  },
): Promise<SessionRow> {
  const { rows } = await tx.query<SessionRow>(
    `UPDATE attendance_session s
        SET state = $2, arrival_time = $3, departure_time = $4, departure_event_id = $5, flags = $6,
            duration_seconds = $7, gaps = $8::jsonb, last_reentry_at = $9, state_before_void = $10,
            departure_unknown = coalesce($11, s.departure_unknown),
            arrival_event_id = coalesce($12, s.arrival_event_id)
      WHERE session_id = $1
      RETURNING ${SESSION_COLUMNS}`,
    [
      s.id,
      toWireSessionState(s.state),
      s.arrivalAt,
      s.departureAt,
      opts.departureEventId,
      s.flags,
      s.durationSeconds,
      gapsToJson(s.gaps),
      s.lastReentryAt,
      s.stateBeforeVoid ? toWireSessionState(s.stateBeforeVoid) : null,
      opts.departureUnknown ?? null,
      opts.arrivalEventId ?? null,
    ],
  );
  const row = rows[0];
  if (!row) throw new Error('session to update not found');
  return row;
}

export async function insertSession(
  tx: Tx,
  s: SessionSnapshot,
  opts: {
    studentId: string;
    centerId: string;
    arrivalEventId: string;
    departureEventId: string | null;
    enrollmentIds: readonly string[];
  },
): Promise<SessionRow> {
  const { rows } = await tx.query<SessionRow>(
    `INSERT INTO attendance_session AS s (session_id, student_id, center_id, business_date, arrival_event_id,
            departure_event_id, arrival_time, departure_time, state, flags, duration_seconds, gaps,
            last_reentry_at, enrollment_ids)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb, $13, $14)
     RETURNING ${SESSION_COLUMNS}`,
    [
      s.id,
      opts.studentId,
      opts.centerId,
      s.businessDate,
      opts.arrivalEventId,
      opts.departureEventId,
      s.arrivalAt,
      s.departureAt,
      toWireSessionState(s.state),
      s.flags,
      s.durationSeconds,
      gapsToJson(s.gaps),
      s.lastReentryAt,
      opts.enrollmentIds,
    ],
  );
  return rows[0]!;
}

// ---------------------------------------------------------------------------------------------
// Attendance events (DOC-013 21.13)
// ---------------------------------------------------------------------------------------------

export interface NewAttendanceEvent {
  id: string;
  studentId: string;
  centerId: string;
  type: 'arrival' | 'departure';
  effectiveTime: Date;
  businessDate: string;
  source: AttendanceEventSource;
  sourceRef?: string | null;
  scanId?: string | null;
  correctionId?: string | null;
  supersedes?: string | null;
  createdBy?: string | null;
  flags?: readonly string[];
  ruleConfigVersion?: number | null;
  /** Insert directly as superseded (P3 merged departure re-derived by a replay). */
  superseded?: boolean;
}

export async function insertEvent(tx: Tx, e: NewAttendanceEvent): Promise<void> {
  await tx.query(
    `INSERT INTO attendance_event (attendance_event_id, student_id, center_id, type, effective_time,
            business_date, source, source_ref, scan_id, correction_id, supersedes, created_by, flags,
            rule_config_version, status, status_changed_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14,
             CASE WHEN $15 THEN 'superseded' ELSE 'effective' END, CASE WHEN $15 THEN now() END)`,
    [
      e.id,
      e.studentId,
      e.centerId,
      e.type,
      e.effectiveTime,
      e.businessDate,
      e.source,
      e.sourceRef ?? null,
      e.scanId ?? null,
      e.correctionId ?? null,
      e.supersedes ?? null,
      e.createdBy ?? null,
      e.flags ?? [],
      e.ruleConfigVersion ?? null,
      e.superseded ?? false,
    ],
  );
}

/** effective -> voided | superseded (the only change the ledger allows, IMP-009). */
export async function setEventStatus(
  tx: Tx,
  eventId: string,
  status: 'voided' | 'superseded',
  correctionId: string | null = null,
): Promise<void> {
  await tx.query(
    `UPDATE attendance_event SET status = $2, status_changed_at = now(), status_correction_id = $3
      WHERE attendance_event_id = $1 AND status = 'effective'`,
    [eventId, status, correctionId],
  );
}

// ---------------------------------------------------------------------------------------------
// Outbox (API-016, DOC-015 §16): written in the same transaction, never delivered in phase one
// ---------------------------------------------------------------------------------------------

export async function writeOutbox(
  tx: Tx,
  opts: {
    eventType: OutboxEventType;
    centerId: string;
    session: SessionRow;
    source: AttendanceEventSource;
    deviceId?: string | null;
    occurredAt: Date;
    supersedes?: string | null;
  },
): Promise<void> {
  const outboxId = newId();
  const s = opts.session;
  const payload = {
    schema_version: 'attendance.event.v1',
    event_id: outboxId,
    event_type: opts.eventType,
    student_id: s.student_id,
    center_id: s.center_id,
    session_id: s.session_id,
    business_date: s.business_date,
    state: s.state,
    arrival_time: s.arrival_time.toISOString(),
    departure_time: s.departure_time ? s.departure_time.toISOString() : null,
    duration_seconds: s.duration_seconds,
    occurred_at: opts.occurredAt.toISOString(),
    recorded_at: new Date().toISOString(),
    source: opts.source,
    device_id: opts.deviceId ?? null,
    revision: s.version,
    supersedes: opts.supersedes ?? null,
  };
  await tx.query(
    `INSERT INTO outbox (outbox_id, event_type, schema_version, center_id, aggregate_id, payload)
     VALUES ($1, $2, 'attendance.event.v1', $3, $4, $5)`,
    [outboxId, opts.eventType, opts.centerId, s.session_id, JSON.stringify(payload)],
  );
}

/** Serialise all attendance changes of one student (IMP-010 per-student lock). */
export async function lockStudent(tx: Tx, studentId: string): Promise<boolean> {
  const { rows } = await tx.query('SELECT 1 FROM student WHERE student_id = $1 FOR NO KEY UPDATE', [
    studentId,
  ]);
  return rows.length > 0;
}

/** Live/staff summary of a session for SSE payloads (ids and state only, no names). */
export function sessionLiveData(s: SessionRow): Record<string, unknown> {
  return {
    session_id: s.session_id,
    student_id: s.student_id,
    business_date: s.business_date,
    state: s.state,
    flags: s.flags,
    version: s.version,
  };
}

// ---------------------------------------------------------------------------------------------
// Raw scan ledger (DOC-013 21.12): one immutable row per received scan
// ---------------------------------------------------------------------------------------------

/**
 * UX-024: flags of a staff-assisted scan. The scan is interpreted exactly like a self-scan; only the
 * stored raw scan and the attendance event it creates carry 'assisted'.
 */
export function withAssisted<T extends string>(flags: readonly T[], assisted: boolean): string[] {
  return assisted && !flags.includes('assisted' as T) ? [...flags, 'assisted'] : [...flags];
}

export interface NewRawScan {
  scanId: string;
  deviceId: string;
  centerId: string;
  credentialId: string | null;
  studentId: string | null;
  valueMasked: string;
  valueHash: Buffer | null;
  occurredAt: Date;
  sequence: number;
  outcome: ScanOutcome;
  ruleConfigVersion: number;
  attendanceEventId: string | null;
  offline: boolean;
  provisionalOutcome: ScanOutcome | null;
  clockOffsetS: number | null;
  /**
   * FR-028 / KI-27: the offset the station itself sent with the scan (evidence only; clockOffsetS
   * is the offset the scan was judged by). Absent/null = not sent.
   */
  stationClockOffsetS?: number | null;
  flags: readonly string[];
  reason: string | null;
  rule: string | null;
  sessionId: string | null;
  /** Central receipt time of the request (DATA-005); null = transaction time. */
  receivedAt?: Date | null;
}

export async function insertRawScan(tx: Tx, r: NewRawScan): Promise<{ recordedAt: Date }> {
  const { rows } = await tx.query<{ recorded_at: Date }>(
    `INSERT INTO raw_scan_event (scan_id, device_id, center_id, credential_id, student_id, value_masked,
            value_hash, occurred_at, sequence, outcome, rule_config_version, attendance_event_id, offline,
            provisional_outcome, clock_offset_s, flags, reason, rule, session_id, received_at,
            station_clock_offset_s)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19,
             coalesce($20, now()), $21)
     RETURNING recorded_at`,
    [
      r.scanId,
      r.deviceId,
      r.centerId,
      r.credentialId,
      r.studentId,
      r.valueMasked,
      r.valueHash,
      r.occurredAt,
      r.sequence,
      r.outcome,
      r.ruleConfigVersion,
      r.attendanceEventId,
      r.offline,
      r.provisionalOutcome,
      r.clockOffsetS === null ? null : Math.round(r.clockOffsetS),
      r.flags,
      r.reason,
      r.rule,
      r.sessionId,
      r.receivedAt ?? null,
      r.stationClockOffsetS ?? null,
    ],
  );
  return { recordedAt: rows[0]!.recorded_at };
}

/** Sessions of a student at a center matching an extra condition, locked for update. */
export async function lockedSessions(
  tx: Tx,
  studentId: string,
  centerId: string,
  where: string,
  params: readonly unknown[] = [],
  tail = 'ORDER BY s.arrival_time, s.session_id',
): Promise<SessionRow[]> {
  const { rows } = await tx.query<SessionRow>(
    `SELECT ${SESSION_COLUMNS} FROM attendance_session s
      WHERE s.student_id = $1 AND s.center_id = $2 AND (${where})
      ${tail} FOR UPDATE`,
    [studentId, centerId, ...params],
  );
  return rows;
}

/** Actor of a system or staff change, for audit entries written by shared helpers. */
export interface ChangeActor {
  actorType: 'user' | 'device' | 'system';
  actorId: string | null;
  ipOrDevice?: string | null;
  requestId?: string | null;
}

export const SYSTEM_ACTOR: ChangeActor = { actorType: 'system', actorId: null };

/**
 * A visit still needs staff attention (Unresolved Visits, FR-085, M08): Needs review, or Incomplete
 * without a staff "departure unknown" resolution (FR-056). Voided visits never count. The ONE
 * definition shared by the review queue (GET .../sessions/unresolved), the Unresolved Visits report
 * and the monthly summary count, so the report always matches the queue (FR-085 acceptance).
 */
export function isUnresolvedRow(r: {
  state: string;
  flags: readonly string[];
  departure_unknown: boolean;
}): boolean {
  if (r.state === 'voided') return false;
  if (r.flags.includes('needs_review')) return true;
  return r.state === 'incomplete' && !r.departure_unknown;
}

/** SQL twin of isUnresolvedRow over alias `s`. */
export const UNRESOLVED_SQL = `(s.state <> 'voided' AND ('needs_review' = ANY (s.flags) OR (s.state = 'incomplete' AND NOT s.departure_unknown)))`;
