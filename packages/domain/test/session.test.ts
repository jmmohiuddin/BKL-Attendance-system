import { describe, expect, it } from 'vitest';
import {
  applyDayClose,
  isDayCloseDueFor,
  isPresenceUncertain,
  isUnresolved,
  openSession,
  presenceOf,
  refreshOpenSessionFlags,
  stayOf,
  transitionSession,
  type TransitionResult,
} from '../src/session.ts';
import type { SessionSnapshot } from '../src/types.ts';
import { dk, plus } from './helpers.ts';

const MAX = 10_800;
const arrival = dk('2026-12-01 16:05:00');

function ok(r: TransitionResult): SessionSnapshot {
  if (!r.ok) throw new Error(`expected ok, got ${r.error} from ${r.from}`);
  return r.session;
}

const open = (): SessionSnapshot => openSession({ id: 's1', arrivalAt: arrival });
const closed = (dep = dk('2026-12-01 16:52:00')): SessionSnapshot =>
  ok(transitionSession(open(), { type: 'scan_departure', departureAt: dep, maxStayS: MAX }));

describe('opening (BR-ATT-005, BR-ATT-021, BR-ATT-030)', () => {
  it('TC-ARR-001 a new session is Open with the Asia/Dhaka date of its arrival and no duration', () => {
    expect(open()).toEqual({
      id: 's1',
      state: 'Open',
      businessDate: '2026-12-01',
      arrivalAt: arrival,
      departureAt: null,
      flags: [],
      gaps: [],
      lastReentryAt: null,
      durationSeconds: null,
      stateBeforeVoid: null,
    });
  });

  it('TC-COR-002 AC-23 a staff arrival carries the manual flag', () => {
    expect(
      openSession({ id: 'm', arrivalAt: dk('2026-12-01 16:20'), flags: ['manual', 'manual'] })
        .flags,
    ).toEqual(['manual']);
  });

  it('BR-ATT-030 an arrival at 00:10 local belongs to that local date, not the UTC date', () => {
    expect(openSession({ id: 'x', arrivalAt: dk('2026-12-02 00:10') }).businessDate).toBe(
      '2026-12-02',
    );
  });
});

describe('scan transitions (BR-ATT-008, BR-ATT-012, BR-ATT-013)', () => {
  it('TC-DEP-001 Open -> Closed by a departure scan with the stay in seconds', () => {
    const c = closed();
    expect(c.state).toBe('Closed');
    expect(c.durationSeconds).toBe(47 * 60);
    expect(c.flags).toEqual([]);
  });

  it('BR-ATT-008 a closed stay above max stay is flagged long_stay + needs_review but keeps its duration', () => {
    const c = closed(plus(arrival, MAX + 1));
    expect(c.flags).toEqual(['long_stay', 'needs_review']);
    expect(c.durationSeconds).toBe(MAX + 1);
  });

  it('VR-02 a departure that is not after the arrival is refused (DB CHECK departure after arrival)', () => {
    expect(
      transitionSession(open(), { type: 'scan_departure', departureAt: arrival, maxStayS: MAX }),
    ).toEqual({
      ok: false,
      error: 'departure_not_after_arrival',
      from: 'Open',
    });
  });

  it('BR-ATT-013 an implausible stay (over 24 h) gets invalid_times and no duration', () => {
    const c = closed(plus(arrival, 86_401));
    expect(c.flags).toEqual(['invalid_times', 'needs_review']);
    expect(c.durationSeconds).toBeNull();
  });

  it('DOC-005 §18 Closed -> Closed by a second departure scan is invalid', () => {
    expect(
      transitionSession(closed(), {
        type: 'scan_departure',
        departureAt: dk('2026-12-01 17:30'),
        maxStayS: MAX,
      }),
    ).toMatchObject({ ok: false, error: 'invalid_transition', from: 'Closed' });
  });

  it('stayOf mirrors the duration rule including invalid times', () => {
    expect(stayOf(arrival, dk('2026-12-01 16:52'))).toBe(2820);
    expect(stayOf(arrival, null)).toBeNull();
    expect(stayOf(arrival, arrival)).toBeNull();
    expect(stayOf(arrival, dk('2026-12-01 15:00'))).toBeNull();
  });
});

