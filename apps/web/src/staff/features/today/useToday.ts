import { useCallback, useEffect, useRef, useState } from 'react';
import type { ActivityItem, TodayResponse } from '@bkl/contracts';
import { AbortedError, isApiError, type ApiError } from '../../../shared/api/index.ts';
import { useLiveEvents, useLiveResync } from '../../../app/providers/LiveProvider.tsx';
import { todayApi } from './api.ts';
import { newActivity } from './model.ts';

/**
 * Today data (FR-036..FR-040, IMP-012): one GET /centers/{id}/today snapshot, refetched
 *  - shortly after any live event of the center (events only say *that* something changed,
 *    INTEGRATION_CONTRACTS §6; bursts are coalesced so a busy arrival peak costs one request
 *    per ~300 ms);
 *  - after a stream reconnect and every 5 s while the stream is down (polling fallback, through
 *    LiveProvider's resync, which also confirms freshness only when the refetch succeeded).
 * New activity rows are reported to `onNewActivity` for polite announcements (UX-015: never a
 * pop-up). The last good snapshot stays on screen when a refetch fails (greyed by freshness).
 */
export interface TodayState {
  data: TodayResponse | null;
  status: 'loading' | 'ready' | 'error';
  error: ApiError | null;
  /** Refetch now; resolves when done (rejects on failure). */
  refresh: (signal?: AbortSignal) => Promise<void>;
}

const COALESCE_MS = 300;

export function useToday(
  centerId: string,
  onNewActivity?: (items: ActivityItem[]) => void,
): TodayState {
  const [data, setData] = useState<TodayResponse | null>(null);
  const [status, setStatus] = useState<TodayState['status']>('loading');
  const [error, setError] = useState<ApiError | null>(null);
  const lastActivity = useRef<ActivityItem[] | null>(null);
  const inFlight = useRef<AbortController | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onNewRef = useRef(onNewActivity);
  onNewRef.current = onNewActivity;
  const centerRef = useRef(centerId);
  centerRef.current = centerId;

  const refresh = useCallback(async (outer?: AbortSignal) => {
    inFlight.current?.abort();
    const controller = new AbortController();
    inFlight.current = controller;
    const onOuterAbort = () => controller.abort();
    outer?.addEventListener('abort', onOuterAbort, { once: true });
    const forCenter = centerRef.current;
    try {
      const next = await todayApi.today(forCenter, controller.signal);
      if (controller.signal.aborted || forCenter !== centerRef.current) return;
      const fresh = newActivity(lastActivity.current, next.recent_activity.items);
      lastActivity.current = next.recent_activity.items;
      setData(next);
      setStatus('ready');
      setError(null);
      if (fresh.length > 0) onNewRef.current?.(fresh);
    } catch (e: unknown) {
      if (e instanceof AbortedError || controller.signal.aborted) return;
      if (isApiError(e)) {
        setError(e);
        setStatus((s) => (s === 'ready' ? s : 'error'));
      }
      throw e;
    } finally {
      outer?.removeEventListener('abort', onOuterAbort);
      if (inFlight.current === controller) inFlight.current = null;
    }
  }, []);

  // First load and center change: never show another center's snapshot.
  useEffect(() => {
    lastActivity.current = null;
    setData(null);
    setStatus('loading');
    setError(null);
    refresh().catch(() => undefined);
    return () => {
      inFlight.current?.abort();
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
    };
  }, [centerId, refresh]);

  useLiveEvents((event) => {
    if (event.data.center_id && event.data.center_id !== centerRef.current) return;
    if (timer.current) return;
    timer.current = setTimeout(() => {
      timer.current = null;
      refresh().catch(() => undefined);
    }, COALESCE_MS);
  });

  useLiveResync((signal) => refresh(signal));

  return { data, status, error, refresh };
}

/** Re-render every `ms` so elapsed 'so far' times and countdowns stay current. */
export function useNow(ms: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}
