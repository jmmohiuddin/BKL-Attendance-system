import { describe, expect, it } from 'vitest';
import { validateScanValue, type ScanValuePattern } from '@bkl/domain';
import { generateOpaqueValue, OPAQUE_MIN_BITS } from './values.ts';

/**
 * FR-068 acceptance: generated opaque codes carry at least 64 random bits, pass a randomness check
 * and reveal no personal data (IMP-016, SEC-005). Pure unit test (no database).
 *
 * The chi-square bounds are deliberately generous (far beyond a 1-in-a-million false alarm for the
 * sample sizes used) so the test is not flaky; a biased or non-random generator (a fixed character,
 * a counter, a modulo bias of several percent) fails them by a wide margin.
 */

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const DIGITS = '0123456789';
const SAMPLES = 2000;

interface Scheme {
  name: string;
  pattern: ScanValuePattern;
  alphabet: string;
  checkLen: number;
  /** Largest acceptable per-position chi-square statistic (df = alphabet size - 1). */
  chiSquareMax: number;
}

const SCHEMES: Scheme[] = [
  {
    name: 'Crockford base32, no check character',
    pattern: { pattern: '^[A-Za-z0-9_-]+$', minLength: 4, maxLength: 64 },
    alphabet: CROCKFORD,
    checkLen: 0,
    chiSquareMax: 100, // df 31: mean 31, sd 7.9
  },
  {
    name: 'Crockford base32 with a Luhn mod 36 check character',
    pattern: {
      pattern: '^[A-Z0-9]+$',
      minLength: 4,
      maxLength: 32,
      caseRule: 'upper',
      checkDigit: 'luhn_mod36',
    },
    alphabet: CROCKFORD,
    checkLen: 1,
    chiSquareMax: 100,
  },
  {
    name: 'digits with a Luhn check digit',
    pattern: { pattern: '^[0-9]+$', minLength: 8, maxLength: 24, checkDigit: 'luhn' },
    alphabet: DIGITS,
    checkLen: 1,
    chiSquareMax: 50, // df 9: mean 9, sd 4.2
  },
];

/**
 * Personal data that must never appear in a generated value: the generator takes no student input
 * at all. Samples are chosen so that a chance match of random characters is impossible (they hold a
 * separator or a letter outside the Crockford alphabet), so this check can never fail by luck.
 */
const PERSONAL = ['BKL-2026-0042', 'RAFI', 'NUSRAT ISLAM', '2018-03-14', 'DHK-01'];

describe('FR-068 opaque credential values', () => {
  for (const s of SCHEMES) {
    describe(s.name, () => {
      const values = Array.from({ length: SAMPLES }, () => generateOpaqueValue(s.pattern));
      const bodies = values.map((v) => v.slice(0, v.length - s.checkLen));

      it('FR-068 IMP-016 every value is unique and the center pattern accepts it', () => {
        expect(new Set(values).size).toBe(SAMPLES);
        for (const v of values) {
          expect(validateScanValue(v, s.pattern)).toEqual({ ok: true, value: v });
        }
      });

      it('FR-068 the random body carries at least 64 bits and uses only the alphabet', () => {
        for (const b of bodies) {
          expect(b.length * Math.log2(s.alphabet.length)).toBeGreaterThanOrEqual(OPAQUE_MIN_BITS);
          for (const ch of b) expect(s.alphabet).toContain(ch);
        }
      });

      it('FR-068 SEC-005 randomness check: every body position is uniform over the alphabet (chi-square)', () => {
        const len = bodies[0]!.length;
        expect(bodies.every((b) => b.length === len)).toBe(true);
        const expected = SAMPLES / s.alphabet.length;
        for (let pos = 0; pos < len; pos++) {
          const counts = new Map<string, number>();
          for (const b of bodies) counts.set(b[pos]!, (counts.get(b[pos]!) ?? 0) + 1);
          let chi = 0;
          for (const ch of s.alphabet) chi += ((counts.get(ch) ?? 0) - expected) ** 2 / expected;
          expect(chi, `position ${pos}`).toBeLessThan(s.chiSquareMax);
        }
      });

      it('FR-068 DATA-018 no value contains a student number, name, birth date or center code', () => {
        for (const v of values) {
          const upper = v.toUpperCase();
          for (const p of PERSONAL) expect(upper).not.toContain(p);
        }
      });
    });
  }

  it('FR-068 a pattern that cannot hold 64 random bits is refused (422 pattern_incompatible)', () => {
    expect(() =>
      generateOpaqueValue({ pattern: '^[0-9]+$', minLength: 4, maxLength: 12, checkDigit: 'luhn' }),
    ).toThrow(/64 random bits|cannot be generated/);
  });
});
