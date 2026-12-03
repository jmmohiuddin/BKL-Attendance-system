import type { z } from 'zod';
import {
  heartbeatResponseSchema,
  rosterResponseSchema,
  scanBatchResultSchema,
  scanResultSchema,
  STATION_ENROLMENT_REDEEM_PATH,
  STATION_OUTDATED_STATUS,
  STATION_VERSION_HEADER,
  stationEnrolmentRedeemResponseSchema,
  type HeartbeatBody,
  type HeartbeatResponse,
  type RosterResponse,
  type ScanBatchResult,
  type ScanEnvelope,
  type ScanResult,
  type StationEnrolmentRedeemBody,
  type StationEnrolmentRedeemResponse,
} from '@bkl/contracts';
import { problemFromResponse, slugFromType, type ProblemError } from '../../shared/api/errors.ts';
import { STATION_APP_VERSION } from '../core/diagnostics.ts';

/**
 * Station HTTP client (INTEGRATION_CONTRACTS §5, API-003, API-004, API-006, IMP-007).
 *
 *  - Device bearer credential in `Authorization`; cookies are never sent (`credentials: 'omit'`),
 *    so the station can never ride on a staff session (FR-012, TC-CHD-010).
 *  - Every scan request carries an Idempotency-Key (the event_id; for a batch, the batch id).
 *  - No retries here: the caller (capture pipeline or sync engine) owns retry and backoff, because
 *    the 3 s / 5 s confirmation rules (FR-006) depend on it.
 *  - Never logs request bodies (scanned values) or the credential.
 *  - Every request carries the build version in `X-BKL-Station-Version` (NFR-094): the API refuses
 *    scans from a station older than the minimum supported version with 426 `station-outdated`.
 */

export const STATION_API_BASE = '/api/v1';

export type ApiOutcome<T> =
  | { readonly kind: 'ok'; readonly value: T }
  | { readonly kind: 'problem'; readonly error: ProblemError }
  /** Request did not reach the server or no response arrived (offline, DNS, reset, timeout). */
  | { readonly kind: 'network'; readonly timedOut: boolean }
  /** The server answered 2xx with a body that does not match the contract. */
  | { readonly kind: 'invalid' }
  | { readonly kind: 'aborted' };

export interface StationApiOptions {
  readonly baseUrl?: string;
  readonly fetchImpl?: typeof fetch;
  /** Returns the device credential (null before enrolment). */
  readonly credential: () => string | null;
  /** Build version sent in X-BKL-Station-Version (default: this build). */
  readonly appVersion?: string;
}

/** How a failed scan submission must be treated (sync engine and capture pipeline). */
export type FailureClass =
  /** Retry later with backoff (network, 5xx, 409 request-in-progress, 408). */
  | 'retry'
  /** 429: retry after the server's Retry-After. */
  | 'rate_limited'
  /** 401: the device credential is missing, revoked or unknown -> re-enrolment needed. */
  | 'auth'
  /** Permanent refusal of this envelope (400 validation, 403 station mismatch, 404, 422). */
  | 'reject'
  /** 422 idempotency-key-mismatch: the event ID was already used with other content (FR-024). */
  | 'conflict'
  /**
   * 426 station-outdated (NFR-094): this build is older than the minimum supported version. The
   * scan is kept queued (never refused for good) and sent again after the station has updated.
   */
  | 'outdated';

export function classifyStatus(status: number, slug: string): FailureClass {
  if (status === STATION_OUTDATED_STATUS || slug === 'station-outdated') return 'outdated';
  if (status === 401) return 'auth';
  if (status === 429) return 'rate_limited';
  if (status === 408 || status === 409 || status >= 500) return 'retry';
  if (slug === 'idempotency-key-mismatch') return 'conflict';
  if (status === 413) return 'retry';
  return 'reject';
}

export class StationApi {
  private readonly base: string;
  private readonly fetchImpl: typeof fetch;
  private readonly credential: () => string | null;
  private readonly appVersion: string;

