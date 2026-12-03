import {
  auditHash,
  reserveChainPositions,
  type AuditRecordFields,
} from '../../../apps/api/src/core/audit/writer.ts';
import { toJsonValue } from '../../../apps/api/src/core/audit/canonical.ts';
import { credentialValueHash, maskValue } from '../../../apps/api/src/core/crypto/index.ts';
import type { Db } from '../../../apps/api/src/core/db/pool.ts';
import { SYSTEM_SCOPE, withTransaction, type Tx } from '../../../apps/api/src/core/db/tx.ts';
import {
  openSession,
  toWireSessionState,
  transitionSession,
  type SessionSnapshot,
} from '../../../packages/domain/src/index.ts';
import {
  addDays,
  dhakaInstant,
  type GenCenter,
  type GenSecrets,
  type GenStudent,
  type ReferenceData,
} from './reference.ts';
import type { Rng } from './rng.ts';
import type { Scenario } from './scenarios.ts';
import { bulkInsert, csvArray } from './sql.ts';

/**
 * Months of scan history (DOC-035 D-6, DOC-039 §3 workload model) written as the live pipeline would
 * have left it after day close: raw scan ledger rows for every read (arrivals, departures, repeats
 * inside the guards, unknown codes), attendance events for accepted scans, derived sessions (Closed,
 * or Incomplete with the BR-ATT-015 day-close flags computed by the domain package), outbox rows, and
 * optionally the hash-chained `scan.recorded` / `session.day_closed` audit rows.
 *
 * Volume makes the per-scan API path impractical for years of history (millions of scans), so rows
 * are bulk-inserted with the owner connection, one center-month per transaction. Every database
 * constraint and trigger still applies (ledger immutability, device/center match, one Open session,
 * departure after arrival, unique event ID, audit chain). Interpretation follows the provisional
 * default rules (arrival guard 300 s, departure guard 120 s, P2 multi-visit policy).
 */

const ARRIVAL_GUARD_S = 300;
const DEPARTURE_GUARD_S = 120;
const MAX_STAY_S = 180 * 60;

export interface HistoryOptions {
  db: Db;
  secrets: GenSecrets;
  scenario: Scenario;
  ref: ReferenceData;
  rng: Rng;
  /** Last generated attendance day (inclusive, local). */
  lastDay: string;
  /** Closed weekdays (0 = Sunday … 6 = Saturday); Bangladesh weekend Friday by default. */
  closedWeekdays?: readonly number[];
  outbox?: boolean;
  log?: (msg: string) => void;
}

export interface HistoryCounts {
  days: number;
  rawScans: number;
  attendanceEvents: number;
  sessions: number;
  incompleteSessions: number;
  outbox: number;
  audit: number;
}

interface PendingScan {
  scanId: string;
  deviceIdx: number;
  occurredAt: Date;
  outcome: 'arrival' | 'departure' | 'ignored_repeat' | 'unknown';
  reason: string;
  rule: string;
  credentialId: string | null;
  studentId: string | null;
  valueHash: Buffer;
  masked: string;
  attendanceEventId: string | null;
  sessionId: string | null;
}

interface Buffers {
  raw: unknown[][];
  events: unknown[][];
  sessions: unknown[][];
  outbox: unknown[][];
  audit: Array<Omit<AuditRecordFields, 'seq' | 'chain_seq'>>;
}

function emptyBuffers(): Buffers {
  return { raw: [], events: [], sessions: [], outbox: [], audit: [] };
}

function credentialAt(s: GenStudent, at: Date) {
  return (
    s.credentials.find(
      (c) => c.validFrom.getTime() <= at.getTime() && (c.validTo === null || c.validTo > at),
    ) ?? s.credentials[s.credentials.length - 1]!
  );
}

function scannableOn(s: GenStudent, day: string): boolean {
  return s.scannableUntil === null || s.scannableUntil.toISOString().slice(0, 10) >= day;
}

function weekday(day: string): number {
  return new Date(`${day}T00:00:00Z`).getUTCDay();
}

/** Arrival second-of-day: 30% in the busiest 15 minutes (DOC-039 §3), the rest over the afternoon. */
function arrivalSecond(rng: Rng): number {
  if (rng.chance(0.3)) return 16 * 3600 + rng.int(0, 15 * 60 - 1);
  return rng.int(14 * 3600, 18 * 3600 + 30 * 60);
}

