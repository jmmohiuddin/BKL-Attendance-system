import type { RosterItem, ScanOutcome, StudentSymbol } from '@bkl/contracts';
import {
  businessDate,
  interpretScan,
  toDomainStudentStatus,
  type ClosedSessionFacts,
  type DisplayFamily,
  type InterpretedOutcome,
  type OpenSessionFacts,
  type ScanValueResult,
} from '@bkl/domain';
import type { OutboxRecord } from '../storage/types.ts';
import type { StationConfig } from './config.ts';

/**
 * Station-local presence rebuilt from saved events (FR-008, BR-ATT-019) and the provisional
 * offline interpretation that uses it (FR-098, IMP-011).
 *
 * Only the station's own events of the current attendance day are known here, so the result is
 * always provisional: the server re-applies the rules in capture order on sync and flags any
 * session whose outcome changes (BR-ATT-032). Nothing from this module is shown to the child except
 * the result family and, where allowed, the short display name.
 */

interface DayFact {
  readonly eventId: string;
  readonly occurredMs: number;
  readonly sequence: number;
  readonly outcome: 'arrival' | 'departure';
}

interface StudentDay {
  openSession: OpenSessionFacts | null;
  lastClosedSession: ClosedSessionFacts | null;
  sessions: number;
  lastArrivalMs: number | null;
  lastDepartureMs: number | null;
}

/**
 * Outcome that counts for presence: the server's once acknowledged, else the provisional one.
 * A refused record (the child was told 'Not saved', or the server refused it for good) never counts:
 * FR-035 keeps the student's presence unchanged, also after a restart (FR-008) or a sync refusal.
 */
export function effectiveOutcome(record: OutboxRecord): ScanOutcome | null {
  if (record.state === 'rejected') return null;
  return record.server_outcome ?? record.provisional_outcome;
}

export class LocalPresence {
  private date: string;
  private readonly facts = new Map<string, DayFact[]>();
  private readonly timeZone: string;

  constructor(timeZone: string, now: number) {
    this.timeZone = timeZone;
    this.date = businessDate(now, timeZone);
  }

  /** Rebuild from saved events (restart recovery). */
  rebuild(records: readonly OutboxRecord[], now: number): void {
    this.facts.clear();
    this.date = businessDate(now, this.timeZone);
    for (const r of records) this.record(r);
  }

  /** Add or update one saved event. */
  record(r: OutboxRecord): void {
    if (!r.student_id) return;
    const occurredMs = Date.parse(r.occurred_at);
    if (businessDate(occurredMs, this.timeZone) !== this.date) return;
    const list = (this.facts.get(r.student_id) ?? []).filter((f) => f.eventId !== r.event_id);
    const outcome = effectiveOutcome(r);
    if (outcome === 'arrival' || outcome === 'departure') {
      list.push({ eventId: r.event_id, occurredMs, sequence: r.sequence, outcome });
      list.sort((a, b) => a.occurredMs - b.occurredMs || a.sequence - b.sequence);
    }
    if (list.length > 0) this.facts.set(r.student_id, list);
    else this.facts.delete(r.student_id);
  }

  /** Roll over to a new attendance day when needed. */
  ensureDate(now: number): void {
    const today = businessDate(now, this.timeZone);
    if (today !== this.date) {
      this.date = today;
      this.facts.clear();
    }
  }

  /** Number of students the station believes are inside (staff diagnostics only, never shown to children). */
  presentCount(): number {
    let n = 0;
    for (const id of this.facts.keys()) if (this.dayOf(id).openSession) n += 1;
    return n;
  }

