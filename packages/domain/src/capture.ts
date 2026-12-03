/**
 * Capture-side helpers for the scanning station (FR-002, FR-003, FR-011, FR-023; BR-ATT-016;
 * DOC-016 §11-12; SRS-SCN-01).
 *
 * All helpers are pure reducers: the station keeps the returned state and passes it back with
 * the next input, together with a timestamp it took itself (milliseconds, ideally from a
 * monotonic clock such as `performance.now()`).
 */
import type { StationDisplayFamily } from './types.ts';

// =============================================================================================
// 1. Keystroke frame assembler (FR-002, DOC-016 §11 step 1)
// =============================================================================================

export interface FrameAssemblerConfig {
  /** `KeyboardEvent.key` values that end a frame. Baseline: Enter suffix (HW-002). */
  readonly terminators: readonly string[];
  /**
   * Longest allowed gap between two characters of one frame. A longer gap discards the pending
   * characters as a 'partial' frame (cable pulled mid-scan, or slow human typing which must not
   * count as a scan: DOC-016 §11 step 5). Provisional; set per scanner model at the bench test.
   */
  readonly interKeyTimeoutMs: number;
  /** Longest frame accepted; longer input is discarded as 'overflow'. */
  readonly maxFrameLength: number;
}

export const DEFAULT_FRAME_ASSEMBLER_CONFIG: FrameAssemblerConfig = Object.freeze({
  terminators: Object.freeze(['Enter']),
  interKeyTimeoutMs: 100,
  maxFrameLength: 64,
});

export interface FrameAssemblerState {
  readonly buffer: string;
  readonly length: number;
  readonly firstKeyAt: number | null;
  readonly lastKeyAt: number | null;
  readonly maxGapMs: number;
  /** True after an overflow: characters are dropped until a terminator or a timeout. */
  readonly discarding: boolean;
}

export const INITIAL_FRAME_STATE: FrameAssemblerState = Object.freeze({
  buffer: '',
  length: 0,
  firstKeyAt: null,
  lastKeyAt: null,
  maxGapMs: 0,
  discarding: false,
});

export type CaptureEvent =
  | {
      readonly type: 'frame';
      /** Raw characters between the previous boundary and the terminator (not yet normalised). */
      readonly raw: string;
      readonly startedAt: number;
      readonly endedAt: number;
      readonly maxGapMs: number;
    }
  | {
      readonly type: 'partial';
      /** Why the pending characters were discarded; the station logs this as 'partial'. */
      readonly reason: 'timeout' | 'overflow' | 'reset';
      /** Number of characters discarded (the characters themselves are never logged). */
      readonly length: number;
      readonly startedAt: number;
      readonly endedAt: number;
    };

export interface FrameStep {
  readonly state: FrameAssemblerState;
  readonly events: readonly CaptureEvent[];
}

function isCharacterKey(key: string): boolean {
  // A printable key produces exactly one code point; named keys ('Shift', 'F5', ...) are longer.
  return [...key].length === 1;
}

function partialOf(
  state: FrameAssemblerState,
  reason: 'timeout' | 'overflow' | 'reset',
): CaptureEvent {
  return {
    type: 'partial',
    reason,
    length: state.length,
    startedAt: state.firstKeyAt ?? 0,
    endedAt: state.lastKeyAt ?? 0,
  };
}

/** Discard any pending characters whose last key is older than the inter-key timeout. */
export function frameTick(
  state: FrameAssemblerState,
  now: number,
  config: FrameAssemblerConfig,
): FrameStep {
  if (state.lastKeyAt === null || now - state.lastKeyAt <= config.interKeyTimeoutMs) {
    return { state, events: [] };
  }
  if (state.discarding) return { state: INITIAL_FRAME_STATE, events: [] };
  if (state.length > 0)
    return { state: INITIAL_FRAME_STATE, events: [partialOf(state, 'timeout')] };
  return { state: INITIAL_FRAME_STATE, events: [] };
}

/**
 * Feed one `keydown` (its `KeyboardEvent.key` and the time it was seen).
 *
 * - Printable characters are buffered. A gap strictly longer than `interKeyTimeoutMs` since the
 *   previous character discards the pending buffer as a 'timeout' partial first.
 * - A terminator ends the frame and emits it; a bare terminator (empty buffer) emits nothing.
 * - Exceeding `maxFrameLength` emits one 'overflow' partial and drops the rest of that burst.
 * - Other named keys (Shift, Control, CapsLock, ...) are ignored.
 */
