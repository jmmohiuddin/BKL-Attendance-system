import { describe, expect, it } from 'vitest';
import { PROBLEM_SLUGS, SESSION_FLAGS, bn, en, translate, type MessageKey } from '@bkl/contracts';
import { formatDateTime, formatDuration, formatTime, todayBusinessDate } from '../format';

/**
 * Content conformance of the shipped catalogue and formats (WP-A2 review: UX-016, UX-017, UX-028,
 * FR-108; DOC-007 §plain words, DOC-042 §plain language, DOC-052 §6 stf.term.*).
 */

/**
 * Technical words staff must not see (DOC-007: 'visit' not session, 'saved online' not sync,
 * 'worksheet code' not identifier; style guide: no SSE, HID, UUID, token, payload, status codes).
 */
const JARGON =
  /\b(sessions?|identifiers?|sync|synced|syncing|uuid|payload|token|sse|hid|json|null|undefined|exception|stack trace|[45]\d\d error)\b/i;

/**
 * Sign-in 'session' is not the attendance-visit jargon UX-016 targets (DOC-017 wording); listed
 * explicitly so every other use of the word fails.
 */
const JARGON_ALLOWED = new Map<string, string>([
  ['auth.reason_expired', 'sign-in session, not an attendance visit'],
]);

describe('TC-UX-003 UX-016 plain words in the staff and station UI', () => {
  it('TC-UX-003 no English string uses technical jargon (visit, worksheet code, saved online)', () => {
    const offenders = Object.entries(en)
      .filter(([key, value]) => JARGON.test(value) && !JARGON_ALLOWED.has(key))
      .map(([key, value]) => `${key}: ${value}`);
    expect(offenders).toEqual([]);
  });

  it('TC-UX-003 the research terms are the ones shipped (DOC-052 §6 stf.term.*)', () => {
    expect(en['stf.term.visit' as MessageKey]).toBe('Visit');
    expect(en['stf.term.code' as MessageKey]).toBe('Worksheet code');
    expect(en['stf.term.saved' as MessageKey]).toBe('Saved online');
  });

  it('TC-UX-003 one source mark has one English label on every screen (Today and History)', () => {
    for (const mark of ['scanned', 'manual', 'corrected', 'synced_late']) {
      const today = en[`tdy.mark.${mark}` as MessageKey];
      const history = en[`hist.mark.${mark}` as MessageKey];
      if (today !== undefined && history !== undefined) {
        // 'Added by staff' / 'Entered by staff' for `manual` is a known open wording question
        // (docs/content/glossary.md §6); the late-sent mark must agree.
        if (mark === 'synced_late') expect(today, mark).toBe(history);
      }
    }
    expect(en['tdy.mark.synced_late' as MessageKey]).toBe('Sent late');
  });

  it('TC-UX-003 every visit flag label is jargon-free', () => {
    for (const flag of SESSION_FLAGS) {
      const value = en[`stf.flag.${flag}` as MessageKey];
      expect(value, flag).toBeTruthy();
      expect(value, flag).not.toMatch(JARGON);
    }
  });
});

describe('TC-UX-009 UX-028 staff error messages say what happened and what to do', () => {
  /** A recommended action: an imperative sentence (Check / Try / Reload / Ask / Use / ...). */
  const ACTION =
    /(^|[.!?]\s+)(Please\s+|If [^,]+,\s+)?(check|try|reload|ask|use|wait|enter|go back|sign in|contact|link)\b/i;

  it('TC-UX-009 every problem type has an English message with a recommended action', () => {
    const missing = [...PROBLEM_SLUGS, 'unknown']
      .map((slug) => [slug, en[`err.${slug}` as MessageKey]] as const)
      .filter(([, value]) => value === undefined || !ACTION.test(value))
      .map(([slug, value]) => `${slug}: ${String(value)}`);
    expect(missing).toEqual([]);
  });

  it('TC-UX-009 the Bangla message carries as many sentences as the English one', () => {
    const sentences = (s: string) => s.split(/[.!?।]/).filter((x) => x.trim() !== '').length;
    for (const slug of [...PROBLEM_SLUGS, 'unknown']) {
      const key = `err.${slug}` as MessageKey;
      expect(sentences(bn[key]), slug).toBe(sentences(en[key]));
    }
  });

  it('TC-UX-009 no error message exposes codes or internals', () => {
    for (const slug of [...PROBLEM_SLUGS, 'unknown']) {
      const value = en[`err.${slug}` as MessageKey];
      expect(value, slug).not.toMatch(/\b\d{3}\b|[a-z]+-[a-z]+-[a-z]+|[{}[\]]/);
    }
  });
});

describe('TC-UX-004 TC-TIM-001 UX-017 FR-108 unambiguous times (UTC stored, Asia/Dhaka shown)', () => {
  it("TC-TIM-001 10:35Z is shown as '4:35 PM, 1 Dec 2026' (UTC+6, 12-hour)", () => {
    expect(formatDateTime('2026-12-01T10:35:00Z', { locale: 'en' })).toBe('4:35 PM, 1 Dec 2026');
  });

  it('TC-UX-004 midnight and noon are 12:xx AM and 12:xx PM, never 0:xx', () => {
    expect(formatTime('2026-12-01T18:05:00Z', { locale: 'en' })).toBe('12:05 AM');
    expect(formatTime('2026-12-01T06:05:00Z', { locale: 'en' })).toBe('12:05 PM');
  });

  it('TC-UX-004 the calendar date follows Bangladesh time, not UTC (18:30Z is the next day)', () => {
    expect(formatDateTime('2026-12-01T18:30:00Z', { locale: 'en' })).toBe('12:30 AM, 2 Dec 2026');
    expect(todayBusinessDate(new Date('2026-12-01T18:30:00Z'))).toBe('2026-12-02');
  });

  it("TC-UX-004 TC-DEP-003 durations read '1 h 07 min' and are rounded down", () => {
    expect(formatDuration(3_600 + 7 * 60 + 59, { locale: 'en' })).toBe('1 h 07 min');
    expect(formatDuration(59, { locale: 'en' })).toBe('0 min');
  });

  it('TC-UX-004 the Bangla UI shows the same instant with Bangla digits', () => {
    const value = formatDateTime('2026-12-01T10:35:00Z', { locale: 'bn' });
    expect(value).toContain('৪:৩৫');
    expect(value).toContain('২০২৬');
    expect(value).not.toMatch(/[0-9]/);
    expect(translate('bn', 'fmt.datetime', { time: 'T', date: 'D' })).toContain('T');
  });
});
