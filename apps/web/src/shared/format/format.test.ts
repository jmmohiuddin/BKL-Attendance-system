import { describe, expect, it } from 'vitest';
import {
  formatDate,
  formatDateTime,
  formatDuration,
  formatElapsed,
  formatMonth,
  formatNumber,
  formatTime,
  localizeDigits,
  toBanglaDigits,
  toLatinDigits,
  todayBusinessDate,
} from './index.ts';

// 2026-12-01 10:35:09 UTC = 4:35:09 PM in Asia/Dhaka (UTC+6, no DST).
const INSTANT = '2026-12-01T10:35:09Z';

describe('FR-108 / UX-017 times in Bangladesh time', () => {
  it('formats 12-hour time with AM/PM in Asia/Dhaka (English)', () => {
    expect(formatTime(INSTANT, { locale: 'en' })).toBe('4:35 PM');
    expect(formatTime(INSTANT, { locale: 'en', seconds: true })).toBe('4:35:09 PM');
  });

  it("formats '4:35 PM, 1 Dec 2026'", () => {
    expect(formatDateTime(INSTANT, { locale: 'en' })).toBe('4:35 PM, 1 Dec 2026');
  });

  it('uses Bangla digits in the Bangla UI', () => {
    expect(formatTime(INSTANT, { locale: 'bn' })).toBe('৪:৩৫ PM');
    expect(formatDate(INSTANT, { locale: 'bn' })).toBe('১ ডিসে ২০২৬');
    expect(formatDateTime(INSTANT, { locale: 'bn' })).toBe('৪:৩৫ PM, ১ ডিসে ২০২৬');
  });

  it('does not depend on the machine time zone: instants are shown in the center zone', () => {
    // 23:50 local on 30 Nov in Dhaka is 17:50 UTC.
    expect(formatDateTime('2026-11-30T17:50:00Z', { locale: 'en' })).toBe('11:50 PM, 30 Nov 2026');
    // 00:10 local on 1 Dec in Dhaka is 18:10 UTC on 30 Nov.
    expect(formatDate('2026-11-30T18:10:00Z', { locale: 'en' })).toBe('1 Dec 2026');
    expect(formatTime('2026-11-30T18:10:00Z', { locale: 'en' })).toBe('12:10 AM');
    expect(todayBusinessDate('2026-11-30T18:10:00Z')).toBe('2026-12-01');
  });

  it('honours another center zone when given', () => {
    expect(formatTime(INSTANT, { locale: 'en', timeZone: 'UTC' })).toBe('10:35 AM');
  });

  it('treats YYYY-MM-DD as a business date without shifting it', () => {
    expect(formatDate('2026-12-01', { locale: 'en' })).toBe('1 Dec 2026');
    expect(formatDate('2026-12-01', { locale: 'en', timeZone: 'America/Los_Angeles' })).toBe(
      '1 Dec 2026',
    );
    expect(formatDate('2026-01-05', { locale: 'en', month: 'long' })).toBe('5 January 2026');
  });

  it('formats reporting months', () => {
    expect(formatMonth('2026-12', { locale: 'en' })).toBe('December 2026');
    expect(formatMonth('2026-12', { locale: 'bn' })).toBe('ডিসেম্বর ২০২৬');
    expect(() => formatMonth('2026-13', { locale: 'en' })).toThrow(RangeError);
  });

  it('rejects invalid instants', () => {
    expect(() => formatTime('not a date', { locale: 'en' })).toThrow(RangeError);
  });
});

describe('BR-ATT-012 durations in whole minutes rounded down', () => {
  it("shows '1 h 07 min'", () => {
    expect(formatDuration(4069, { locale: 'en' })).toBe('1 h 07 min'); // 1 h 07 min 49 s
    expect(formatDuration(3600, { locale: 'en' })).toBe('1 h 00 min');
  });

  it('floors and never rounds up', () => {
    expect(formatDuration(59, { locale: 'en' })).toBe('0 min');
    expect(formatDuration(3599, { locale: 'en' })).toBe('59 min');
    expect(formatDuration(119, { locale: 'en' })).toBe('1 min');
  });

  it("distinguishes '- no data' from zero", () => {
    expect(formatDuration(null, { locale: 'en' })).toBe('- no data');
    expect(formatDuration(undefined, { locale: 'en' })).toBe('- no data');
    expect(formatDuration(0, { locale: 'en' })).toBe('0 min');
  });

  it('uses Bangla digits and units in the Bangla UI', () => {
    expect(formatDuration(4069, { locale: 'bn' })).toBe('১ ঘণ্টা ০৭ মিনিট');
    expect(formatDuration(45 * 60 + 30, { locale: 'bn' })).toBe('৪৫ মিনিট');
  });

  it('elapsed so far is never negative', () => {
    expect(formatElapsed('2026-12-01T10:00:00Z', '2026-12-01T10:30:59Z', { locale: 'en' })).toBe(
      '30 min',
    );
    expect(formatElapsed('2026-12-01T11:00:00Z', '2026-12-01T10:00:00Z', { locale: 'en' })).toBe(
      '0 min',
    );
  });
});

describe('digits', () => {
  it('converts between Latin and Bangla digits', () => {
    expect(toBanglaDigits('0123456789')).toBe('০১২৩৪৫৬৭৮৯');
    expect(toLatinDigits('১২৩ ৪৫৬')).toBe('123 456');
    expect(localizeDigits('12', 'en')).toBe('12');
  });

  it('groups numbers in the UI digits', () => {
    expect(formatNumber(1234, { locale: 'en' })).toBe('1,234');
    expect(formatNumber(1234, { locale: 'bn' })).toBe('১,২৩৪');
  });
});
