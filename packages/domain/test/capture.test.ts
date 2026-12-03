import { describe, expect, it } from 'vitest';
import {
  assistanceDecide,
  checkCharacterFor,
  checkScanValuePattern,
  compileScanValuePattern,
  debounceDecide,
  DEFAULT_FRAME_ASSEMBLER_CONFIG as FC,
  frameKey,
  frameReset,
  frameTick,
  INITIAL_ASSISTANCE_STATE,
  INITIAL_DEBOUNCE_STATE,
  INITIAL_FRAME_STATE,
  validateScanValue,
  verifyCheckDigit,
  type CaptureEvent,
  type FrameAssemblerConfig,
  type FrameAssemblerState,
  type ScanValuePattern,
} from '../src/capture.ts';

/** Feed a sequence of [key, at] pairs and collect the events. */
function feed(
  keys: readonly (readonly [string, number])[],
  config: FrameAssemblerConfig = FC,
  start: FrameAssemblerState = INITIAL_FRAME_STATE,
): { state: FrameAssemblerState; events: CaptureEvent[] } {
  let state = start;
  const events: CaptureEvent[] = [];
  for (const [k, at] of keys) {
    const step = frameKey(state, k, at, config);
    state = step.state;
    events.push(...step.events);
  }
  return { state, events };
}

/** Keys of a fast scanner burst: one char every `gap` ms starting at `t0`, then Enter. */
function burst(value: string, t0: number, gap = 5, terminator = 'Enter'): [string, number][] {
  const keys: [string, number][] = [...value].map((c, i) => [c, t0 + i * gap]);
  keys.push([terminator, t0 + value.length * gap]);
  return keys;
}