export function frameKey(
  state: FrameAssemblerState,
  key: string,
  at: number,
  config: FrameAssemblerConfig,
): FrameStep {
  const events: CaptureEvent[] = [];
  const isTerminator = config.terminators.includes(key);
  if (!isTerminator && !isCharacterKey(key)) return { state, events };

  // Expire a stale buffer before looking at this key.
  const ticked = frameTick(state, at, config);
  events.push(...ticked.events);
  let current = ticked.state;

  if (isTerminator) {
    if (current.discarding || current.length === 0) {
      return { state: INITIAL_FRAME_STATE, events };
    }
    events.push({
      type: 'frame',
      raw: current.buffer,
      startedAt: current.firstKeyAt ?? at,
      endedAt: at,
      maxGapMs: current.maxGapMs,
    });
    return { state: INITIAL_FRAME_STATE, events };
  }

  if (current.discarding) {
    return { state: { ...current, lastKeyAt: at }, events };
  }

  const gap = current.lastKeyAt === null ? 0 : at - current.lastKeyAt;
  current = {
    buffer: current.buffer + key,
    length: current.length + 1,
    firstKeyAt: current.firstKeyAt ?? at,
    lastKeyAt: at,
    maxGapMs: Math.max(current.maxGapMs, gap),
    discarding: false,
  };
  if (current.length > config.maxFrameLength) {
    events.push(partialOf(current, 'overflow'));
    return {
      state: { ...INITIAL_FRAME_STATE, lastKeyAt: at, discarding: true },
      events,
    };
  }
  return { state: current, events };
}

/** Discard any pending input (for example when the scan screen loses focus). */
export function frameReset(state: FrameAssemblerState): FrameStep {
  if (state.length > 0 && !state.discarding) {
    return { state: INITIAL_FRAME_STATE, events: [partialOf(state, 'reset')] };
  }
  return { state: INITIAL_FRAME_STATE, events: [] };
}

// =============================================================================================
// 2. Scan value normalisation and validation (FR-003, SEC-004, DOC-016 §11 steps 2-3)
// =============================================================================================

export type CaseRule = 'preserve' | 'upper' | 'lower';
export type CheckDigitScheme = 'none' | 'luhn' | 'luhn_mod36';

/**
 * Configurable identifier pattern (FR-003). The real pattern is set only after BKL worksheet
 * samples are verified (OQ-001), so every field is configuration.
 */
export interface ScanValuePattern {
  /** Regular-expression source the whole normalised value must match (anchoring is added). */
  readonly pattern: string;
  readonly minLength: number;
  readonly maxLength: number;
  /** Scanner prefix; when set it is required and stripped. */
  readonly prefix?: string;
  /** Scanner suffix (in addition to the terminator); when set it is required and stripped. */
  readonly suffix?: string;
  /** Default 'preserve'. Applied after stripping and trimming, before matching. */
  readonly caseRule?: CaseRule;
  /** Default 'none'. */
  readonly checkDigit?: CheckDigitScheme;
  /** Trim surrounding spaces after stripping. Default true. */
  readonly trim?: boolean;
}

export type ScanValueRejection =
  | 'control_characters'
  | 'missing_prefix'
  | 'missing_suffix'
  | 'empty'
  | 'too_short'
  | 'too_long'
  | 'pattern_mismatch'
  | 'check_digit_failed';

export type ScanValueResult =
  | { readonly ok: true; readonly value: string }
  | { readonly ok: false; readonly reason: ScanValueRejection };

export interface PatternIssue {
  readonly field: keyof ScanValuePattern;
  readonly message: string;
}

/** Hard upper bound on identifier length regardless of configuration (SRS §7). */
export const MAX_SCAN_VALUE_LENGTH = 256;

// C0 controls, DEL and C1 controls.
const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f]/u;

/** Check a pattern configuration; returns the problems (empty when usable). */
export function checkScanValuePattern(pattern: ScanValuePattern): PatternIssue[] {
  const issues: PatternIssue[] = [];
  if (!Number.isInteger(pattern.minLength) || pattern.minLength < 1) {
    issues.push({ field: 'minLength', message: 'must be an integer of at least 1' });
  }
  if (
    !Number.isInteger(pattern.maxLength) ||
    pattern.maxLength > MAX_SCAN_VALUE_LENGTH ||
    pattern.maxLength < pattern.minLength
  ) {
    issues.push({
      field: 'maxLength',
      message: `must be an integer between minLength and ${MAX_SCAN_VALUE_LENGTH}`,
    });
  }
  try {
    new RegExp(`^(?:${pattern.pattern})$`, 'u');
  } catch (err) {
    issues.push({
      field: 'pattern',
      message: `invalid regular expression: ${(err as Error).message}`,
    });
  }
  for (const f of ['prefix', 'suffix'] as const) {
    const v = pattern[f];
    if (v !== undefined && (v.length === 0 || CONTROL_CHARS.test(v))) {
      issues.push({
        field: f,
        message: 'must be non-empty and free of control characters when set',
      });
    }
  }
  return issues;
}

