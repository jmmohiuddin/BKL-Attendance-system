/**
 * Package seams (WP-I1): `@bkl/contracts` (wire, database CHECK lists, settings) and `@bkl/domain`
 * (rules engine) declare some of the same vocabularies independently, because the domain package
 * has no dependencies. These checks fail the build when the two drift apart. Compile-time checks
 * run under `pnpm --filter @bkl/api typecheck`; runtime checks under `pnpm --filter @bkl/api test`.
 */
import { describe, expect, it } from 'vitest';
import {
  ATTENDANCE_EVENT_FLAGS,
  CORRECTION_REASON_CODES,
  CORRECTION_TYPES,
  CREDENTIAL_STATES,
  DISPLAY_FAMILIES,
  MULTI_VISIT_POLICIES,
  OUTCOME_FAMILY,
  ROLES,
  SCAN_OUTCOMES,
  SESSION_FLAGS,
  SESSION_STATES,
  SETTINGS,
  STUDENT_STATUSES,
  defaultSettings,
  scanPatternSchema,
  type ScanPattern,
  type SettingValues,
} from '@bkl/contracts';
import * as domain from '@bkl/domain';

// ---- compile-time: contracts setting values are accepted by the domain adapters ----------------
const _settingsAreRuleSettings = (s: SettingValues): domain.RuleSettings => s;
const _scanPatternIsDomainInput = (p: ScanPattern): domain.ScanPatternSettings => p;
const _domainPatternIsContractInput = (p: domain.ScanPatternSettings): ScanPattern => p;
void _settingsAreRuleSettings;
void _scanPatternIsDomainInput;
void _domainPatternIsContractInput;

const sorted = (xs: readonly string[]) => [...xs].sort();

describe('contracts <-> domain vocabularies (IMP-011, DOC-013 §21)', () => {
  it('scan outcomes, display families, roles, correction types and event flags are identical', () => {
    expect(sorted(domain.SCAN_OUTCOMES)).toEqual(sorted(SCAN_OUTCOMES));
    expect(sorted(domain.DISPLAY_FAMILIES)).toEqual(sorted(DISPLAY_FAMILIES));
    expect(sorted(domain.ROLES)).toEqual(sorted(ROLES));
    expect(sorted(domain.CORRECTION_TYPES)).toEqual(sorted(CORRECTION_TYPES));
    expect(sorted(domain.ATTENDANCE_EVENT_FLAGS)).toEqual(sorted(ATTENDANCE_EVENT_FLAGS));
    expect(sorted(domain.MULTI_VISIT_POLICIES)).toEqual(sorted(MULTI_VISIT_POLICIES));
  });

  it('VR-04 correction reason codes accepted by the domain equal the stored CHECK list', () => {
    expect(sorted(domain.CORRECTION_REASON_CODES)).toEqual(sorted(CORRECTION_REASON_CODES));
    for (const code of CORRECTION_REASON_CODES) {
      const note = code === 'other' ? 'Scanner cable was unplugged' : null;
      expect(domain.validateCorrectionReason({ reasonCode: code, note }), code).toEqual([]);
    }
  });

  it('every session flag the rules engine can set is a valid contract/API flag', () => {
    const contractFlags = new Set<string>(SESSION_FLAGS);
    const missing = domain.SESSION_FLAGS.filter((f) => !contractFlags.has(f));
    expect(missing).toEqual([]);
  });

  it('stored state spellings map one-to-one onto the engine spellings', () => {
    expect(sorted(domain.WIRE_SESSION_STATES)).toEqual(sorted(SESSION_STATES));
    expect(sorted(domain.WIRE_STUDENT_STATUSES)).toEqual(sorted(STUDENT_STATUSES));
    expect(sorted(domain.WIRE_CREDENTIAL_STATES)).toEqual(sorted(CREDENTIAL_STATES));
    for (const s of SESSION_STATES) {
      expect(domain.toWireSessionState(domain.toDomainSessionState(s))).toBe(s);
    }
    for (const s of STUDENT_STATUSES) {
      expect(domain.toWireStudentStatus(domain.toDomainStudentStatus(s))).toBe(s);
    }
    for (const s of CREDENTIAL_STATES) {
      expect(domain.toWireCredentialState(domain.toDomainCredentialStatus(s))).toBe(s);
    }
  });

  it('BR-ATT-035 child feedback family agrees for every outcome the station displays', () => {
    for (const outcome of SCAN_OUTCOMES) {
      const fromDomain = domain.displayFamilyFor(outcome);
      // A debounced read changes nothing on the station screen (domain: null); when one still
      // reaches the server, the response carries the neutral 'already_done' family.
      if (outcome === 'suppressed') {
        expect(fromDomain).toBeNull();
        expect(OUTCOME_FAMILY[outcome]).toBe('already_done');
      } else {
        expect(OUTCOME_FAMILY[outcome], outcome).toBe(fromDomain);
      }
    }
  });
});

describe('settings <-> rules engine (FR-069, IMP-019)', () => {
  const defaults = defaultSettings();

  it('seeded setting defaults equal the domain provisional defaults (DOC-005 §20)', () => {
    expect(domain.ruleConfigFromSettings(defaults)).toEqual(domain.DEFAULT_RULE_CONFIG);
    expect(defaults.debounce_ms).toBe(domain.DEFAULT_DEBOUNCE_MS);
    expect(defaults.day_close_local).toBe(domain.DEFAULT_DAY_CLOSE_LOCAL);
  });

  it('every value the settings schemas accept at their bounds is accepted by validateRuleConfig', () => {
    const bounds = (key: keyof typeof SETTINGS): [number, number] => {
      const schema = SETTINGS[key].schema as unknown as { minValue: number; maxValue: number };
      return [schema.minValue, schema.maxValue];
    };
    const keys = [
      'arrival_guard_s',
      'departure_guard_s',
      'reentry_gap_s',
      'max_stay_min',
      'long_stay_min',
      'clock_tolerance_s',
    ] as const;
    for (const key of keys) {
      for (const value of bounds(key)) {
        // P1 so that the P3-only cross check (re-entry gap > departure guard) does not apply.
        const config = domain.ruleConfigFromSettings({
          ...defaults,
          multi_visit_policy: 'P1',
          [key]: value,
        });
        expect(domain.validateRuleConfig(config), `${key}=${value}`).toEqual([]);
      }
    }
    for (const value of bounds('debounce_ms')) {
      expect(domain.validateDebounceMs(value), `debounce_ms=${value}`).toEqual([]);
    }
  });

  it('FR-003 every check-digit scheme the scan_pattern setting allows is implemented', () => {
    for (const scheme of scanPatternSchema.shape.check_digit.options) {
      const pattern = domain.scanValuePatternFromSettings({
        ...defaults.scan_pattern,
        allowed: '[0-9A-Z]+',
        check_digit: scheme,
      });
      expect(() => domain.compileScanValuePattern(pattern), scheme).not.toThrow();
    }
  });

  it('FR-003 the default scan_pattern compiles in the domain capture validator', () => {
    const validate = domain.compileScanValuePattern(
      domain.scanValuePatternFromSettings(defaults.scan_pattern),
    );
    expect(validate('WS0001')).toEqual({ ok: true, value: 'WS0001' });
  });
});
