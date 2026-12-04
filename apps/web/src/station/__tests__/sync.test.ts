import type { ScanBatch } from '@bkl/contracts';
import { describe, expect, it, vi } from 'vitest';
import { StationApi } from '../api/stationApi.ts';
import { SyncEngine, toEnvelope, type SyncHooks } from '../core/sync.ts';
import { createUuidV7Generator } from '../core/uuid.ts';
import { MemoryStationStore } from '../testing/memoryStore.ts';
import { json, outboxRecord, problem, scanResult } from '../testing/fixtures.ts';

const keys = createUuidV7Generator();

function hooks() {
  return {
    inFlight: vi.fn(() => new Set<string>() as ReadonlySet<string>),
    onAuthFailure: vi.fn(),
    onNetworkFailure: vi.fn(),
    onServerReached: vi.fn(),
    onReconciled: vi.fn(),
    onConflict: vi.fn(),
    onStorageFailure: vi.fn(),
  };
}

async function seed(store: MemoryStationStore, count: number) {
  const t = Date.parse('2026-12-03T04:00:00.000Z');
  for (let i = 0; i < count; i++) {
    await store.addEvent(outboxRecord({ at: t + i * 1000, sequence: i + 1, offline: true }));
  }
}

function engine(store: MemoryStationStore, fetchImpl: typeof fetch, h = hooks()) {
  const syncHooks: SyncHooks = h;
  const api = new StationApi({ credential: () => 'device-credential-0000', fetchImpl });
  return {
    e: new SyncEngine(
      store,
      api,
      syncHooks,
      () => keys(),
      () => Date.now(),
      () => 0.5,
    ),
    h,
  };
}

function bodyOf(init: RequestInit | undefined): ScanBatch {
  return JSON.parse(init?.body as string) as ScanBatch;
}

describe('Offline queue sync (FR-099, BR-ATT-032, TC-INT-007)', () => {
  it('TC-INT-007: sends oldest first, at most 100 per request, with the original event IDs', async () => {
    const store = new MemoryStationStore();
    await seed(store, 150);
    const batches: ScanBatch[] = [];
    const fetchImpl = vi.fn<typeof fetch>(async (_u, init) => {
      const b = bodyOf(init);
      batches.push(b);
      return json({ results: b.batch.map((x) => scanResult(x.event_id)) });
    });
    const { e } = engine(store, fetchImpl);
    const result = await e.run();
    expect(result).toEqual({ kind: 'drained', sent: 150 });
    expect(batches.map((b) => b.batch.length)).toEqual([100, 50]);
    const sequences = batches.flatMap((b) => b.batch.map((x) => x.sequence));
    expect(sequences).toEqual([...sequences].sort((a, b) => a - b));
    expect(batches[0]?.batch.every((x) => x.offline === true)).toBe(true);
    expect((await store.queueStats()).pending).toBe(0);
    const ids = [...store.events.keys()];
    expect(batches.flatMap((b) => b.batch.map((x) => x.event_id)).sort()).toEqual(ids.sort());
  });

  it('TC-RES-016: power loss / connection drop mid-sync leaves records pending for an exact resend', async () => {
    const store = new MemoryStationStore();
    await seed(store, 3);
    const { e, h } = engine(store, () => Promise.reject(new TypeError('Failed to fetch')));
    const result = await e.run();
    expect(result.kind).toBe('backoff');
    expect(h.onNetworkFailure).toHaveBeenCalled();
    expect((await store.queueStats()).pending).toBe(3);
  });

  it('TC-RES-017: a resend after the server already stored the events is accepted as duplicates', async () => {
    const store = new MemoryStationStore();
    await seed(store, 2);
    const { e } = engine(store, async (_u, init) =>
      json({ results: bodyOf(init).batch.map((x) => scanResult(x.event_id, 'ignored_repeat')) }),
    );
    expect(await e.run()).toEqual({ kind: 'drained', sent: 2 });
    expect([...store.events.values()].every((r) => r.state === 'sent')).toBe(true);
  });

  it('per-item 409 stays pending; 422 idempotency mismatch is refused and reported', async () => {
    const store = new MemoryStationStore();
    await seed(store, 3);
    const { e, h } = engine(store, async (_u, init) => {
      const [a, b, c] = bodyOf(init).batch;
      return json({
        results: [
          scanResult(a!.event_id),
          {
            event_id: b!.event_id,
            error: { type: 'https://bkl.example/problems/conflict', status: 409, title: 'busy' },
          },
          {
            event_id: c!.event_id,
            error: {
              type: 'https://bkl.example/problems/idempotency-key-mismatch',
              status: 422,
              title: 'mismatch',
            },
          },
        ],
      });
    });
    const result = await e.run();
    expect(result.kind).toBe('backoff');
    const states = [...store.events.values()].map((r) => r.state);
    expect(states).toEqual(['sent', 'pending', 'rejected']);
    expect(h.onConflict).toHaveBeenCalledTimes(1);
  });

  it('429 waits for Retry-After; 5xx backs off', async () => {
    const store = new MemoryStationStore();
    await seed(store, 1);
    const rl = engine(store, async () => {
      const res = problem(429, 'rate-limited');
      return new Response(await res.text(), {
        status: 429,
        headers: { 'Content-Type': 'application/problem+json', 'Retry-After': '12' },
      });
    });
    expect(await rl.e.run()).toEqual({ kind: 'backoff', delayMs: 12_000, sent: 0 });
    const se = engine(store, async () => problem(503, 'service-unavailable'));
    const r = await se.e.run();
    expect(r.kind).toBe('backoff');
    expect((await store.queueStats()).pending).toBe(1);
  });

  it('401 stops sync until the station is enrolled again', async () => {
    const store = new MemoryStationStore();
    await seed(store, 2);
    const { e, h } = engine(store, async () => problem(401, 'unauthenticated'));
    expect(await e.run()).toEqual({ kind: 'auth' });
    expect(h.onAuthFailure).toHaveBeenCalled();
    expect((await store.queueStats()).pending).toBe(2);
  });

  it('a whole-batch validation refusal is isolated one envelope at a time', async () => {
    const store = new MemoryStationStore();
    await seed(store, 3);
    const bad = [...store.events.values()][1]!.event_id;
    const { e } = engine(store, async (_u, init) => {
      const body = JSON.parse(init?.body as string) as Record<string, unknown>;
      if ('batch' in body) return problem(400, 'validation-failed');
      const id = body.event_id as string;
      return id === bad ? problem(400, 'validation-failed') : json(scanResult(id));
    });
    expect(await e.run()).toEqual({ kind: 'drained', sent: 2 });
    expect(store.events.get(bad)?.state).toBe('rejected');
  });

  it('never sends an event the live capture path is still submitting', async () => {
    const store = new MemoryStationStore();
    await seed(store, 2);
    const live = [...store.events.keys()][0]!;
    const h = hooks();
    h.inFlight.mockImplementation(() => new Set([live]));
    const sent: string[] = [];
    const { e } = engine(
      store,
      async (_u, init) => {
        const b = bodyOf(init);
        sent.push(...b.batch.map((x) => x.event_id));
        return json({ results: b.batch.map((x) => scanResult(x.event_id)) });
      },
      h,
    );
    await e.run();
    expect(sent).not.toContain(live);
  });

  it('FR-099: envelopes the server gave no result for stay pending and back off (no tight loop)', async () => {
    const store = new MemoryStationStore();
    await seed(store, 3);
    const answered = [...store.events.keys()][0]!;
    let requests = 0;
    const { e } = engine(store, async (_u, init) => {
      requests += 1;
      const b = bodyOf(init);
      // A partial answer: only the first envelope, listed twice.
      const first = b.batch.find((x) => x.event_id === answered);
      return json({ results: first ? [scanResult(answered), scanResult(answered)] : [] });
    });
    const result = await e.run();
    expect(result.kind).toBe('backoff');
    expect(requests).toBe(1);
    expect(store.events.get(answered)?.state).toBe('sent');
    const others = [...store.events.values()].filter((r) => r.event_id !== answered);
    expect(others.every((r) => r.state === 'pending' && r.last_error === 'no-result')).toBe(true);
    expect(others.every((r) => r.attempts === 1)).toBe(true);
  });
});