const RAW_COLUMNS = [
  { name: 'scan_id', type: 'uuid' },
  { name: 'device_id', type: 'uuid' },
  { name: 'center_id', type: 'uuid' },
  { name: 'credential_id', type: 'uuid' },
  { name: 'student_id', type: 'uuid' },
  { name: 'value_masked', type: 'text' },
  { name: 'value_hash', type: 'bytea' },
  { name: 'occurred_at', type: 'timestamptz' },
  { name: 'recorded_at', type: 'timestamptz' },
  { name: 'received_at', type: 'timestamptz' },
  { name: 'sequence', type: 'bigint' },
  { name: 'outcome', type: 'text' },
  { name: 'rule_config_version', type: 'bigint' },
  { name: 'attendance_event_id', type: 'uuid' },
  { name: 'reason', type: 'text' },
  { name: 'rule', type: 'text' },
  { name: 'session_id', type: 'uuid' },
] as const;

const EVENT_COLUMNS = [
  { name: 'attendance_event_id', type: 'uuid' },
  { name: 'student_id', type: 'uuid' },
  { name: 'center_id', type: 'uuid' },
  { name: 'type', type: 'text' },
  { name: 'effective_time', type: 'timestamptz' },
  { name: 'business_date', type: 'date' },
  { name: 'recorded_at', type: 'timestamptz' },
  { name: 'source', type: 'text' },
  { name: 'scan_id', type: 'uuid' },
  { name: 'rule_config_version', type: 'bigint' },
] as const;

const SESSION_COLUMNS = [
  { name: 'session_id', type: 'uuid' },
  { name: 'student_id', type: 'uuid' },
  { name: 'center_id', type: 'uuid' },
  { name: 'business_date', type: 'date' },
  { name: 'arrival_event_id', type: 'uuid' },
  { name: 'departure_event_id', type: 'uuid' },
  { name: 'arrival_time', type: 'timestamptz' },
  { name: 'departure_time', type: 'timestamptz' },
  { name: 'state', type: 'text' },
  csvArray('flags', 'text'),
  { name: 'duration_seconds', type: 'integer' },
  csvArray('enrollment_ids', 'uuid'),
  { name: 'created_at', type: 'timestamptz' },
  { name: 'updated_at', type: 'timestamptz' },
  { name: 'version', type: 'integer' },
] as const;

const OUTBOX_COLUMNS = [
  { name: 'outbox_id', type: 'uuid' },
  { name: 'event_type', type: 'text' },
  { name: 'center_id', type: 'uuid' },
  { name: 'aggregate_id', type: 'uuid' },
  { name: 'payload', type: 'jsonb' },
  { name: 'created_at', type: 'timestamptz' },
] as const;

const AUDIT_COLUMNS = [
  { name: 'audit_id', type: 'uuid' },
  { name: 'seq', type: 'bigint' },
  { name: 'chain_seq', type: 'bigint' },
  { name: 'actor_type', type: 'text' },
  { name: 'actor_id', type: 'uuid' },
  { name: 'action', type: 'text' },
  { name: 'object_type', type: 'text' },
  { name: 'object_id', type: 'uuid' },
  { name: 'center_id', type: 'uuid' },
  { name: 'after_summary', type: 'jsonb' },
  { name: 'reason', type: 'text' },
  { name: 'occurred_at', type: 'timestamptz' },
  { name: 'ip_or_device', type: 'text' },
  { name: 'prev_hash', type: 'bytea' },
  { name: 'hash', type: 'bytea' },
] as const;