  constructor(options: StationApiOptions) {
    this.appVersion = options.appVersion ?? STATION_APP_VERSION;
    this.base = options.baseUrl ?? STATION_API_BASE;
    this.fetchImpl = options.fetchImpl ?? ((...args) => globalThis.fetch(...args));
    this.credential = options.credential;
  }

  submitScan(envelope: ScanEnvelope, signal?: AbortSignal): Promise<ApiOutcome<ScanResult>> {
    return this.request(
      'POST',
      '/scans',
      scanResultSchema,
      { body: envelope, idempotencyKey: envelope.event_id },
      signal,
    );
  }

  submitBatch(
    batch: readonly ScanEnvelope[],
    batchKey: string,
    signal?: AbortSignal,
  ): Promise<ApiOutcome<ScanBatchResult>> {
    return this.request(
      'POST',
      '/scans',
      scanBatchResultSchema,
      { body: { batch }, idempotencyKey: batchKey },
      signal,
    );
  }

  heartbeat(
    deviceId: string,
    body: HeartbeatBody,
    signal?: AbortSignal,
  ): Promise<ApiOutcome<HeartbeatResponse>> {
    return this.request(
      'POST',
      `/devices/${encodeURIComponent(deviceId)}/heartbeat`,
      heartbeatResponseSchema,
      { body },
      signal,
    );
  }

  roster(
    deviceId: string,
    sinceVersion: number | null,
    signal?: AbortSignal,
  ): Promise<ApiOutcome<RosterResponse>> {
    const q = sinceVersion === null ? '' : `?since_version=${sinceVersion}`;
    return this.request(
      'GET',
      `/devices/${encodeURIComponent(deviceId)}/roster${q}`,
      rosterResponseSchema,
      {},
      signal,
    );
  }

  redeemEnrolment(
    body: StationEnrolmentRedeemBody,
    signal?: AbortSignal,
  ): Promise<ApiOutcome<StationEnrolmentRedeemResponse>> {
    return this.request(
      'POST',
      STATION_ENROLMENT_REDEEM_PATH,
      stationEnrolmentRedeemResponseSchema,
      { body, anonymous: true },
      signal,
    );
  }

  private async request<S extends z.ZodType>(
    method: 'GET' | 'POST',
    path: string,
    schema: S,
    opts: { body?: unknown; idempotencyKey?: string; anonymous?: boolean },
    signal?: AbortSignal,
  ): Promise<ApiOutcome<z.infer<S>>> {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      [STATION_VERSION_HEADER]: this.appVersion,
    };
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
    if (opts.idempotencyKey) headers['Idempotency-Key'] = opts.idempotencyKey;
    if (!opts.anonymous) {
      const credential = this.credential();
      if (credential) headers.Authorization = `Bearer ${credential}`;
    }
    let res: Response;
    try {
      res = await this.fetchImpl(`${this.base}${path}`, {
        method,
        headers,
        body: opts.body === undefined ? null : JSON.stringify(opts.body),
        credentials: 'omit',
        cache: 'no-store',
        redirect: 'error',
        signal: signal ?? null,
      });
    } catch (err) {
      if (signal?.aborted) {
        const reason: unknown = signal.reason;
        const timedOut = reason instanceof DOMException && reason.name === 'TimeoutError';
        return timedOut ? { kind: 'network', timedOut: true } : { kind: 'aborted' };
      }
      void err;
      return { kind: 'network', timedOut: false };
    }
    if (!res.ok) {
      // A proxy or captive portal can answer 502/504 without a problem body: still a problem.
      return { kind: 'problem', error: await problemFromResponse(res) };
    }
    let json: unknown;
    try {
      json = await res.json();
    } catch {
      if (signal?.aborted) return { kind: 'aborted' };
      return { kind: 'invalid' };
    }
    const parsed = schema.safeParse(json);
    if (!parsed.success) return { kind: 'invalid' };
    return { kind: 'ok', value: parsed.data };
  }
}

/** Slug of a batch item error (`error.type` is the problem type URI). */
export function batchErrorSlug(type: string): string {
  return slugFromType(type) ?? 'server-error';
}
