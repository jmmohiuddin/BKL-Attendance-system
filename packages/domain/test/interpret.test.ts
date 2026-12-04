import { describe, expect, it } from 'vitest';
import {
  displayFamilyFor,
  displayFor,
  interpretScan,
  type InterpretContext,
} from '../src/interpret.ts';
import { SCAN_OUTCOMES, type InterpretedOutcome } from '../src/types.ts';
import { baseCtx, cfg, dk, plus } from './helpers.ts';

const ARRIVAL = dk('2026-12-01 16:05:00');
const openToday = (over: Partial<NonNullable<InterpretContext['openSession']>> = {}) => ({
  id: 'sess-1',
  arrivalAt: ARRIVAL,
  businessDate: '2026-12-01',
  ...over,
});
const closedToday = (
  departureAt: Date,
  over: Partial<NonNullable<InterpretContext['lastClosedSession']>> = {},
) => ({
  id: 'sess-0',
  arrivalAt: dk('2026-12-01 16:05:00'),
  departureAt,
  businessDate: '2026-12-01',
  ...over,
});

describe('interpretScan — arrival (BR-ATT-005, FR-018)', () => {
  it('TC-ARR-001 FR-018 BR-ATT-005 AC-01 first valid scan creates an arrival and opens a session', () => {
    const r = interpretScan(baseCtx(ARRIVAL));
    expect(r.outcome).toBe('arrival');
    expect(r.action).toBe('open');
    expect(r.reason).toBe('arrival_accepted');
    expect(r.rule).toBe('BR-ATT-005');
    expect(r.businessDate).toBe('2026-12-01');
    expect(r.display).toEqual({ family: 'youre_in', showName: true });
    expect(r.flags).toEqual([]);
    expect(r.targetSessionId).toBeNull();
    expect(r.staleOpenSessionId).toBeNull();
  });

  it('FR-029 BR-ATT-030 an arrival at 23:50 local on 30 Nov belongs to 30 Nov although it is 17:50 UTC', () => {
    const at = new Date('2026-11-30T17:50:00Z');
    expect(interpretScan(baseCtx(at)).businessDate).toBe('2026-11-30');
  });

  it('FR-001 the system decides arrival vs departure from state only (same input, different state)', () => {
    const later = dk('2026-12-01 16:52:00');
    expect(interpretScan(baseCtx(later)).outcome).toBe('arrival');
    expect(interpretScan(baseCtx(later, { openSession: openToday() })).outcome).toBe('departure');
  });
});

