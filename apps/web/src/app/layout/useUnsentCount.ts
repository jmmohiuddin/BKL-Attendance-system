import { useCallback, useEffect, useRef, useState } from 'react';
import { centerStationsResponseSchema } from '@bkl/contracts';
import { api } from '../../shared/api/index.ts';
import { useLiveEvents, useLiveResync } from '../providers/LiveProvider.tsx';

/**
 * Scans saved on the center's stations and not yet sent (FR-100), for the staff shell's unsent
 * banner. The figure comes from the server (sum of the queue depths the stations last reported,
 * GET /centers/{id}/stations); it is re-read when a station reports and after the live stream
 * reconnects. When the staff device itself is offline the last reading is kept, with the time the
 * server gave it, so the banner can say "last known". Kept in memory only: nothing about
 * attendance is written to browser storage (shared/storage rule).
 */
export interface UnsentReading {
  count: number;
  /** Server time of the reading (ISO instant). */
  at: string;
}

/**
 * Station reports arrive often; one re-read per window is enough for a banner. A report inside the
 * window schedules one trailing re-read at its end, so the last change (the queue emptying) is
 * never missed.
 */
export const REFRESH_MIN_MS = 10_000;

export function useUnsentCount(centerId: string | null, enabled: boolean): UnsentReading | null {
  const [reading, setReading] = useState<{ centerId: string; value: UnsentReading } | null>(null);
  const lastFetch = useRef(0);
  const controllerRef = useRef<AbortController | null>(null);
  const trailing = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(() => {
    if (!enabled || centerId === null) return;
    lastFetch.current = Date.now();
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    api
      .get(`/centers/${encodeURIComponent(centerId)}/stations`, {
        schema: centerStationsResponseSchema,
        signal: controller.signal,
      })
      .then((res) =>
        setReading({ centerId, value: { count: res.unsent_count, at: res.server_time } }),
      )
      .catch(() => {
        // Offline, refused or aborted: keep the last known reading and its time (FR-100).
      });
  }, [centerId, enabled]);

  useEffect(() => {
    load();
    return () => {
      controllerRef.current?.abort();
      if (trailing.current !== null) clearTimeout(trailing.current);
      trailing.current = null;
    };
  }, [load]);

  const refresh = () => {
    const wait = lastFetch.current + REFRESH_MIN_MS - Date.now();
    if (wait <= 0) {
      load();
      return;
    }
    if (trailing.current !== null) return;
    trailing.current = setTimeout(() => {
      trailing.current = null;
      load();
    }, wait);
  };
  useLiveEvents((event) => {
    if (event.type === 'station.status') refresh();
  });
  useLiveResync(refresh);

  if (!enabled || reading === null || reading.centerId !== centerId) return null;
  return reading.value;
}