  dayOf(studentId: string, policyP3ReentryGapS?: number): StudentDay {
    const day: StudentDay = {
      openSession: null,
      lastClosedSession: null,
      sessions: 0,
      lastArrivalMs: null,
      lastDepartureMs: null,
    };
    for (const f of this.facts.get(studentId) ?? []) {
      if (f.outcome === 'arrival') {
        day.lastArrivalMs = f.occurredMs;
        const closed = day.lastClosedSession;
        if (
          policyP3ReentryGapS !== undefined &&
          closed &&
          f.occurredMs - Date.parse(String(closed.departureAt)) < policyP3ReentryGapS * 1000
        ) {
          // P3 re-entry merged into the previous visit (BR-ATT-011).
          day.openSession = {
            id: closed.id,
            arrivalAt: closed.arrivalAt,
            businessDate: closed.businessDate,
            lastReentryAt: new Date(f.occurredMs).toISOString(),
          };
          day.lastClosedSession = null;
          continue;
        }
        if (!day.openSession) {
          day.sessions += 1;
          day.openSession = {
            id: f.eventId,
            arrivalAt: new Date(f.occurredMs).toISOString(),
            businessDate: this.date,
          };
        }
      } else if (day.openSession) {
        day.lastDepartureMs = f.occurredMs;
        day.lastClosedSession = {
          id: day.openSession.id,
          arrivalAt: day.openSession.arrivalAt,
          departureAt: new Date(f.occurredMs).toISOString(),
          businessDate: this.date,
        };
        day.openSession = null;
      }
    }
    return day;
  }
}

export interface ProvisionalInput {
  readonly config: StationConfig;
  readonly occurredAt: number;
  readonly now: number;
  readonly validation: ScanValueResult;
  /** Roster hit; `undefined` = not in the roster; `null` = no roster cached yet. */
  readonly rosterItem: RosterItem | undefined | null;
  readonly presence: LocalPresence;
}

export interface ProvisionalResult {
  readonly outcome: InterpretedOutcome;
  readonly family: DisplayFamily;
  readonly showName: boolean;
  readonly shortName: string | null;
  /** FR-034: personal symbol from the cached roster in 'symbol' mode (null when none). */
  readonly symbol: StudentSymbol | null;
}

/** FR-098: the same validation and guard rules as the server, on the station's local facts. */
export function interpretProvisionally(input: ProvisionalInput): ProvisionalResult {
  const { config, rosterItem } = input;
  const studentId = rosterItem?.student_id ?? null;
  input.presence.ensureDate(input.now);
  const day = studentId
    ? input.presence.dayOf(
        studentId,
        config.rules.multiVisitPolicy === 'P3' ? config.rules.reentryGapS : undefined,
      )
    : null;
  let studentStatus;
  try {
    studentStatus = rosterItem ? toDomainStudentStatus(rosterItem.status) : null;
  } catch {
    studentStatus = null;
  }
  const result = interpretScan({
    now: input.now,
    occurredAt: input.occurredAt,
    timeZone: config.timeZone,
    config: config.rules,
    valueValid: input.validation.ok,
    // The roster lists only codes that are scannable at this center (FR-097).
    credential: rosterItem && studentStatus ? { status: 'Active' } : null,
    credentialMatchCount: rosterItem && studentStatus ? 1 : 0,
    student:
      rosterItem && studentStatus
        ? {
            status: studentStatus,
            assignedToCenter: true,
            activeEnrollmentAtCenter: studentStatus === 'Active',
          }
        : null,
    openSession: day?.openSession ?? null,
    lastClosedSession: day?.lastClosedSession ?? null,
    nonVoidedSessionsToday: day?.sessions ?? 0,
    lastArrivalAt: day?.lastArrivalMs ?? null,
    lastDepartureAt: day?.lastDepartureMs ?? null,
    offline: true,
    deviceClockOffsetS: null,
  });
  const showName = result.display.showName && config.confirmationMode === 'short_name';
  const showSymbol = result.display.showName && config.confirmationMode === 'symbol';
  return {
    outcome: result.outcome,
    family: result.display.family,
    showName,
    shortName: showName && rosterItem ? rosterItem.short_display_name.slice(0, 20) : null,
    symbol: showSymbol && rosterItem?.symbol ? rosterItem.symbol : null,
  };
}
