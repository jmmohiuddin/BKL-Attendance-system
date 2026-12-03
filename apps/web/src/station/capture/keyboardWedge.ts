import {
  frameKey,
  frameReset,
  frameTick,
  INITIAL_FRAME_STATE,
  type CaptureEvent,
  type FrameAssemblerConfig,
  type FrameAssemblerState,
} from '@bkl/domain';

/**
 * Page-level keyboard-wedge capture (FR-002, DOC-016 §11, IMP-020, TC-INT-001).
 *
 * A HID scanner "types" the code followed by Enter. The station listens to `keydown` on the window
 * (capture phase) so no input element needs focus, buffers characters with the pure frame assembler
 * from @bkl/domain, and emits:
 *  - a frame on the terminator (Enter), and
 *  - a partial when characters time out (inter-key gap longer than the configured timeout: a cable
 *    pulled mid-scan or slow human typing, DOC-016 §11 step 5) or overflow the maximum frame length.
 *
 * Keys typed into a staff form (an editable element) are never captured here; staff forms guard
 * themselves against scanner bursts (FR-002 "never pass scanner input to staff forms"). Keys with
 * Ctrl/Alt/Meta held are shortcuts, not scanner characters, and IME composition is ignored.
 */

export interface FrameSink {
  onFrame(raw: string, timing: { startedAt: number; endedAt: number; maxGapMs: number }): void;
  onPartial(reason: 'timeout' | 'overflow' | 'reset', length: number): void;
}

export interface KeyboardWedgeOptions {
  /** Monotonic clock in ms (default performance.now). */
  readonly now?: () => number;
  /** Return false to leave an event alone (for example while staff mode is open). */
  readonly accept?: (event: KeyboardEvent) => boolean;
}

export function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || typeof (target as Element).closest !== 'function') return false;
  const el = target as HTMLElement;
  if (el.isContentEditable) return true;
  return el.closest('input, textarea, select, [contenteditable="true"]') !== null;
}

export class KeyboardWedgeCapture {
  private state: FrameAssemblerState = INITIAL_FRAME_STATE;
  private timer: ReturnType<typeof setInterval> | null = null;
  private readonly now: () => number;
  private readonly accept: (event: KeyboardEvent) => boolean;
  private attached = false;
  private readonly target: Window;
  private readonly config: () => FrameAssemblerConfig;
  private readonly sink: FrameSink;

  constructor(
    target: Window,
    config: () => FrameAssemblerConfig,
    sink: FrameSink,
    options: KeyboardWedgeOptions = {},
  ) {
    this.target = target;
    this.config = config;
    this.sink = sink;
    this.now = options.now ?? (() => performance.now());
    this.accept = options.accept ?? (() => true);
  }

  start(): void {
    if (this.attached) return;
    this.target.addEventListener('keydown', this.onKeyDown, true);
    this.attached = true;
  }

  stop(): void {
    if (!this.attached) return;
    this.target.removeEventListener('keydown', this.onKeyDown, true);
    this.attached = false;
    this.stopTimer();
    this.state = INITIAL_FRAME_STATE;
  }

  /** Discard pending characters (focus lost, staff mode opened): logged as a partial. */
  reset(): void {
    this.emit(frameReset(this.state).events);
    this.state = INITIAL_FRAME_STATE;
    this.stopTimer();
  }

  /** Feed one key directly (used by tests and by the guarded staff inputs). */
  feed(key: string, at: number = this.now()): void {
    const step = frameKey(this.state, key, at, this.config());
    this.state = step.state;
    this.emit(step.events);
    if (this.state.length > 0 || this.state.discarding) this.ensureTimer();
    else this.stopTimer();
  }

  /** Expire a stale buffer (normally driven by the internal timer). */
  tick(at: number = this.now()): void {
    const step = frameTick(this.state, at, this.config());
    this.state = step.state;
    this.emit(step.events);
    if (this.state.length === 0 && !this.state.discarding) this.stopTimer();
  }

  private readonly onKeyDown = (event: KeyboardEvent) => {
    if (event.isComposing || event.ctrlKey || event.altKey || event.metaKey) return;
    if (isEditableTarget(event.target)) return;
    if (!this.accept(event)) return;
    const cfg = this.config();
    const isTerminator = cfg.terminators.includes(event.key);
    const isChar = [...event.key].length === 1;
    if (!isTerminator && !isChar) return;
    // The scan screen has no controls: keep scanner keys from activating or scrolling anything.
    event.preventDefault();
    event.stopPropagation();
    this.feed(event.key, this.now());
  };

  private emit(events: readonly CaptureEvent[]): void {
    for (const e of events) {
      if (e.type === 'frame') {
        this.sink.onFrame(e.raw, {
          startedAt: e.startedAt,
          endedAt: e.endedAt,
          maxGapMs: e.maxGapMs,
        });
      } else {
        this.sink.onPartial(e.reason, e.length);
      }
    }
  }

  private ensureTimer(): void {
    if (this.timer !== null) return;
    const period = Math.max(10, Math.floor(this.config().interKeyTimeoutMs / 2));
    this.timer = setInterval(() => this.tick(), period);
  }

  private stopTimer(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}
