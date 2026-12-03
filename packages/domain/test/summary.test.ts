import { describe, expect, it } from 'vitest';
import { openSession, transitionSession } from '../src/session.ts';
import {
  countableStaySeconds,
  dailySummary,
  isAttendedDay,
  monthlySummary,
} from '../src/summary.ts';
import type { SessionSnapshot } from '../src/types.ts';
import { dk } from './helpers.ts';

const MAX = 10_800;

function visit(id: string, from: string, to: string | null): SessionSnapshot {
  const s = openSession({ id, arrivalAt: dk(from) });
  if (to === null) return s;
  const r = transitionSession(s, { type: 'scan_departure', departureAt: dk(to), maxStayS: MAX });
  if (!r.ok) throw new Error(r.error);
  return r.session;
}
function incomplete(id: string, from: string): SessionSnapshot {
  const r = transitionSession(openSession({ id, arrivalAt: dk(from) }), { type: 'day_close' });
  if (!r.ok) throw new Error(r.error);
  return r.session;
}
function voided(s: SessionSnapshot): SessionSnapshot {
  const r = transitionSession(s, { type: 'void' });
  if (!r.ok) throw new Error(r.error);
  return r.session;
}

describe('attended day (BR-ATT-036)', () => {
  it('TC-RPT-001 BR-ATT-036 a day with at least one non-voided session is attended', () => {
    expect(isAttendedDay([visit('a', '2026-11-03 16:00', '2026-11-03 16:45')])).toBe(true);
    expect(isAttendedDay([openSession({ id: 'o', arrivalAt: dk('2026-11-03 16:00') })])).toBe(true);
    expect(isAttendedDay([])).toBe(false);
    expect(isAttendedDay([voided(visit('v', '2026-11-03 16:00', '2026-11-03 16:45'))])).toBe(false);
  });

  it('OQ-020 FR-056 an Incomplete visit counts as attended by default and can be excluded by configuration', () => {
    const inc = [incomplete('i', '2026-11-03 16:00')];
    expect(isAttendedDay(inc)).toBe(true);
    expect(isAttendedDay(inc, { countIncompleteAsAttended: false })).toBe(false);
  });
});

describe('daily summary', () => {
  it('TC-MVS-001 AC-12 two visits in one day: two sessions, day counted once, time from both Closed visits', () => {
    const d = dailySummary(
      [
        visit('a', '2026-11-03 16:00', '2026-11-03 17:00'),
        visit('b', '2026-11-03 18:10', '2026-11-03 18:40'),
      ],
      '2026-11-03',
    );
    expect(d).toMatchObject({
      date: '2026-11-03',
      attended: true,
      sessions: 2,
      totalSeconds: 5400,
      totalMinutes: 90,
    });
    expect(d.provisional).toBe(false);
  });
});