describe('frame assembler (FR-002, TC-INT-001, DOC-016 §11)', () => {
  it('TC-INT-001 FR-002 a complete fast frame terminated by Enter produces exactly one scan', () => {
    const { events, state } = feed(burst('TEST-QR-1001', 1000));
    expect(events).toEqual([
      { type: 'frame', raw: 'TEST-QR-1001', startedAt: 1000, endedAt: 1000 + 12 * 5, maxGapMs: 5 },
    ]);
    expect(state).toEqual(INITIAL_FRAME_STATE);
  });

  it('FR-002 two frames back to back are separated by the terminator', () => {
    const { events } = feed([...burst('AAA111', 0), ...burst('BBB222', 100)]);
    expect(events.map((e) => (e.type === 'frame' ? e.raw : e.type))).toEqual(['AAA111', 'BBB222']);
  });

  it('TC-UNK-002 FR-002 a frame cut mid-scan is discarded as partial and creates no scan', () => {
    // Cable pulled after 4 characters; next scan starts 2 s later.
    const cut: [string, number][] = [
      ['T', 0],
      ['E', 5],
      ['S', 10],
      ['T', 15],
    ];
    const { events } = feed([...cut, ...burst('TEST-QR-1001', 2000)]);
    expect(events[0]).toEqual({
      type: 'partial',
      reason: 'timeout',
      length: 4,
      startedAt: 0,
      endedAt: 15,
    });
    expect(events[1]).toMatchObject({ type: 'frame', raw: 'TEST-QR-1001' });
    expect(events).toHaveLength(2);
  });

  it('FR-002 frameTick discards a stale buffer once the inter-key timeout has passed', () => {
    const { state } = feed([
      ['A', 0],
      ['B', 5],
    ]);
    expect(frameTick(state, 105, FC).events).toEqual([]); // exactly the timeout: still pending
    const t = frameTick(state, 106, FC);
    expect(t.events).toEqual([
      { type: 'partial', reason: 'timeout', length: 2, startedAt: 0, endedAt: 5 },
    ]);
    expect(t.state).toEqual(INITIAL_FRAME_STATE);
  });

  it('DOC-016 §11 step 5 inter-key boundary: a gap equal to the timeout continues the frame, a longer gap splits it', () => {
    const atTimeout = feed([
      ['A', 0],
      ['B', 100],
      ['Enter', 200],
    ]);
    expect(atTimeout.events).toEqual([
      { type: 'frame', raw: 'AB', startedAt: 0, endedAt: 200, maxGapMs: 100 },
    ]);

    const overTimeout = feed([
      ['A', 0],
      ['B', 101],
      ['Enter', 102],
    ]);
    expect(overTimeout.events).toEqual([
      { type: 'partial', reason: 'timeout', length: 1, startedAt: 0, endedAt: 0 },
      { type: 'frame', raw: 'B', startedAt: 101, endedAt: 102, maxGapMs: 0 },
    ]);
  });

  it('DOC-016 §11 step 5 slow human typing never becomes a scan', () => {
    const typing: [string, number][] = [
      ['1', 0],
      ['2', 400],
      ['3', 800],
      ['Enter', 1200],
    ];
    const { events } = feed(typing);
    expect(events.every((e) => e.type === 'partial')).toBe(true);
    expect(events).toHaveLength(3);
  });

  it('FR-002 a bare terminator emits nothing; modifier keys are ignored', () => {
    expect(feed([['Enter', 0]]).events).toEqual([]);
    const { events } = feed([
      ['Shift', 0],
      ['A', 1],
      ['Shift', 2],
      ['b', 3],
      ['CapsLock', 4],
      ['Enter', 5],
    ]);
    expect(events).toEqual([{ type: 'frame', raw: 'Ab', startedAt: 1, endedAt: 5, maxGapMs: 2 }]);
  });

  it('FR-002 a terminator arriving after the timeout ends a partial, not a frame', () => {
    const { events } = feed([
      ['A', 0],
      ['B', 5],
      ['Enter', 500],
    ]);
    expect(events).toEqual([
      { type: 'partial', reason: 'timeout', length: 2, startedAt: 0, endedAt: 5 },
    ]);
  });

  it('SRS §7 input longer than the maximum frame length is discarded once as overflow', () => {
    const cfgSmall: FrameAssemblerConfig = { ...FC, maxFrameLength: 4 };
    const exact = feed(burst('ABCD', 0), cfgSmall);
    expect(exact.events).toEqual([
      { type: 'frame', raw: 'ABCD', startedAt: 0, endedAt: 20, maxGapMs: 5 },
    ]);
    const tooLong = feed([...burst('ABCDEFGH', 0), ...burst('WXYZ', 1000)], cfgSmall);
    expect(tooLong.events).toEqual([
      { type: 'partial', reason: 'overflow', length: 5, startedAt: 0, endedAt: 20 },
      { type: 'frame', raw: 'WXYZ', startedAt: 1000, endedAt: 1020, maxGapMs: 5 },
    ]);
  });

  it('FR-002 configurable terminator (Tab) and multiple terminators', () => {
    const tab: FrameAssemblerConfig = { ...FC, terminators: ['Tab', 'Enter'] };
    expect(feed(burst('X1', 0, 5, 'Tab'), tab).events[0]).toMatchObject({
      type: 'frame',
      raw: 'X1',
    });
    expect(feed(burst('X1', 0, 5, 'Tab'), FC).events).toEqual([]); // Tab ignored without config
  });

  it('FR-009 frameReset on focus loss discards pending input as partial', () => {
    const { state } = feed([
      ['A', 0],
      ['B', 5],
    ]);
    expect(frameReset(state).events).toEqual([
      { type: 'partial', reason: 'reset', length: 2, startedAt: 0, endedAt: 5 },
    ]);
    expect(frameReset(INITIAL_FRAME_STATE).events).toEqual([]);
  });
});

