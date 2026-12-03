import type { ScanEnvelope, ScanResult } from '@bkl/contracts';
import {
  classifyStatus,
  type ApiOutcome,
  type FailureClass,
  type StationApi,
} from '../api/stationApi.ts';
import { isQuotaError } from '../storage/persistence.ts';
import { WriteAbortedError, type OutboxRecord, type StationStore } from '../storage/types.ts';

/**
 * Durable save of one captured scan (FR-005, FR-006, BR-ATT-018, NFR-013, TC-CHD-004, TC-CHD-005,
 * TC-RES-009, TC-RES-010).
 *
 * The scan is written to the station's durable queue AND submitted to the server at the same time:
 *  - server acknowledges within 3 s            -> show the server's result (saved online);
 *  - otherwise, once the strict local write has committed (and 3 s passed, or the server failed or
 *    could not be reached)                     -> show the provisional local result ("saved on
 *    station"), the sync engine sends it later with the same event ID;
 *  - the server refuses the envelope for good   -> 'Not saved' (nothing was recorded);
 *  - nothing durable after 5 s                 -> 'Not saved'; the pending write and request are
 *    aborted so the station never records a scan it told the child was not saved.
 * Success is therefore only ever shown after a server commit or a committed strict-durability
 * IndexedDB transaction.
 */

export type SaveDecision =
  | { readonly kind: 'server'; readonly result: ScanResult }
  | { readonly kind: 'local' }
  | { readonly kind: 'rejected'; readonly slug: string; readonly failure: FailureClass }
  | { readonly kind: 'not_saved'; readonly reason: 'timeout' | 'storage' | 'storage_full' };

export interface SaveTimings {
  readonly serverWaitMs: number;
  readonly notSavedDeadlineMs: number;
}

export interface SaveRequest {
  readonly record: OutboxRecord;
  readonly envelope: ScanEnvelope;
  /** False when the station already knows it is offline: confirm from the queue at once (NFR-002). */
  readonly submitOnline: boolean;
  /** Time already spent since capture (the 3 s / 5 s budgets run from capture). */
  readonly elapsedMs: number;
}

export interface SaveHooks {
  /** 401: the device credential was refused. */
  onAuthFailure(): void;
  /** The request did not reach the server (offline hold). */
  onNetworkFailure(): void;
  /** The server answered (any status): the station is online. */
  onServerReached(): void;
  /** The local write failed with a quota error (storage full, TC-RES-012). */
  onStorageFailure(full: boolean): void;
  /** 426 station-outdated (NFR-094): kept on the station, sent after the update. */
  onOutdated?(): void;
}

export interface SaveHandle {
  /** What the child may be shown. */
  readonly decision: Promise<SaveDecision>;
  /** Both the local write and the request finished and the record was reconciled. */
  readonly settled: Promise<void>;
}

type LocalState = 'pending' | 'ok' | 'failed';
type ServerState = 'none' | 'pending' | 'ok' | 'retryable' | 'definitive' | 'auth';