describe('interpretScan — identifier, credential and student checks in Track 9 order', () => {
  it('TC-UNK-001 FR-014 BR-ATT-001 AC-05 unknown code: no attendance, ask-your-teacher family', () => {
    const r = interpretScan(baseCtx(ARRIVAL, { credential: null, student: null }));
    expect(r).toMatchObject({
      outcome: 'unknown',
      action: 'none',
      reason: 'unknown_code',
      rule: 'BR-ATT-001',
    });
    expect(r.display).toEqual({ family: 'ask_teacher', showName: false });
    expect(r.sessionFlags).toEqual([]);
    expect(r.eventFlags).toEqual([]);
  });

  it('BR-ATT-001 more than one matching credential is a data error that raises an alert', () => {
    const r = interpretScan(baseCtx(ARRIVAL, { credentialMatchCount: 2 }));
    expect(r.outcome).toBe('unknown');
    expect(r.reason).toBe('ambiguous_credential');
    expect(r.alerts).toEqual(['ambiguous_credential']);
    expect(r.action).toBe('none');
  });

  it('TC-UNK-002 FR-003 SEC-004 a value failing the pattern is an invalid identifier, shown like unknown', () => {
    const r = interpretScan(baseCtx(ARRIVAL, { valueValid: false }));
    expect(r).toMatchObject({
      outcome: 'unknown',
      action: 'none',
      reason: 'invalid_identifier',
      rule: 'FR-003',
    });
    expect(r.display.family).toBe('ask_teacher');
  });

  it.each([
    ['Suspended', 'credential_suspended'],
    ['Revoked', 'credential_revoked'],
    ['Retired', 'credential_retired'],
  ] as const)(
    'TC-UNK-003 FR-015 BR-ATT-002 %s credential is rejected as revoked (%s)',
    (status, reason) => {
      const r = interpretScan(baseCtx(ARRIVAL, { credential: { status } }));
      expect(r).toMatchObject({ outcome: 'revoked', action: 'none', reason, rule: 'BR-ATT-002' });
      expect(r.display.family).toBe('ask_teacher');
    },
  );

  it('BR-ATT-001 a Registered (not yet Active) credential does not resolve: unknown', () => {
    const r = interpretScan(baseCtx(ARRIVAL, { credential: { status: 'Registered' } }));
    expect(r).toMatchObject({ outcome: 'unknown', reason: 'credential_not_active' });
  });

  it('BR-ATT-001 an Active credential with no student raises a data alert', () => {
    const r = interpretScan(baseCtx(ARRIVAL, { student: null }));
    expect(r).toMatchObject({
      outcome: 'unknown',
      reason: 'student_not_found',
      alerts: ['credential_without_student'],
    });
  });

  it.each([
    ['Inactive', 'student_inactive'],
    ['Withdrawn', 'student_withdrawn'],
    ['Merged', 'student_merged'],
  ] as const)(
    'TC-UNK-004 FR-016 BR-ATT-003 %s student creates no attendance (%s)',
    (status, reason) => {
      const r = interpretScan(
        baseCtx(ARRIVAL, {
          student: { status, assignedToCenter: true, activeEnrollmentAtCenter: true },
        }),
      );
      expect(r).toMatchObject({ outcome: 'inactive', action: 'none', reason, rule: 'BR-ATT-003' });
      expect(r.display.family).toBe('ask_teacher');
    },
  );

  it('FR-062 a Draft (incomplete) record is rejected with the staff reason record incomplete', () => {
    const r = interpretScan(
      baseCtx(ARRIVAL, {
        student: {
          status: 'Inactive',
          assignedToCenter: true,
          activeEnrollmentAtCenter: true,
          recordIncomplete: true,
        },
      }),
    );
    expect(r).toMatchObject({
      outcome: 'inactive',
      action: 'none',
      reason: 'student_record_incomplete',
      rule: 'FR-062',
      sessionFlags: [],
    });
    expect(r.display).toEqual({ family: 'ask_teacher', showName: false });
    // A complete record with the same (held) status keeps the ordinary inactive reason.
    expect(
      interpretScan(
        baseCtx(ARRIVAL, {
          student: {
            status: 'Inactive',
            assignedToCenter: true,
            activeEnrollmentAtCenter: true,
            recordIncomplete: false,
          },
        }),
      ).reason,
    ).toBe('student_inactive');
  });

  it('BR-ATT-003 an Active student without an active enrollment at the scanning center is rejected', () => {
    const r = interpretScan(
      baseCtx(ARRIVAL, {
        student: { status: 'Active', assignedToCenter: true, activeEnrollmentAtCenter: false },
      }),
    );
    expect(r).toMatchObject({ outcome: 'inactive', reason: 'no_active_enrollment' });
  });

  it('TC-FR-015 FR-114 a gated student without a consent reference is rejected, never opened', () => {
    const r = interpretScan(
      baseCtx(ARRIVAL, {
        student: {
          status: 'Active',
          assignedToCenter: true,
          activeEnrollmentAtCenter: true,
          consentMissing: true,
        },
      }),
    );
    expect(r).toMatchObject({
      outcome: 'inactive',
      action: 'none',
      reason: 'consent_missing',
      rule: 'FR-114',
    });
    expect(r.display.family).toBe('ask_teacher');
    expect(r.display.showName).toBe(false);
    // Gate OFF (or a reference on file): the same student is admitted.
    const ok = interpretScan(
      baseCtx(ARRIVAL, {
        student: {
          status: 'Active',
          assignedToCenter: true,
          activeEnrollmentAtCenter: true,
          consentMissing: false,
        },
      }),
    );
    expect(ok).toMatchObject({ outcome: 'arrival', action: 'open' });
  });

  it('TC-UNK-005 FR-017 BR-ATT-004 a scan at another center is rejected as other_center (before the enrollment check)', () => {
    const r = interpretScan(
      baseCtx(ARRIVAL, {
        student: { status: 'Active', assignedToCenter: false, activeEnrollmentAtCenter: false },
      }),
    );
    expect(r).toMatchObject({
      outcome: 'other_center',
      action: 'none',
      reason: 'other_center',
      rule: 'BR-ATT-004',
    });
    expect(r.display.family).toBe('ask_teacher');
  });

  it('Track 9 order: invalid identifier > credential state > student status > center', () => {
    const everythingWrong = baseCtx(ARRIVAL, {
      valueValid: false,
      credential: { status: 'Revoked' },
      student: { status: 'Inactive', assignedToCenter: false, activeEnrollmentAtCenter: false },
    });
    expect(interpretScan(everythingWrong).reason).toBe('invalid_identifier');
    expect(interpretScan({ ...everythingWrong, valueValid: true }).outcome).toBe('revoked');
    expect(
      interpretScan({ ...everythingWrong, valueValid: true, credential: { status: 'Active' } })
        .outcome,
    ).toBe('inactive');
    expect(
      interpretScan({
        ...everythingWrong,
        valueValid: true,
        credential: { status: 'Active' },
        student: { status: 'Active', assignedToCenter: false, activeEnrollmentAtCenter: false },
      }).outcome,
    ).toBe('other_center');
  });

  it('BR-ATT-002 a rejected scan never touches an Open session', () => {
    const r = interpretScan(
      baseCtx(dk('2026-12-01 16:52:00'), {
        credential: { status: 'Revoked' },
        openSession: openToday(),
      }),
    );
    expect(r.action).toBe('none');
    expect(r.targetSessionId).toBeNull();
  });
});

