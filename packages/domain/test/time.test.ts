import { describe, expect, it } from 'vitest';
import {
  addDays,
  businessDate,
  clockDiscrepancy,
  largestClockOffset,
  dayCloseInstant,
  displayMinutes,
  durationSeconds,
  elapsedSoFar,
  isBusinessDate,
  isDayCloseDue,
  isValidStay,
  isYearMonth,
  previousYearMonth,
  recordAge,
  splitHoursMinutes,
  startOfBusinessDate,
  sumThenRound,
  timeZoneOffsetMs,
  toDate,
  yearMonthOf,
  zonedDateTimeToInstant,
} from '../src/time.ts';
import { dk } from './helpers.ts';

describe('instants and zones (BR-ATT-029)', () => {
  it('test environment runs in a host zone other than Asia/Dhaka (rules must not depend on it)', () => {
    expect(new Date('2026-12-01T00:00:00Z').getTimezoneOffset()).not.toBe(-360);
  });

  it('toDate accepts Date, ISO string and epoch ms and rejects garbage', () => {
    const d = new Date('2026-12-01T10:05:00Z');
    expect(toDate(d).getTime()).toBe(d.getTime());
    expect(toDate(d)).not.toBe(d); // defensive copy
    expect(toDate('2026-12-01T16:05:00+06:00').getTime()).toBe(d.getTime());
    expect(toDate(d.getTime()).getTime()).toBe(d.getTime());
    expect(() => toDate('not a time')).toThrow(RangeError);
  });

  it('TC-TIM-001 BR-ATT-029 Asia/Dhaka is UTC+6 with no daylight saving (Jan and Jul)', () => {
    expect(timeZoneOffsetMs('2026-01-15T00:00:00Z', 'Asia/Dhaka')).toBe(6 * 3600_000);
    expect(timeZoneOffsetMs('2026-07-15T00:00:00Z', 'Asia/Dhaka')).toBe(6 * 3600_000);
  });

  it('TC-TIM-001 arrival 4:05 PM local is stored as 10:05:00Z', () => {
    expect(zonedDateTimeToInstant('2026-12-01', '16:05').toISOString()).toBe(
      '2026-12-01T10:05:00.000Z',
    );
  });

  it('zoned conversion also works for a zone with daylight saving (two-pass offset)', () => {
    // New York, 2026-07-01 12:00 EDT (UTC-4)
    expect(zonedDateTimeToInstant('2026-07-01', '12:00', 'America/New_York').toISOString()).toBe(
      '2026-07-01T16:00:00.000Z',
    );
    expect(zonedDateTimeToInstant('2026-01-01', '12:00', 'America/New_York').toISOString()).toBe(
      '2026-01-01T17:00:00.000Z',
    );
  });

  it('unknown time zones are refused', () => {
    expect(() => businessDate('2026-12-01T00:00:00Z', 'Mars/Olympus')).toThrow(RangeError);
  });
});

describe('businessDate (BR-ATT-030, FR-029)', () => {
  it('TC-DAY-002 FR-029 23:50 local on 30 Nov (17:50Z) belongs to 30 Nov', () => {
    expect(businessDate('2026-11-30T17:50:00Z')).toBe('2026-11-30');
  });

  it('BR-ATT-030 midnight boundary in Asia/Dhaka: 17:59:59.999Z is the old day, 18:00:00Z the new day', () => {
    expect(businessDate('2026-11-30T17:59:59.999Z')).toBe('2026-11-30');
    expect(businessDate('2026-11-30T18:00:00.000Z')).toBe('2026-12-01');
  });

  it('BR-ATT-030 month and year rollover follow local time', () => {
    expect(businessDate('2026-12-31T18:00:00Z')).toBe('2027-01-01');
    expect(businessDate('2026-12-31T17:59:59Z')).toBe('2026-12-31');
  });

  it('defaults to Asia/Dhaka and honours an explicit zone', () => {
    expect(businessDate('2026-12-01T20:00:00Z')).toBe('2026-12-02');
    expect(businessDate('2026-12-01T20:00:00Z', 'UTC')).toBe('2026-12-01');
  });
});

