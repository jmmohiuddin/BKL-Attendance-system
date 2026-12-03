import { useEffect, useRef, useState } from 'react';
import { LIVE_EVENT_TYPES, type FreshnessState, type LiveEventType } from '@bkl/contracts';
import { apiRequest, buildUrl } from './client.ts';
import { computeFreshness, POLL_INTERVAL_MS, reconnectDelayMs } from './freshness.ts';

/**
 * Live updates for staff screens (FR-038, API-010, IMP-012, INTEGRATION_CONTRACTS §6).
 *
 *  - SSE `GET /api/v1/centers/{id}/stream`; `id:` of each event is the live_feed id.
 *  - Resume: the browser's own EventSource retry sends `Last-Event-ID`; when this controller
 *    reconnects itself (after closing a failed stream) it passes the last id as the
 *    `last_event_id` query parameter because EventSource cannot set headers.
 *  - Reconnect with exponential backoff (1 s … 30 s, jitter); while disconnected, poll every 5 s.
 *  - Freshness Live / Delayed / Stale / Offline is recomputed every second (freshness.ts).
 *  - Live events never open dialogs (UX-015); screens refetch detail through REST.
 */

export interface LiveEventData {
  center_id?: string;
  at?: string;
  [key: string]: unknown;
}

export interface LiveEvent {
  type: Exclude<LiveEventType, 'heartbeat'>;
  /** live_feed id (SSE `id:`), null if the server sent none. */
  id: string | null;
  data: LiveEventData;
}

export type LiveTransport = 'idle' | 'connecting' | 'sse' | 'polling';

export interface LiveStreamSnapshot {
  freshness: FreshnessState;
  transport: LiveTransport;
  /** When data was last confirmed current (ms epoch), null before the first success. */
  lastUpdatedAt: number | null;
  lastEventId: string | null;
}

/** Minimal EventSource surface (lets tests inject a fake). */
export interface EventSourceLike {
  readonly readyState: number;
  onopen: ((this: EventSourceLike, ev: Event) => unknown) | null;
  onerror: ((this: EventSourceLike, ev: Event) => unknown) | null;
  addEventListener(type: string, listener: (ev: MessageEvent<string>) => void): void;
  close(): void;
}

export interface LiveStreamOptions {
  /** Called for every non-heartbeat event. */
  onEvent?: (event: LiveEvent) => void;
  /**
   * Called after a reconnect (not the first connect): screens refetch their REST data because
   * events may have been missed beyond the replay window.
   */
  onResync?: () => void;
  /**
   * Polling fallback: called every 5 s while the stream is down. Should refetch the screen's
   * data; resolving confirms freshness. Default: a reachability GET of the present list followed
   * by `onResync`.
   */
  poll?: (signal: AbortSignal) => Promise<void>;
  eventSourceFactory?: (url: string) => EventSourceLike;
  now?: () => number;
  random?: () => number;
  isOnline?: () => boolean;
}

const TICK_MS = 1_000;

function defaultEventSourceFactory(url: string): EventSourceLike {
  return new EventSource(url, { withCredentials: true }) as unknown as EventSourceLike;
}

/** Framework-independent controller; `useLiveStream` wraps it for React. */
export class LiveStreamController {
  private readonly centerId: string;
  private readonly opts: LiveStreamOptions;
  private readonly now: () => number;
  private readonly isOnline: () => boolean;
  private es: EventSourceLike | null = null;
  private streamOpen = false;
  private everOpened = false;
  private attempt = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private tickTimer: ReturnType<typeof setInterval> | null = null;
  private pollAbort: AbortController | null = null;
  private pollInFlight = false;
  private startedAt = 0;
  private stopped = true;
  private snapshot: LiveStreamSnapshot = {
    freshness: 'live',
    transport: 'idle',
    lastUpdatedAt: null,
    lastEventId: null,
  };
  private readonly listeners = new Set<(s: LiveStreamSnapshot) => void>();
  private readonly onOnline = () => {
    if (this.stopped || this.streamOpen) return;
    this.attempt = 0;
    this.clearReconnect();
    this.connect();
  };
  private readonly onOffline = () => this.recompute();