describe('interpretScan — arrival guard and departure (BR-ATT-007, 008, 009)', () => {
  it('TC-DUP-001 FR-019 BR-ATT-007 AC-03 rescan at 4:05:40 is an ignored repeat, not a departure', () => {
    const r = interpretScan(baseCtx(dk('2026-12-01 16:05:40'), { openSession: openToday() }));
    expect(r).toMatchObject({
      outcome: 'ignored_repeat',
      action: 'none',
      reason: 'repeat_within_arrival_guard',
      rule: 'BR-ATT-007',
    });
    expect(r.display).toEqual({ family: 'already_done', showName: false });
  });

  it('BR-ATT-007 boundary: 299 s after arrival is a repeat', () => {
    const r = interpretScan(baseCtx(plus(ARRIVAL, 299), { openSession: openToday() }));
    expect(r.outcome).toBe('ignored_repeat');
  });

  it('BR-ATT-007 boundary: exactly 300 s after arrival the guard has elapsed: departure', () => {
    const r = interpretScan(baseCtx(plus(ARRIVAL, 300), { openSession: openToday() }));
    expect(r.outcome).toBe('departure');
    expect(r.durationSeconds).toBe(300);
  });

  it('BR-ATT-007 boundary: 299.999 s (sub-second) is still inside the guard', () => {
    const r = interpretScan(
      baseCtx(new Date(ARRIVAL.getTime() + 299_999), { openSession: openToday() }),
    );
    expect(r.outcome).toBe('ignored_repeat');
  });

  it('BR-ATT-007 a configured guard of 0 lets any later scan depart', () => {
    const r = interpretScan(
      baseCtx(plus(ARRIVAL, 1), { openSession: openToday(), config: cfg({ arrivalGuardS: 0 }) }),
    );
    expect(r.outcome).toBe('departure');
  });

  it('TC-DEP-001 FR-020 BR-ATT-008 AC-04 open since 4:05, scan 4:52: departure, 47 min', () => {
    const r = interpretScan(baseCtx(dk('2026-12-01 16:52:00'), { openSession: openToday() }));
    expect(r).toMatchObject({
      outcome: 'departure',
      action: 'close',
      reason: 'departure_accepted',
      rule: 'BR-ATT-008',
      targetSessionId: 'sess-1',
      durationSeconds: 47 * 60,
    });
    expect(r.display).toEqual({ family: 'goodbye', showName: true });
    expect(r.sessionFlags).toEqual([]);
  });

  it('TC-DEP-002 FR-020 BR-ATT-009 AC-10 a different credential of the same student closes the open session', () => {
    // Pairing is by student: the context carries the student's session, not the credential's.
    const math = interpretScan(baseCtx(ARRIVAL));
    expect(math.action).toBe('open');
    const english = interpretScan(baseCtx(dk('2026-12-01 16:40:00'), { openSession: openToday() }));
    expect(english).toMatchObject({ action: 'close', targetSessionId: 'sess-1' });
  });

  it('TC-FR-004 FR-030 BR-ATT-033 one visit is one session whatever the programs: in then out gives one session', () => {
    const inn = interpretScan(baseCtx(ARRIVAL));
    const out = interpretScan(baseCtx(dk('2026-12-01 17:00:00'), { openSession: openToday() }));
    expect([inn.action, out.action]).toEqual(['open', 'close']);
  });

  it('BR-ATT-008 a stay above the maximum stay is flagged long_stay + needs_review', () => {
    const r = interpretScan(baseCtx(plus(ARRIVAL, 3 * 3600 + 1), { openSession: openToday() }));
    expect(r.outcome).toBe('departure');
    expect(r.sessionFlags).toEqual(['long_stay', 'needs_review']);
    expect(r.durationSeconds).toBe(3 * 3600 + 1);
  });

  it('BR-ATT-008 a stay of exactly the maximum stay is not flagged', () => {
    const r = interpretScan(baseCtx(plus(ARRIVAL, 3 * 3600), { openSession: openToday() }));
    expect(r.sessionFlags).toEqual([]);
  });

  it('BR-ATT-013 a zero stay (guard disabled, same instant) is flagged invalid_times with no duration', () => {
    const r = interpretScan(
      baseCtx(ARRIVAL, { openSession: openToday(), config: cfg({ arrivalGuardS: 0 }) }),
    );
    expect(r.outcome).toBe('departure');
    expect(r.sessionFlags).toEqual(['invalid_times', 'needs_review']);
    expect(r.durationSeconds).toBeNull();
  });

  it("BR-ATT-032 a scan captured before the open session's arrival is never paired (out of order)", () => {
    const r = interpretScan(baseCtx(dk('2026-12-01 16:00:00'), { openSession: openToday() }));
    expect(r).toMatchObject({
      outcome: 'ignored_repeat',
      reason: 'out_of_order_scan',
      action: 'none',
    });
    expect(r.flags).toEqual(['out_of_order', 'needs_review']);
  });

  it('BR-ATT-007 contract field lastArrivalAt later than the arrival moves the guard reference', () => {
    const r = interpretScan(
      baseCtx(dk('2026-12-01 16:12:00'), {
        openSession: openToday(),
        lastArrivalAt: dk('2026-12-01 16:10:00'),
      }),
    );
    expect(r.outcome).toBe('ignored_repeat');
  });
});

