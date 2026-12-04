import {
  businessDate as toBusinessDate,
  gapSecondsOf,
  interpretScan,
  largestClockOffset,
  openSession,
  startOfBusinessDate,
  addDays,
  toDomainCredentialStatus,
  toDomainStudentStatus,
  transitionSession,
  type CredentialFacts,
  type InterpretResult,
  type StudentFacts,
} from '@bkl/domain';
import {
  OUTCOME_FAMILY,
  STUDENT_SYMBOLS,
  type ScanEnvelope,
  type ScanOutcome,
  type ScanResult,
} from '@bkl/contracts';
import type { FastifyBaseLogger } from 'fastify';
import type { AppConfig } from '../../config.ts';
import type { DevicePrincipal } from '../../core/auth/types.ts';
import { writeAudit, type AuditEntry } from '../../core/audit/writer.ts';
import { credentialValueHashCandidates, maskValue } from '../../core/crypto/index.ts';
import type { Db } from '../../core/db/pool.ts';
import { scopeFor, withTransaction, type Tx } from '../../core/db/tx.ts';
import { AppError, forbidden, isAppError } from '../../core/errors/problem.ts';
import { claimIdempotencyKey, completeIdempotencyKey } from '../../core/idempotency/store.ts';
import { publishLive } from '../../core/live/feed.ts';
import type { SettingsService } from '../../core/settings/service.ts';
import { closeOverdueSessions, dayCloseSession } from './day-close.ts';
import {
  insertEvent,
  insertRawScan,
  insertSession,
  loadCenterConfig,
  lockedSessions,
  lockStudent,
  newId,
  sessionLiveData,
  setEventStatus,
  toSnapshot,
  writeOutbox,
  writeSnapshot,
  type CenterAttendanceConfig,
  type ChangeActor,
  withAssisted,
  type SessionRow,
} from './repo.ts';
import { replayStudentDay } from './sync.ts';

/**
 * Scan ingestion (WP-C1; FR-013..FR-017, FR-024, API-003/004, BR-ATT-017/034, NFR-003..005).
 *
 * One scan = one transaction (IMP-010) with synchronous_commit on:
 *   idempotency claim -> duplicate check -> credential resolve (peppered HMAC) -> student lock ->
 *   sessions -> rules engine -> raw scan + attendance event + session -> outbox, live feed, audit ->
 *   idempotency completion -> commit.
 * The immutable raw scan row carries the final outcome, so it is written once the interpretation is
 * known (inside the same transaction, before the event that references it).
 */

export interface ScanDeps {
  db: Db;
  settings: SettingsService;
  config: AppConfig;
}

export interface ScanCaller {
  device: DevicePrincipal;
  requestId: string;
  /** Central receipt time of the request (DATA-005 received time); defaults to the transaction time. */
  receivedAt?: Date;
  /** Request logger, for the event-ID conflict alert (FR-024). */
  log?: FastifyBaseLogger;
}

/**
 * The fields that identify a scan; transport flags (offline, provisional outcome, assisted) and the
 * station's per-scan clock estimate (clock_offset_s) are excluded.
 */
function fingerprintOf(e: ScanEnvelope): Record<string, unknown> {
  return {
    event_id: e.event_id,
    station_id: e.station_id,
    occurred_at: new Date(e.occurred_at).toISOString(),
    sequence: e.sequence,
    value: e.value,
  };
}

interface Resolved {
  valueValid: boolean;
  normalised: string | null;
  /** Hash under the current pepper (stored with the raw scan). */
  valueHash: Buffer | null;
  /** Lookup hashes: current pepper first, then the previous pepper during a rotation window. */
  lookupHashes: Buffer[];
  valueMasked: string;
}

function resolveValue(cfg: CenterAttendanceConfig, pepper: Buffer, raw: string): Resolved {
  const r = cfg.validateValue(raw);
  if (!r.ok) {
    // An unreadable value is still logged, masked (FR-013); no hash is kept for invalid input.
    return {
      valueValid: false,
      normalised: null,
      valueHash: null,
      lookupHashes: [],
      valueMasked: maskValue(raw),
    };
  }
  const lookupHashes = credentialValueHashCandidates(pepper, r.value);
  return {
    valueValid: true,
    normalised: r.value,
    valueHash: lookupHashes[0]!,
    lookupHashes,
    valueMasked: maskValue(r.value),
  };
}

interface CredentialRow {
  credential_id: string;
  credential_status: string;
  student_id: string | null;
}

interface StudentRow {
  student_status: string;
  assigned_to_center: boolean;
  enrollment_ids: string[];
  consent_referenced: boolean;
  record_incomplete: boolean;
}

async function shortNameOf(tx: Tx, studentId: string): Promise<string | null> {
  const { rows } = await tx.query<{ short_display_name: string }>(
    'SELECT short_display_name FROM student WHERE student_id = $1',
    [studentId],
  );
  return rows[0]?.short_display_name ?? null;
}

