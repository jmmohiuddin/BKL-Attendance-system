import type { ScanBatch, ScanEnvelope } from '@bkl/contracts';
import { STATION_VERSION_HEADER } from '@bkl/contracts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StationController } from '../core/controller.ts';
import { STATION_APP_VERSION } from '../core/diagnostics.ts';
import { hashPin } from '../core/staffPin.ts';
import { createRosterHasher } from '../roster/rosterHash.ts';
import { MemoryStationStore } from '../testing/memoryStore.ts';
import {
  CENTER_ID,
  json,
  problem,
  scanResult,
  STATION_ID,
  STUDENT_ID,
} from '../testing/fixtures.ts';

/**
 * NFR-094 / TC-NFR-040 at the controller level: an outdated build (from the heartbeat minimum or
 * from a 426 refusal) never sends scans, keeps them queued with their event ids, and sends them once
 * the server accepts the build again (minimum lowered, or the station updated).
 */

const realSetTimeout = globalThis.setTimeout;
const SALT = btoa('center-roster-salt-01');
const START = Date.parse('2026-12-03T04:00:00.000Z');
const ABOVE_THIS_BUILD = '999.0.0';

interface FakeServer {
  scans: ScanEnvelope[];
  scanHeaders: (string | null)[];
  settings: Record<string, unknown>;
  refuseAsOutdated: boolean;
  fetch: typeof fetch;
}

function makeServer(): FakeServer {
  const server: FakeServer = {
    scans: [],
    scanHeaders: [],
    settings: {},
    refuseAsOutdated: false,
    fetch: async () => problem(404, 'not-found'),
  };
  server.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (url.endsWith('/api/v1/scans')) {
      server.scanHeaders.push(new Headers(init?.headers).get(STATION_VERSION_HEADER));
      if (server.refuseAsOutdated) {
        return problem(426, 'station-outdated', { code: 'station_outdated' });
      }
      const body = JSON.parse(init?.body as string) as ScanEnvelope | ScanBatch;
      if ('batch' in body) {
        server.scans.push(...body.batch);
        return json({ results: body.batch.map((e) => scanResult(e.event_id)) });
      }
      server.scans.push(body);
      return json(scanResult(body.event_id));
    }
    if (url.includes('/heartbeat')) {
      return json({
        server_time: new Date(Date.now()).toISOString(),
        clock_offset_s: 0,
        config_version: 1,
        roster_version: 1,
        settings: server.settings,
      });
    }
    if (url.includes('/roster')) {
      const hasher = await createRosterHasher(SALT, 's1');
      return json({
        version: 1,
        center_id: CENTER_ID,
        full: true,
        hash_salt_id: 's1',
        hash_salt: SALT,
        items: [
          {
            value_hash: await hasher.hash('BKL-0042'),
            student_id: STUDENT_ID,
            short_display_name: 'Rafi',
            status: 'active',
          },
        ],
      });
    }
    return problem(404, 'not-found');
  };
  return server;
}

async function enrolledStore(): Promise<MemoryStationStore> {
  const store = new MemoryStationStore();
  store.meta.identity = {
    deviceId: STATION_ID,
    centerId: CENTER_ID,
    label: 'Front door',
    credential: 'device-credential-secret-0001',
    enrolledAt: '2026-12-01T04:00:00.000Z',
  };
  store.meta.staffPin = await hashPin('482913', 1000);
  return store;
}

async function flush(ms = 50, step = 10) {
  for (let t = 0; t < ms; t += step) {
    await vi.advanceTimersByTimeAsync(step);
    await new Promise<void>((r) => realSetTimeout(r, 4));
  }
}

function makeController(store: MemoryStationStore, server: FakeServer) {
  return new StationController({
    openStore: async () => store,
    fetchImpl: server.fetch,
    sound: { play: vi.fn(), unlock: vi.fn() },
    win: window,
    serial: null,
    storageManager: {
      persisted: async () => true,
      estimate: async () => ({ usage: 1_000_000, quota: 2_000_000_000 }),
    },
    isOnline: () => true,
    mono: () => Date.now(),
    userAgent: 'test-agent',
  });
}

let controller: StationController | null = null;

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'],
  });
  vi.setSystemTime(START);
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
});

afterEach(() => {
  controller?.dispose();
  controller = null;
  vi.useRealTimers();
});

describe('outdated station build (NFR-094, TC-NFR-040)', () => {
  it('TC-NFR-040 a minimum above this build (heartbeat) stops sending; scans are kept and sent after the minimum is lowered', async () => {
    const store = await enrolledStore();
    const server = makeServer();
    server.settings = { station_min_version: ABOVE_THIS_BUILD };
    controller = makeController(store, server);
    await controller.boot();
    await flush(200);
    expect(controller.getSnapshot().version).toEqual({
      current: STATION_APP_VERSION,
      minSupported: ABOVE_THIS_BUILD,
      outdated: true,
    });

    controller.handleFrame('BKL-0042');
    await flush(200);
    // Confirmed from the station's own queue, never sent by the outdated build.
    expect(server.scans).toHaveLength(0);
    expect(controller.getSnapshot().queue.pending).toBe(1);
    const eventId = [...store.events.keys()][0]!;
    expect(controller.updateGate().lastScanAt).toBe(Date.now() - 200);
    expect(await controller.flushOutbox()).toBe(1);
    expect(server.scans).toHaveLength(0);

    // Rollback of the minimum: the next heartbeat lifts the block and the queue is sent unchanged.
    server.settings = { station_min_version: STATION_APP_VERSION };
    await controller.heartbeat();
    expect(controller.getSnapshot().version.outdated).toBe(false);
    expect(await controller.flushOutbox()).toBe(0);
    expect(server.scans.map((e) => e.event_id)).toEqual([eventId]);
    expect(server.scanHeaders.at(-1)).toBe(STATION_APP_VERSION);
    expect(store.events.get(eventId)?.state).toBe('sent');
  });

  it('TC-NFR-040 a 426 refusal marks the build outdated until the next heartbeat; the refused scan is never lost', async () => {
    const store = await enrolledStore();
    const server = makeServer();
    controller = makeController(store, server);
    await controller.boot();
    await flush(200);
    expect(controller.getSnapshot().version.outdated).toBe(false);

    server.refuseAsOutdated = true;
    controller.handleFrame('BKL-0042');
    await flush(200);
    expect(controller.getSnapshot().version.outdated).toBe(true);
    expect(controller.getSnapshot().queue.pending).toBe(1);
    const eventId = [...store.events.keys()][0]!;
    expect(store.events.get(eventId)?.state).toBe('pending');
    const attempts = server.scanHeaders.length;
    // While marked outdated, sync does not even try.
    await flush(20_000, 1000);
    expect(server.scanHeaders.length).toBe(attempts);

    // The server accepts this build again (e.g. the minimum was rolled back): the heartbeat clears the
    // verdict and the same event id is sent.
    server.refuseAsOutdated = false;
    await controller.heartbeat();
    expect(controller.getSnapshot().version.outdated).toBe(false);
    await controller.flushOutbox();
    expect(server.scans.map((e) => e.event_id)).toEqual([eventId]);
    expect(store.events.get(eventId)?.state).toBe('sent');
  });
});