describe('interpretScan — departure guard (BR-ATT-010)', () => {
  const departed = dk('2026-12-01 16:52:00');

  it('TC-DUP-002 FR-021 BR-ATT-010 departed 4:52, rescan 4:53: ignored repeat, no new arrival', () => {
    const r = interpretScan(
      baseCtx(dk('2026-12-01 16:53:00'), { lastClosedSession: closedToday(departed) }),
    );
    expect(r).toMatchObject({
      outcome: 'ignored_repeat',
      action: 'none',
      reason: 'repeat_within_departure_guard',
      rule: 'BR-ATT-010',
    });
    expect(r.display.family).toBe('already_done');
  });

  it('BR-ATT-010 boundary: 119 s after the departure is a repeat', () => {
    expect(
      interpretScan(baseCtx(plus(departed, 119), { lastClosedSession: closedToday(departed) }))
        .outcome,
    ).toBe('ignored_repeat');
  });

  it('BR-ATT-010 boundary: exactly 120 s after the departure the guard has elapsed (P2: new arrival)', () => {
    const r = interpretScan(
      baseCtx(plus(departed, 120), { lastClosedSession: closedToday(departed) }),
    );
    expect(r.outcome).toBe('arrival');
    expect(r.action).toBe('open');
  });

  it('BR-ATT-010 contract field lastDepartureAt is honoured when no closed session is supplied', () => {
    const r = interpretScan(baseCtx(plus(departed, 30), { lastDepartureAt: departed }));
    expect(r.outcome).toBe('ignored_repeat');
  });

  it('BR-ATT-010 the guard is time-based and also covers a repeat just after midnight', () => {
    const lateDeparture = dk('2026-12-01 23:59:30');
    const r = interpretScan(
      baseCtx(dk('2026-12-02 00:00:10'), {
        lastClosedSession: closedToday(lateDeparture, { arrivalAt: dk('2026-12-01 23:00:00') }),
      }),
    );
    expect(r.outcome).toBe('ignored_repeat');
    expect(r.businessDate).toBe('2026-12-02');
  });
});

