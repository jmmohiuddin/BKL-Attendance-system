import { describe, expect, it } from 'vitest';
import {
  addDays,
  isValidTimeZone,
  localDate,
  localMonth,
  localTime,
  previousMonth,
  secondsBetween,
  timeZoneOffsetMinutes,
  toIsoWithOffset,
  zonedLocalToInstant,
} from './index.ts';

describe('time (center time zone, IMP-015)', () => {
  it('derives Asia/Dhaka business dates and offsets', () => {
    const t = new Date('2026-12-01T18:30:00Z'); // 00:30 on 2 Dec in Dhaka
    expect(timeZoneOffsetMinutes(t, 'Asia/Dhaka')).toBe(360);
    expect(localDate(t, 'Asia/Dhaka')).toBe('2026-12-02');
    expect(localDate(t, 'UTC')).toBe('2026-12-01');
    expect(localMonth(new Date('2026-11-30T18:00:00Z'), 'Asia/Dhaka')).toBe('2026-12');
    expect(localTime(t, 'Asia/Dhaka')).toBe('00:30');
    expect(toIsoWithOffset(new Date('2026-12-01T10:05:10Z'), 'Asia/Dhaka')).toBe(
      '2026-12-01T16:05:10+06:00',
    );
  });

  it('converts local wall-clock times to instants, including DST zones', () => {
    expect(zonedLocalToInstant('2026-12-02', '00:00', 'Asia/Dhaka').toISOString()).toBe(
      '2026-12-01T18:00:00.000Z',
    );
    expect(zonedLocalToInstant('2026-07-01', '09:00', 'Europe/London').toISOString()).toBe(
      '2026-07-01T08:00:00.000Z',
    );
    expect(zonedLocalToInstant('2026-01-01', '09:00', 'Europe/London').toISOString()).toBe(
      '2026-01-01T09:00:00.000Z',
    );
  });

  it('does calendar arithmetic without time zones', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
    expect(previousMonth('2027-01')).toBe('2026-12');
    expect(previousMonth('2026-10')).toBe('2026-09');
    expect(secondsBetween(new Date(0), new Date(90_500))).toBe(90);
    expect(secondsBetween(new Date(10_000), new Date(0))).toBe(0);
  });

  it('validates IANA zone names', () => {
    expect(isValidTimeZone('Asia/Dhaka')).toBe(true);
    expect(isValidTimeZone('Mars/Olympus')).toBe(false);
  });
});