describe('calendar helpers', () => {
  it('isBusinessDate validates real dates', () => {
    expect(isBusinessDate('2026-02-28')).toBe(true);
    expect(isBusinessDate('2026-02-29')).toBe(false);
    expect(isBusinessDate('2028-02-29')).toBe(true);
    expect(isBusinessDate('2026-2-1')).toBe(false);
  });

  it('addDays crosses months and years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(() => addDays('2026-13-01', 1)).toThrow(RangeError);
  });

  it('month helpers', () => {
    expect(yearMonthOf('2026-11-30')).toBe('2026-11');
    expect(previousYearMonth('2026-01')).toBe('2025-12');
    expect(previousYearMonth('2026-11')).toBe('2026-10');
    expect(isYearMonth('2026-13')).toBe(false);
    expect(() => previousYearMonth('2026-1')).toThrow(RangeError);
  });

  it('BR-ATT-026 recordAge classifies today, current month, previous month, older and future', () => {
    expect(recordAge('2026-12-03', '2026-12-03')).toBe('today');
    expect(recordAge('2026-12-01', '2026-12-03')).toBe('current_month');
    expect(recordAge('2026-11-01', '2026-12-03')).toBe('previous_month');
    expect(recordAge('2026-10-31', '2026-12-03')).toBe('older');
    expect(recordAge('2026-12-04', '2026-12-03')).toBe('future');
    expect(recordAge('2025-12-31', '2026-01-02')).toBe('previous_month');
  });
});

describe('day close (BR-ATT-015)', () => {
  it('TC-DAY-001 default 00:00 closes the day at the following local midnight', () => {
    expect(dayCloseInstant('2026-12-01').toISOString()).toBe('2026-12-01T18:00:00.000Z');
    expect(startOfBusinessDate('2026-12-02').toISOString()).toBe('2026-12-01T18:00:00.000Z');
  });

  it('BR-ATT-015 a configured evening close time is on the same date', () => {
    expect(dayCloseInstant('2026-12-01', 'Asia/Dhaka', '21:30').toISOString()).toBe(
      '2026-12-01T15:30:00.000Z',
    );
  });

  it('BR-ATT-015 isDayCloseDue boundary: 23:59:59 not due, 00:00:00 due', () => {
    expect(isDayCloseDue('2026-12-01', dk('2026-12-01 23:59:59'))).toBe(false);
    expect(isDayCloseDue('2026-12-01', dk('2026-12-02 00:00:00'))).toBe(true);
  });

  it('malformed close times are refused', () => {
    expect(() => dayCloseInstant('2026-12-01', 'Asia/Dhaka', '24:00')).toThrow(RangeError);
    expect(() => dayCloseInstant('2026-12-01', 'Asia/Dhaka', '7pm')).toThrow(RangeError);
  });
});

describe('clock discrepancy (BR-ATT-031, FR-028)', () => {
  it('TC-TIM-002 5 minutes fast is flagged with the signed offset', () => {
    expect(clockDiscrepancy('2026-12-01T10:10:00Z', '2026-12-01T10:05:00Z', 60)).toEqual({
      offsetSeconds: 300,
      flagged: true,
    });
  });

  it('BR-ATT-031 boundary: exactly the tolerance is not flagged; above it is', () => {
    expect(clockDiscrepancy('2026-12-01T10:04:00Z', '2026-12-01T10:05:00Z', 60).flagged).toBe(
      false,
    );
    expect(clockDiscrepancy('2026-12-01T10:03:59.500Z', '2026-12-01T10:05:00Z', 60)).toEqual({
      offsetSeconds: -60.5,
      flagged: true,
    });
  });

  it('rejects a negative tolerance', () => {
    expect(() => clockDiscrepancy(0, 0, -1)).toThrow(RangeError);
  });
});