describe('interpretScan — multiple visits per day (BR-ATT-011, FR-022)', () => {
  const firstVisitEnd = dk('2026-12-01 17:00:00');
  const returnAt = dk('2026-12-01 18:10:00');

  it('TC-MVS-001 FR-022 P2 a second visit at 6:10 PM opens a new session (Second visit today)', () => {
    const r = interpretScan(baseCtx(returnAt, { lastClosedSession: closedToday(firstVisitEnd) }));
    expect(r).toMatchObject({ outcome: 'arrival', action: 'open' });
    expect(r.sessionFlags).toEqual(['second_visit']);
    expect(r.flags).not.toContain('needs_review');
  });

  it("TC-MVS-002 FR-022 P1 a scan after the day's departure (past the guard) is rejected checked_out_today", () => {
    const r = interpretScan(
      baseCtx(returnAt, {
        lastClosedSession: closedToday(firstVisitEnd),
        config: cfg({ multiVisitPolicy: 'P1' }),
      }),
    );
    expect(r).toMatchObject({
      outcome: 'checked_out_today',
      action: 'none',
      reason: 'checked_out_today',
    });
    expect(r.display.family).toBe('ask_teacher');
  });

  it('BR-ATT-011 P1 inside the departure guard the repeat rule applies first', () => {
    const r = interpretScan(
      baseCtx(plus(firstVisitEnd, 60), {
        lastClosedSession: closedToday(firstVisitEnd),
        config: cfg({ multiVisitPolicy: 'P1' }),
      }),
    );
    expect(r.outcome).toBe('ignored_repeat');
  });

  it('BR-ATT-011 P1 a completed visit yesterday does not block today (sessions never carry over)', () => {
    const r = interpretScan(
      baseCtx(dk('2026-12-02 16:00:00'), {
        lastClosedSession: closedToday(firstVisitEnd),
        config: cfg({ multiVisitPolicy: 'P1' }),
      }),
    );
    expect(r.outcome).toBe('arrival');
    expect(r.sessionFlags).toEqual([]);
  });

  it('BR-ATT-011 P1 an earlier non-voided session today (e.g. Incomplete after an early day close) also blocks', () => {
    const r = interpretScan(
      baseCtx(returnAt, { nonVoidedSessionsToday: 1, config: cfg({ multiVisitPolicy: 'P1' }) }),
    );
    expect(r.outcome).toBe('checked_out_today');
  });

  it('BR-ATT-011 P3 a return within the re-entry gap reopens (merges into) the same visit', () => {
    const r = interpretScan(
      baseCtx(plus(firstVisitEnd, 600), {
        lastClosedSession: closedToday(firstVisitEnd),
        config: cfg({ multiVisitPolicy: 'P3', reentryGapS: 900 }),
      }),
    );
    expect(r).toMatchObject({
      outcome: 'arrival',
      action: 'reopen',
      reason: 're_entry_merged',
      targetSessionId: 'sess-0',
    });
    expect(r.sessionFlags).toEqual(['re_entry_merged']);
    expect(r.display.family).toBe('youre_in');
  });

  it('BR-ATT-011 P3 boundary: exactly the re-entry gap after the departure starts a new session', () => {
    const r = interpretScan(
      baseCtx(plus(firstVisitEnd, 900), {
        lastClosedSession: closedToday(firstVisitEnd),
        config: cfg({ multiVisitPolicy: 'P3', reentryGapS: 900 }),
      }),
    );
    expect(r.action).toBe('open');
    expect(r.sessionFlags).toEqual(['second_visit']);
  });

  it("BR-ATT-011 P3 never merges into a previous day's visit", () => {
    const lateYesterday = dk('2026-12-01 23:55:00');
    const r = interpretScan(
      baseCtx(dk('2026-12-02 00:05:00'), {
        lastClosedSession: closedToday(lateYesterday, { arrivalAt: dk('2026-12-01 23:00:00') }),
        config: cfg({ multiVisitPolicy: 'P3', reentryGapS: 900 }),
      }),
    );
    expect(r.action).toBe('open');
    expect(r.sessionFlags).toEqual([]);
  });

  it('BR-ATT-011 P3 the arrival guard runs from the re-entry and the gap is subtracted from the stay', () => {
    const open = openToday({
      arrivalAt: dk('2026-12-01 16:00:00'),
      lastReentryAt: dk('2026-12-01 17:10:00'),
      gapSeconds: 600,
    });
    expect(interpretScan(baseCtx(dk('2026-12-01 17:12:00'), { openSession: open })).outcome).toBe(
      'ignored_repeat',
    );
    const out = interpretScan(baseCtx(dk('2026-12-01 18:00:00'), { openSession: open }));
    expect(out.outcome).toBe('departure');
    expect(out.durationSeconds).toBe(2 * 3600 - 600);
  });

  it('BR-ATT-011 P4 a return creates a new session flagged for review', () => {
    const r = interpretScan(
      baseCtx(returnAt, {
        lastClosedSession: closedToday(firstVisitEnd),
        config: cfg({ multiVisitPolicy: 'P4' }),
      }),
    );
    expect(r).toMatchObject({ outcome: 'arrival', action: 'open' });
    expect(r.sessionFlags).toEqual(['second_visit', 'needs_review']);
  });
});