  constructor(centerId: string, opts: LiveStreamOptions = {}) {
    this.centerId = centerId;
    this.opts = opts;
    this.now = opts.now ?? (() => Date.now());
    this.isOnline =
      opts.isOnline ?? (() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  }

  getSnapshot(): LiveStreamSnapshot {
    return this.snapshot;
  }

  subscribe(listener: (s: LiveStreamSnapshot) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  start(): void {
    if (!this.stopped) return;
    this.stopped = false;
    this.startedAt = this.now();
    this.tickTimer = setInterval(() => this.recompute(), TICK_MS);
    if (typeof window !== 'undefined') {
      window.addEventListener('online', this.onOnline);
      window.addEventListener('offline', this.onOffline);
    }
    this.connect();
  }

  stop(): void {
    this.stopped = true;
    this.closeStream();
    this.clearReconnect();
    this.stopPolling();
    if (this.tickTimer) clearInterval(this.tickTimer);
    this.tickTimer = null;
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', this.onOnline);
      window.removeEventListener('offline', this.onOffline);
    }
    this.update({ transport: 'idle' });
  }

  /** Stream URL including the resume id for self-managed reconnects. */
  streamUrl(): string {
    const path = `/centers/${encodeURIComponent(this.centerId)}/stream`;
    const id = this.snapshot.lastEventId;
    return buildUrl(path, id ? { last_event_id: id } : undefined);
  }

  private connect(): void {
    if (this.stopped) return;
    this.closeStream();
    if (this.snapshot.transport !== 'polling') this.update({ transport: 'connecting' });
    let es: EventSourceLike;
    try {
      es = (this.opts.eventSourceFactory ?? defaultEventSourceFactory)(this.streamUrl());
    } catch {
      this.handleError();
      return;
    }
    this.es = es;
    es.onopen = () => {
      if (this.es !== es) return;
      const isReconnect = this.everOpened;
      this.streamOpen = true;
      this.everOpened = true;
      this.attempt = 0;
      this.stopPolling();
      this.confirm({ transport: 'sse' });
      if (isReconnect) this.opts.onResync?.();
    };
    es.onerror = () => {
      if (this.es !== es) return;
      this.handleError();
    };
    for (const type of LIVE_EVENT_TYPES) {
      es.addEventListener(type, (ev) => this.handleMessage(type, ev));
    }
    // Events sent without an `event:` field arrive as 'message'.
    es.addEventListener('message', (ev) => this.handleMessage('message', ev));
  }

  private handleMessage(type: LiveEventType | 'message', ev: MessageEvent<string>): void {
    if (this.stopped) return;
    const id = ev.lastEventId ? ev.lastEventId : null;
    this.confirm(id ? { lastEventId: id } : {});
    if (type === 'heartbeat' || type === 'message') return;
    let data: LiveEventData;
    try {
      const parsed: unknown = JSON.parse(ev.data);
      if (typeof parsed !== 'object' || parsed === null) return;
      data = parsed as LiveEventData;
    } catch {
      return;
    }
    this.opts.onEvent?.({ type, id, data });
  }

  private handleError(): void {
    this.closeStream();
    if (this.stopped) return;
    this.startPolling();
    this.scheduleReconnect();
    this.recompute();
  }

  private scheduleReconnect(): void {
    this.clearReconnect();
    const delay = reconnectDelayMs(this.attempt, this.opts.random);
    this.attempt += 1;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, delay);
  }

  private clearReconnect(): void {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
  }

  private closeStream(): void {
    if (this.es) {
      this.es.onopen = null;
      this.es.onerror = null;
      this.es.close();
    }
    this.es = null;
    this.streamOpen = false;
  }