export function saveScan(
  req: SaveRequest,
  deps: {
    store: StationStore;
    api: StationApi;
    timings: SaveTimings;
    hooks: SaveHooks;
    now?: () => number;
  },
): SaveHandle {
  const { store, api, timings, hooks } = deps;
  const now = deps.now ?? (() => Date.now());
  const writeAbort = new AbortController();
  const requestAbort = new AbortController();

  let local: LocalState = 'pending';
  let localFull = false;
  let server: ServerState = req.submitOnline ? 'pending' : 'none';
  let serverResult: ScanResult | null = null;
  let serverSlug = '';
  let serverFailure: FailureClass = 'retry';
  let decided: SaveDecision | null = null;
  let resolveDecision!: (d: SaveDecision) => void;
  const decision = new Promise<SaveDecision>((resolve) => {
    resolveDecision = resolve;
  });
  let afterServerWait = req.elapsedMs >= timings.serverWaitMs;

  const timers: ReturnType<typeof setTimeout>[] = [];
  const finish = (d: SaveDecision) => {
    if (decided) return;
    decided = d;
    for (const t of timers) clearTimeout(t);
    resolveDecision(d);
  };
  const decide = () => {
    if (decided) return;
    if (server === 'ok' && serverResult) return finish({ kind: 'server', result: serverResult });
    if (server === 'definitive') {
      return finish({ kind: 'rejected', slug: serverSlug, failure: serverFailure });
    }
    const serverGaveUp = server === 'none' || server === 'retryable' || server === 'auth';
    if (local === 'ok' && (afterServerWait || serverGaveUp)) return finish({ kind: 'local' });
    if (local === 'failed' && serverGaveUp) {
      return finish({ kind: 'not_saved', reason: localFull ? 'storage_full' : 'storage' });
    }
  };

  timers.push(
    setTimeout(
      () => {
        afterServerWait = true;
        decide();
      },
      Math.max(0, timings.serverWaitMs - req.elapsedMs),
    ),
  );
  timers.push(
    setTimeout(
      () => {
        if (decided) return;
        finish({ kind: 'not_saved', reason: 'timeout' });
        writeAbort.abort();
        requestAbort.abort();
      },
      Math.max(0, timings.notSavedDeadlineMs - req.elapsedMs),
    ),
  );

  const localWrite = store.addEvent(req.record, writeAbort.signal).then(
    () => {
      local = 'ok';
      decide();
    },
    (err: unknown) => {
      local = 'failed';
      localFull = isQuotaError(err);
      if (!(err instanceof WriteAbortedError)) hooks.onStorageFailure(localFull);
      decide();
    },
  );

  // The online request never outlives the 5 s budget, even after the child already saw the local
  // result: a hung connection must not keep the event out of the sync queue (FR-099).
  const requestTimer = req.submitOnline
    ? setTimeout(
        () => requestAbort.abort(new DOMException('Scan request timed out', 'TimeoutError')),
        Math.max(0, timings.notSavedDeadlineMs - req.elapsedMs),
      )
    : null;
  const request: Promise<ApiOutcome<ScanResult> | null> = req.submitOnline
    ? api.submitScan(req.envelope, requestAbort.signal)
    : Promise.resolve(null);
  const serverDone = request.then((outcome) => {
    if (requestTimer !== null) clearTimeout(requestTimer);
    if (!outcome) return;
    switch (outcome.kind) {
      case 'ok':
        hooks.onServerReached();
        server = 'ok';
        serverResult = outcome.value;
        break;
      case 'problem': {
        hooks.onServerReached();
        const cls = classifyStatus(outcome.error.status, outcome.error.slug);
        serverSlug = outcome.error.slug;
        serverFailure = cls;
        if (cls === 'auth') {
          server = 'auth';
          hooks.onAuthFailure();
        } else if (cls === 'outdated') {
          // NFR-094: never refused for good; the durable local copy is sent after the update.
          server = 'retryable';
          hooks.onOutdated?.();
        } else if (cls === 'reject' || cls === 'conflict') {
          server = 'definitive';
        } else {
          server = 'retryable';
        }
        break;
      }
      case 'network':
        server = 'retryable';
        serverSlug = 'network';
        hooks.onNetworkFailure();
        break;
      case 'invalid':
        server = 'retryable';
        serverSlug = 'invalid-response';
        break;
      case 'aborted':
        server = 'retryable';
        serverSlug = 'aborted';
        break;
    }
    decide();
  });

  const settled = Promise.all([localWrite, serverDone]).then(async () => {
    if (local !== 'ok') return;
    const shownNotSaved = decided?.kind === 'not_saved' || decided?.kind === 'rejected';
    let update: OutboxRecord | null = null;
    if (server === 'ok' && serverResult) {
      update = {
        ...req.record,
        state: 'sent',
        server_outcome: serverResult.outcome,
        readiness_check: serverResult.readiness_check === true,
        sent_at: new Date(now()).toISOString(),
        attempts: req.record.attempts + 1,
        last_error: null,
      };
    } else if (server === 'definitive' || shownNotSaved) {
      // Refused by the server, or the child was told 'Not saved' (staff record the visit by hand):
      // never send it later.
      update = {
        ...req.record,
        state: 'rejected',
        attempts: req.record.attempts + (server === 'none' ? 0 : 1),
        last_error: server === 'definitive' ? serverSlug : 'shown_not_saved',
      };
    } else if (server !== 'none') {
      update = {
        ...req.record,
        attempts: req.record.attempts + 1,
        offline: true,
        last_error: serverSlug || null,
      };
    }
    if (update) {
      try {
        await store.updateEvents([update]);
      } catch (err) {
        // The record stays pending; a resend is deduplicated by the server (BR-ATT-017).
        hooks.onStorageFailure(isQuotaError(err));
      }
    }
  });

  return { decision, settled };
}