describe('interpretScan — day boundary (BR-ATT-015, BR-ATT-030, DOC-005 §18)', () => {
  it("TC-DAY-002 BR-ATT-030 a new day's first scan never closes the previous day's open session", () => {
    const r = interpretScan(
      baseCtx(dk('2026-12-02 16:00:00'), {
        openSession: {
          id: 'yesterday',
          arrivalAt: dk('2026-12-01 16:00:00'),
          businessDate: '2026-12-01',
        },
      }),
    );
    expect(r).toMatchObject({
      outcome: 'arrival',
      action: 'open',
      staleOpenSessionId: 'yesterday',
    });
    expect(r.targetSessionId).toBeNull();
    expect(r.businessDate).toBe('2026-12-02');
  });

  it('DOC-005 §18 midnight in Asia/Dhaka: 23:58 arrival, scan at 00:01 (inside the guard) is a new arrival', () => {
    const r = interpretScan(
      baseCtx(dk('2026-12-02 00:01:00'), {
        openSession: { id: 's', arrivalAt: dk('2026-12-01 23:58:00'), businessDate: '2026-12-01' },
      }),
    );
    expect(r.outcome).toBe('arrival');
    expect(r.staleOpenSessionId).toBe('s');
  });

  it('DOC-005 §18 the same session still departs at 23:59:59 on its own day', () => {
    const r = interpretScan(
      baseCtx(dk('2026-12-01 23:59:59'), {
        openSession: { id: 's', arrivalAt: dk('2026-12-01 23:50:00'), businessDate: '2026-12-01' },
      }),
    );
    expect(r).toMatchObject({
      outcome: 'departure',
      targetSessionId: 's',
      businessDate: '2026-12-01',
    });
  });

  it('BR-ATT-030 the attendance day follows Asia/Dhaka, not UTC: 00:30 local is the next day although UTC is still the previous date', () => {
    const at = new Date('2026-12-01T18:30:00Z'); // 2 Dec 00:30 in Dhaka
    expect(interpretScan(baseCtx(at)).businessDate).toBe('2026-12-02');
  });
});