const SYMBOLS = new Set<string>(STUDENT_SYMBOLS);

async function symbolOf(tx: Tx, studentId: string): Promise<ScanResult['display']['symbol']> {
  const { rows } = await tx.query<{ symbol: string | null }>(
    'SELECT symbol FROM student WHERE student_id = $1',
    [studentId],
  );
  const symbol = rows[0]?.symbol ?? null;
  return symbol !== null && SYMBOLS.has(symbol)
    ? (symbol as ScanResult['display']['symbol'])
    : undefined;
}

async function displayFor(
  tx: Tx,
  cfg: CenterAttendanceConfig,
  outcome: ScanOutcome,
  studentId: string | null,
): Promise<ScanResult['display']> {
  const family = OUTCOME_FAMILY[outcome];
  // BR-ATT-035 / FR-032: only arrival and departure may show the approved short name, or (FR-034
  // mode 'symbol') the student's personal symbol. Without one the generic confirmation is shown.
  if (studentId !== null && (outcome === 'arrival' || outcome === 'departure')) {
    if (cfg.confirmationMode === 'short_name') {
      const name = await shortNameOf(tx, studentId);
      if (name) return { family, short_name: name };
    } else if (cfg.confirmationMode === 'symbol') {
      const symbol = await symbolOf(tx, studentId);
      if (symbol) return { family, symbol };
    }
  }
  return { family };
}

/** Process one scan envelope from an authenticated station. */
export async function submitScan(
  deps: ScanDeps,
  caller: ScanCaller,
  envelope: ScanEnvelope,
): Promise<ScanResult> {
  const device = caller.device;
  if (envelope.station_id !== device.deviceId) {
    throw forbidden('station_id does not match the authenticated station', 'station_mismatch');
  }
  const ttlHours = await deps.settings.globalValue('idempotency_ttl_h');
  const scope = scopeFor([device.centerId], `device:${device.deviceId}`, caller.requestId);
  try {
    return await withTransaction(deps.db, scope, async (tx) => {
      await tx.query('SET LOCAL synchronous_commit = on');
      const claim = await claimIdempotencyKey(tx, {
        principalType: 'device',
        principal: device.deviceId,
        key: envelope.event_id,
        payload: fingerprintOf(envelope),
        ttlHours,
      });
      if (claim.kind === 'replay') {
        // FR-013: the dropped duplicate is an attempt, not a new scan (BR-ATT-017): logged per station.
        await logDuplicateDropped(tx, caller, envelope, 'idempotency_replay');
        return claim.result as ScanResult;
      }
      // The live path's `scan.recorded` entry is appended LAST, right before COMMIT: the append locks
      // this center's audit chain head until the transaction ends, so nothing else may run inside
      // that window (F-3, NFR-003/NFR-004).
      const deferredAudit: AuditEntry[] = [];
      const result = await processScan(tx, deps, caller, envelope, deferredAudit);
      await completeIdempotencyKey(tx, claim, 200, result);
      for (const entry of deferredAudit) await writeAudit(tx, entry);
      return result;
    });
  } catch (err) {
    // The event ID exists in another center's ledger (never visible here): never reuse an event ID.
    const error =
      (err as { constraint?: string }).constraint === 'raw_scan_event_pkey'
        ? new AppError('idempotency-key-mismatch', { cause: err })
        : err;
    if (isAppError(error) && error.slug === 'idempotency-key-mismatch') {
      await raiseEventIdConflict(deps, caller, envelope);
    }
    throw error;
  }
}

/**
 * FR-024 / BR-ATT-017: the same event ID with different content is rejected AND raises an alert. The
 * scan transaction has rolled back, so the alert (audit entry + staff attention event) is written in
 * its own transaction. Only the masked value is recorded. A failure here never hides the 422.
 */
async function raiseEventIdConflict(
  deps: ScanDeps,
  caller: ScanCaller,
  envelope: ScanEnvelope,
): Promise<void> {
  const device = caller.device;
  try {
    await withTransaction(
      deps.db,
      scopeFor([device.centerId], `device:${device.deviceId}`, caller.requestId),
      async (tx) => {
        await publishLive(tx, device.centerId, 'attention.changed', {
          scan_id: envelope.event_id,
          device_id: device.deviceId,
          reason: 'event_id_conflict',
        });
        await writeAudit(tx, {
          actorType: 'device',
          actorId: device.deviceId,
          ipOrDevice: `device:${device.deviceId}`,
          requestId: caller.requestId,
          action: 'scan.event_id_conflict',
          objectType: 'raw_scan_event',
          objectId: envelope.event_id,
          centerId: device.centerId,
          after: {
            sequence: envelope.sequence,
            occurred_at: new Date(envelope.occurred_at).toISOString(),
            value_masked: maskValue(envelope.value),
            offline: envelope.offline === true,
          },
          reason: 'BR-ATT-017',
        });
      },
    );
    caller.log?.warn(
      { eventId: envelope.event_id, deviceId: device.deviceId, alert: 'event_id_conflict' },
      'scan event ID reused with different content',
    );
  } catch (alertErr) {
    caller.log?.error(
      { eventId: envelope.event_id, err: { message: (alertErr as Error).message } },
      'could not record the event ID conflict alert',
    );
  }
}