describe('FR-099 acceptance scale: a 2-hour outage', () => {
  it('TC-INT-007 TC-RES-016 TC-RES-017 FR-099 two hours of queued scans sync oldest first in batches, through a failed reconnect and a dropped batch, with no loss and no duplicate', async () => {
    // One scan every 5 s for 2 hours: 1,440 queued records (a busy center, PRD 10.15 acceptance).
    const store = new MemoryStationStore();
    await seed(store, 1440);
    const ledger = new Map<string, number>(); // server: event_id -> sequence (idempotent by event ID)
    const firstSent: number[] = [];
    let duplicates = 0;
    let requests = 0;
    let mode: 'down' | 'drop-4th' | 'up' = 'down';
    const fetchImpl = vi.fn<typeof fetch>(async (_u, init) => {
      if (mode === 'down') throw new TypeError('Failed to fetch');
      requests += 1;
      const b = bodyOf(init);
      expect(b.batch.length).toBeLessThanOrEqual(100);
      const results = b.batch.map((x) => {
        if (ledger.has(x.event_id)) {
          duplicates += 1;
          return scanResult(x.event_id, 'ignored_repeat');
        }
        ledger.set(x.event_id, x.sequence);
        firstSent.push(x.sequence);
        return scanResult(x.event_id);
      });
      // The connection drops after the server stored the 4th batch: the station never sees the answer.
      if (mode === 'drop-4th' && requests === 4) throw new TypeError('network connection was lost');
      return json({ results });
    });
    const { e } = engine(store, fetchImpl);

    expect((await e.run()).kind).toBe('backoff'); // still offline
    expect((await store.queueStats()).pending).toBe(1440);
    mode = 'drop-4th';
    expect((await e.run()).kind).toBe('backoff'); // reconnect, then the link drops mid-sync
    expect((await store.queueStats()).pending).toBe(1440 - 300);
    mode = 'up';
    expect((await e.run()).kind).toBe('drained');

    expect((await store.queueStats()).pending).toBe(0);
    expect([...store.events.values()].every((r) => r.state === 'sent')).toBe(true);
    expect(ledger.size).toBe(1440); // nothing lost
    expect(duplicates).toBe(100); // the dropped batch was resent and recognised by event ID
    expect(firstSent).toEqual([...firstSent].sort((a, b) => a - b)); // oldest first
  });
});

describe('FR-028 / BR-ATT-031 per-scan clock offset on resend', () => {
  it('TC-TIM-002 FR-028 the offset estimated at capture is resent unchanged; null stays null', () => {
    expect(toEnvelope(outboxRecord({ clock_offset_s: -3598 })).clock_offset_s).toBe(-3598);
    expect(toEnvelope(outboxRecord({ clock_offset_s: null })).clock_offset_s).toBeNull();
  });

  it('TC-TIM-002 FR-028 a record queued before the field existed is resent without it', () => {
    expect('clock_offset_s' in toEnvelope(outboxRecord())).toBe(false);
  });
});