describe('interpretScan — clock discrepancy and late sync (BR-ATT-031, BR-ATT-032, FR-028)', () => {
  it('TC-TIM-002 FR-028 BR-ATT-031 AC-31 device clock 5 min fast: flagged, needs review, both times kept', () => {
    const server = dk('2026-12-01 16:05:00');
    const device = plus(server, 300);
    const r = interpretScan(baseCtx(device, { now: server }));
    expect(r.outcome).toBe('arrival');
    expect(r.clockOffsetS).toBe(300);
    expect(r.flags).toEqual(['clock_offset', 'needs_review']);
    expect(r.sessionFlags).toEqual(['clock_offset', 'needs_review']);
    expect(r.eventFlags).toEqual(['clock_offset']);
    // Times are never rewritten: the attendance day is still that of the device capture time.
    expect(r.businessDate).toBe('2026-12-01');
  });

  it('FR-028 a station 3 minutes fast produces a flagged event', () => {
    const server = dk('2026-12-01 16:05:00');
    expect(interpretScan(baseCtx(plus(server, 180), { now: server })).eventFlags).toContain(
      'clock_offset',
    );
  });

  it('BR-ATT-031 boundary: exactly 60 s difference is within tolerance, 61 s is flagged', () => {
    const server = dk('2026-12-01 16:05:00');
    expect(interpretScan(baseCtx(plus(server, -60), { now: server })).flags).toEqual([]);
    expect(interpretScan(baseCtx(plus(server, -61), { now: server })).flags).toEqual([
      'clock_offset',
      'needs_review',
    ]);
  });

  it('BR-ATT-032 an offline scan uploaded hours later is late_sync, not a clock problem', () => {
    const occurred = dk('2026-12-01 16:05:00');
    const r = interpretScan(baseCtx(occurred, { now: plus(occurred, 7200), offline: true }));
    expect(r.flags).toEqual(['late_sync']);
    expect(r.eventFlags).toEqual(['late_sync']);
    expect(r.clockOffsetS).toBeNull();
  });

  it('BR-ATT-031 for offline scans the heartbeat-measured offset decides', () => {
    const occurred = dk('2026-12-01 16:05:00');
    const r = interpretScan(
      baseCtx(occurred, { now: plus(occurred, 7200), offline: true, deviceClockOffsetS: -95 }),
    );
    expect(r.flags).toEqual(['late_sync', 'clock_offset', 'needs_review']);
    expect(r.clockOffsetS).toBe(-95);
  });

  it("BR-ATT-031 a capture time in the server's future is flagged even for an offline scan", () => {
    const server = dk('2026-12-01 16:05:00');
    const r = interpretScan(baseCtx(plus(server, 600), { now: server, offline: true }));
    expect(r.flags).toContain('clock_offset');
    expect(r.clockOffsetS).toBe(600);
  });

  it('BR-ATT-031 a rejected scan still reports the clock flag but has no session flags', () => {
    const server = dk('2026-12-01 16:05:00');
    const r = interpretScan(baseCtx(plus(server, 300), { now: server, credential: null }));
    expect(r.flags).toEqual(['clock_offset', 'needs_review']);
    expect(r.sessionFlags).toEqual([]);
  });
});

describe('child display (BR-ATT-035, FR-031, FR-032)', () => {
  it('TC-BR-005 BR-ATT-035 FR-031 every outcome maps to one of the four families', () => {
    const expected: Record<string, string | null> = {
      arrival: 'youre_in',
      departure: 'goodbye',
      ignored_repeat: 'already_done',
      unknown: 'ask_teacher',
      revoked: 'ask_teacher',
      inactive: 'ask_teacher',
      other_center: 'ask_teacher',
      checked_out_today: 'ask_teacher',
      error: 'ask_teacher',
      suppressed: null,
    };
    for (const o of SCAN_OUTCOMES) expect(displayFamilyFor(o)).toBe(expected[o]);
  });

  it('FR-032 the short display name is shown only on arrival and departure', () => {
    const outcomes: InterpretedOutcome[] = [
      'arrival',
      'departure',
      'ignored_repeat',
      'unknown',
      'revoked',
      'inactive',
      'other_center',
      'checked_out_today',
    ];
    expect(outcomes.filter((o) => displayFor(o).showName)).toEqual(['arrival', 'departure']);
  });
});