describe('scan value validation (FR-003, SEC-004, TC-UNK-002, TC-HW-014)', () => {
  const P: ScanValuePattern = {
    pattern: '[A-Z0-9-]+',
    minLength: 6,
    maxLength: 20,
    prefix: '~',
    caseRule: 'upper',
  };

  it('FR-003 strips the prefix, trims, applies the case rule and accepts a valid value', () => {
    expect(validateScanValue('~ test-qr-1001 ', P)).toEqual({ ok: true, value: 'TEST-QR-1001' });
  });

  it('FR-003 a configured prefix is required (keyboard typing without it is refused)', () => {
    expect(validateScanValue('TEST-QR-1001', P)).toEqual({ ok: false, reason: 'missing_prefix' });
  });

  it('FR-003 a configured suffix is required and stripped', () => {
    const withSuffix: ScanValuePattern = {
      pattern: '[0-9]+',
      minLength: 3,
      maxLength: 10,
      suffix: '#',
    };
    expect(validateScanValue('12345#', withSuffix)).toEqual({ ok: true, value: '12345' });
    expect(validateScanValue('12345', withSuffix)).toEqual({ ok: false, reason: 'missing_suffix' });
  });

  it('TC-UNK-002 SEC-004 control characters are rejected', () => {
    expect(validateScanValue('~TEST\u0007QR', P)).toEqual({
      ok: false,
      reason: 'control_characters',
    });
    expect(validateScanValue('~TEST\tQR1', P)).toEqual({ ok: false, reason: 'control_characters' });
    expect(validateScanValue('~TEST\u0085QR1', P)).toEqual({
      ok: false,
      reason: 'control_characters',
    });
  });

  it('TC-UNK-002 truncated, empty and over-long values are rejected by length bounds', () => {
    expect(validateScanValue('~', P)).toEqual({ ok: false, reason: 'empty' });
    expect(validateScanValue('~   ', P)).toEqual({ ok: false, reason: 'empty' });
    expect(validateScanValue('~TEST1', P)).toEqual({ ok: false, reason: 'too_short' });
    expect(validateScanValue('~TEST12', P)).toEqual({ ok: true, value: 'TEST12' });
    expect(validateScanValue(`~${'A'.repeat(20)}`, P)).toEqual({ ok: true, value: 'A'.repeat(20) });
    expect(validateScanValue(`~${'A'.repeat(21)}`, P)).toEqual({ ok: false, reason: 'too_long' });
  });

  it('TC-UNK-002 a product EAN barcode fails an alphanumeric-with-prefix pattern', () => {
    const noPrefix: ScanValuePattern = { pattern: 'BKL-[0-9]{6}', minLength: 10, maxLength: 10 };
    expect(validateScanValue('5901234123457', noPrefix)).toEqual({ ok: false, reason: 'too_long' });
    expect(validateScanValue('BKL-12345X', noPrefix)).toEqual({
      ok: false,
      reason: 'pattern_mismatch',
    });
    expect(validateScanValue('BKL-123456', noPrefix)).toEqual({ ok: true, value: 'BKL-123456' });
  });

  it('FR-003 the pattern is anchored: a valid substring inside a longer value does not match', () => {
    const p: ScanValuePattern = { pattern: '[0-9]{4}', minLength: 4, maxLength: 10 };
    expect(validateScanValue('1234', p)).toEqual({ ok: true, value: '1234' });
    expect(validateScanValue('12345', p)).toEqual({ ok: false, reason: 'pattern_mismatch' });
    // An alternation must not escape the anchors.
    const alt: ScanValuePattern = { pattern: 'AB|CD', minLength: 2, maxLength: 10 };
    expect(validateScanValue('ABX', alt)).toEqual({ ok: false, reason: 'pattern_mismatch' });
  });

  it('FR-003 case rules preserve / lower', () => {
    const base = { pattern: '[A-Za-z]+', minLength: 1, maxLength: 10 } as const;
    expect(validateScanValue('AbC', { ...base, caseRule: 'preserve' })).toEqual({
      ok: true,
      value: 'AbC',
    });
    expect(validateScanValue('AbC', { ...base, caseRule: 'lower' })).toEqual({
      ok: true,
      value: 'abc',
    });
    expect(validateScanValue(' AbC ', { ...base, trim: false })).toEqual({
      ok: false,
      reason: 'pattern_mismatch',
    });
  });

  it('FR-003 optional Luhn check digit', () => {
    const luhn: ScanValuePattern = {
      pattern: '[0-9]+',
      minLength: 2,
      maxLength: 20,
      checkDigit: 'luhn',
    };
    expect(validateScanValue('79927398713', luhn)).toEqual({ ok: true, value: '79927398713' });
    expect(validateScanValue('79927398710', luhn)).toEqual({
      ok: false,
      reason: 'check_digit_failed',
    });
    expect(checkCharacterFor('7992739871', 'luhn')).toBe('3');
    expect(verifyCheckDigit('4111111111111111', 'luhn')).toBe(true);
  });

  it('FR-003 optional Luhn mod 36 check character for alphanumeric codes', () => {
    const payload = 'BKL7Q2Z9';
    const full = payload + checkCharacterFor(payload, 'luhn_mod36');
    expect(verifyCheckDigit(full, 'luhn_mod36')).toBe(true);
    expect(verifyCheckDigit(full.toLowerCase(), 'luhn_mod36')).toBe(true);
    // Any single-character substitution is detected.
    for (let i = 0; i < full.length; i++) {
      const ch = full[i] === 'A' ? 'B' : 'A';
      expect(verifyCheckDigit(full.slice(0, i) + ch + full.slice(i + 1), 'luhn_mod36')).toBe(false);
    }
    const p: ScanValuePattern = {
      pattern: '[A-Z0-9]+',
      minLength: 5,
      maxLength: 12,
      checkDigit: 'luhn_mod36',
    };
    expect(validateScanValue(full, p)).toEqual({ ok: true, value: full });
    expect(verifyCheckDigit('AB-C', 'luhn_mod36')).toBe(false);
    expect(() => checkCharacterFor('AB-C', 'luhn_mod36')).toThrow(RangeError);
  });

  it('FR-003 pattern configuration problems are reported, and compiling a bad pattern throws', () => {
    expect(checkScanValuePattern({ pattern: '[A-Z', minLength: 1, maxLength: 10 })).toEqual([
      expect.objectContaining({ field: 'pattern' }),
    ]);
    expect(
      checkScanValuePattern({ pattern: '.+', minLength: 0, maxLength: 300, prefix: '' }).map(
        (i) => i.field,
      ),
    ).toEqual(['minLength', 'maxLength', 'prefix']);
    expect(
      checkScanValuePattern({ pattern: '.+', minLength: 5, maxLength: 4 }).map((i) => i.field),
    ).toEqual(['maxLength']);
    expect(() => compileScanValuePattern({ pattern: '(', minLength: 1, maxLength: 2 })).toThrow(
      RangeError,
    );
  });

  it('FR-003 a compiled validator is reusable (pattern changes need no code change)', () => {
    const v = compileScanValuePattern({ pattern: '[0-9]{3}', minLength: 3, maxLength: 3 });
    expect(v('123').ok).toBe(true);
    expect(v('12a').ok).toBe(false);
  });
});