/** Generate one center's attendance day into `buf`. */
function generateDay(
  center: GenCenter,
  day: string,
  sc: Scenario,
  rng: Rng,
  secrets: GenSecrets,
  configVersion: number,
  deviceSeq: number[],
  buf: Buffers,
  withOutbox: boolean,
  withAudit: boolean,
): { sessions: number; incomplete: number } {
  const scans: PendingScan[] = [];
  const nDevices = center.devices.length;
  let sessions = 0;
  let incomplete = 0;
  const mkSessionRow = (
    s: SessionSnapshot,
    student: GenStudent,
    arrivalEventId: string,
    departureEventId: string | null,
  ) => {
    buf.sessions.push([
      s.id,
      student.studentId,
      center.centerId,
      s.businessDate,
      arrivalEventId,
      departureEventId,
      s.arrivalAt,
      s.departureAt,
      toWireSessionState(s.state),
      s.flags.join(','),
      s.durationSeconds,
      student.enrollmentIds.join(','),
      s.arrivalAt,
      s.departureAt ?? dhakaInstant(addDays(day, 1), 0),
      2,
    ]);
  };

  for (const student of center.students) {
    if (!scannableOn(student, day) || !rng.chance(sc.attendanceRate)) continue;
    const arrivalAt = dhakaInstant(day, arrivalSecond(rng));
    const cred = credentialAt(student, arrivalAt);
    const stayS = Math.round(rng.normal(55 * 60, 12 * 60, 25 * 60, 120 * 60));
    const departureAt = new Date(arrivalAt.getTime() + stayS * 1000);
    const sessionId = rng.uuidV7(arrivalAt.getTime());
    const arrivalEventId = rng.uuidV7(arrivalAt.getTime());
    const arrivalScanId = rng.uuidV7(arrivalAt.getTime());
    const base = {
      credentialId: cred.credentialId,
      studentId: student.studentId,
      valueHash: cred.valueHash,
      masked: cred.masked,
      sessionId,
    };
    scans.push({
      ...base,
      scanId: arrivalScanId,
      deviceIdx: rng.int(0, nDevices - 1),
      occurredAt: arrivalAt,
      outcome: 'arrival',
      reason: 'arrival_accepted',
      rule: 'BR-ATT-005',
      attendanceEventId: arrivalEventId,
    });
    buf.events.push([
      arrivalEventId,
      student.studentId,
      center.centerId,
      'arrival',
      arrivalAt,
      day,
      arrivalAt,
      'scan',
      arrivalScanId,
      configVersion,
    ]);
    let snap = openSession({ id: sessionId, arrivalAt, timeZone: 'Asia/Dhaka' });
    const missingDeparture = rng.chance(sc.missingDepartureRate);
    let departureEventId: string | null = null;
    if (!missingDeparture) {
      departureEventId = rng.uuidV7(departureAt.getTime());
      const departureScanId = rng.uuidV7(departureAt.getTime());
      scans.push({
        ...base,
        scanId: departureScanId,
        deviceIdx: rng.int(0, nDevices - 1),
        occurredAt: departureAt,
        outcome: 'departure',
        reason: 'departure_accepted',
        rule: 'BR-ATT-008',
        attendanceEventId: departureEventId,
      });
      buf.events.push([
        departureEventId,
        student.studentId,
        center.centerId,
        'departure',
        departureAt,
        day,
        departureAt,
        'scan',
        departureScanId,
        configVersion,
      ]);
      const t = transitionSession(snap, {
        type: 'scan_departure',
        departureAt,
        maxStayS: MAX_STAY_S,
      });
      if (!t.ok) throw new Error(`domain rejected a generated departure: ${t.error}`);
      snap = t.session;
    } else {
      const t = transitionSession(snap, { type: 'day_close' });
      if (!t.ok) throw new Error(`domain rejected a generated day close: ${t.error}`);
      snap = t.session;
      incomplete++;
    }
    // Repeat reads inside the guards (2.5 raw scans per visit, DOC-039 §3).
    let repeats = 0;
    while (repeats < 3 && rng.chance(repeats === 0 ? sc.repeatRate : sc.repeatRate / 3)) {
      repeats++;
      const afterDeparture = !missingDeparture && rng.chance(0.3);
      const at = afterDeparture
        ? new Date(departureAt.getTime() + rng.int(2, DEPARTURE_GUARD_S - 5) * 1000)
        : new Date(arrivalAt.getTime() + rng.int(2, ARRIVAL_GUARD_S - 5) * 1000);
      scans.push({
        ...base,
        scanId: rng.uuidV7(at.getTime()),
        deviceIdx: rng.int(0, nDevices - 1),
        occurredAt: at,
        outcome: 'ignored_repeat',
        reason: afterDeparture ? 'repeat_within_departure_guard' : 'repeat_within_arrival_guard',
        rule: afterDeparture ? 'BR-ATT-010' : 'BR-ATT-007',
        attendanceEventId: null,
      });
    }
    mkSessionRow(snap, student, arrivalEventId, departureEventId);
    sessions++;
    if (withOutbox) {
      for (const [type, at] of [
        ['attendance.session.opened', arrivalAt],
        [
          missingDeparture ? 'attendance.session.corrected' : 'attendance.session.closed',
          missingDeparture ? dhakaInstant(addDays(day, 1), 0) : departureAt,
        ],
      ] as const) {
        const outboxId = rng.uuidV7(at.getTime());
        buf.outbox.push([
          outboxId,
          type,
          center.centerId,
          sessionId,
          JSON.stringify({
            schema_version: 'attendance.event.v1',
            event_id: outboxId,
            event_type: type,
            student_id: student.studentId,
            center_id: center.centerId,
            session_id: sessionId,
            business_date: day,
            state: type === 'attendance.session.opened' ? 'open' : toWireSessionState(snap.state),
            arrival_time: arrivalAt.toISOString(),
            departure_time: snap.departureAt ? snap.departureAt.toISOString() : null,
            duration_seconds: type === 'attendance.session.opened' ? null : snap.durationSeconds,
            occurred_at: at.toISOString(),
            recorded_at: at.toISOString(),
            source: missingDeparture && type !== 'attendance.session.opened' ? 'system' : 'scan',
            device_id: null,
            revision: type === 'attendance.session.opened' ? 1 : 2,
            supersedes: null,
          }),
          at,
        ]);
      }
    }
    if (withAudit && missingDeparture) {
      const at = dhakaInstant(addDays(day, 1), 0);
      buf.audit.push({
        audit_id: rng.uuidV7(at.getTime()),
        actor_type: 'system',
        actor_id: null,
        action: 'session.day_closed',
        object_type: 'attendance_session',
        object_id: sessionId,
        object_ref: null,
        center_id: center.centerId,
        before_summary: null,
        after_summary: { state: toWireSessionState(snap.state), flags: snap.flags, version: 2 },
        reason: 'BR-ATT-015',
        occurred_at: at,
        ip_or_device: null,
        request_id: null,
      });
    }
  }

  // Unknown codes (FR-014): reads of values that are no credential at all.
  const expectedUnknown = sessions * sc.unknownRate;
  const unknownCount = Math.floor(expectedUnknown) + (rng.chance(expectedUnknown % 1) ? 1 : 0);
  for (let k = 0; k < unknownCount; k++) {
    const at = dhakaInstant(day, rng.int(14 * 3600, 19 * 3600));
    const value = `XQ${rng.bytes(5).toString('hex').toUpperCase()}`;
    scans.push({
      scanId: rng.uuidV7(at.getTime()),
      deviceIdx: rng.int(0, nDevices - 1),
      occurredAt: at,
      outcome: 'unknown',
      reason: 'unknown_code',
      rule: 'BR-ATT-001',
      credentialId: null,
      studentId: null,
      valueHash: credentialValueHash(secrets.credentialPepper, value),
      masked: maskValue(value),
      attendanceEventId: null,
      sessionId: null,
    });
  }

  // Station sequence numbers follow capture order per device (OPS-021 reconciliation).
  scans.sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime());
  for (const s of scans) {
    const device = center.devices[s.deviceIdx]!;
    const sequence = deviceSeq[s.deviceIdx]!;
    deviceSeq[s.deviceIdx] = sequence + 1;
    const recordedAt = new Date(s.occurredAt.getTime() + rng.int(80, 400));
    buf.raw.push([
      s.scanId,
      device.deviceId,
      center.centerId,
      s.credentialId,
      s.studentId,
      s.masked,
      s.valueHash,
      s.occurredAt,
      recordedAt,
      recordedAt,
      sequence,
      s.outcome,
      configVersion,
      s.attendanceEventId,
      s.reason,
      s.rule,
      s.sessionId,
    ]);
    if (withAudit) {
      buf.audit.push({
        audit_id: rng.uuidV7(recordedAt.getTime()),
        actor_type: 'device',
        actor_id: device.deviceId,
        action: 'scan.recorded',
        object_type: 'raw_scan_event',
        object_id: s.scanId,
        object_ref: null,
        center_id: center.centerId,
        before_summary: null,
        after_summary: {
          outcome: s.outcome,
          reason: s.reason,
          rule: s.rule,
          value_masked: s.masked,
          student_id: s.studentId,
          session_id: s.sessionId,
          attendance_event_id: s.attendanceEventId,
          sequence,
          offline: false,
          alerts: [],
        },
        reason: null,
        occurred_at: new Date(Math.floor(recordedAt.getTime())),
        ip_or_device: device.deviceId.slice(0, 64),
        request_id: null,
      });
    }
  }
  return { sessions, incomplete };
}

