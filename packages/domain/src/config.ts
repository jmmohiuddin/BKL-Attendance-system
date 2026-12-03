/**
 * Provisional rule parameters and their range checks (DOC-005 §20, DOC-013 21.18 "Range-checked",
 * FR-069, IMP-019). Values marked "Proposed - awaiting BKL approval" are defaults that BKL can
 * change per center through configuration, never through code (OQ-006, OQ-018).
 */
import { parseLocalTime } from './time.ts';
import { MULTI_VISIT_POLICIES, type RuleConfig } from './types.ts';

/** DOC-005 §20 provisional parameters. */
export const DEFAULT_RULE_CONFIG: RuleConfig = Object.freeze({
  arrivalGuardS: 300, // 5 min (BR-ATT-007)
  departureGuardS: 120, // 2 min (BR-ATT-010)
  multiVisitPolicy: 'P2', // several sessions per day (BR-ATT-011)
  reentryGapS: 900, // 15 min, used only by P3 (Track 9 §9)
  maxStayS: 10_800, // 3 h example (BR-ATT-008)
  longStayS: 10_800, // 3 h example (BR-ATT-014, FR-026, TC-DAY-003)
  clockToleranceS: 60, // BR-ATT-031
});

/** Capture-side debounce default, milliseconds (BR-ATT-016: about 2 s, provisional). */
export const DEFAULT_DEBOUNCE_MS = 2000;

/** Day-close local time default (BR-ATT-015: local midnight Asia/Dhaka, provisional). */
export const DEFAULT_DAY_CLOSE_LOCAL = '00:00';

/** One configuration problem, keyed by the RuleConfig field it concerns. */
export interface ConfigIssue {
  readonly field: string;
  readonly message: string;
}

/** Inclusive ranges accepted for each numeric rule parameter. */
export const RULE_CONFIG_RANGES = Object.freeze({
  // Track 9 §8: guards must stay well below a 30-minute visit; 0 disables a guard.
  arrivalGuardS: [0, 1800],
  departureGuardS: [0, 1800],
  reentryGapS: [0, 7200],
  maxStayS: [600, 86_400],
  longStayS: [600, 86_400],
  clockToleranceS: [1, 3600],
} as const satisfies Record<string, readonly [number, number]>);

/**
 * Range-check a rule configuration. Returns an empty list when the configuration is usable.
 * Problems are reported, never silently corrected.
 */
export function validateRuleConfig(config: RuleConfig): ConfigIssue[] {
  const issues: ConfigIssue[] = [];
  for (const [field, [min, max]] of Object.entries(RULE_CONFIG_RANGES)) {
    const value = config[field as keyof typeof RULE_CONFIG_RANGES];
    if (!Number.isInteger(value) || value < min || value > max) {
      issues.push({
        field,
        message: `must be an integer number of seconds between ${min} and ${max}`,
      });
    }
  }
  if (!(MULTI_VISIT_POLICIES as readonly string[]).includes(config.multiVisitPolicy)) {
    issues.push({ field: 'multiVisitPolicy', message: 'must be one of P1, P2, P3, P4' });
  }
  if (config.multiVisitPolicy === 'P3' && config.reentryGapS <= config.departureGuardS) {
    issues.push({
      field: 'reentryGapS',
      message:
        'with policy P3 the re-entry gap must be longer than the departure guard, otherwise no re-entry can ever merge',
    });
  }
  return issues;
}

/** Validate a debounce window in milliseconds (0 disables debounce; at most 10 s). */
export function validateDebounceMs(debounceMs: number): ConfigIssue[] {
  return Number.isInteger(debounceMs) && debounceMs >= 0 && debounceMs <= 10_000
    ? []
    : [
        {
          field: 'debounceMs',
          message: 'must be an integer number of milliseconds between 0 and 10000',
        },
      ];
}

/** Validate a day-close local time (`HH:MM`). */
export function validateDayCloseLocal(localTime: string): ConfigIssue[] {
  try {
    parseLocalTime(localTime);
    return [];
  } catch {
    return [{ field: 'dayCloseLocal', message: 'must be a 24-hour local time HH:MM' }];
  }
}
