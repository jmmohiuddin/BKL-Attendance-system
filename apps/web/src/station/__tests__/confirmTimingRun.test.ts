import 'fake-indexeddb/auto';
import type { HeartbeatBody } from '@bkl/contracts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StationController } from '../core/controller.ts';
import { hashPin } from '../core/staffPin.ts';
import { CONFIRM_MEASURE, percentile } from '../core/timing.ts';
import { createRosterHasher } from '../roster/rosterHash.ts';
import { IndexedDbStationStore } from '../storage/idb.ts';
import type { StationStore } from '../storage/types.ts';
import { MemoryStationStore } from '../testing/memoryStore.ts';
import { CENTER_ID, json, problem, scanResult, STATION_ID } from '../testing/fixtures.ts';

/**
 * NFR-002 (TC-NFR-001): confirmation time when the station answers from its local queue.
 * Target p95 <= 0.3 s, p99 <= 0.5 s (BKL-REG-002, "Proposed - awaiting BKL approval").
 *
 * A real StationController (real monotonic clock, so the controller records its own
 * `bkl-station-confirm` User Timing measures) boots online, caches a 150-student roster, then loses
 * the network and takes 120 distinct scans (100 arrivals, then 20 departures of the same
 * students after the departure guard): each is resolved against the cached roster with WebCrypto
 * HMAC, written to the station queue and confirmed provisionally. p95/p99 are computed from the
 * controller's own measures (capture timestamp to result screen).
 *
 * Fake timers only skip the waits between children (result display time, departure guard); the
 * measured interval is real time. This is station-side processing in jsdom on the CI machine,
 * not the 30 fps video measurement on BKL's station hardware that TC-NFR-001 also asks for
 * (that remains a bench/site run, BLK-03).
 *
 * The run is made twice: once on the in-memory store, and once on the production
 * IndexedDbStationStore (strict-durability transactions, over fake-indexeddb), so the measured
 * path includes the real outbox write code the station uses, not only a Map.
 */

const BUDGET_P95_MS = 300;
const BUDGET_P99_MS = 500;
const ROSTER_SIZE = 150;
const ARRIVALS = 100;
const DEPARTURES = 20;
const SALT = btoa('center-roster-salt-01');
const START = Date.parse('2026-12-03T04:00:00.000Z'); // 10:00 Asia/Dhaka

const realSetTimeout = globalThis.setTimeout;
const code = (i: number) => `BKL-${String(1000 + i).padStart(4, '0')}`;
const studentId = (i: number) => `0190a7c2-0000-7000-8000-${String(i).padStart(12, '0')}`;

interface Measure {
  readonly start: number;
  readonly end: number;
  readonly saved: string;
}

const IDENTITY = {
  deviceId: STATION_ID,
  centerId: CENTER_ID,
  label: 'Front door',
  credential: 'device-credential-secret-0001',
  enrolledAt: '2026-12-01T04:00:00.000Z',
};

async function enrolledMemoryStore(): Promise<StationStore> {
  const store = new MemoryStationStore();
  store.meta.identity = IDENTITY;
  store.meta.staffPin = await hashPin('482913', 1000);
  return store;
}

let idbCount = 0;
const openIdb: IndexedDbStationStore[] = [];

/** The production IndexedDB store (strict durability), enrolled the same way. */
async function enrolledIndexedDbStore(): Promise<StationStore> {
  const store = await IndexedDbStationStore.open(`bkl-station-timing-${++idbCount}`);
  openIdb.push(store);
  await store.putMeta({ identity: IDENTITY, staffPin: await hashPin('482913', 1000) });
  return store;
}

function makeServer() {
  const state = { online: true, heartbeats: [] as HeartbeatBody[] };
  const fetchImpl: typeof fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (!state.online) throw new TypeError('Failed to fetch');
    if (url.endsWith('/auth/me')) return new Response(null, { status: 401 });
    if (url.endsWith('/api/v1/scans')) {
      const body = JSON.parse(init?.body as string) as { event_id: string };
      return json(scanResult(body.event_id));
    }
    if (url.includes('/heartbeat')) {
      state.heartbeats.push(JSON.parse(init?.body as string) as HeartbeatBody);
      return json({
        server_time: new Date(Date.now()).toISOString(),
        clock_offset_s: 0,
        config_version: 1,
        roster_version: 1,
        settings: {},
      });
    }
    if (url.includes('/roster')) {
      const hasher = await createRosterHasher(SALT, 's1');
      const items = [];
      for (let i = 0; i < ROSTER_SIZE; i++) {
        items.push({
          value_hash: await hasher.hash(code(i)),
          student_id: studentId(i + 1),
          short_display_name: `S${i}`,
          status: 'active',
        });
      }
      return json({
        version: 1,
        center_id: CENTER_ID,
        full: true,
        hash_salt_id: 's1',
        hash_salt: SALT,
        items,
      });
    }
    return problem(404, 'not-found');
  };
  return { state, fetchImpl };
}

/** Advance fake time in steps, letting real async work (WebCrypto, promises) run in between. */
async function advance(ms: number, step = 100) {
  for (let t = 0; t < ms; t += step) {
    await vi.advanceTimersByTimeAsync(step);
    await new Promise<void>((r) => realSetTimeout(r, 0));
  }
}

/**
 * Yield real event-loop turns (no fake time passes) until `done()` or the real deadline. The
 * deadline is generous on purpose: on a loaded CI machine (parallel workers) the roster hashing and
 * the IndexedDB outbox writes can take seconds of wall time. It only bounds how long the harness
 * waits; the confirmation time itself is the controller's own measure, asserted against the budget.
 */
