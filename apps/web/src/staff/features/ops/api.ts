import {
  availabilityResponseSchema,
  fleetResponseSchema,
  latencyResponseSchema,
  opsStatusSchema,
  type AvailabilityResponse,
  type FleetResponse,
  type LatencyResponse,
  type OpsStatus,
} from '@bkl/contracts';
import { api } from '../../../shared/api/index.ts';

/**
 * Operations reads (WP-I4 API): status (ops.read), station fleet (stations.status, center scoped),
 * capture-to-record latency (NFR-108) and capture availability (NFR-020). Read-only.
 */
export const opsApi = {
  status(signal?: AbortSignal): Promise<OpsStatus> {
    return api.get('/ops/status', { schema: opsStatusSchema, ...(signal ? { signal } : {}) });
  },
  fleet(
    q: { centerId: string | null; includeRevoked: boolean },
    signal?: AbortSignal,
  ): Promise<FleetResponse> {
    return api.get('/ops/fleet', {
      schema: fleetResponseSchema,
      query: {
        center_id: q.centerId ?? undefined,
        include_revoked: q.includeRevoked ? 'true' : undefined,
      },
      ...(signal ? { signal } : {}),
    });
  },
  latency(
    q: { date: string; centerId: string | null },
    signal?: AbortSignal,
  ): Promise<LatencyResponse> {
    return api.get('/ops/latency', {
      schema: latencyResponseSchema,
      query: { date: q.date || undefined, center_id: q.centerId ?? undefined },
      ...(signal ? { signal } : {}),
    });
  },
  availability(
    q: { from: string; to: string; centerId: string | null },
    signal?: AbortSignal,
  ): Promise<AvailabilityResponse> {
    return api.get('/ops/availability', {
      schema: availabilityResponseSchema,
      query: { from: q.from, to: q.to, center_id: q.centerId ?? undefined },
      ...(signal ? { signal } : {}),
    });
  },
};

/** Today's Asia/Dhaka business date ('YYYY-MM-DD'). */
export function dhakaToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/** A business date shifted by whole days. */
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
