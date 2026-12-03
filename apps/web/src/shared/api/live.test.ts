import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeEventSource } from '../../test/helpers.tsx';
import {
  computeFreshness,
  freshnessAgeSeconds,
  reconnectDelayMs,
  SSE_HEARTBEAT_S,
  type FreshnessInput,
} from './freshness.ts';
import { LiveStreamController, type LiveEvent } from './live.ts';

const T0 = Date.UTC(2026, 11, 1, 4, 0, 0);
const base: FreshnessInput = {
  now: T0,
  lastConfirmedAt: T0,
  startedAt: T0,
  streamOpen: false,
  browserOnline: true,
};
const at = (seconds: number, extra: Partial<FreshnessInput> = {}) =>
  computeFreshness({ ...base, now: T0 + seconds * 1000, ...extra });

describe('FR-038 / NFR-021 freshness state machine', () => {
  it('Live <= 10 s, Delayed 10-30 s, Stale 30 s-2 min, Offline > 2 min', () => {
    expect(at(0)).toBe('live');
    expect(at(10)).toBe('live');
    expect(at(10.5)).toBe('delayed');
    expect(at(30)).toBe('delayed');
    expect(at(31)).toBe('stale');
    expect(at(120)).toBe('stale');
    expect(at(121)).toBe('offline');
  });

  it('is Offline immediately when the browser has no network', () => {
    expect(at(0, { browserOnline: false })).toBe('offline');
  });

  it('counts from start when nothing was ever received', () => {
    expect(at(45, { lastConfirmedAt: null })).toBe('stale');
  });

  it('allows the heartbeat interval while the stream is open', () => {
    expect(at(SSE_HEARTBEAT_S + 10, { streamOpen: true })).toBe('live');
    expect(at(SSE_HEARTBEAT_S + 11, { streamOpen: true })).toBe('delayed');
    expect(freshnessAgeSeconds({ ...base, now: T0 + 5000, streamOpen: true })).toBe(0);
  });

  it('reconnect backoff grows exponentially and is capped at 30 s', () => {
    const mid = () => 0.5;
    expect([0, 1, 2, 3, 4, 5, 6].map((n) => reconnectDelayMs(n, mid))).toEqual([
      1000, 2000, 4000, 8000, 16000, 30000, 30000,
    ]);
  });
});

describe('LiveStreamController (SSE with Last-Event-ID resume and polling fallback)', () => {
  let now = T0;
  let online = true;

  beforeEach(() => {
    vi.useFakeTimers();
    now = T0;
    online = true;
    FakeEventSource.reset();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  function make(opts: { poll?: (s: AbortSignal) => Promise<void>; onResync?: () => void } = {}) {
    const events: LiveEvent[] = [];
    const controller = new LiveStreamController('c-1', {
      onEvent: (e) => events.push(e),
      eventSourceFactory: (url) => new FakeEventSource(url),
      now: () => now,
      random: () => 0.5,
      isOnline: () => online,
      ...opts,
    });
    return { controller, events };
  }

  function advance(ms: number) {
    now += ms;
    vi.advanceTimersByTime(ms);
  }

  it('connects to the center stream, delivers events and ignores heartbeats', () => {
    const { controller, events } = make();
    controller.start();
    const es = FakeEventSource.latest();
    expect(es.url).toBe('/api/v1/centers/c-1/stream');
    expect(controller.getSnapshot().transport).toBe('connecting');
    es.open();
    expect(controller.getSnapshot()).toMatchObject({
      transport: 'sse',
      freshness: 'live',
      lastUpdatedAt: T0,
    });
    es.emit(
      'session.opened',
      { center_id: 'c-1', at: '2026-12-01T04:00:00Z', session_id: 's1' },
      '101',
    );
    es.emit('heartbeat', { center_id: 'c-1', at: '2026-12-01T04:00:00Z' }, '102');
    expect(events).toEqual([
      {
        type: 'session.opened',
        id: '101',
        data: { center_id: 'c-1', at: '2026-12-01T04:00:00Z', session_id: 's1' },
      },
    ]);
    expect(controller.getSnapshot().lastEventId).toBe('102');
    controller.stop();
    expect(es.closed).toBe(true);
  });

  it('degrades Live -> Delayed -> Stale -> Offline without messages', () => {
    const { controller } = make();
    controller.start();
    FakeEventSource.latest().open();
    advance(SSE_HEARTBEAT_S * 1000 + 11_000);
    expect(controller.getSnapshot().freshness).toBe('delayed');
    advance(25_000);
    expect(controller.getSnapshot().freshness).toBe('stale');
    advance(100_000);
    expect(controller.getSnapshot().freshness).toBe('offline');
    // A heartbeat restores Live.
    FakeEventSource.latest().emit('heartbeat', {}, '7');
    expect(controller.getSnapshot().freshness).toBe('live');
    controller.stop();
  });

  it('on error: polls every 5 s, reconnects with backoff and resumes from the last event id', async () => {
    const poll = vi.fn(async () => undefined);
    const onResync = vi.fn();
    const { controller } = make({ poll, onResync });
    controller.start();
    const first = FakeEventSource.latest();
    first.open();
    first.emit('scan', { center_id: 'c-1', at: 'x' }, '555');
    first.fail();
    expect(first.closed).toBe(true);
    expect(controller.getSnapshot().transport).toBe('polling');
    await vi.advanceTimersByTimeAsync(0);
    expect(poll).toHaveBeenCalledTimes(1);

    // First reconnect after ~1 s.
    now += 1000;
    await vi.advanceTimersByTimeAsync(1000);
    const second = FakeEventSource.latest();
    expect(second).not.toBe(first);
    expect(second.url).toBe('/api/v1/centers/c-1/stream?last_event_id=555');
    second.fail();

    // Polling keeps running while disconnected.
    now += 5000;
    await vi.advanceTimersByTimeAsync(5000);
    expect(poll.mock.calls.length).toBeGreaterThanOrEqual(2);
    expect(controller.getSnapshot().freshness).toBe('live');

    // Second reconnect after ~2 s succeeds: polling stops and screens resync.
    now += 2000;
    await vi.advanceTimersByTimeAsync(2000);
    const third = FakeEventSource.latest();
    third.open();
    expect(controller.getSnapshot().transport).toBe('sse');
    expect(onResync).toHaveBeenCalledTimes(1);
    const pollsBefore = poll.mock.calls.length;
    now += 15_000;
    await vi.advanceTimersByTimeAsync(15_000);
    expect(poll.mock.calls.length).toBe(pollsBefore);
    controller.stop();
  });

  it('failed polls leave freshness to age; browser offline shows Offline', async () => {
    const poll = vi.fn(async () => {
      throw new Error('down');
    });
    const { controller } = make({ poll });
    controller.start();
    FakeEventSource.latest().fail();
    now += 35_000;
    await vi.advanceTimersByTimeAsync(35_000);
    expect(controller.getSnapshot().freshness).toBe('stale');
    online = false;
    window.dispatchEvent(new Event('offline'));
    expect(controller.getSnapshot().freshness).toBe('offline');
    controller.stop();
  });
});