describe('durations (BR-ATT-012, BR-ATT-013)', () => {
  it('TC-DEP-003 AC-14 4:05:10 PM to 5:12:59 PM shows 1 h 07 min', () => {
    const s = durationSeconds(dk('2026-12-01 16:05:10'), dk('2026-12-01 17:12:59'));
    expect(s).toBe(67 * 60 + 49);
    expect(displayMinutes(s)).toBe(67);
    expect(splitHoursMinutes(s)).toEqual({ hours: 1, minutes: 7 });
  });

  it('TC-DEP-001 4:05 to 4:52 is 47 min', () => {
    expect(displayMinutes(durationSeconds(dk('2026-12-01 16:05'), dk('2026-12-01 16:52')))).toBe(
      47,
    );
  });

  it('BR-ATT-012 rounding is always down: 59 s shows 0 min, 119 s shows 1 min', () => {
    expect(displayMinutes(59)).toBe(0);
    expect(displayMinutes(60)).toBe(1);
    expect(displayMinutes(119)).toBe(1);
  });

  it('BR-ATT-012 sub-second precision never inflates a stay (truncated)', () => {
    expect(durationSeconds('2026-12-01T10:00:00.900Z', '2026-12-01T10:01:00.100Z')).toBe(59);
  });

  it('TC-BR-001 BR-ATT-013 zero and negative durations are computed but invalid, and never displayed', () => {
    expect(durationSeconds(dk('2026-12-01 16:00'), dk('2026-12-01 16:00'))).toBe(0);
    expect(durationSeconds(dk('2026-12-01 16:00'), dk('2026-12-01 15:00'))).toBe(-3600);
    expect(isValidStay(0)).toBe(false);
    expect(isValidStay(-3600)).toBe(false);
    expect(isValidStay(1)).toBe(true);
    expect(isValidStay(86_400)).toBe(true);
    expect(isValidStay(86_401)).toBe(false);
    expect(isValidStay(Number.NaN)).toBe(false);
    expect(() => displayMinutes(-1)).toThrow(RangeError);
  });

  it('TC-DEP-003 BR-ATT-012 totals sum raw seconds then round once: 2 x 59:59 = 1 h 59 min', () => {
    const each = 59 * 60 + 59;
    const total = sumThenRound([each, each]);
    expect(total).toEqual({ totalSeconds: 2 * each, totalMinutes: 119 });
    // Rounding each first would wrongly give 118 min.
    expect(displayMinutes(each) * 2).toBe(118);
  });

  it('sumThenRound of nothing is zero and refuses negative entries', () => {
    expect(sumThenRound([])).toEqual({ totalSeconds: 0, totalMinutes: 0 });
    expect(() => sumThenRound([60, -1])).toThrow(RangeError);
  });

  it('BR-ATT-012 open sessions show elapsed time so far (0 h 42 min)', () => {
    expect(elapsedSoFar(dk('2026-12-01 16:05'), dk('2026-12-01 16:47:30'))).toEqual({
      seconds: 2550,
      minutes: 42,
    });
    expect(elapsedSoFar(dk('2026-12-01 16:05'), dk('2026-12-01 16:00'))).toEqual({
      seconds: 0,
      minutes: 0,
    });
  });
});

describe('largestClockOffset (FR-028, BR-ATT-031, KI-27)', () => {
  it('FR-028 BR-ATT-031 picks the estimate with the largest magnitude, keeping its sign', () => {
    expect(largestClockOffset([2, -31_536_000, null])).toBe(-31_536_000);
    expect(largestClockOffset([undefined, 90, -30])).toBe(90);
  });

  it('FR-028 BR-ATT-031 no usable estimate gives null; a zero estimate is kept', () => {
    expect(largestClockOffset([])).toBeNull();
    expect(largestClockOffset([null, undefined, Number.NaN])).toBeNull();
    expect(largestClockOffset([0, null])).toBe(0);
  });
});
