import type { FrameSink } from './keyboardWedge.ts';

/**
 * Optional Web Serial scanner mode (HW-017, FR-080, IMP-020, TC-HW-022).
 *
 * In virtual-COM mode the scanner is a serial port, so the station can see it connect and
 * disconnect - the only mode in which the station may say "Scanner connected". Web Serial exists
 * only in Chromium browsers (Chrome / Edge) and needs a one-time port grant per PC, which a person
 * gives from staff mode (`requestPort` must run inside a user gesture). After that the station
 * reopens the granted port by itself at start and on reconnect.
 *
 * Frames end at CR or LF (the scanner's configured suffix); a frame that does not end within the
 * timeout is discarded as a partial, like keyboard mode.
 */

// Minimal Web Serial typings (the API is not in TypeScript's DOM lib).
export interface SerialPortLike extends EventTarget {
  readonly readable: ReadableStream<Uint8Array> | null;
  open(options: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
  getInfo?(): { usbVendorId?: number; usbProductId?: number };
}
export interface SerialLike extends EventTarget {
  getPorts(): Promise<SerialPortLike[]>;
  requestPort(options?: { filters?: unknown[] }): Promise<SerialPortLike>;
}

export function webSerial(): SerialLike | null {
  const nav = globalThis.navigator as (Navigator & { serial?: SerialLike }) | undefined;
  return nav?.serial ?? null;
}

export function isWebSerialSupported(): boolean {
  return webSerial() !== null;
}

export interface SerialStatusSink {
  onConnected(info: { vendorId: number | null; productId: number | null }): void;
  onDisconnected(reason: 'unplugged' | 'no_port' | 'open_failed' | 'read_failed'): void;
}

export const SERIAL_FRAME_TIMEOUT_MS = 1000;
export const SERIAL_MAX_FRAME = 64;

/** Splits a byte stream into frames at CR/LF (pure, unit-testable). */
export class SerialFramer {
  private buffer = '';
  private lastAt: number | null = null;
  private readonly sink: FrameSink;
  private readonly timeoutMs: number;
  private readonly maxFrame: number;

  constructor(sink: FrameSink, timeoutMs = SERIAL_FRAME_TIMEOUT_MS, maxFrame = SERIAL_MAX_FRAME) {
    this.sink = sink;
    this.timeoutMs = timeoutMs;
    this.maxFrame = maxFrame;
  }

  push(text: string, at: number): void {
    this.expire(at);
    for (const ch of text) {
      if (ch === '\r' || ch === '\n') {
        if (this.buffer.length > 0) {
          const raw = this.buffer;
          const started = this.lastAt ?? at;
          this.buffer = '';
          this.sink.onFrame(raw, { startedAt: started, endedAt: at, maxGapMs: 0 });
        }
        this.lastAt = null;
        continue;
      }
      if (this.buffer.length >= this.maxFrame) {
        this.sink.onPartial('overflow', this.buffer.length + 1);
        this.buffer = '';
        continue;
      }
      if (this.buffer.length === 0) this.lastAt = at;
      this.buffer += ch;
    }
  }

  expire(at: number): void {
    if (this.buffer.length > 0 && this.lastAt !== null && at - this.lastAt > this.timeoutMs) {
      this.sink.onPartial('timeout', this.buffer.length);
      this.buffer = '';
      this.lastAt = null;
    }
  }

  reset(): void {
    if (this.buffer.length > 0) this.sink.onPartial('reset', this.buffer.length);
    this.buffer = '';
    this.lastAt = null;
  }
}

export class WebSerialCapture {
  private port: SerialPortLike | null = null;
  private reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
  private stopped = true;
  private readonly framer: SerialFramer;
  private expireTimer: ReturnType<typeof setInterval> | null = null;
  private readonly serial: SerialLike;
  private readonly baudRate: () => number;
  private readonly status: SerialStatusSink;
  private readonly now: () => number;

  constructor(
    serial: SerialLike,
    baudRate: () => number,
    sink: FrameSink,
    status: SerialStatusSink,
    now: () => number = () => performance.now(),
  ) {
    this.serial = serial;
    this.baudRate = baudRate;
    this.status = status;
    this.now = now;
    this.framer = new SerialFramer(sink);
  }

  /** Open a previously granted port (no user gesture needed). */
  async start(): Promise<void> {
    this.stopped = false;
    this.serial.addEventListener('connect', this.onConnect);
    this.serial.addEventListener('disconnect', this.onDisconnect);
    // start() runs again on a `connect` event without a port target: keep a single expiry timer.
    this.expireTimer ??= setInterval(() => this.framer.expire(this.now()), 250);
    const ports = await this.serial.getPorts();
    const port = ports[0];
    if (!port) {
      this.status.onDisconnected('no_port');
      return;
    }
    await this.openPort(port);
  }

  /** Staff mode: ask the person to choose the scanner's port (must run in a user gesture). */
  async choosePort(): Promise<boolean> {
    const port = await this.serial.requestPort();
    await this.closePort();
    await this.openPort(port);
    return this.port !== null;
  }

  async stop(): Promise<void> {
    this.stopped = true;
    this.serial.removeEventListener('connect', this.onConnect);
    this.serial.removeEventListener('disconnect', this.onDisconnect);
    if (this.expireTimer !== null) clearInterval(this.expireTimer);
    this.expireTimer = null;
    await this.closePort();
  }

  get connected(): boolean {
    return this.port !== null;
  }

  private readonly onConnect = (event: Event) => {
    if (this.stopped || this.port) return;
    const port = (event.target ?? null) as SerialPortLike | null;
    if (port && typeof port.open === 'function') void this.openPort(port);
    else void this.start();
  };

  private readonly onDisconnect = (event: Event) => {
    const target = event.target as SerialPortLike | null;
    if (
      this.port &&
      (target === this.port || target === null || (target as unknown) === this.serial)
    ) {
      this.framer.reset();
      this.port = null;
      this.reader = null;
      this.status.onDisconnected('unplugged');
    }
  };

  private async openPort(port: SerialPortLike): Promise<void> {
    try {
      await port.open({ baudRate: this.baudRate() });
    } catch (err) {
      // InvalidStateError: already open (for example after a page reload in some browsers).
      if (!(err instanceof DOMException && err.name === 'InvalidStateError')) {
        this.status.onDisconnected('open_failed');
        return;
      }
    }
    this.port = port;
    const info = port.getInfo?.() ?? {};
    this.status.onConnected({
      vendorId: info.usbVendorId ?? null,
      productId: info.usbProductId ?? null,
    });
    void this.readLoop(port);
  }

  private async readLoop(port: SerialPortLike): Promise<void> {
    const decoder = new TextDecoder('utf-8');
    while (!this.stopped && this.port === port && port.readable) {
      const reader = port.readable.getReader();
      this.reader = reader;
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          if (value) this.framer.push(decoder.decode(value, { stream: true }), this.now());
        }
      } catch {
        if (!this.stopped && this.port === port) {
          this.framer.reset();
          this.port = null;
          this.status.onDisconnected('read_failed');
        }
        return;
      } finally {
        reader.releaseLock();
        this.reader = null;
      }
    }
  }

  private async closePort(): Promise<void> {
    const port = this.port;
    this.port = null;
    try {
      await this.reader?.cancel();
    } catch {
      // ignore: the stream is already closed
    }
    try {
      await port?.close();
    } catch {
      // ignore: the port is already closed or unplugged
    }
  }
}
