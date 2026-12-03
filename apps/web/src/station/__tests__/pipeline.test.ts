import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StationApi } from '../api/stationApi.ts';
import { TIMINGS } from '../core/config.ts';
import { saveScan, type SaveDecision } from '../core/pipeline.ts';
import { toEnvelope } from '../core/sync.ts';
import { MemoryStationStore } from '../testing/memoryStore.ts';
import { json, outboxRecord, problem, scanResult } from '../testing/fixtures.ts';
import type { OutboxRecord } from '../storage/types.ts';

const timings = {
  serverWaitMs: TIMINGS.serverWaitMs,
  notSavedDeadlineMs: TIMINGS.notSavedDeadlineMs,
};

function hooks() {
  return {
    onAuthFailure: vi.fn(),
    onNetworkFailure: vi.fn(),
    onServerReached: vi.fn(),
    onStorageFailure: vi.fn(),
  };
}

/** fetch that never answers until aborted (a hung connection). */
const hangingFetch: typeof fetch = (_url, init) =>
  new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () =>
      reject(new DOMException('aborted', 'AbortError')),
    );
  });

function run(
  store: MemoryStationStore,
  fetchImpl: typeof fetch,
  record: OutboxRecord = outboxRecord(),
  submitOnline = true,
) {
  const api = new StationApi({ credential: () => 'device-credential-0000', fetchImpl });
  const h = hooks();
  const handle = saveScan(
    { record, envelope: { ...toEnvelope(record), offline: undefined }, submitOnline, elapsedMs: 0 },
    { store, api, timings, hooks: h },
  );
  let decision: SaveDecision | null = null;
  void handle.decision.then((d) => (decision = d));
  return { handle, h, record, decided: () => decision };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('Durable save before feedback (FR-005, FR-006, BR-ATT-018)', () => {
  it('TC-CHD-004: server acknowledges within 3 s -> server result, record marked sent', async () => {
    const store = new MemoryStationStore();
    const record = outboxRecord();
    const fetchImpl = vi.fn<typeof fetch>(async () => json(scanResult(record.event_id)));
    const r = run(store, fetchImpl, record);
    await vi.advanceTimersByTimeAsync(50);
    expect(r.decided()).toMatchObject({ kind: 'server', result: { outcome: 'arrival' } });
    await r.handle.settled;
    expect(store.events.get(r.record.event_id)?.state).toBe('sent');
    const init = fetchImpl.mock.calls[0]?.[1];
    expect((init?.headers as Record<string, string>)['Idempotency-Key']).toBe(r.record.event_id);
    expect(init?.credentials).toBe('omit');
  });

  it('TC-CHD-005 / TC-RES-009: no answer in 3 s -> local confirmation after the durable write', async () => {
    const store = new MemoryStationStore();
    const r = run(store, hangingFetch);
    await vi.advanceTimersByTimeAsync(2999);
    expect(r.decided()).toBeNull();
    await vi.advanceTimersByTimeAsync(2);
    expect(r.decided()).toEqual({ kind: 'local' });
    // The hung request is cut at 5 s so the event goes to the sync queue.
    await vi.advanceTimersByTimeAsync(2100);
    await r.handle.settled;
    expect(store.events.get(r.record.event_id)).toMatchObject({ state: 'pending', offline: true });
    expect(r.h.onNetworkFailure).toHaveBeenCalled();
  });

  it('TC-RES-010: known offline -> confirmed from the station queue at once', async () => {
    const store = new MemoryStationStore();
    const fetchImpl = vi.fn<typeof fetch>();
    const r = run(store, fetchImpl, outboxRecord(), false);
    await vi.advanceTimersByTimeAsync(1);
    expect(r.decided()).toEqual({ kind: 'local' });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('network failure -> local confirmation as soon as the write committed', async () => {
    const store = new MemoryStationStore();
    const r = run(store, () => Promise.reject(new TypeError('Failed to fetch')));
    await vi.advanceTimersByTimeAsync(5);
    expect(r.decided()).toEqual({ kind: 'local' });
  });

  it('a definitive server refusal -> Not saved, never sent later', async () => {
    const store = new MemoryStationStore();
    const r = run(store, async () => problem(403, 'forbidden', { code: 'station_mismatch' }));
    await vi.advanceTimersByTimeAsync(10);
    expect(r.decided()).toMatchObject({ kind: 'rejected', slug: 'forbidden' });
    await r.handle.settled;
    expect(store.events.get(r.record.event_id)?.state).toBe('rejected');
  });

  it('TC-RES-012: storage full and no server -> Not saved (storage_full), staff alerted', async () => {
    const store = new MemoryStationStore();
    store.failWith = new DOMException('full', 'QuotaExceededError');
    const r = run(store, () => Promise.reject(new TypeError('Failed to fetch')));
    await vi.advanceTimersByTimeAsync(10);
    expect(r.decided()).toEqual({ kind: 'not_saved', reason: 'storage_full' });
    expect(r.h.onStorageFailure).toHaveBeenCalledWith(true);
  });

  it('NFR-013: nothing durable within 5 s -> Not saved and the late write is cancelled', async () => {
    const store = new MemoryStationStore();
    store.addDelayMs = 8000;
    const r = run(store, hangingFetch);
    await vi.advanceTimersByTimeAsync(4999);
    expect(r.decided()).toBeNull();
    await vi.advanceTimersByTimeAsync(2);
    expect(r.decided()).toEqual({ kind: 'not_saved', reason: 'timeout' });
    await vi.advanceTimersByTimeAsync(5000);
    await r.handle.settled;
    expect(store.events.size).toBe(0);
  });

  it('401 -> re-enrolment needed, the scan stays safe in the queue', async () => {
    const store = new MemoryStationStore();
    const r = run(store, async () => problem(401, 'unauthenticated', { code: 'device_revoked' }));
    await vi.advanceTimersByTimeAsync(10);
    expect(r.h.onAuthFailure).toHaveBeenCalled();
    expect(r.decided()).toEqual({ kind: 'local' });
    await r.handle.settled;
    expect(store.events.get(r.record.event_id)?.state).toBe('pending');
  });
});
