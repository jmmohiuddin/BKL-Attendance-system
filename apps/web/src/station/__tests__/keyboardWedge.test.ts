import { afterEach, describe, expect, it } from 'vitest';
import { KeyboardWedgeCapture } from '../capture/keyboardWedge.ts';
import { DEFAULT_STATION_CONFIG, frameConfigOf } from '../core/config.ts';

function setup() {
  const frames: string[] = [];
  const partials: { reason: string; length: number }[] = [];
  let clock = 0;
  const cap = new KeyboardWedgeCapture(
    window,
    () => frameConfigOf(DEFAULT_STATION_CONFIG),
    {
      onFrame: (raw) => frames.push(raw),
      onPartial: (reason, length) => partials.push({ reason, length }),
    },
    { now: () => clock },
  );
  const type = (text: string, gapMs: number, target: EventTarget = document.body) => {
    for (const ch of [...text, 'Enter']) {
      clock += gapMs;
      target.dispatchEvent(
        new KeyboardEvent('keydown', { key: ch, bubbles: true, cancelable: true }),
      );
    }
  };
  return { cap, frames, partials, type, advance: (ms: number) => (clock += ms), now: () => clock };
}

let active: KeyboardWedgeCapture | null = null;
afterEach(() => {
  active?.stop();
  active = null;
});

describe('Keyboard-wedge capture (FR-002, HW-002, DOC-016 §11)', () => {
  it('TC-INT-001: a fast burst ending with Enter is one frame, captured at page level', () => {
    const s = setup();
    active = s.cap;
    s.cap.start();
    s.type('BKL-0042', 8);
    expect(s.frames).toEqual(['BKL-0042']);
  });

  it('TC-HW-014: a frame interrupted longer than the inter-key timeout is discarded as partial', () => {
    const s = setup();
    active = s.cap;
    s.cap.start();
    s.cap.feed('A', s.advance(5));
    s.cap.feed('B', s.advance(5));
    s.cap.tick(s.advance(500));
    expect(s.frames).toEqual([]);
    expect(s.partials).toEqual([{ reason: 'timeout', length: 2 }]);
  });

  it('human typing (slow keys) never becomes a scan', () => {
    const s = setup();
    active = s.cap;
    s.cap.start();
    s.type('hello', 250);
    expect(s.frames).toEqual([]);
  });

  it('TC-UNK-002: an over-long burst is discarded, never truncated into a different code', () => {
    const s = setup();
    active = s.cap;
    s.cap.start();
    s.type('X'.repeat(80), 5);
    expect(s.frames).toEqual([]);
    expect(s.partials.some((p) => p.reason === 'overflow')).toBe(true);
  });

  it('FR-009: keys typed into an input are ignored (staff fields are not scans)', () => {
    const s = setup();
    active = s.cap;
    s.cap.start();
    const input = document.createElement('input');
    document.body.appendChild(input);
    s.type('BKL-0042', 8, input);
    expect(s.frames).toEqual([]);
    input.remove();
  });

  it('modifier chords pass through (staff shortcut) and are not captured', () => {
    const s = setup();
    active = s.cap;
    s.cap.start();
    const ev = new KeyboardEvent('keydown', {
      key: 'S',
      ctrlKey: true,
      altKey: true,
      shiftKey: true,
      bubbles: true,
      cancelable: true,
    });
    document.body.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(false);
  });
});
