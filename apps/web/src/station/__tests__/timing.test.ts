import { afterEach, describe, expect, it, vi } from 'vitest';
import { StationController } from '../core/controller.ts';
import { CONFIRM_MEASURE, MAX_KEPT, percentile, recordConfirmTiming } from '../core/timing.ts';
import { MemoryStationStore } from '../testing/memoryStore.ts';
import { CENTER_ID, json, scanResult, STATION_ID } from '../testing/fixtures.ts';
import { hashPin } from '../core/staffPin.ts';

/** A minimal User Timing buffer (jsdom's measure() does not take the options form everywhere). */
function fakePerformance() {
  const entries: { name: string; start: number; end: number; detail: unknown }[] = [];
  const perf = {
    measure: vi.fn(
      (name: string, opts: { start: number; end: number; detail?: unknown }) =>
        void entries.push({ name, start: opts.start, end: opts.end, detail: opts.detail }),
    ),
    getEntriesByName: (name: string) => entries.filter((e) => e.name === name),
    clearMeasures: (name: string) => {
      for (let i = entries.length - 1; i >= 0; i -= 1) {
        if (entries[i]!.name === name) entries.splice(i, 1);
      }
    },
  };
  return { perf: perf as unknown as Performance, entries };
}

describe('NFR-002 station confirmation timing (TC-NFR-001)', () => {
  it('TC-NFR-001 NFR-002 records capture-to-result time with only where the scan was saved', () => {
    const { perf, entries } = fakePerformance();
    recordConfirmTiming(100, 112.5, 'station', perf);
    expect(entries).toEqual([
      { name: CONFIRM_MEASURE, start: 100, end: 112.5, detail: { saved: 'station' } },
    ]);
  });

  it('TC-NFR-001 NFR-002 an impossible (negative) duration is not recorded', () => {
    const { perf, entries } = fakePerformance();
    recordConfirmTiming(200, 100, 'server', perf);
    expect(entries).toHaveLength(0);
  });

  it('TC-NFR-001 NFR-002 the buffer never grows past MAX_KEPT entries', () => {
    const { perf, entries } = fakePerformance();
    for (let i = 0; i < MAX_KEPT + 5; i += 1) recordConfirmTiming(i, i + 1, 'none', perf);
    expect(entries.length).toBeLessThanOrEqual(MAX_KEPT);
    expect(entries.length).toBe(5);
  });

  it('TC-NFR-001 NFR-002 a failing timing API never affects scanning', () => {
    const perf = {
      getEntriesByName: () => {
        throw new Error('boom');
      },
      measure: () => undefined,
      clearMeasures: () => undefined,
    } as unknown as Performance;
    expect(() => recordConfirmTiming(1, 2, 'server', perf)).not.toThrow();
    expect(() => recordConfirmTiming(1, 2, 'server', undefined)).not.toThrow();
  });

  it('TC-NFR-001 NFR-002 nearest-rank percentiles', () => {
    const values = Array.from({ length: 100 }, (_, i) => i + 1);
    expect(percentile(values, 50)).toBe(50);
    expect(percentile(values, 95)).toBe(95);
    expect(percentile(values, 99)).toBe(99);
    expect(percentile([7], 99)).toBe(7);
    expect(percentile([], 95)).toBeNull();
  });
});

describe('NFR-002 every result screen is timed, including Ask your teacher for unusable input', () => {
  let controller: StationController | null = null;
  afterEach(() => {
    controller?.dispose();
    controller = null;
    vi.restoreAllMocks();
  });

  it('TC-NFR-001 NFR-002 an unusable scanner frame (control characters) is timed too', async () => {
    const measured: unknown[] = [];
    vi.spyOn(performance, 'measure').mockImplementation(((name: string, opts: unknown) => {
      measured.push({ name, opts });
      return undefined;
    }) as unknown as typeof performance.measure);
    vi.spyOn(performance, 'getEntriesByName').mockReturnValue([]);
    vi.spyOn(document, 'hasFocus').mockReturnValue(true);
    const store = new MemoryStationStore();
    await store.putMeta({
      identity: {
        deviceId: STATION_ID,
        centerId: CENTER_ID,
        label: 'Front door',
        credential: 'device-credential-0001',
        enrolledAt: new Date().toISOString(),
      },
      staffPin: await hashPin('482915'),
    });
    const fetchImpl: typeof fetch = async (input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (url.endsWith('/auth/me')) return new Response(null, { status: 401 });
      if (url.endsWith('/api/v1/scans')) return json(scanResult('x'));
      if (url.includes('/heartbeat')) {
        return json({
          server_time: new Date().toISOString(),
          clock_offset_s: 0,
          config_version: 1,
          roster_version: 1,
          settings: {},
        });
      }
      return new Response(null, { status: 404 });
    };
    controller = new StationController({
      openStore: async () => store,
      fetchImpl,
      sound: { play: vi.fn(), unlock: vi.fn() },
      win: window,
      serial: null,
      storageManager: {
        persisted: async () => true,
        estimate: async () => ({ usage: 1, quota: 2_000_000_000 }),
      },
      isOnline: () => true,
      userAgent: 'test-agent',
      // No `mono`: the real monotonic clock, so timings are recorded.
    });
    await controller.boot();
    for (let i = 0; i < 50 && controller.getSnapshot().screen.id !== 'S1'; i += 1) {
      await new Promise((r) => setTimeout(r, 10));
    }
    expect(controller.getSnapshot().screen.id).toBe('S1');
    controller.handleFrame('BKL\u0001042');
    for (let i = 0; i < 50 && !controller.idle; i += 1) {
      await new Promise((r) => setTimeout(r, 5));
    }
    expect(controller.getSnapshot().screen.id).toBe('S7');
    expect(measured).toEqual([
      {
        name: CONFIRM_MEASURE,
        opts: expect.objectContaining({ detail: { saved: 'none' } }) as unknown,
      },
    ]);
  });
});