/** A validator compiled once from a pattern configuration. */
export type ScanValueValidator = (raw: string) => ScanValueResult;

/**
 * Compile a pattern into a validator. Throws RangeError when the configuration is unusable
 * (use `checkScanValuePattern` first to report problems to an administrator).
 */
export function compileScanValuePattern(pattern: ScanValuePattern): ScanValueValidator {
  const issues = checkScanValuePattern(pattern);
  if (issues.length > 0) {
    throw new RangeError(
      `Invalid scan value pattern: ${issues.map((i) => `${i.field} ${i.message}`).join('; ')}`,
    );
  }
  const re = new RegExp(`^(?:${pattern.pattern})$`, 'u');
  const caseRule = pattern.caseRule ?? 'preserve';
  const scheme = pattern.checkDigit ?? 'none';
  const trim = pattern.trim ?? true;

  return (raw: string): ScanValueResult => {
    if (CONTROL_CHARS.test(raw)) return { ok: false, reason: 'control_characters' };
    let value = raw;
    if (pattern.prefix !== undefined) {
      if (!value.startsWith(pattern.prefix)) return { ok: false, reason: 'missing_prefix' };
      value = value.slice(pattern.prefix.length);
    }
    if (pattern.suffix !== undefined) {
      if (!value.endsWith(pattern.suffix)) return { ok: false, reason: 'missing_suffix' };
      value = value.slice(0, value.length - pattern.suffix.length);
    }
    if (trim) value = value.trim();
    if (caseRule === 'upper') value = value.toUpperCase();
    else if (caseRule === 'lower') value = value.toLowerCase();

    const length = [...value].length;
    if (length === 0) return { ok: false, reason: 'empty' };
    if (length < pattern.minLength) return { ok: false, reason: 'too_short' };
    if (length > pattern.maxLength) return { ok: false, reason: 'too_long' };
    if (!re.test(value)) return { ok: false, reason: 'pattern_mismatch' };
    if (scheme !== 'none' && !verifyCheckDigit(value, scheme)) {
      return { ok: false, reason: 'check_digit_failed' };
    }
    return { ok: true, value };
  };
}

/** FR-003: normalise and validate one raw frame against a pattern (compiles on every call). */
export function validateScanValue(raw: string, pattern: ScanValuePattern): ScanValueResult {
  return compileScanValuePattern(pattern)(raw);
}

const ALPHABETS: Record<Exclude<CheckDigitScheme, 'none'>, string> = {
  luhn: '0123456789',
  luhn_mod36: '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ',
};

function luhnSum(chars: readonly number[], startFactor: 1 | 2, n: number): number {
  let factor = startFactor;
  let sum = 0;
  for (let i = chars.length - 1; i >= 0; i--) {
    let addend = factor * chars[i]!;
    addend = Math.floor(addend / n) + (addend % n);
    sum += addend;
    factor = factor === 2 ? 1 : 2;
  }
  return sum;
}

function codePoints(value: string, alphabet: string): number[] | null {
  const out: number[] = [];
  for (const ch of value.toUpperCase()) {
    const idx = alphabet.indexOf(ch);
    if (idx < 0) return null;
    out.push(idx);
  }
  return out;
}

/** Verify the trailing check character of `value` (Luhn mod 10 or Luhn mod 36). */
export function verifyCheckDigit(
  value: string,
  scheme: Exclude<CheckDigitScheme, 'none'>,
): boolean {
  const alphabet = ALPHABETS[scheme];
  const cps = codePoints(value, alphabet);
  if (!cps || cps.length < 2) return false;
  return luhnSum(cps, 1, alphabet.length) % alphabet.length === 0;
}

/** Compute the check character to append to `payload` (used for test cards and fixtures). */
export function checkCharacterFor(
  payload: string,
  scheme: Exclude<CheckDigitScheme, 'none'>,
): string {
  const alphabet = ALPHABETS[scheme];
  const cps = codePoints(payload, alphabet);
  if (!cps || cps.length === 0) {
    throw new RangeError(`Payload contains characters outside the ${scheme} alphabet`);
  }
  const n = alphabet.length;
  const remainder = luhnSum(cps, 2, n) % n;
  return alphabet[(n - remainder) % n]!;
}

// =============================================================================================
// 3. Capture-side debounce (BR-ATT-016, FR-023)
// =============================================================================================

export interface DebounceState {
  /** Key `${stationId}\u0000${value}` -> time of the last read that was NOT suppressed. */
  readonly lastAccepted: ReadonlyMap<string, number>;
}