  private startPolling(): void {
    if (this.pollTimer) return;
    this.update({ transport: 'polling' });
    void this.pollOnce();
    this.pollTimer = setInterval(() => void this.pollOnce(), POLL_INTERVAL_MS);
  }

  private stopPolling(): void {
    if (this.pollTimer) clearInterval(this.pollTimer);
    this.pollTimer = null;
    this.pollAbort?.abort();
    this.pollAbort = null;
    this.pollInFlight = false;
  }

  private async pollOnce(): Promise<void> {
    if (this.pollInFlight || this.stopped) return;
    this.pollInFlight = true;
    const controller = new AbortController();
    this.pollAbort = controller;
    try {
      if (this.opts.poll) {
        await this.opts.poll(controller.signal);
      } else {
        await apiRequest(`/centers/${encodeURIComponent(this.centerId)}/present`, {
          signal: controller.signal,
          retries: 0,
        });
        this.opts.onResync?.();
      }
      if (!controller.signal.aborted && !this.streamOpen) this.confirm({});
    } catch {
      // A failed poll simply leaves the data unconfirmed; freshness degrades with age.
    } finally {
      if (this.pollAbort === controller) {
        this.pollAbort = null;
        this.pollInFlight = false;
      }
    }
  }

  private confirm(patch: Partial<LiveStreamSnapshot>): void {
    this.update({ ...patch, lastUpdatedAt: this.now() }, true);
  }

  private recompute(): void {
    this.update({}, true);
  }

  private update(patch: Partial<LiveStreamSnapshot>, recomputeFreshness = false): void {
    const next: LiveStreamSnapshot = { ...this.snapshot, ...patch };
    if (recomputeFreshness || patch.transport !== undefined) {
      next.freshness = computeFreshness({
        now: this.now(),
        lastConfirmedAt: next.lastUpdatedAt,
        startedAt: this.startedAt,
        streamOpen: this.streamOpen,
        browserOnline: this.isOnline(),
      });
    }
    const prev = this.snapshot;
    if (
      prev.freshness === next.freshness &&
      prev.transport === next.transport &&
      prev.lastUpdatedAt === next.lastUpdatedAt &&
      prev.lastEventId === next.lastEventId
    ) {
      return;
    }
    this.snapshot = next;
    for (const l of this.listeners) l(next);
  }
}

/**
 * React hook: subscribe to a center's live stream. Pass `centerId = null` to stay idle (e.g. no
 * center selected). Callbacks may change between renders without reconnecting.
 */
export function useLiveStream(
  centerId: string | null,
  options: LiveStreamOptions = {},
): LiveStreamSnapshot {
  const optsRef = useRef(options);
  optsRef.current = options;
  const [snapshot, setSnapshot] = useState<LiveStreamSnapshot>({
    freshness: 'live',
    transport: 'idle',
    lastUpdatedAt: null,
    lastEventId: null,
  });

  const { eventSourceFactory, now, random, isOnline } = options;
  useEffect(() => {
    if (!centerId) {
      setSnapshot({ freshness: 'live', transport: 'idle', lastUpdatedAt: null, lastEventId: null });
      return undefined;
    }
    const controller = new LiveStreamController(centerId, {
      onEvent: (e) => optsRef.current.onEvent?.(e),
      onResync: () => optsRef.current.onResync?.(),
      ...(optsRef.current.poll
        ? { poll: (signal: AbortSignal) => optsRef.current.poll!(signal) }
        : {}),
      ...(eventSourceFactory ? { eventSourceFactory } : {}),
      ...(now ? { now } : {}),
      ...(random ? { random } : {}),
      ...(isOnline ? { isOnline } : {}),
    });
    const unsubscribe = controller.subscribe(setSnapshot);
    controller.start();
    setSnapshot(controller.getSnapshot());
    return () => {
      unsubscribe();
      controller.stop();
    };
  }, [centerId, eventSourceFactory, now, random, isOnline]);

  return snapshot;
}
