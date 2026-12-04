import { SCAN_BATCH_MAX, type ScanEnvelope, type ScanResult } from '@bkl/contracts';
import {
  batchErrorSlug,
  classifyStatus,
  type FailureClass,
  type StationApi,
} from '../api/stationApi.ts';
import type { OutboxRecord, StationStore } from '../storage/types.ts';
import { backoffDelayMs, retryAfterDelayMs } from './backoff.ts';
import { QUEUE } from './config.ts';

/**
 * Outbox synchronisation (FR-099, BR-ATT-032, DATA-023, TC-INT-007, TC-RES-016, TC-RES-017).
 *
 *  - Oldest first (occurred_at, sequence), at most 100 envelopes per request, each keeping its
 *    original event ID and capture time; the batch has its own Idempotency-Key.
 *  - Per-item results: a scan result marks the record sent (kept 7 days for resend, NFR-036);
 *    409 / 5xx items stay pending; 400 / 403 / 404 / 422 items are refused for good; a 422
 *    idempotency-key-mismatch is an event-ID conflict (FR-024) and raises a station event.
 *  - Whole-request failures: 401 stops sync until re-enrolment; 429 waits for Retry-After;
 *    network, 5xx, 409 and unexpected answers back off exponentially with jitter; a 400/422 for the
 *    whole batch is retried one envelope at a time so one bad envelope cannot block the queue.
 *  - 426 station-outdated (NFR-094): the server no longer accepts this build. Sync stops, every
 *    record stays pending with its event ID, and the station updates first (onOutdated); after the
 *    update the new build sends the same records (no loss, BR-ATT-017).
 *  - Power loss during sync is safe: records are only marked sent after the server answered, and a
 *    resend is deduplicated by event ID on the server (BR-ATT-017).
 */

export interface SyncHooks {
  /** Event IDs currently submitted by the live capture path (never sent twice in parallel). */
  inFlight(): ReadonlySet<string>;
  onAuthFailure(): void;
  onNetworkFailure(): void;
  onServerReached(): void;
  /** Records reconciled with the server (to refresh presence, verification and stats). */
  onReconciled(records: readonly OutboxRecord[], results: ReadonlyMap<string, ScanResult>): void;
  onConflict(eventId: string): void;
  onStorageFailure(err: unknown): void;
  /** 426 station-outdated: this build may not submit; update before sending again (NFR-094). */
  onOutdated?(): void;
}

export type SyncRunResult =
  | { readonly kind: 'idle' }
  | { readonly kind: 'drained'; readonly sent: number }
  | { readonly kind: 'backoff'; readonly delayMs: number; readonly sent: number }
  | { readonly kind: 'auth' }
  /** The server refused this build (NFR-094); nothing was sent, records stay pending. */
  | { readonly kind: 'outdated'; readonly sent: number };

export function toEnvelope(r: OutboxRecord): ScanEnvelope {
  const envelope: ScanEnvelope = {
    event_id: r.event_id,
    station_id: r.station_id,
    occurred_at: r.occurred_at,
    sequence: r.sequence,
    value: r.value,
    offline: true,
  };
  if (r.provisional_outcome) envelope.provisional_outcome = r.provisional_outcome;
  if (r.assisted === true) envelope.assisted = true;
  if (r.clock_offset_s !== undefined) envelope.clock_offset_s = r.clock_offset_s;
  return envelope;
}

export class SyncEngine {
  private failures = 0;
  private running: Promise<SyncRunResult> | null = null;

  private readonly store: StationStore;
  private readonly api: StationApi;
  private readonly hooks: SyncHooks;
  private readonly newBatchKey: () => string;
  private readonly now: () => number;
  private readonly random: () => number;

  constructor(
    store: StationStore,
    api: StationApi,
    hooks: SyncHooks,
    newBatchKey: () => string,
    now: () => number = () => Date.now(),
    random: () => number = Math.random,
  ) {
    this.store = store;
    this.api = api;
    this.hooks = hooks;
    this.newBatchKey = newBatchKey;
    this.now = now;
    this.random = random;
  }

  get consecutiveFailures(): number {
    return this.failures;
  }

  /** Run one sync pass (single-flight). */
  run(): Promise<SyncRunResult> {
    this.running ??= this.pass().finally(() => {
      this.running = null;
    });
    return this.running;
  }

  private backoff(sent: number): SyncRunResult {
    this.failures += 1;
    return {
      kind: 'backoff',
      delayMs: backoffDelayMs(this.failures, QUEUE.backoffBaseMs, QUEUE.backoffMaxMs, this.random),
      sent,
    };
  }