describe('capture-side debounce (BR-ATT-016, FR-023)', () => {
  it('TC-DUP-003 AC-17 same value at 4:05:00.0 and 4:05:00.8 at the same station: second suppressed', () => {
    const t0 = Date.parse('2026-12-01T10:05:00.000Z');
    const a = debounceDecide(
      INITIAL_DEBOUNCE_STATE,
      { stationId: 'st-1', value: 'TEST-QR-1001', at: t0 },
      2000,
    );
    expect(a.suppressed).toBe(false);
    const b = debounceDecide(
      a.state,
      { stationId: 'st-1', value: 'TEST-QR-1001', at: t0 + 800 },
      2000,
    );
    expect(b.suppressed).toBe(true);
    expect(b.sinceLastAcceptedMs).toBe(800);
  });

  it('BR-ATT-016 boundary: 1999 ms suppressed, exactly 2000 ms passes', () => {
    const a = debounceDecide(INITIAL_DEBOUNCE_STATE, { stationId: 's', value: 'V', at: 0 }, 2000);
    expect(debounceDecide(a.state, { stationId: 's', value: 'V', at: 1999 }, 2000).suppressed).toBe(
      true,
    );
    expect(debounceDecide(a.state, { stationId: 's', value: 'V', at: 2000 }, 2000).suppressed).toBe(
      false,
    );
  });

  it('BR-ATT-016 a different value or a different station is never suppressed', () => {
    const a = debounceDecide(INITIAL_DEBOUNCE_STATE, { stationId: 's1', value: 'V', at: 0 }, 2000);
    expect(debounceDecide(a.state, { stationId: 's1', value: 'W', at: 100 }, 2000).suppressed).toBe(
      false,
    );
    expect(debounceDecide(a.state, { stationId: 's2', value: 'V', at: 100 }, 2000).suppressed).toBe(
      false,
    );
  });

  it('BR-ATT-016 the window runs from the last accepted read: a held worksheet passes once per window', () => {
    let state = INITIAL_DEBOUNCE_STATE;
    const accepted: number[] = [];
    for (let t = 0; t <= 5000; t += 500) {
      const d = debounceDecide(state, { stationId: 's', value: 'V', at: t }, 2000);
      state = d.state;
      if (!d.suppressed) accepted.push(t);
    }
    expect(accepted).toEqual([0, 2000, 4000]);
  });

  it('BR-ATT-016 a clock that goes backwards never suppresses; window 0 disables debounce', () => {
    const a = debounceDecide(
      INITIAL_DEBOUNCE_STATE,
      { stationId: 's', value: 'V', at: 10_000 },
      2000,
    );
    expect(debounceDecide(a.state, { stationId: 's', value: 'V', at: 9000 }, 2000).suppressed).toBe(
      false,
    );
    const z = debounceDecide(INITIAL_DEBOUNCE_STATE, { stationId: 's', value: 'V', at: 0 }, 0);
    expect(debounceDecide(z.state, { stationId: 's', value: 'V', at: 0 }, 0).suppressed).toBe(
      false,
    );
    expect(() =>
      debounceDecide(INITIAL_DEBOUNCE_STATE, { stationId: 's', value: 'V', at: 0 }, -1),
    ).toThrow(RangeError);
  });

  it('BR-ATT-016 state stays bounded: expired entries are pruned', () => {
    let state = INITIAL_DEBOUNCE_STATE;
    for (let i = 0; i < 100; i++) {
      state = debounceDecide(state, { stationId: 's', value: `V${i}`, at: i * 3000 }, 2000).state;
    }
    expect(state.lastAccepted.size).toBe(1);
  });
});