async function processScan(
  tx: Tx,
  deps: ScanDeps,
  caller: ScanCaller,
  envelope: ScanEnvelope,
  /** Receives the live path's audit entry; the caller appends it as the last statement. */
  deferredAudit: AuditEntry[],
): Promise<ScanResult> {
  const device = caller.device;
  const centerId = device.centerId;
  const occurredAt = new Date(envelope.occurred_at);
  const offline = envelope.offline === true;
  const assisted = envelope.assisted === true;
  const cfg = await loadCenterConfig(tx, deps.settings, centerId);
  const value = resolveValue(cfg, deps.config.secrets.credentialPepper, envelope.value);
  const actor: ChangeActor = {
    actorType: 'device',
    actorId: device.deviceId,
    ipOrDevice: `device:${device.deviceId}`,
    requestId: caller.requestId,
  };

  // BR-ATT-017: duplicate event IDs are dropped for all time (also after the idempotency key expired).
  const duplicate = await existingResult(tx, cfg, envelope, value);
  if (duplicate) {
    await logDuplicateDropped(tx, caller, envelope, 'ledger');
    return duplicate;
  }

  // BR-ATT-016 / FR-013: a read the station suppressed by its capture-side debounce is logged as such
  // and is never interpreted (it can never create attendance).
  if (envelope.provisional_outcome === 'suppressed') {
    return recordSuppressed(tx, cfg, caller, envelope, value, actor, deferredAudit);
  }

  // FR-010: the reserved test card checks readiness and never creates attendance.
  if (value.valueHash) {
    const test = await tx.query<{ test_card_id: string }>(
      `SELECT test_card_id FROM center_test_card
        WHERE value_hash = ANY($1::bytea[]) AND center_id = $2 AND retired_at IS NULL`,
      [value.lookupHashes, centerId],
    );
    if (test.rows[0]) {
      return recordSelfTest(
        tx,
        envelope,
        value,
        actor,
        test.rows[0].test_card_id,
        device,
        deferredAudit,
      );
    }
  }

  // Credential resolve by peppered HMAC (FR-013..FR-016).
  let credentialRows: CredentialRow[] = [];
  // During a pepper rotation window the previous pepper's hash is tried when the current one misses.
  // All candidates are looked up in ONE statement (one snapshot; the function is STABLE): with one
  // query per candidate, the re-key job could commit between them and the code would read as unknown.
  if (value.lookupHashes.length > 0) {
    credentialRows = (
      await tx.query<CredentialRow>(
        `SELECT f.credential_id, f.credential_status, f.student_id
           FROM unnest($1::bytea[]) WITH ORDINALITY AS h (hash, ord)
          CROSS JOIN LATERAL bkl_scan_credential_facts(h.hash, $2) f
          ORDER BY h.ord`,
        [value.lookupHashes, occurredAt],
      )
    ).rows.slice(0, 1);
  }
  const credentialRow = credentialRows.length === 1 ? credentialRows[0]! : null;
  const credential: CredentialFacts | null = credentialRows[0]
    ? { status: toDomainCredentialStatus(credentialRows[0].credential_status) }
    : null;
  const studentId = credentialRow?.student_id ?? null;
  const now = new Date();
  const bd = toBusinessDate(occurredAt, cfg.timeZone);

  let student: StudentFacts | null = null;
  let enrollmentIds: string[] = [];
  if (studentId !== null) {
    // Serialise every attendance change of this student (IMP-010).
    await lockStudent(tx, studentId);
    const s = (
      await tx.query<StudentRow>(
        `SELECT student_status, assigned_to_center, enrollment_ids, consent_referenced,
                record_incomplete
           FROM bkl_scan_student_facts($1, $2, $3)`,
        [studentId, centerId, bd],
      )
    ).rows[0];
    if (s) {
      enrollmentIds = s.enrollment_ids;
      student = {
        status: toDomainStudentStatus(s.student_status),
        assignedToCenter: s.assigned_to_center,
        activeEnrollmentAtCenter: s.enrollment_ids.length > 0,
        // FR-114 / TC-FR-015: also blocks students made Active before the gate was switched on.
        consentMissing: cfg.consentGate && !s.consent_referenced,
        // FR-062: a Draft record is refused as 'record incomplete'.
        recordIncomplete: s.record_incomplete,
      };
    }
    // Sessions never cross their attendance day: close what is overdue before applying the scan.
    await closeOverdueSessions(tx, cfg, studentId, now, actor);
  }

  // FR-028 / BR-ATT-031: the offset an offline scan is judged by (measured at capture for live scans).
  const offlineClockOffsetS = offline
    ? await offlineClockOffset(tx, device.deviceId, envelope, occurredAt)
    : null;

  const eligible =
    credential?.status === 'Active' &&
    credentialRows.length === 1 &&
    student !== null &&
    student.status === 'Active' &&
    student.assignedToCenter &&
    student.activeEnrollmentAtCenter &&
    student.consentMissing !== true;

  // WP-C4: late (offline or earlier day) and out-of-order scans are re-applied in capture order.
  if (eligible && studentId !== null) {
    const today = toBusinessDate(now, cfg.timeZone);
    const late = offline || bd < today || (await hasLaterScan(tx, cfg, studentId, bd, occurredAt));
    if (late) {
      const replayed = await replayStudentDay(tx, {
        cfg,
        device,
        actor,
        now,
        businessDate: bd,
        studentId,
        enrollmentIds,
        scan: {
          scanId: envelope.event_id,
          sequence: envelope.sequence,
          occurredAt,
          offline,
          provisionalOutcome: envelope.provisional_outcome ?? null,
          valueMasked: value.valueMasked,
          valueHash: value.valueHash,
          credentialId: credentialRow?.credential_id ?? null,
          deviceClockOffsetS: offlineClockOffsetS,
          stationClockOffsetS: envelope.clock_offset_s ?? null,
          receivedAt: caller.receivedAt ?? null,
          assisted,
        },
      });
      return {
        event_id: envelope.event_id,
        outcome: replayed.outcome,
        display: await displayFor(tx, cfg, replayed.outcome, studentId),
        recorded_at: replayed.recordedAt.toISOString(),
      };
    }
  }

  // Live path: the student's current sessions at this center.
  let open: SessionRow | null = null;
  let lastClosed: SessionRow | null = null;
  let todayCount = 0;
  if (studentId !== null && eligible) {
    open =
      (
        await lockedSessions(
          tx,
          studentId,
          centerId,
          `s.state = 'open'`,
          [],
          'ORDER BY s.arrival_time DESC LIMIT 1',
        )
      )[0] ?? null;
    lastClosed =
      (
        await lockedSessions(
          tx,
          studentId,
          centerId,
          `s.state = 'closed'`,
          [],
          'ORDER BY s.departure_time DESC, s.session_id DESC LIMIT 1',
        )
      )[0] ?? null;
    todayCount = Number(
      (
        await tx.query<{ n: number }>(
          `SELECT count(*)::int AS n FROM attendance_session
            WHERE student_id = $1 AND center_id = $2 AND business_date = $3 AND state <> 'voided'`,
          [studentId, centerId, bd],
        )
      ).rows[0]?.n ?? 0,
    );
  }

  const interp = interpretScan({
    now,
    occurredAt,
    timeZone: cfg.timeZone,
    config: cfg.rule,
    valueValid: value.valueValid,
    credential,
    credentialMatchCount: credentialRows.length,
    student: studentId === null ? null : student,
    openSession: open
      ? {
          id: open.session_id,
          arrivalAt: open.arrival_time,
          businessDate: open.business_date,
          lastReentryAt: open.last_reentry_at,
          gapSeconds: gapSecondsOf(toSnapshot(open).gaps),
        }
      : null,
    lastClosedSession:
      lastClosed && lastClosed.departure_time
        ? {
            id: lastClosed.session_id,
            arrivalAt: lastClosed.arrival_time,
            departureAt: lastClosed.departure_time,
            businessDate: lastClosed.business_date,
          }
        : null,
    nonVoidedSessionsToday: todayCount,
    offline,
    deviceClockOffsetS: offlineClockOffsetS,
  });

  if (interp.staleOpenSessionId !== null && open && open.session_id === interp.staleOpenSessionId) {
    await dayCloseSession(tx, open, actor);
    open = null;
  }

  const outcome = interp.outcome;
  const applied = await applyLive(tx, {
    cfg,
    interp,
    envelope,
    occurredAt,
    offline,
    value,
    credentialId: credentialRows.length === 1 ? credentialRow!.credential_id : null,
    studentId: studentId !== null && interp.reason !== 'student_not_found' ? studentId : null,
    enrollmentIds,
    open,
    lastClosed,
    device,
    receivedAt: caller.receivedAt ?? null,
  });

  await publishLive(tx, centerId, 'scan', {
    scan_id: envelope.event_id,
    device_id: device.deviceId,
    outcome,
    reason: interp.reason,
    value_masked: value.valueMasked,
    student_id: applied.studentId,
    session_id: applied.session?.session_id ?? applied.rawSessionId,
    occurred_at: occurredAt.toISOString(),
    flags: withAssisted(interp.flags, assisted),
  });
  if (applied.session) {
    const type =
      interp.action === 'open'
        ? 'session.opened'
        : interp.action === 'close'
          ? 'session.closed'
          : 'session.updated';
    await publishLive(tx, centerId, type, sessionLiveData(applied.session));
    if (applied.session.flags.includes('needs_review')) {
      await publishLive(tx, centerId, 'attention.changed', {
        session_id: applied.session.session_id,
        reason: 'needs_review',
      });
    }
  }
  if (interp.alerts.length > 0 || interp.flags.includes('needs_review')) {
    await publishLive(tx, centerId, 'attention.changed', {
      scan_id: envelope.event_id,
      reason: interp.alerts[0] ?? interp.reason,
    });
  }
  const display = await displayFor(tx, cfg, outcome, applied.studentId);
  deferredAudit.push({
    ...actor,
    action: 'scan.recorded',
    objectType: 'raw_scan_event',
    objectId: envelope.event_id,
    centerId,
    after: {
      outcome,
      reason: interp.reason,
      rule: interp.rule,
      value_masked: value.valueMasked,
      student_id: applied.studentId,
      session_id: applied.session?.session_id ?? applied.rawSessionId,
      attendance_event_id: applied.eventId,
      sequence: envelope.sequence,
      offline,
      alerts: interp.alerts,
      ...(assisted ? { assisted: true } : {}),
    },
  });
  return {
    event_id: envelope.event_id,
    outcome,
    display,
    recorded_at: applied.recordedAt.toISOString(),
  };
}