  private async pass(): Promise<SyncRunResult> {
    let sent = 0;
    for (;;) {
      const inFlight = this.hooks.inFlight();
      const batch = (await this.store.listPending(SCAN_BATCH_MAX + inFlight.size))
        .filter((r) => !inFlight.has(r.event_id))
        .slice(0, SCAN_BATCH_MAX);
      if (batch.length === 0) {
        if (sent === 0 && this.failures === 0) return { kind: 'idle' };
        this.failures = 0;
        return { kind: 'drained', sent };
      }
      const outcome = await this.api.submitBatch(batch.map(toEnvelope), this.newBatchKey());
      if (outcome.kind === 'network') {
        this.hooks.onNetworkFailure();
        await this.markAttempt(batch, 'network');
        return this.backoff(sent);
      }
      if (outcome.kind === 'invalid' || outcome.kind === 'aborted') {
        await this.markAttempt(batch, 'invalid-response');
        return this.backoff(sent);
      }
      this.hooks.onServerReached();
      if (outcome.kind === 'problem') {
        const { status, slug, retryAfterS } = outcome.error;
        const cls = classifyStatus(status, slug);
        if (cls === 'auth') {
          this.hooks.onAuthFailure();
          return { kind: 'auth' };
        }
        if (cls === 'outdated') {
          await this.markAttempt(batch, slug);
          this.hooks.onOutdated?.();
          return { kind: 'outdated', sent };
        }
        if (cls === 'rate_limited') {
          this.failures += 1;
          await this.markAttempt(batch, slug);
          return {
            kind: 'backoff',
            delayMs: retryAfterDelayMs(retryAfterS, QUEUE.backoffBaseMs, QUEUE.backoffMaxMs),
            sent,
          };
        }
        if (cls === 'retry') {
          await this.markAttempt(batch, slug);
          return this.backoff(sent);
        }
        // The whole request was refused (validation): isolate the bad envelope(s) one by one.
        const single = await this.sendOneByOne(batch);
        sent += single.sent;
        if (single.stop) return single.stop;
        continue;
      }
      const results = new Map<string, ScanResult>();
      const updates: OutboxRecord[] = [];
      let retryable = false;
      const byId = new Map(batch.map((r) => [r.event_id, r]));
      for (const item of outcome.value.results) {
        const record = byId.get(item.event_id);
        if (!record) continue;
        // Each event is reconciled once, even if the server listed it twice.
        byId.delete(item.event_id);
        if ('outcome' in item) {
          results.set(record.event_id, item);
          updates.push(this.sentRecord(record, item));
          sent += 1;
          continue;
        }
        const slug = batchErrorSlug(item.error.type);
        const cls = classifyStatus(item.error.status, slug);
        if (cls === 'reject' || cls === 'conflict') {
          updates.push(this.rejectedRecord(record, slug));
          if (cls === 'conflict') this.hooks.onConflict(record.event_id);
        } else {
          if (cls === 'outdated') this.hooks.onOutdated?.();
          retryable = true;
          updates.push({ ...record, attempts: record.attempts + 1, last_error: slug });
        }
      }
      // An envelope the server answered nothing for stays pending and is retried after a backoff;
      // without this the pass would ask for the same records again at once, without end.
      for (const record of byId.values()) {
        retryable = true;
        updates.push({ ...record, attempts: record.attempts + 1, last_error: 'no-result' });
      }
      await this.save(updates);
      this.hooks.onReconciled(updates, results);
      if (retryable) return this.backoff(sent);
      this.failures = 0;
    }
  }

  /** Isolation path after a whole-batch validation refusal. */
  private async sendOneByOne(
    batch: readonly OutboxRecord[],
  ): Promise<{ sent: number; stop: SyncRunResult | null }> {
    let sent = 0;
    for (const record of batch) {
      const outcome = await this.api.submitScan(toEnvelope(record));
      if (outcome.kind === 'ok') {
        const updated = this.sentRecord(record, outcome.value);
        await this.save([updated]);
        this.hooks.onReconciled([updated], new Map([[record.event_id, outcome.value]]));
        sent += 1;
        continue;
      }
      if (outcome.kind === 'problem') {
        const cls: FailureClass = classifyStatus(outcome.error.status, outcome.error.slug);
        if (cls === 'reject' || cls === 'conflict') {
          const updated = this.rejectedRecord(record, outcome.error.slug);
          await this.save([updated]);
          this.hooks.onReconciled([updated], new Map());
          if (cls === 'conflict') this.hooks.onConflict(record.event_id);
          continue;
        }
        if (cls === 'auth') {
          this.hooks.onAuthFailure();
          return { sent, stop: { kind: 'auth' } };
        }
        if (cls === 'outdated') {
          this.hooks.onOutdated?.();
          return { sent, stop: { kind: 'outdated', sent } };
        }
      } else if (outcome.kind === 'network') {
        this.hooks.onNetworkFailure();
      }
      return { sent, stop: this.backoff(sent) };
    }
    return { sent, stop: null };
  }

  private sentRecord(record: OutboxRecord, result: ScanResult): OutboxRecord {
    return {
      ...record,
      state: 'sent',
      server_outcome: result.outcome,
      readiness_check: result.readiness_check === true,
      sent_at: new Date(this.now()).toISOString(),
      attempts: record.attempts + 1,
      offline: true,
      last_error: null,
    };
  }

  private rejectedRecord(record: OutboxRecord, slug: string): OutboxRecord {
    return { ...record, state: 'rejected', attempts: record.attempts + 1, last_error: slug };
  }

  private async markAttempt(batch: readonly OutboxRecord[], error: string): Promise<void> {
    await this.save(
      batch.map((r) => ({ ...r, attempts: r.attempts + 1, offline: true, last_error: error })),
    );
  }

  private async save(records: readonly OutboxRecord[]): Promise<void> {
    try {
      await this.store.updateEvents(records);
    } catch (err) {
      this.hooks.onStorageFailure(err);
    }
  }
}