/**
 * Append audit rows to their chains inside `tx` (same rules as core/audit/writer.ts: one chain per
 * center, the global chain for rows without a center; positions reserved under the chain head lock).
 */
async function appendAudit(tx: Tx, rows: Buffers['audit']): Promise<number> {
  if (rows.length === 0) return 0;
  const byChain = new Map<string | null, Buffers['audit']>();
  for (const r of rows) {
    const list = byChain.get(r.center_id) ?? [];
    list.push(r);
    byChain.set(r.center_id, list);
  }
  let written = 0;
  for (const [centerId, chainRows] of byChain) {
    const reserved = await reserveChainPositions(tx, centerId, chainRows.length);
    let prev = reserved.prevHash;
    const out: unknown[][] = [];
    chainRows.forEach((r, i) => {
      const fields: AuditRecordFields = {
        ...r,
        seq: reserved.seqs[i]!,
        chain_seq: reserved.chainSeqs[i] ?? null,
        before_summary: toJsonValue(r.before_summary),
        after_summary: toJsonValue(r.after_summary),
      };
      const hash = auditHash(prev, fields);
      out.push([
        fields.audit_id,
        fields.seq,
        fields.chain_seq,
        fields.actor_type,
        fields.actor_id,
        fields.action,
        fields.object_type,
        fields.object_id,
        fields.center_id,
        fields.after_summary === null ? null : JSON.stringify(fields.after_summary),
        fields.reason,
        fields.occurred_at,
        fields.ip_or_device,
        prev,
        hash,
      ]);
      prev = hash;
    });
    written += await bulkInsert(tx, 'audit_event', AUDIT_COLUMNS, out, 2000);
  }
  return written;
}

