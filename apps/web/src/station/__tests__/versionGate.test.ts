import type { ScanBatch } from '@bkl/contracts';
import { STATION_VERSION_HEADER } from '@bkl/contracts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StationApi, classifyStatus } from '../api/stationApi.ts';
import { TIMINGS } from '../core/config.ts';
import { saveScan, type SaveDecision } from '../core/pipeline.ts';
import { SyncEngine, toEnvelope, type SyncHooks } from '../core/sync.ts';
import { createUuidV7Generator } from '../core/uuid.ts';
import { MemoryStationStore } from '../testing/memoryStore.ts';
import { json, outboxRecord, problem, scanResult } from '../testing/fixtures.ts';

const keys = createUuidV7Generator();
const outdated = () => problem(426, 'station-outdated', { code: 'station_outdated' });

function syncHooks() {
  return {
    inFlight: vi.fn(() => new Set<string>() as ReadonlySet<string>),
    onAuthFailure: vi.fn(),
    onNetworkFailure: vi.fn(),
    onServerReached: vi.fn(),
    onReconciled: vi.fn(),
    onConflict: vi.fn(),
    onStorageFailure: vi.fn(),
    onOutdated: vi.fn(),
  };
}

function engine(store: MemoryStationStore, fetchImpl: typeof fetch) {
  const h = syncHooks();
  const hooks: SyncHooks = h;
  const api = new StationApi({
    credential: () => 'device-credential-0000',
    fetchImpl,
    appVersion: '1.2.0',
  });
  const e = new SyncEngine(
    store,
    api,
    hooks,
    () => keys(),
    () => Date.now(),
    () => 0.5,
  );
  return { e, h };
}

async function seed(store: MemoryStationStore, count: number) {
  const t = Date.parse('2026-12-03T04:00:00.000Z');
  for (let i = 0; i < count; i++) {
    await store.addEvent(outboxRecord({ at: t + i * 1000, sequence: i + 1, offline: true }));
  }
}

afterEach(() => vi.useRealTimers());

describe('station/API version compatibility gate (NFR-094, NFR-MNT-002)', () => {
  it('TC-NFR-040 every station request carries the build version header', async () => {
    const store = new MemoryStationStore();
    await seed(store, 1);
    const seen: (string | null)[] = [];
    const { e } = engine(store, async (_u, init) => {
      seen.push(new Headers(init?.headers).get(STATION_VERSION_HEADER));
      const b = JSON.parse(init?.body as string) as ScanBatch;
      return json({ results: b.batch.map((x) => scanResult(x.event_id)) });
    });
    await e.run();
    expect(seen).toEqual(['1.2.0']);
  });

  it('TC-NFR-040 426 station-outdated is its own class: never a permanent refusal', () => {
    expect(classifyStatus(426, 'station-outdated')).toBe('outdated');
    expect(classifyStatus(400, 'station-outdated')).toBe('outdated');
    expect(classifyStatus(422, 'validation')).toBe('reject');
  });

  it('TC-NFR-040 a whole-batch 426 stops sync and keeps every scan pending for after the update', async () => {
    const store = new MemoryStationStore();
    await seed(store, 3);
    const fetchImpl = vi.fn<typeof fetch>(async () => outdated());
    const { e, h } = engine(store, fetchImpl);
    const result = await e.run();
    expect(result).toEqual({ kind: 'outdated', sent: 0 });
    expect(h.onOutdated).toHaveBeenCalledTimes(1);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect([...store.events.values()].map((r) => r.state)).toEqual([
      'pending',
      'pending',
      'pending',
    ]);
  });

  it('TC-NFR-040 a per-item 426 leaves that scan pending and reports the outdated build', async () => {
    const store = new MemoryStationStore();
    await seed(store, 2);
    const { e, h } = engine(store, async (_u, init) => {
      const [a, b] = (JSON.parse(init?.body as string) as ScanBatch).batch;
      return json({
        results: [
          scanResult(a!.event_id),
          {
            event_id: b!.event_id,
            error: {
              type: 'https://bkl.example/problems/station-outdated',
              status: 426,
              title: 'outdated',
            },
          },
        ],
      });
    });
    await e.run();
    expect([...store.events.values()].map((r) => r.state)).toEqual(['sent', 'pending']);
    expect(h.onOutdated).toHaveBeenCalled();
  });

  it('TC-NFR-040 a live scan refused as outdated is confirmed from the station queue and kept', async () => {
    vi.useFakeTimers();
    const store = new MemoryStationStore();
    const api = new StationApi({
      credential: () => 'device-credential-0000',
      fetchImpl: async () => outdated(),
      appVersion: '1.2.0',
    });
    const hooks = {
      onAuthFailure: vi.fn(),
      onNetworkFailure: vi.fn(),
      onServerReached: vi.fn(),
      onStorageFailure: vi.fn(),
      onOutdated: vi.fn(),
    };
    const record = outboxRecord();
    const handle = saveScan(
      {
        record,
        envelope: { ...toEnvelope(record), offline: undefined },
        submitOnline: true,
        elapsedMs: 0,
      },
      {
        store,
        api,
        timings: {
          serverWaitMs: TIMINGS.serverWaitMs,
          notSavedDeadlineMs: TIMINGS.notSavedDeadlineMs,
        },
        hooks,
      },
    );
    let decision: SaveDecision | null = null;
    void handle.decision.then((d) => (decision = d));
    await vi.advanceTimersByTimeAsync(10);
    await handle.settled;
    expect(hooks.onOutdated).toHaveBeenCalled();
    expect(decision).toEqual({ kind: 'local' });
    expect(store.events.get(record.event_id)?.state).toBe('pending');
  });
});