interface LiveInput {
  cfg: CenterAttendanceConfig;
  interp: InterpretResult;
  envelope: ScanEnvelope;
  occurredAt: Date;
  offline: boolean;
  value: Resolved;
  credentialId: string | null;
  studentId: string | null;
  enrollmentIds: string[];
  open: SessionRow | null;
  lastClosed: SessionRow | null;
  device: DevicePrincipal;
  receivedAt: Date | null;
}

interface LiveApplied {
  recordedAt: Date;
  studentId: string | null;
  eventId: string | null;
  session: SessionRow | null;
  rawSessionId: string | null;
}

/** Write the raw scan, the attendance event and the session change for a live interpretation. */
async function applyLive(tx: Tx, x: LiveInput): Promise<LiveApplied> {
  const { cfg, interp, envelope } = x;
  const centerId = cfg.centerId;
  const raw = (eventId: string | null, sessionId: string | null) =>
    insertRawScan(tx, {
      scanId: envelope.event_id,
      deviceId: x.device.deviceId,
      centerId,
      credentialId: x.credentialId,
      studentId: x.studentId,
      valueMasked: x.value.valueMasked,
      valueHash: x.value.valueHash,
      occurredAt: x.occurredAt,
      sequence: envelope.sequence,
      outcome: interp.outcome,
      ruleConfigVersion: cfg.configVersion,
      attendanceEventId: eventId,
      offline: x.offline,
      provisionalOutcome: envelope.provisional_outcome ?? null,
      clockOffsetS: interp.clockOffsetS,
      stationClockOffsetS: envelope.clock_offset_s ?? null,
      flags: withAssisted(interp.flags, envelope.assisted === true),
      reason: interp.reason,
      rule: interp.rule,
      sessionId,
      receivedAt: x.receivedAt,
    });
  const event = (id: string, type: 'arrival' | 'departure', supersedes: string | null = null) =>
    insertEvent(tx, {
      id,
      studentId: x.studentId!,
      centerId,
      type,
      effectiveTime: x.occurredAt,
      businessDate: interp.businessDate,
      source: 'scan',
      scanId: envelope.event_id,
      supersedes,
      flags: withAssisted(interp.eventFlags, envelope.assisted === true),
      ruleConfigVersion: cfg.configVersion,
    });
  const outbox = (eventType: Parameters<typeof writeOutbox>[1]['eventType'], s: SessionRow) =>
    writeOutbox(tx, {
      eventType,
      centerId,
      session: s,
      source: 'scan',
      deviceId: x.device.deviceId,
      occurredAt: x.occurredAt,
    });

  if (interp.action === 'open' && x.studentId !== null) {
    const eventId = newId();
    const snapshot = openSession({
      id: newId(),
      arrivalAt: x.occurredAt,
      timeZone: cfg.timeZone,
      flags: interp.sessionFlags,
    });
    const { recordedAt } = await raw(eventId, snapshot.id);
    await event(eventId, 'arrival');
    const session = await insertSession(tx, snapshot, {
      studentId: x.studentId,
      centerId,
      arrivalEventId: eventId,
      departureEventId: null,
      enrollmentIds: x.enrollmentIds,
    });
    await outbox('attendance.session.opened', session);
    return {
      recordedAt,
      studentId: x.studentId,
      eventId,
      session,
      rawSessionId: session.session_id,
    };
  }

  if (interp.action === 'close' && x.open && x.open.session_id === interp.targetSessionId) {
    const t = transitionSession(toSnapshot(x.open), {
      type: 'scan_departure',
      departureAt: x.occurredAt,
      maxStayS: cfg.rule.maxStayS,
      flags: interp.sessionFlags,
    });
    if (!t.ok) throw new Error(`scan departure refused by the session rules: ${t.error}`);
    const eventId = newId();
    const { recordedAt } = await raw(eventId, x.open.session_id);
    await event(eventId, 'departure');
    const session = await writeSnapshot(tx, t.session, { departureEventId: eventId });
    await outbox('attendance.session.closed', session);
    return {
      recordedAt,
      studentId: x.studentId,
      eventId,
      session,
      rawSessionId: session.session_id,
    };
  }

  if (
    interp.action === 'reopen' &&
    x.lastClosed &&
    x.lastClosed.session_id === interp.targetSessionId &&
    x.lastClosed.departure_event_id
  ) {
    // BR-ATT-011 P3: the departure is superseded by the re-entry; the gap is removed from the stay.
    const t = transitionSession(toSnapshot(x.lastClosed), {
      type: 'reentry_merge',
      reentryAt: x.occurredAt,
      flags: interp.sessionFlags,
    });
    if (!t.ok) throw new Error(`re-entry refused by the session rules: ${t.error}`);
    const eventId = newId();
    const mergedDeparture = x.lastClosed.departure_event_id;
    const { recordedAt } = await raw(eventId, x.lastClosed.session_id);
    await setEventStatus(tx, mergedDeparture, 'superseded');
    await event(eventId, 'arrival', mergedDeparture);
    const session = await writeSnapshot(tx, t.session, { departureEventId: null });
    await outbox('attendance.session.corrected', session);
    return {
      recordedAt,
      studentId: x.studentId,
      eventId,
      session,
      rawSessionId: session.session_id,
    };
  }

  if (interp.action !== 'none') {
    throw new Error(`scan action ${interp.action} has no matching session`);
  }
  // Ignored repeats point at the session they repeat (for convert-repeat, BR-ATT-023).
  const rawSessionId =
    interp.outcome === 'ignored_repeat' || interp.outcome === 'checked_out_today'
      ? (x.open?.session_id ?? x.lastClosed?.session_id ?? null)
      : null;
  const { recordedAt } = await raw(null, rawSessionId);
  return { recordedAt, studentId: x.studentId, eventId: null, session: null, rawSessionId };
}