describe('P3 re-entry merge (BR-ATT-011)', () => {
  it('BR-ATT-011 P3 Closed -> Open keeps the visit, records the gap and subtracts it from the final stay', () => {
    const c = closed(dk('2026-12-01 17:00'));
    const reopened = ok(
      transitionSession(c, { type: 'reentry_merge', reentryAt: dk('2026-12-01 17:10') }),
    );
    expect(reopened.state).toBe('Open');
    expect(reopened.departureAt).toBeNull();
    expect(reopened.durationSeconds).toBeNull();
    expect(reopened.lastReentryAt).toEqual(dk('2026-12-01 17:10'));
    expect(reopened.flags).toEqual(['re_entry_merged']);
    expect(reopened.gaps).toEqual([{ from: dk('2026-12-01 17:00'), to: dk('2026-12-01 17:10') }]);
    const final = ok(
      transitionSession(reopened, {
        type: 'scan_departure',
        departureAt: dk('2026-12-01 17:40'),
        maxStayS: MAX,
      }),
    );
    // 16:05 -> 17:40 is 95 min, minus the 10-minute gap.
    expect(final.durationSeconds).toBe(85 * 60);
  });

  it('BR-ATT-011 a re-entry before the departure, or on a non-Closed session, is refused', () => {
    const c = closed(dk('2026-12-01 17:00'));
    expect(
      transitionSession(c, { type: 'reentry_merge', reentryAt: dk('2026-12-01 16:59') }),
    ).toMatchObject({
      ok: false,
      error: 'reentry_before_departure',
    });
    expect(
      transitionSession(open(), { type: 'reentry_merge', reentryAt: dk('2026-12-01 17:00') }),
    ).toMatchObject({
      ok: false,
      error: 'invalid_transition',
    });
  });
});

describe('day close (BR-ATT-015, FR-054, TC-DAY-001)', () => {
  it('TC-DAY-001 AC-16 Open at day end becomes Incomplete + Needs review, no departure, no duration', () => {
    const s = ok(transitionSession(open(), { type: 'day_close' }));
    expect(s.state).toBe('Incomplete');
    expect(s.departureAt).toBeNull();
    expect(s.durationSeconds).toBeNull();
    expect(s.flags).toEqual(['needs_review', 'departure_not_recorded']);
  });

  it('DOC-005 §18 day close applies only to Open sessions', () => {
    expect(transitionSession(closed(), { type: 'day_close' })).toMatchObject({
      ok: false,
      error: 'invalid_transition',
    });
  });

  it('FR-054 applyDayClose at 00:00 Asia/Dhaka closes every due Open session, oldest first, and is idempotent', () => {
    const a = openSession({ id: 'late', arrivalAt: dk('2026-12-01 18:00') });
    const b = openSession({ id: 'early', arrivalAt: dk('2026-12-01 16:00') });
    const today = openSession({ id: 'today', arrivalAt: dk('2026-12-02 00:05') });
    const c = closed();
    const before = applyDayClose([a, b, today, c], dk('2026-12-01 23:59:59'));
    expect(before.closed).toEqual([]);
    const r = applyDayClose([a, b, today, c], dk('2026-12-02 00:10'));
    expect(r.closed.map((s) => s.id)).toEqual(['early', 'late']);
    expect(r.closed.every((s) => s.state === 'Incomplete')).toBe(true);
    expect(r.unchanged.map((s) => s.id).sort()).toEqual(['s1', 'today']);
    const again = applyDayClose([...r.closed, ...r.unchanged], dk('2026-12-02 00:20'));
    expect(again.closed).toEqual([]);
  });

  it('BR-ATT-015 a configured 21:30 close time closes the same evening', () => {
    expect(isDayCloseDueFor(open(), dk('2026-12-01 21:29:59'), { dayCloseLocal: '21:30' })).toBe(
      false,
    );
    expect(isDayCloseDueFor(open(), dk('2026-12-01 21:30'), { dayCloseLocal: '21:30' })).toBe(true);
    expect(isDayCloseDueFor(closed(), dk('2026-12-03 00:00'))).toBe(false);
  });

  it('DOC-005 §18 Incomplete -> Open is invalid (no scan or reopen can make a past day present again)', () => {
    const inc = ok(transitionSession(open(), { type: 'day_close' }));
    expect(
      transitionSession(inc, { type: 'reentry_merge', reentryAt: dk('2026-12-02 10:00') }),
    ).toMatchObject({
      ok: false,
      error: 'invalid_transition',
    });
    expect(
      transitionSession(inc, {
        type: 'scan_departure',
        departureAt: dk('2026-12-01 17:00'),
        maxStayS: MAX,
      }),
    ).toMatchObject({
      ok: false,
      error: 'invalid_transition',
    });
  });
});

