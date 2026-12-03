import { describe, expect, it } from 'vitest';
import { compileScanValuePattern } from '../src/capture.ts';
import { DEFAULT_RULE_CONFIG, validateRuleConfig } from '../src/config.ts';
import { CREDENTIAL_STATUSES, SESSION_STATES, STUDENT_STATUSES } from '../src/types.ts';
import {
  WIRE_CREDENTIAL_STATES,
  WIRE_SESSION_STATES,
  WIRE_STUDENT_STATUSES,
  ruleConfigFromSettings,
  scanValuePatternFromSettings,
  toDomainCredentialStatus,
  toDomainSessionState,
  toDomainStudentStatus,
  toWireCredentialState,
  toWireSessionState,
  toWireStudentStatus,
} from '../src/wire.ts';

describe('wire seam: stored spelling <-> rules-engine spelling (DOC-013 §21)', () => {
  it('session states round-trip and cover every engine state', () => {
    expect(WIRE_SESSION_STATES.map(toDomainSessionState)).toEqual([...SESSION_STATES]);
    for (const s of SESSION_STATES) expect(toDomainSessionState(toWireSessionState(s))).toBe(s);
  });

  it('student statuses round-trip and cover every engine status', () => {
    expect(WIRE_STUDENT_STATUSES.map(toDomainStudentStatus)).toEqual([...STUDENT_STATUSES]);
    for (const s of STUDENT_STATUSES) expect(toDomainStudentStatus(toWireStudentStatus(s))).toBe(s);
  });

  it('credential states round-trip and cover every engine status (FR-065)', () => {
    expect(WIRE_CREDENTIAL_STATES.map(toDomainCredentialStatus)).toEqual([...CREDENTIAL_STATUSES]);
    for (const s of CREDENTIAL_STATUSES) {
      expect(toDomainCredentialStatus(toWireCredentialState(s))).toBe(s);
    }
  });

  it('unknown stored values are rejected, never guessed', () => {
    expect(() => toDomainSessionState('Open')).toThrow(RangeError);
    expect(() => toDomainStudentStatus('archived')).toThrow(RangeError);
    expect(() => toDomainCredentialStatus('toString')).toThrow(RangeError);
  });
});

describe('wire seam: settings -> RuleConfig (FR-069, BR-ATT-008, BR-ATT-014)', () => {
  it('the seeded setting defaults produce DEFAULT_RULE_CONFIG (minutes become seconds)', () => {
    const config = ruleConfigFromSettings({
      arrival_guard_s: 300,
      departure_guard_s: 120,
      multi_visit_policy: 'P2',
      reentry_gap_s: 900,
      max_stay_min: 180,
      long_stay_min: 180,
      clock_tolerance_s: 60,
    });
    expect(config).toEqual(DEFAULT_RULE_CONFIG);
    expect(validateRuleConfig(config)).toEqual([]);
  });

  it('long_stay_min and max_stay_min are converted independently', () => {
    const config = ruleConfigFromSettings({
      arrival_guard_s: 60,
      departure_guard_s: 60,
      multi_visit_policy: 'P3',
      reentry_gap_s: 600,
      max_stay_min: 240,
      long_stay_min: 90,
      clock_tolerance_s: 30,
    });
    expect(config.maxStayS).toBe(14_400);
    expect(config.longStayS).toBe(5_400);
    expect(config.multiVisitPolicy).toBe('P3');
  });
});

describe('wire seam: scan_pattern setting -> capture pattern (FR-003)', () => {
  it('empty prefix/suffix mean "not configured"; the default pattern accepts a plain code', () => {
    const pattern = scanValuePatternFromSettings({
      allowed: '^[A-Za-z0-9_-]+$',
      min_length: 4,
      max_length: 64,
      strip_prefix: '',
      strip_suffix: '',
      case_rule: 'preserve',
      check_digit: 'none',
    });
    expect(pattern).not.toHaveProperty('prefix');
    expect(pattern).not.toHaveProperty('suffix');
    const validate = compileScanValuePattern(pattern);
    expect(validate('WS-1234')).toEqual({ ok: true, value: 'WS-1234' });
    expect(validate('abc')).toEqual({ ok: false, reason: 'too_short' });
  });

  it('configured prefix, case rule and Luhn check digit are carried through', () => {
    const validate = compileScanValuePattern(
      scanValuePatternFromSettings({
        allowed: '[0-9]+',
        min_length: 4,
        max_length: 20,
        strip_prefix: 'K',
        strip_suffix: '',
        case_rule: 'upper',
        check_digit: 'luhn',
      }),
    );
    expect(validate('K79927398713')).toEqual({ ok: true, value: '79927398713' });
    expect(validate('K79927398710')).toEqual({ ok: false, reason: 'check_digit_failed' });
    expect(validate('79927398713')).toEqual({ ok: false, reason: 'missing_prefix' });
  });
});