/** Largest magnitude of a stored clock offset (raw_scan_event.clock_offset_s is an integer). */
const CLOCK_OFFSET_LIMIT_S = 2_147_483_647;

/**
 * Clock offset (device - server, seconds) of an offline scan (BR-ATT-031, TC-RES-015). The server
 * cannot measure it at capture, so it uses the offset the station's last heartbeat reported. That
 * offset can be stale: a station whose clock was reset by a power cut (dead CMOS) can sync its
 * queue before its first heartbeat after the reboot. A capture time before the station was even
 * registered is impossible, so it proves an offset of at least that gap; the larger of the two is
 * used so such a scan is flagged and never accepted as a plausible time.
 */
async function deviceClockOffset(
  tx: Tx,
  deviceId: string,
  occurredAt: Date,
): Promise<number | null> {
  const { rows } = await tx.query<{
    last_clock_offset_s: number | null;
    registered_at: Date | null;
  }>('SELECT last_clock_offset_s, registered_at FROM device WHERE device_id = $1', [deviceId]);
  const reported = rows[0]?.last_clock_offset_s ?? null;
  const registeredAt = rows[0]?.registered_at ?? null;
  if (registeredAt === null || occurredAt.getTime() >= registeredAt.getTime()) return reported;
  const proven = -Math.min(
    CLOCK_OFFSET_LIMIT_S,
    Math.ceil((registeredAt.getTime() - occurredAt.getTime()) / 1000),
  );
  return reported === null || reported > proven ? proven : reported;
}