async function flush(tx: Tx, buf: Buffers): Promise<{ audit: number }> {
  // Raw scans first (attendance_event.scan_id is checked immediately; the ledger's links to events
  // and sessions are deferred to commit).
  await bulkInsert(tx, 'raw_scan_event', RAW_COLUMNS, buf.raw);
  await bulkInsert(tx, 'attendance_event', EVENT_COLUMNS, buf.events);
  await bulkInsert(tx, 'attendance_session', SESSION_COLUMNS, buf.sessions);
  if (buf.outbox.length) await bulkInsert(tx, 'outbox', OUTBOX_COLUMNS, buf.outbox, 2000);
  return { audit: await appendAudit(tx, buf.audit) };
}

export async function generateHistory(opts: HistoryOptions): Promise<HistoryCounts> {
  const { db, scenario: sc, ref } = opts;
  const log = opts.log ?? (() => undefined);
  const closed = new Set(opts.closedWeekdays ?? [5]);
  const withOutbox = opts.outbox ?? true;
  const counts: HistoryCounts = {
    days: 0,
    rawScans: 0,
    attendanceEvents: 0,
    sessions: 0,
    incompleteSessions: 0,
    outbox: 0,
    audit: 0,
  };
  if (sc.historyMonths <= 0) return counts;
  const cfg = await db.query<{ v: number }>(
    'SELECT coalesce(max(seq), 0)::bigint AS v FROM configuration',
  );
  const configVersion = Number(cfg.rows[0]!.v);
  const days: string[] = [];
  for (let d = ref.historyStart; d <= opts.lastDay; d = addDays(d, 1)) {
    if (!closed.has(weekday(d))) days.push(d);
  }
  counts.days = days.length;
  // One transaction per center and calendar month keeps transactions bounded and restartable.
  const months = [...new Set(days.map((d) => d.slice(0, 7)))];
  for (const center of ref.centers) {
    const deviceSeq = center.devices.map(() => 1);
    for (const month of months) {
      const rng = opts.rng.fork(`history:${center.code}:${month}`);
      const buf = emptyBuffers();
      for (const day of days) {
        if (!day.startsWith(month)) continue;
        const r = generateDay(
          center,
          day,
          sc,
          rng,
          opts.secrets,
          configVersion,
          deviceSeq,
          buf,
          withOutbox,
          sc.auditHistory,
        );
        counts.sessions += r.sessions;
        counts.incompleteSessions += r.incomplete;
      }
      const res = await withTransaction(db, SYSTEM_SCOPE, (tx) => flush(tx, buf), { retries: 0 });
      counts.rawScans += buf.raw.length;
      counts.attendanceEvents += buf.events.length;
      counts.outbox += buf.outbox.length;
      counts.audit += res.audit;
    }
    log(`history ${center.code}: ${counts.rawScans} raw scans so far`);
  }
  return counts;
}