describe('staff departures and conversions (BR-ATT-022, BR-ATT-023, FR-056)', () => {
  it('TC-COR-001 AC-24 Incomplete -> Closed (Corrected, manual) with a staff departure 5:15 PM; review resolved', () => {
    const inc = ok(transitionSession(open(), { type: 'day_close' }));
    const c = ok(
      transitionSession(inc, {
        type: 'staff_departure',
        departureAt: dk('2026-12-01 17:15'),
        maxStayS: MAX,
        source: 'staff',
      }),
    );
    expect(c.state).toBe('Closed');
    expect(c.durationSeconds).toBe(70 * 60);
    expect(c.flags).toEqual(['corrected', 'manual']);
  });

  it('TC-COR-003 BR-ATT-023 converting the 4:28 PM repeat closes the session at 4:28 PM (Corrected)', () => {
    const c = ok(
      transitionSession(open(), {
        type: 'staff_departure',
        departureAt: dk('2026-12-01 16:28'),
        maxStayS: MAX,
        source: 'convert_repeat',
      }),
    );
    expect(c.departureAt).toEqual(dk('2026-12-01 16:28'));
    expect(c.flags).toEqual(['corrected']);
  });

  it('TC-COR-007 a staff departure 3:00 PM for a 4:05 PM arrival is refused', () => {
    expect(
      transitionSession(open(), {
        type: 'staff_departure',
        departureAt: dk('2026-12-01 15:00'),
        maxStayS: MAX,
        source: 'staff',
      }),
    ).toMatchObject({ ok: false, error: 'departure_not_after_arrival' });
  });

  it('BR-ATT-022 a staff departure on a Closed or Voided session is refused', () => {
    expect(
      transitionSession(closed(), {
        type: 'staff_departure',
        departureAt: dk('2026-12-01 17:15'),
        maxStayS: MAX,
        source: 'staff',
      }),
    ).toMatchObject({ ok: false, error: 'invalid_transition' });
  });

  it('BR-ATT-027 a correction in a locked month is flagged changed_after_reporting', () => {
    const inc = ok(transitionSession(open(), { type: 'day_close' }));
    const c = ok(
      transitionSession(
        inc,
        {
          type: 'staff_departure',
          departureAt: dk('2026-12-01 17:15'),
          maxStayS: MAX,
          source: 'paper',
        },
        { periodLocked: true },
      ),
    );
    expect(c.flags).toEqual(['corrected', 'manual', 'changed_after_reporting']);
  });
});