/**
 * FR-028 / BR-ATT-031 (KI-27): the offset an offline scan is judged by. Three independent estimates,
 * the largest magnitude wins (none can invent an offset, each can miss one):
 *   - the station's own estimate at capture (envelope clock_offset_s: last heartbeat offset corrected
 *     by the wall-clock jump measured against its monotonic clock), which catches a clock set back
 *     while offline with no heartbeat in between;
 *   - the offset of the station's last heartbeat, or the offset proven by its registration time;
 *   - the offset proven by the station's previous scan: a capture time earlier than that of the
 *     scan with the next lower sequence number from the same station means the clock went back by
 *     at least the difference (flagged only beyond clock_tolerance_s, so jitter is never flagged).
 */
async function offlineClockOffset(
  tx: Tx,
  deviceId: string,
  envelope: ScanEnvelope,
  occurredAt: Date,
): Promise<number | null> {
  const reported = await deviceClockOffset(tx, deviceId, occurredAt);
  // The station's previous scan (index raw_scan_event_device_seq_idx: one row, not a range scan).
  // A previous scan already flagged for its clock is no reference: its capture time was itself wrong
  // (e.g. a clock running ahead that a heartbeat then corrected), so it proves nothing about this one.
  const { rows } = await tx.query<{ latest: Date; flagged: boolean }>(
    `SELECT occurred_at AS latest, 'clock_offset' = ANY (flags) AS flagged FROM raw_scan_event
      WHERE device_id = $1 AND sequence < $2
      ORDER BY sequence DESC LIMIT 1`,
    [deviceId, envelope.sequence],
  );
  const latest = rows[0] && !rows[0].flagged ? rows[0].latest : null;
  const provenBySequence =
    latest !== null && latest.getTime() > occurredAt.getTime()
      ? -Math.min(CLOCK_OFFSET_LIMIT_S, Math.ceil((latest.getTime() - occurredAt.getTime()) / 1000))
      : null;
  return largestClockOffset([envelope.clock_offset_s, reported, provenBySequence]);
}