describe('monthly summary (BR-ATT-036, FR-088, TC-RPT-003, AC-33)', () => {
  const each = 59 * 60 + 59;
  const nov: SessionSnapshot[] = [
    visit('a', '2026-11-03 16:00:00', '2026-11-03 16:59:59'), // 59:59
    visit('b', '2026-11-05 16:00:00', '2026-11-05 16:59:59'), // 59:59
    visit('c', '2026-11-05 18:00:00', '2026-11-05 18:30:00'), // same day, second visit (30:00)
    incomplete('d', '2026-11-10 16:00'), // unresolved, no duration
    voided(visit('e', '2026-11-12 16:00', '2026-11-12 17:00')), // excluded entirely
    visit('f', '2026-12-01 16:00', '2026-12-01 17:00'), // other month
  ];

  it('TC-RPT-003 AC-33 attended days, sessions, total time from Closed sessions, unresolved listed, provisional', () => {
    const m = monthlySummary(nov, '2026-11');
    expect(m.month).toBe('2026-11');
    expect(m.attendedDates).toEqual(['2026-11-03', '2026-11-05', '2026-11-10']);
    expect(m.attendedDays).toBe(3);
    expect(m.sessions).toBe(4);
    expect(m.totalSeconds).toBe(2 * each + 1800);
    expect(m.unresolved).toBe(1);
    expect(m.unresolvedSessionIds).toEqual(['d']);
    expect(m.provisional).toBe(true);
  });

  it('TC-DEP-003 BR-ATT-012 totals sum raw seconds and round once (2 x 59:59 = 1 h 59 min, not 1 h 58 min)', () => {
    const m = monthlySummary(nov.slice(0, 2), '2026-11');
    expect(m.totalSeconds).toBe(2 * each);
    expect(m.totalMinutes).toBe(119);
  });

  it('TC-FR-003 FR-027 BR-ATT-013 sessions with invalid times are excluded from totals until resolved', () => {
    const bad: SessionSnapshot = {
      ...visit('x', '2026-11-20 16:00', '2026-11-20 17:00'),
      flags: ['invalid_times', 'needs_review'],
    };
    const m = monthlySummary([nov[0]!, bad], '2026-11');
    expect(m.totalSeconds).toBe(each);
    expect(m.excludedFromTotals).toBe(1);
    expect(m.sessions).toBe(2);
    expect(m.unresolved).toBe(1);
    expect(countableStaySeconds(bad)).toBeNull();
  });

  it('BR-ATT-036 a departure recorded before the arrival never contributes (defensive: no flag present)', () => {
    const corrupt: SessionSnapshot = {
      ...visit('y', '2026-11-21 16:00', '2026-11-21 17:00'),
      departureAt: dk('2026-11-21 15:00'),
    };
    const m = monthlySummary([corrupt], '2026-11');
    expect(m.totalSeconds).toBe(0);
    expect(m.excludedFromTotals).toBe(1);
  });

  it('BR-ATT-008 a long-stay Closed visit still counts in totals (flagged for review, not excluded)', () => {
    const long = visit('l', '2026-11-22 13:00', '2026-11-22 17:00');
    expect(long.flags).toContain('long_stay');
    const m = monthlySummary([long], '2026-11');
    expect(m.totalSeconds).toBe(4 * 3600);
    expect(m.provisional).toBe(true);
  });

  it('BR-ATT-011 P3 merged gaps are subtracted from totals', () => {
    const c = visit('p', '2026-11-23 16:00', '2026-11-23 17:00');
    const re = transitionSession(c, { type: 'reentry_merge', reentryAt: dk('2026-11-23 17:10') });
    if (!re.ok) throw new Error(re.error);
    const fin = transitionSession(re.session, {
      type: 'scan_departure',
      departureAt: dk('2026-11-23 17:40'),
      maxStayS: MAX,
    });
    if (!fin.ok) throw new Error(fin.error);
    expect(monthlySummary([fin.session], '2026-11')).toMatchObject({
      sessions: 1,
      totalSeconds: 90 * 60,
    });
  });

  it('OQ-020 excluding Incomplete visits from attended days is configurable', () => {
    expect(monthlySummary(nov, '2026-11', { countIncompleteAsAttended: false }).attendedDays).toBe(
      2,
    );
  });

  it('a month with no sessions is empty and not provisional; malformed months are refused', () => {
    expect(monthlySummary(nov, '2026-10')).toMatchObject({
      attendedDays: 0,
      sessions: 0,
      totalSeconds: 0,
      provisional: false,
    });
    expect(() => monthlySummary(nov, '2026-13')).toThrow(RangeError);
  });

  it('BR-ATT-036 the month of a session is the month of its Asia/Dhaka attendance day', () => {
    // 30 Nov 23:30 local = 30 Nov 17:30 UTC; 1 Dec 00:30 local = 30 Nov 18:30 UTC.
    const lastNight = visit('n', '2026-11-30 23:30', '2026-11-30 23:55');
    const afterMidnight = visit('m', '2026-12-01 00:30', '2026-12-01 00:50');
    expect(monthlySummary([lastNight, afterMidnight], '2026-11').sessions).toBe(1);
    expect(monthlySummary([lastNight, afterMidnight], '2026-12').sessions).toBe(1);
  });
});
