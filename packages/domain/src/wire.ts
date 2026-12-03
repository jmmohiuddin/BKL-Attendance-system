/**
 * Seam between the rules engine and the stored / wire representation (DOC-013 §21, DOC-015,
 * `@bkl/contracts`). The engine names states the way DOC-005 writes them ('Open', 'Active'); the
 * database CHECK constraints and the API use lower-case snake_case ('open', 'active'), and settings
 * are stored with their unit in the key (`long_stay_min`, `arrival_guard_s`). Every consumer (API
 * attendance and corrections modules, station provisional feedback) converts through these
 * functions so the two spellings and the minute/second units cannot drift apart.
 *
 * This package has no dependencies, so the wire types are declared structurally here; the API test
 * `apps/api/src/core/seams.test.ts` checks them against `@bkl/contracts`.
 */
import type { CaseRule, CheckDigitScheme, ScanValuePattern } from './capture.ts';
import type {
  CredentialStatus,
  MultiVisitPolicy,
  RuleConfig,
  SessionState,
  StudentStatus,
} from './types.ts';

// ---------------------------------------------------------------------------------------------
// State spellings
// ---------------------------------------------------------------------------------------------

export const WIRE_SESSION_STATES = ['open', 'closed', 'incomplete', 'voided'] as const;
export type WireSessionState = (typeof WIRE_SESSION_STATES)[number];

export const WIRE_STUDENT_STATUSES = ['active', 'inactive', 'withdrawn', 'merged'] as const;
export type WireStudentStatus = (typeof WIRE_STUDENT_STATUSES)[number];

export const WIRE_CREDENTIAL_STATES = [
  'registered',
  'active',
  'suspended',
  'revoked',
  'retired',
] as const;
export type WireCredentialState = (typeof WIRE_CREDENTIAL_STATES)[number];

const SESSION_STATE_TO_DOMAIN: Readonly<Record<WireSessionState, SessionState>> = {
  open: 'Open',
  closed: 'Closed',
  incomplete: 'Incomplete',
  voided: 'Voided',
};
const STUDENT_STATUS_TO_DOMAIN: Readonly<Record<WireStudentStatus, StudentStatus>> = {
  active: 'Active',
  inactive: 'Inactive',
  withdrawn: 'Withdrawn',
  merged: 'Merged',
};
const CREDENTIAL_STATE_TO_DOMAIN: Readonly<Record<WireCredentialState, CredentialStatus>> = {
  registered: 'Registered',
  active: 'Active',
  suspended: 'Suspended',
  revoked: 'Revoked',
  retired: 'Retired',
};

function invert<W extends string, D extends string>(m: Readonly<Record<W, D>>): Record<D, W> {
  const out = {} as Record<D, W>;
  for (const [w, d] of Object.entries(m) as [W, D][]) out[d] = w;
  return out;
}
const SESSION_STATE_TO_WIRE = invert(SESSION_STATE_TO_DOMAIN);
const STUDENT_STATUS_TO_WIRE = invert(STUDENT_STATUS_TO_DOMAIN);
const CREDENTIAL_STATE_TO_WIRE = invert(CREDENTIAL_STATE_TO_DOMAIN);

function lookup<K extends string, V>(map: Readonly<Record<K, V>>, key: string, what: string): V {
  if (!Object.prototype.hasOwnProperty.call(map, key)) {
    throw new RangeError(`Unknown ${what}: ${JSON.stringify(key)}`);
  }
  return map[key as K];
}

/** 'open' -> 'Open'. Throws RangeError on a value outside DOC-013 21.14. */
export function toDomainSessionState(state: string): SessionState {
  return lookup(SESSION_STATE_TO_DOMAIN, state, 'session state');
}
/** 'Open' -> 'open' (attendance_session.state). */
export function toWireSessionState(state: SessionState): WireSessionState {
  return lookup(SESSION_STATE_TO_WIRE, state, 'session state');
}
/** 'active' -> 'Active'. Throws RangeError on a value outside DOC-013 21.3. */
export function toDomainStudentStatus(status: string): StudentStatus {
  return lookup(STUDENT_STATUS_TO_DOMAIN, status, 'student status');
}
export function toWireStudentStatus(status: StudentStatus): WireStudentStatus {
  return lookup(STUDENT_STATUS_TO_WIRE, status, 'student status');
}
/** 'suspended' -> 'Suspended'. Throws RangeError on a value outside DOC-013 21.6. */
export function toDomainCredentialStatus(state: string): CredentialStatus {
  return lookup(CREDENTIAL_STATE_TO_DOMAIN, state, 'credential state');
}
export function toWireCredentialState(status: CredentialStatus): WireCredentialState {
  return lookup(CREDENTIAL_STATE_TO_WIRE, status, 'credential state');
}

// ---------------------------------------------------------------------------------------------
// Settings -> engine configuration
// ---------------------------------------------------------------------------------------------

/** The rule-related keys of the resolved center settings (`@bkl/contracts` SETTINGS, FR-069). */
export interface RuleSettings {
  readonly arrival_guard_s: number;
  readonly departure_guard_s: number;
  readonly multi_visit_policy: MultiVisitPolicy;
  readonly reentry_gap_s: number;
  /** BR-ATT-008 maximum stay, stored in minutes. */
  readonly max_stay_min: number;
  /** BR-ATT-014 / FR-026 long-stay ("presence uncertain") threshold, stored in minutes. */
  readonly long_stay_min: number;
  readonly clock_tolerance_s: number;
}

/** Build the engine's RuleConfig from resolved settings (minutes become seconds). */
export function ruleConfigFromSettings(settings: RuleSettings): RuleConfig {
  return {
    arrivalGuardS: settings.arrival_guard_s,
    departureGuardS: settings.departure_guard_s,
    multiVisitPolicy: settings.multi_visit_policy,
    reentryGapS: settings.reentry_gap_s,
    maxStayS: settings.max_stay_min * 60,
    longStayS: settings.long_stay_min * 60,
    clockToleranceS: settings.clock_tolerance_s,
  };
}

/** The `scan_pattern` setting as stored (`@bkl/contracts` scanPatternSchema, FR-003). */
export interface ScanPatternSettings {
  readonly allowed: string;
  readonly min_length: number;
  readonly max_length: number;
  /** Empty string = no prefix configured. */
  readonly strip_prefix: string;
  /** Empty string = no suffix configured. */
  readonly strip_suffix: string;
  readonly case_rule: CaseRule;
  readonly check_digit: CheckDigitScheme;
}

/** Build the capture pattern from the stored setting (empty prefix/suffix mean "not configured"). */
export function scanValuePatternFromSettings(setting: ScanPatternSettings): ScanValuePattern {
  return {
    pattern: setting.allowed,
    minLength: setting.min_length,
    maxLength: setting.max_length,
    ...(setting.strip_prefix === '' ? {} : { prefix: setting.strip_prefix }),
    ...(setting.strip_suffix === '' ? {} : { suffix: setting.strip_suffix }),
    caseRule: setting.case_rule,
    checkDigit: setting.check_digit,
  };
}