/**
 * FR-013 / BR-ATT-017: a re-sent scan whose event ID was already processed is dropped (the ledger
 * row is never written twice), and the attempt is logged for the station so authorised staff see it
 * in the station activity. Same transaction as the replayed answer; no student data is logged.
 */
async function logDuplicateDropped(
  tx: Tx,
  caller: ScanCaller,
  envelope: ScanEnvelope,
  detectedBy: 'idempotency_replay' | 'ledger',
): Promise<void> {
  await tx.query(
    `INSERT INTO station_status_log (device_id, center_id, event, detail)
     VALUES ($1, $2, 'duplicate_dropped', $3)`,
    [
      caller.device.deviceId,
      caller.device.centerId,
      JSON.stringify({
        scan_id: envelope.event_id,
        sequence: envelope.sequence,
        occurred_at: new Date(envelope.occurred_at).toISOString(),
        received_at: (caller.receivedAt ?? new Date()).toISOString(),
        offline: envelope.offline === true,
        detected_by: detectedBy,
      }),
    ],
  );
}

/** A scan of the same student and attendance day captured later is already recorded. */
async function hasLaterScan(
  tx: Tx,
  cfg: CenterAttendanceConfig,
  studentId: string,
  bd: string,
  occurredAt: Date,
): Promise<boolean> {
  const end = startOfBusinessDate(addDays(bd, 1), cfg.timeZone);
  const { rows } = await tx.query(
    `SELECT 1 FROM raw_scan_event
      WHERE student_id = $1 AND center_id = $2 AND occurred_at > $3 AND occurred_at < $4
        AND outcome IN ('arrival', 'departure', 'ignored_repeat', 'checked_out_today')
      LIMIT 1`,
    [studentId, cfg.centerId, occurredAt, end],
  );
  return rows.length > 0;
}

/**
 * BR-ATT-017: an event ID already in the ledger is never processed again. The same content returns
 * the original result; different content under the same event ID is a client error (422).
 */
async function existingResult(
  tx: Tx,
  cfg: CenterAttendanceConfig,
  envelope: ScanEnvelope,
  value: Resolved,
): Promise<ScanResult | null> {
  const { rows } = await tx.query<{
    device_id: string;
    occurred_at: Date;
    sequence: number;
    value_masked: string;
    value_hash: Buffer | null;
    outcome: ScanOutcome;
    student_id: string | null;
    recorded_at: Date;
  }>(
    `SELECT device_id, occurred_at, sequence, value_masked, value_hash, outcome, student_id, recorded_at
       FROM raw_scan_event WHERE scan_id = $1`,
    [envelope.event_id],
  );
  const r = rows[0];
  if (r) {
    const storedHash = r.value_hash;
    const same =
      r.device_id === envelope.station_id &&
      r.occurred_at.getTime() === new Date(envelope.occurred_at).getTime() &&
      Number(r.sequence) === envelope.sequence &&
      r.value_masked === value.valueMasked &&
      (storedHash === null
        ? value.valueHash === null
        : value.lookupHashes.some((h) => storedHash.equals(h)));
    if (!same) throw new AppError('idempotency-key-mismatch');
    return {
      event_id: envelope.event_id,
      outcome: r.outcome,
      display: await displayFor(tx, cfg, r.outcome, r.student_id),
      recorded_at: r.recorded_at.toISOString(),
    };
  }
  const test = await tx.query<{ at: Date; detail: { sequence?: number } }>(
    `SELECT at, detail FROM station_status_log
      WHERE device_id = $1 AND event = 'self_test' AND detail ->> 'scan_id' = $2`,
    [envelope.station_id, envelope.event_id],
  );
  const t = test.rows[0];
  if (t) {
    if (t.detail.sequence !== envelope.sequence) throw new AppError('idempotency-key-mismatch');
    return {
      event_id: envelope.event_id,
      outcome: 'ignored_repeat',
      display: { family: OUTCOME_FAMILY.ignored_repeat },
      recorded_at: t.at.toISOString(),
      readiness_check: true,
    };
  }
  return null;
}

