import { describe, expect, it } from 'vitest';
import {
  BN_RESEARCH_QUOTED_KEYS,
  CATALOGUES,
  DISPLAY_FAMILIES,
  FRESHNESS_STATES,
  interpolate,
  placeholdersOf,
  PROBLEM_SLUGS,
  problemMessageKey,
  ROLES,
  SCAN_OUTCOMES,
  SCANNER_READINESS,
  SESSION_FLAGS,
  STATION_LOCAL_FAMILIES,
  bn,
  en,
  translate,
  type MessageKey,
} from '@bkl/contracts';

const BENGALI = /[ঀ-৿]/;
/** Keys whose Bangla value legitimately has no Bengali letters (language names, pure templates). */
const NO_BENGALI_EXPECTED = new Set<string>([
  'shell.language_en',
  'fmt.datetime',
  'ops.fleet.version_count',
]);

describe('LOC-01 / USE-011 catalogue completeness (FR-106)', () => {
  const enKeys = Object.keys(en).sort();
  const bnKeys = Object.keys(bn).sort();

  it('every English key exists in Bangla', () => {
    expect(enKeys.filter((k) => !(k in bn))).toEqual([]);
  });

  it('every Bangla key exists in English', () => {
    expect(bnKeys.filter((k) => !(k in en))).toEqual([]);
  });

  it('no value is empty in either language', () => {
    for (const [locale, messages] of Object.entries(CATALOGUES)) {
      for (const [key, value] of Object.entries(messages)) {
        expect(value.trim(), `${locale}:${key}`).not.toBe('');
      }
    }
  });

  it('placeholders match between languages (no sentence assembled from fragments, DOC-052 §12)', () => {
    for (const key of enKeys as MessageKey[]) {
      expect(placeholdersOf(bn[key]).sort(), key).toEqual(placeholdersOf(en[key]).sort());
    }
  });

  it('Bangla strings are written in Bengali script', () => {
    const notBangla = (Object.keys(bn) as MessageKey[]).filter(
      (k) => !NO_BENGALI_EXPECTED.has(k) && !BENGALI.test(bn[k]),
    );
    expect(notBangla).toEqual([]);
  });

  it('English UI uses "center", never "centre", and no all-caps words (DOC-010 §3)', () => {
    for (const [key, value] of Object.entries(en)) {
      expect(value, key).not.toMatch(/centre/i);
      const allCaps =
        value.match(/\b[A-Z]{4,}\b/g)?.filter((w) => !['BKL', 'HTTP'].includes(w)) ?? [];
      expect(allCaps, key).toEqual([]);
    }
  });
});

describe('catalogue covers every enumerated state shown to staff', () => {
  it('has a plain-language message for every problem type (UX-028)', () => {
    for (const slug of PROBLEM_SLUGS) {
      expect(problemMessageKey(slug)).toBe(`err.${slug}`);
    }
    expect(problemMessageKey('something-new')).toBe('err.unknown');
  });

  it('has freshness, outcome, flag, role and readiness labels', () => {
    const keys = new Set(Object.keys(en));
    for (const s of FRESHNESS_STATES) expect(keys.has(`stf.fresh.${s}`), s).toBe(true);
    for (const o of SCAN_OUTCOMES) expect(keys.has(`stf.outcome.${o}`), o).toBe(true);
    for (const f of SESSION_FLAGS) expect(keys.has(`stf.flag.${f}`), f).toBe(true);
    for (const r of ROLES) expect(keys.has(`role.${r}`), r).toBe(true);
    for (const r of SCANNER_READINESS) expect(keys.has(`stf.readiness.${r}`), r).toBe(true);
    for (const f of [...DISPLAY_FAMILIES, ...STATION_LOCAL_FAMILIES]) {
      expect(keys.has(`stn.family.${f}`), f).toBe(true);
    }
  });

  it('FR-107 station child messages exist Bangla-first with the research wording', () => {
    expect(translate('bn', 'stn.s1.ready')).toBe('কোড এখানে দেখাও');
    expect(translate('bn', 'stn.s4.departure')).toBe('আবার দেখা হবে!');
    expect(translate('bn', 'stn.s5.already')).toBe('তুমি আগেই স্ক্যান করেছ');
    expect(translate('bn', 'stn.s6.ask')).toBe('শিক্ষককে বলো');
    expect(translate('bn', 'stn.s3.arrival').startsWith('স্বাগতম!')).toBe(true);
    expect(translate('en', 'stn.s6.ask')).toBe('Please ask your teacher');
    expect(translate('en', 'stn.s9.notsaved')).toBe('Not saved - ask your teacher');
  });

  it('research-quoted Bangla keys exist', () => {
    for (const key of BN_RESEARCH_QUOTED_KEYS) expect(bn[key]).toBeTruthy();
  });
});

describe('interpolation', () => {
  it('replaces named placeholders and leaves missing ones visible', () => {
    expect(interpolate('Saved on station, waiting to send ({n})', { n: 3 })).toBe(
      'Saved on station, waiting to send (3)',
    );
    expect(interpolate('Last saved scan {time}')).toBe('Last saved scan {time}');
    expect(translate('bn', 'stf.offline.queue', { n: '৩' })).toBe(
      'স্টেশনে সংরক্ষিত, পাঠানোর অপেক্ষায় (৩)',
    );
  });
});