async function until(done: () => boolean, realMs = 30_000) {
  const deadline = performance.now() + realMs;
  while (!done() && performance.now() < deadline) {
    await new Promise<void>((r) => setImmediate(r));
  }
}

let controller: StationController | null = null;

beforeEach(() => {
  // performance.now() stays real: it is the controller's monotonic clock for the measures.
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'],
  });
  vi.setSystemTime(START);
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
});

afterEach(() => {
  controller?.dispose();
  controller = null;
  for (const s of openIdb.splice(0)) s.close();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

async function offlineRun(
  label: string,
  openStore: () => Promise<StationStore>,
  annotate: (message: string) => Promise<unknown>,
) {
  const measures: Measure[] = [];
  vi.spyOn(performance, 'getEntriesByName').mockReturnValue([]);
  vi.spyOn(performance, 'measure').mockImplementation(((
    name: string,
    opts: { start: number; end: number; detail: { saved: string } },
  ) => {
    if (name === CONFIRM_MEASURE) {
      measures.push({ start: opts.start, end: opts.end, saved: opts.detail.saved });
    }
    return undefined;
  }) as unknown as typeof performance.measure);

  const store = await openStore();
  const server = makeServer();
  controller = new StationController({
    openStore: async () => store,
    fetchImpl: server.fetchImpl,
    sound: { play: vi.fn(), unlock: vi.fn() },
    win: window,
    serial: null,
    storageManager: {
      persisted: async () => true,
      estimate: async () => ({ usage: 1_000_000, quota: 2_000_000_000 }),
    },
    isOnline: () => server.state.online,
    userAgent: 'test-agent',
    // No `mono`: the real monotonic clock, so the controller records its timings.
  });
  await controller.boot();
  await advance(500, 50);
  await until(() => (controller!.getSnapshot().roster?.size ?? 0) === ROSTER_SIZE);
  expect(controller.getSnapshot().roster?.size).toBe(ROSTER_SIZE);
  expect(controller.getSnapshot().screen.id).toBe('S1');

  // The network goes away: every answer now comes from the station (local queue).
  server.state.online = false;
  window.dispatchEvent(new Event('offline'));

  const screens: string[] = [];
  /** Real (monotonic) time each value was last scanned. */
  const scannedAtReal = new Map<string, number>();
  const scan = async (value: string) => {
    const before = measures.length;
    scannedAtReal.set(value, performance.now());
    controller!.handleFrame(value);
    await until(() => measures.length > before && controller!.idle);
    expect(measures.length).toBe(before + 1);
    screens.push(controller!.getSnapshot().screen.id);
    // The child walks away; the result screen times out before the next child scans.
    await advance(8000, 500);
  };

  for (let i = 0; i < ARRIVALS; i++) await scan(code(i));
  // After the departure guard, the first students leave (offline departures).
  await advance(16 * 60_000, 60_000);
  // BR-ATT-016 debounce runs on the station's real monotonic clock, which fake timers do not move.
  // Wait (real time) until the departing students' arrival scans are outside the debounce window,
  // so a fast machine does not see the departures suppressed as repeats.
  const debounceMs = controller.getSnapshot().config.debounceMs;
  const lastArrivalReal = Math.max(
    ...Array.from({ length: DEPARTURES }, (_, i) => scannedAtReal.get(code(i))!),
  );
  const waitReal = debounceMs + 50 - (performance.now() - lastArrivalReal);
  if (waitReal > 0) await new Promise<void>((r) => realSetTimeout(r, waitReal));
  for (let i = 0; i < DEPARTURES; i++) await scan(code(i));

  const total = ARRIVALS + DEPARTURES;
  expect(measures).toHaveLength(total);
  expect(measures.every((m) => m.saved === 'station')).toBe(true);
  expect(screens.slice(0, ARRIVALS).every((id) => id === 'S3')).toBe(true);
  expect(screens.slice(ARRIVALS).every((id) => id === 'S4')).toBe(true);
  expect(controller.getSnapshot().queue.pending).toBe(total);
  // Every confirmed scan is really in the store's outbox (FR-004: saved before it was shown).
  expect((await store.queueStats()).pending).toBe(total);

  const durations = measures.map((m) => m.end - m.start);
  expect(durations.every((d) => d >= 0)).toBe(true);
  const p50 = percentile(durations, 50)!;
  const p95 = percentile(durations, 95)!;
  const p99 = percentile(durations, 99)!;
  const max = Math.max(...durations);
  // Evidence line for the QA record (TC-NFR-001 station timing log, this environment).
  await annotate(
    `TC-NFR-001 NFR-002 store=${label} n=${total} saved=station p50=${p50.toFixed(2)}ms p95=${p95.toFixed(2)}ms p99=${p99.toFixed(2)}ms max=${max.toFixed(2)}ms budget p95<=${BUDGET_P95_MS}ms p99<=${BUDGET_P99_MS}ms`,
  );
  expect(p95).toBeLessThanOrEqual(BUDGET_P95_MS);
  expect(p99).toBeLessThanOrEqual(BUDGET_P99_MS);
}

describe('NFR-002 station confirmation time over a 120-scan offline run (TC-NFR-001)', () => {
  it('TC-NFR-001 NFR-002 p95 <= 300 ms and p99 <= 500 ms from the local queue, every scan timed once', async ({
    annotate,
  }) => {
    await offlineRun('memory', enrolledMemoryStore, annotate);
  }, 120_000);

  it('TC-NFR-001 NFR-002 the same budget holds on the production IndexedDB outbox store', async ({
    annotate,
  }) => {
    await offlineRun('indexeddb', enrolledIndexedDbStore, annotate);
  }, 180_000);
});