describe('assistance trigger (FR-011, TC-CHD-006)', () => {
  it('FR-011 two ask-your-teacher results for the same code within 60 s raise one alert', () => {
    const a = assistanceDecide(INITIAL_ASSISTANCE_STATE, {
      valueKey: 'h1',
      family: 'ask_teacher',
      at: 0,
    });
    expect(a.assistanceRequired).toBe(false);
    const b = assistanceDecide(a.state, { valueKey: 'h1', family: 'ask_teacher', at: 60_000 });
    expect(b).toMatchObject({ assistanceRequired: true, reason: 'same_code_twice' });
    // One incident, one alert: the counters restart.
    const c = assistanceDecide(b.state, { valueKey: 'h1', family: 'ask_teacher', at: 61_000 });
    expect(c.assistanceRequired).toBe(false);
  });

  it('FR-011 the same code twice more than 60 s apart is not an incident', () => {
    const a = assistanceDecide(INITIAL_ASSISTANCE_STATE, {
      valueKey: 'h1',
      family: 'ask_teacher',
      at: 0,
    });
    expect(
      assistanceDecide(a.state, { valueKey: 'h1', family: 'ask_teacher', at: 60_001 })
        .assistanceRequired,
    ).toBe(false);
  });

  it('FR-011 several failures in a row (default 3) raise an alert; a success resets the run', () => {
    let s = INITIAL_ASSISTANCE_STATE;
    s = assistanceDecide(s, { valueKey: 'a', family: 'ask_teacher', at: 0 }).state;
    s = assistanceDecide(s, { valueKey: 'b', family: 'not_saved', at: 1000 }).state;
    const third = assistanceDecide(s, { valueKey: 'c', family: 'ask_teacher', at: 2000 });
    expect(third).toMatchObject({ assistanceRequired: true, reason: 'consecutive_failures' });

    let r = INITIAL_ASSISTANCE_STATE;
    r = assistanceDecide(r, { valueKey: 'a', family: 'ask_teacher', at: 0 }).state;
    r = assistanceDecide(r, { valueKey: 'b', family: 'ask_teacher', at: 1000 }).state;
    r = assistanceDecide(r, { valueKey: 'x', family: 'youre_in', at: 1500 }).state;
    expect(
      assistanceDecide(r, { valueKey: 'c', family: 'ask_teacher', at: 2000 }).assistanceRequired,
    ).toBe(false);
  });
});
