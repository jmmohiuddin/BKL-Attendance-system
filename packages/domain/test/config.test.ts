import { describe, expect, it } from 'vitest';
import {
  DEFAULT_DAY_CLOSE_LOCAL,
  DEFAULT_DEBOUNCE_MS,
  DEFAULT_RULE_CONFIG,
  validateDayCloseLocal,
  validateDebounceMs,
  validateRuleConfig,
} from '../src/config.ts';
import { cfg } from './helpers.ts';

describe('rule configuration (FR-069, DOC-013 21.18, IMP-019)', () => {
  it('DOC-005 §20 provisional defaults: guards 5 min / 2 min, P2, debounce 2 s, tolerance 60 s, midnight close', () => {
    expect(DEFAULT_RULE_CONFIG).toEqual({
      arrivalGuardS: 300,
      departureGuardS: 120,
      multiVisitPolicy: 'P2',
      reentryGapS: 900,
      maxStayS: 10_800,
      longStayS: 10_800,
      clockToleranceS: 60,
    });
    expect(DEFAULT_DEBOUNCE_MS).toBe(2000);
    expect(DEFAULT_DAY_CLOSE_LOCAL).toBe('00:00');
    expect(validateRuleConfig(DEFAULT_RULE_CONFIG)).toEqual([]);
    expect(Object.isFrozen(DEFAULT_RULE_CONFIG)).toBe(true);
  });

  it('values are range-checked, never silently corrected', () => {
    const issues = validateRuleConfig(
      cfg({ arrivalGuardS: 2700, departureGuardS: -1, clockToleranceS: 0, maxStayS: 1.5 }),
    );
    expect(issues.map((i) => i.field).sort()).toEqual([
      'arrivalGuardS',
      'clockToleranceS',
      'departureGuardS',
      'maxStayS',
    ]);
  });

  it('an unknown multi-visit policy is refused', () => {
    expect(validateRuleConfig({ ...DEFAULT_RULE_CONFIG, multiVisitPolicy: 'P9' as 'P1' })).toEqual([
      { field: 'multiVisitPolicy', message: 'must be one of P1, P2, P3, P4' },
    ]);
  });

  it('BR-ATT-011 P3 needs a re-entry gap longer than the departure guard', () => {
    expect(
      validateRuleConfig(cfg({ multiVisitPolicy: 'P3', reentryGapS: 120 })).map((i) => i.field),
    ).toEqual(['reentryGapS']);
    expect(validateRuleConfig(cfg({ multiVisitPolicy: 'P3', reentryGapS: 121 }))).toEqual([]);
  });

  it('BR-ATT-016 debounce and BR-ATT-015 day-close settings are validated', () => {
    expect(validateDebounceMs(2000)).toEqual([]);
    expect(validateDebounceMs(0)).toEqual([]);
    expect(validateDebounceMs(10_001)).toHaveLength(1);
    expect(validateDebounceMs(1.5)).toHaveLength(1);
    expect(validateDayCloseLocal('00:00')).toEqual([]);
    expect(validateDayCloseLocal('21:30')).toEqual([]);
    expect(validateDayCloseLocal('25:00')).toHaveLength(1);
  });
});