describe('void, reversal and accidental check-out (BR-ATT-025, BR-ATT-010)', () => {
  it('TC-COR-004 void is reversible to the exact previous state', () => {
    for (const s of [open(), closed(), ok(transitionSession(open(), { type: 'day_close' }))]) {
      const v = ok(transitionSession(s, { type: 'void' }));
      expect(v.state).toBe('Voided');
      expect(v.stateBeforeVoid).toBe(s.state);
      expect(v.flags).toContain('corrected');
      const back = ok(transitionSession(v, { type: 'reverse_void' }));
      expect(back.state).toBe(s.state);
      expect(back.stateBeforeVoid).toBeNull();
      expect(back.departureAt).toEqual(s.departureAt);
      expect(back.durationSeconds).toBe(s.durationSeconds);
    }
  });

  it('DOC-005 §18 voiding a Voided session or reversing a non-voided one is invalid', () => {
    const v = ok(transitionSession(open(), { type: 'void' }));
    expect(transitionSession(v, { type: 'void' })).toMatchObject({
      ok: false,
      error: 'invalid_transition',
    });
    expect(transitionSession(open(), { type: 'reverse_void' })).toMatchObject({
      ok: false,
      error: 'invalid_transition',
    });
    expect(
      transitionSession({ ...v, stateBeforeVoid: null }, { type: 'reverse_void' }),
    ).toMatchObject({
      ok: false,
      error: 'nothing_to_reverse',
    });
  });

  it('DOC-005 §18 Voided -> Closed by a scan is invalid', () => {
    const v = ok(transitionSession(open(), { type: 'void' }));
    expect(
      transitionSession(v, {
        type: 'scan_departure',
        departureAt: dk('2026-12-01 17:00'),
        maxStayS: MAX,
      }),
    ).toMatchObject({
      ok: false,
      error: 'invalid_transition',
    });
  });

  it('BR-ATT-010 BR-ATT-025 voiding an accidental departure today returns the session to Open (Corrected)', () => {
    const v = ok(transitionSession(closed(), { type: 'void_departure', dayClosed: false }));
    expect(v.state).toBe('Open');
    expect(v.departureAt).toBeNull();
    expect(v.durationSeconds).toBeNull();
    expect(v.flags).toEqual(['corrected']);
  });

  it('Track 9 §12 voiding a departure after the day closed returns the session to Incomplete, not Open', () => {
    const v = ok(transitionSession(closed(), { type: 'void_departure', dayClosed: true }));
    expect(v.state).toBe('Incomplete');
    expect(v.flags).toEqual(['corrected', 'needs_review', 'departure_not_recorded']);
  });
});

describe('replace time (correction replace_time)', () => {
  it('BR-ATT-012 a corrected departure recalculates the duration and marks Corrected', () => {
    const c = ok(
      transitionSession(closed(), {
        type: 'replace_time',
        departureAt: dk('2026-12-01 17:30'),
        maxStayS: MAX,
      }),
    );
    expect(c.durationSeconds).toBe(85 * 60);
    expect(c.flags).toEqual(['corrected']);
  });

  it('BR-ATT-030 a replacement arrival may not move the session to another attendance day', () => {
    expect(
      transitionSession(open(), {
        type: 'replace_time',
        arrivalAt: dk('2026-11-30 16:00'),
        maxStayS: MAX,
      }),
    ).toMatchObject({ ok: false, error: 'arrival_changes_attendance_day' });
  });

  it('VR-02 a replacement that puts the departure before the arrival is refused', () => {
    expect(
      transitionSession(closed(), {
        type: 'replace_time',
        arrivalAt: dk('2026-12-01 17:00'),
        maxStayS: MAX,
      }),
    ).toMatchObject({ ok: false, error: 'departure_not_after_arrival' });
  });

  it('a departure time can only be replaced on a Closed session', () => {
    expect(
      transitionSession(open(), {
        type: 'replace_time',
        departureAt: dk('2026-12-01 17:00'),
        maxStayS: MAX,
      }),
    ).toMatchObject({ ok: false, error: 'invalid_transition' });
  });

  it('a resolved review clears needs_review and marks Corrected', () => {
    const c = closed(plus(arrival, MAX + 60));
    const r = ok(transitionSession(c, { type: 'resolve_review' }));
    expect(r.flags).toEqual(['long_stay', 'corrected']);
  });
});

