import { z } from 'zod';
import {
  deviceReplacementResponseSchema,
  deviceSchema,
  devicePairingCodeResponseSchema,
  stationStatusLogItemSchema,
  testCardSchema,
  type Device,
  type DeviceEnrolmentBody,
  type DevicePairingCodeResponse,
  type DeviceReplacementBody,
  type DeviceReplacementResponse,
  type DeviceRevocationBody,
  type DeviceStatus,
  type DeviceUpdateBody,
  type StationStatusLogItem,
  type TestCard,
} from '@bkl/contracts';
import { api } from '../../../shared/api/index.ts';

/**
 * Station administration calls (WP-C8; FR-078..FR-083, INTEGRATION_CONTRACTS §13). Mutations send
 * the version the user saw (FR-053, If-Match semantics through the body `version`). The pairing
 * code in an enrolment / re-pairing / replacement response is shown once and never stored.
 */

const dev = (id: string) => `/devices/${encodeURIComponent(id)}`;

const deviceListSchema = z.object({
  items: z.array(deviceSchema),
  next_cursor: z.string().nullable(),
});
const statusLogSchema = z.object({
  items: z.array(stationStatusLogItemSchema),
  next_cursor: z.string().nullable(),
});

export type StationLogEvent = StationStatusLogItem['event'];

export const devicesApi = {
  list(
    opts: { centerId: string; status?: DeviceStatus; cursor?: string | null },
    signal?: AbortSignal,
  ): Promise<{ items: Device[]; next_cursor: string | null }> {
    return api.get('/devices', {
      query: {
        center_id: opts.centerId,
        status: opts.status,
        cursor: opts.cursor ?? undefined,
        limit: 200,
      },
      schema: deviceListSchema,
      signal,
    });
  },
  get(id: string, signal?: AbortSignal): Promise<Device> {
    return api.get(dev(id), { schema: deviceSchema, signal });
  },
  enrol(body: DeviceEnrolmentBody): Promise<DevicePairingCodeResponse> {
    return api.post('/devices/enrolment', body, { schema: devicePairingCodeResponseSchema });
  },
  update(id: string, body: DeviceUpdateBody & { version: number }): Promise<Device> {
    return api.patch(dev(id), body, { schema: deviceSchema });
  },
  pairingCode(id: string, version: number): Promise<DevicePairingCodeResponse> {
    return api.post(
      `${dev(id)}/pairing-code`,
      { version },
      {
        schema: devicePairingCodeResponseSchema,
      },
    );
  },
  revoke(id: string, body: DeviceRevocationBody & { version: number }): Promise<Device> {
    return api.post(`${dev(id)}/revocation`, body, { schema: deviceSchema });
  },
  replace(
    id: string,
    body: DeviceReplacementBody & { version: number },
  ): Promise<DeviceReplacementResponse> {
    return api.post(`${dev(id)}/replacement`, body, { schema: deviceReplacementResponseSchema });
  },
  statusLog(
    id: string,
    opts: { event?: StationLogEvent; cursor?: string | null },
    signal?: AbortSignal,
  ): Promise<{ items: StationStatusLogItem[]; next_cursor: string | null }> {
    return api.get(`${dev(id)}/status-log`, {
      query: { event: opts.event, cursor: opts.cursor ?? undefined, limit: 50 },
      schema: statusLogSchema,
      signal,
    });
  },
  testCard(centerId: string, signal?: AbortSignal): Promise<TestCard> {
    return api.get(`/centers/${encodeURIComponent(centerId)}/test-card`, {
      schema: testCardSchema,
      signal,
    });
  },
  issueTestCard(centerId: string): Promise<TestCard> {
    return api.post(
      `/centers/${encodeURIComponent(centerId)}/test-card`,
      {},
      {
        schema: testCardSchema,
      },
    );
  },
};

/** Diagnostics a technician can paste into a support ticket (W21): station facts only. */
export function diagnosticsText(d: Device): string {
  const facts = {
    device_id: d.device_id,
    center_id: d.center_id,
    label: d.label,
    status: d.status,
    mode: d.mode,
    connection: d.connection,
    scanner_status: d.scanner_status,
    scanner_mode: d.scanner_mode,
    scanner_readiness: d.scanner_readiness,
    last_seen_at: d.last_seen_at,
    last_scan_at: d.last_scan_at,
    test_card_verified_at: d.test_card_verified_at,
    queue_depth: d.queue_depth,
    oldest_queued_at: d.oldest_queued_at,
    persistence_granted: d.persistence_granted,
    storage_usage_bytes: d.storage_usage_bytes,
    storage_quota_bytes: d.storage_quota_bytes,
    app_version: d.app_version,
    last_clock_offset_s: d.last_clock_offset_s,
    registered_at: d.registered_at,
    version: d.version,
  };
  return JSON.stringify(facts, null, 2);
}

/** Copy text; resolves false when the browser refuses (the caller says so, WCAG 3.3.1). */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    return false;
  }
  return false;
}