/** FR-010 / FR-081: test card scan -> station readiness check, no attendance, no raw attendance scan. */
async function recordSelfTest(
  tx: Tx,
  envelope: ScanEnvelope,
  value: Resolved,
  actor: ChangeActor,
  testCardId: string,
  device: DevicePrincipal,
  /** Receives the audit entry; submitScan appends it as the last statement (F-3). */
  deferredAudit: AuditEntry[],
): Promise<ScanResult> {
  const { rows } = await tx.query<{ at: Date }>(
    `INSERT INTO station_status_log (device_id, center_id, event, detail)
     VALUES ($1, $2, 'self_test', $3) RETURNING at`,
    [
      device.deviceId,
      device.centerId,
      JSON.stringify({
        scan_id: envelope.event_id,
        sequence: envelope.sequence,
        occurred_at: new Date(envelope.occurred_at).toISOString(),
        value_masked: value.valueMasked,
        offline: envelope.offline === true,
        result: 'readiness_verified',
      }),
    ],
  );
  const at = rows[0]!.at;
  await publishLive(tx, device.centerId, 'station.status', {
    device_id: device.deviceId,
    event: 'self_test',
    result: 'readiness_verified',
    scan_id: envelope.event_id,
  });
  deferredAudit.push({
    ...actor,
    action: 'station.self_test',
    objectType: 'device',
    objectId: device.deviceId,
    centerId: device.centerId,
    after: {
      scan_id: envelope.event_id,
      test_card_id: testCardId,
      value_masked: value.valueMasked,
      sequence: envelope.sequence,
    },
  });
  return {
    event_id: envelope.event_id,
    outcome: 'ignored_repeat',
    display: { family: OUTCOME_FAMILY.ignored_repeat },
    recorded_at: at.toISOString(),
    readiness_check: true,
  };
}

/**
 * BR-ATT-016: the station suppressed this read with its capture-side debounce (same value, same
 * station, inside about 2 s) and sends it only so that every scan attempt is in the ledger (FR-013).
 * It is logged with outcome 'suppressed', no student lookup and no attendance (minimal log, DATA-018).
 */
async function recordSuppressed(
  tx: Tx,
  cfg: CenterAttendanceConfig,
  caller: ScanCaller,
  envelope: ScanEnvelope,
  value: Resolved,
  actor: ChangeActor,
  /** Receives the audit entry; submitScan appends it as the last statement (F-3). */
  deferredAudit: AuditEntry[],
): Promise<ScanResult> {
  const device = caller.device;
  const { recordedAt } = await insertRawScan(tx, {
    scanId: envelope.event_id,
    deviceId: device.deviceId,
    centerId: device.centerId,
    credentialId: null,
    studentId: null,
    valueMasked: value.valueMasked,
    valueHash: value.valueHash,
    occurredAt: new Date(envelope.occurred_at),
    sequence: envelope.sequence,
    outcome: 'suppressed',
    ruleConfigVersion: cfg.configVersion,
    attendanceEventId: null,
    offline: envelope.offline === true,
    provisionalOutcome: 'suppressed',
    clockOffsetS: null,
    stationClockOffsetS: envelope.clock_offset_s ?? null,
    flags: withAssisted([], envelope.assisted === true),
    reason: 'debounce_suppressed',
    rule: 'BR-ATT-016',
    sessionId: null,
    receivedAt: caller.receivedAt ?? null,
  });
  deferredAudit.push({
    ...actor,
    action: 'scan.recorded',
    objectType: 'raw_scan_event',
    objectId: envelope.event_id,
    centerId: device.centerId,
    after: {
      outcome: 'suppressed',
      reason: 'debounce_suppressed',
      rule: 'BR-ATT-016',
      value_masked: value.valueMasked,
      sequence: envelope.sequence,
      offline: envelope.offline === true,
    },
  });
  return {
    event_id: envelope.event_id,
    outcome: 'suppressed',
    display: { family: OUTCOME_FAMILY.suppressed },
    recorded_at: recordedAt.toISOString(),
  };
}