describe('presence (BR-ATT-006, BR-ATT-014, FR-026, TC-DAY-003)', () => {
  const opts = { longStayS: 3 * 3600 };
  const s = openSession({ id: 'p', arrivalAt: dk('2026-12-01 14:00') });

  it('TC-DAY-003 FR-026 with a 3 h threshold, open since 2:00 PM: present at 4:59, uncertain at 5:00 and 5:05', () => {
    expect(isPresenceUncertain(s, dk('2026-12-01 16:59:59'), opts)).toBe(false);
    expect(isPresenceUncertain(s, dk('2026-12-01 17:00'), opts)).toBe(true);
    expect(isPresenceUncertain(s, dk('2026-12-01 17:05'), opts)).toBe(true);
  });

  it('BR-ATT-014 presence uncertain is a flag; the session is never closed with an invented time', () => {
    const f = refreshOpenSessionFlags(s, dk('2026-12-01 17:05'), opts);
    expect(f.state).toBe('Open');
    expect(f.departureAt).toBeNull();
    expect(f.flags).toEqual(['presence_uncertain', 'needs_review', 'long_stay']);
    expect(refreshOpenSessionFlags(f, dk('2026-12-01 17:10'), opts)).toBe(f);
    expect(refreshOpenSessionFlags(s, dk('2026-12-01 15:00'), opts)).toBe(s);
  });

  it('BR-ATT-006 past the center closing time the student shows Presence uncertain', () => {
    const o = { longStayS: 3 * 3600, closingTimeLocal: '19:00' };
    const evening = openSession({ id: 'e', arrivalAt: dk('2026-12-01 18:30') });
    expect(isPresenceUncertain(evening, dk('2026-12-01 19:00'), o)).toBe(false);
    expect(isPresenceUncertain(evening, dk('2026-12-01 19:00:01'), o)).toBe(true);
    expect(refreshOpenSessionFlags(evening, dk('2026-12-01 19:10'), o).flags).toEqual([
      'presence_uncertain',
      'needs_review',
    ]);
  });

  it('TC-ARR-002 BR-ATT-006 presenceOf derives not arrived / present / uncertain / left / departure missing', () => {
    const today = '2026-12-01';
    expect(presenceOf([], today, dk('2026-12-01 15:00'), opts)).toBe('not_arrived');
    expect(presenceOf([s], today, dk('2026-12-01 15:00'), opts)).toBe('present');
    expect(presenceOf([s], today, dk('2026-12-01 17:30'), opts)).toBe('presence_uncertain');
    expect(presenceOf([closed()], today, dk('2026-12-01 17:30'), opts)).toBe('left');
    const inc = ok(transitionSession(open(), { type: 'day_close' }));
    expect(presenceOf([inc], today, dk('2026-12-02 00:30'), opts)).toBe('departure_missing');
    const voided = ok(transitionSession(open(), { type: 'void' }));
    expect(presenceOf([voided], today, dk('2026-12-01 17:00'), opts)).toBe('not_arrived');
    // Yesterday's session does not make the student present today.
    expect(presenceOf([s], '2026-12-02', dk('2026-12-02 10:00'), opts)).toBe('not_arrived');
  });

  it('BR-ATT-006 a Closed session is never present or uncertain', () => {
    expect(isPresenceUncertain(closed(), dk('2026-12-01 23:00'), opts)).toBe(false);
  });
});

describe('unresolved (FR-085, DOC-019 M08)', () => {
  it('Incomplete or Needs-review non-voided sessions are unresolved', () => {
    expect(isUnresolved(open())).toBe(false);
    expect(isUnresolved(ok(transitionSession(open(), { type: 'day_close' })))).toBe(true);
    expect(isUnresolved(closed(plus(arrival, MAX + 1)))).toBe(true);
    const v = ok(
      transitionSession(ok(transitionSession(open(), { type: 'day_close' })), { type: 'void' }),
    );
    expect(isUnresolved(v)).toBe(false);
  });
});