export const INITIAL_DEBOUNCE_STATE: DebounceState = Object.freeze({ lastAccepted: new Map() });

export interface DebounceDecision {
  readonly suppressed: boolean;
  readonly state: DebounceState;
  /** Milliseconds since the last accepted read of the same value at the same station, if any. */
  readonly sinceLastAcceptedMs: number | null;
}

/**
 * BR-ATT-016: the same value at the same station less than `windowMs` after the last accepted
 * read is suppressed (and must be logged as 'suppressed'). The window runs from the last read
 * that was let through, so a worksheet held in front of a presentation scanner yields at most one
 * processed read per window (the server guards then turn it into a visible ignored repeat).
 * A clock that went backwards never suppresses. `windowMs = 0` disables debounce.
 */
export function debounceDecide(
  state: DebounceState,
  input: { readonly stationId: string; readonly value: string; readonly at: number },
  windowMs: number,
): DebounceDecision {
  if (!Number.isFinite(windowMs) || windowMs < 0)
    throw new RangeError(`Invalid debounce window: ${windowMs}`);
  const key = `${input.stationId}\u0000${input.value}`;
  const prev = state.lastAccepted.get(key);
  const since = prev === undefined ? null : input.at - prev;
  const suppressed = since !== null && since >= 0 && since < windowMs;

  const next = new Map<string, number>();
  for (const [k, t] of state.lastAccepted) {
    // Keep only entries that can still suppress something.
    if (input.at - t < windowMs && input.at - t >= 0) next.set(k, t);
  }
  if (!suppressed) next.set(key, input.at);
  else if (prev !== undefined) next.set(key, prev);
  return { suppressed, state: { lastAccepted: next }, sinceLastAcceptedMs: since };
}

// =============================================================================================
// 4. Assistance trigger (FR-011)
// =============================================================================================

export interface AssistanceConfig {
  /** Same value producing 'ask your teacher' twice within this window raises assistance. */
  readonly repeatWindowMs: number;
  /** This many failures in a row (any values) raise assistance ("several failures"). */
  readonly consecutiveFailureLimit: number;
}

export const DEFAULT_ASSISTANCE_CONFIG: AssistanceConfig = Object.freeze({
  repeatWindowMs: 60_000,
  consecutiveFailureLimit: 3,
});

export interface AssistanceState {
  readonly lastFailureByValue: ReadonlyMap<string, number>;
  readonly consecutiveFailures: number;
}

export const INITIAL_ASSISTANCE_STATE: AssistanceState = Object.freeze({
  lastFailureByValue: new Map(),
  consecutiveFailures: 0,
});

export interface AssistanceDecision {
  readonly assistanceRequired: boolean;
  readonly reason: 'same_code_twice' | 'consecutive_failures' | null;
  readonly state: AssistanceState;
}

/**
 * FR-011: after each shown result, decide whether the station must switch to 'Assistance
 * required' and alert staff. `valueKey` should be a hash or masked form of the scanned value.
 * Failures are the 'ask_teacher' and 'not_saved' families; any success resets the run.
 * After a trigger the counters restart so one incident raises one alert.
 */
export function assistanceDecide(
  state: AssistanceState,
  input: { readonly valueKey: string; readonly family: StationDisplayFamily; readonly at: number },
  config: AssistanceConfig = DEFAULT_ASSISTANCE_CONFIG,
): AssistanceDecision {
  const failure = input.family === 'ask_teacher' || input.family === 'not_saved';
  const pruned = new Map<string, number>();
  for (const [k, t] of state.lastFailureByValue) {
    if (input.at - t <= config.repeatWindowMs && input.at >= t) pruned.set(k, t);
  }
  if (!failure) {
    return {
      assistanceRequired: false,
      reason: null,
      state: { lastFailureByValue: pruned, consecutiveFailures: 0 },
    };
  }
  const prev = pruned.get(input.valueKey);
  const sameTwice =
    input.family === 'ask_teacher' &&
    prev !== undefined &&
    input.at - prev <= config.repeatWindowMs;
  const consecutive = state.consecutiveFailures + 1;
  if (sameTwice || consecutive >= config.consecutiveFailureLimit) {
    pruned.delete(input.valueKey);
    return {
      assistanceRequired: true,
      reason: sameTwice ? 'same_code_twice' : 'consecutive_failures',
      state: { lastFailureByValue: pruned, consecutiveFailures: 0 },
    };
  }
  if (input.family === 'ask_teacher') pruned.set(input.valueKey, input.at);
  return {
    assistanceRequired: false,
    reason: null,
    state: { lastFailureByValue: pruned, consecutiveFailures: consecutive },
  };
}
