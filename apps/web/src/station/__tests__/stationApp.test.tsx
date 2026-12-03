import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import StationApp, { resetStationBootForTests } from '../StationApp.tsx';
import { BOOT_GUARD_KEY, CRASH_LIMIT, type KeyValueStore } from '../core/bootGuard.ts';
import { StationController } from '../core/controller.ts';
import type { UpdatePort } from '../core/update.ts';
import { MemoryStationStore } from '../testing/memoryStore.ts';
import { problem } from '../testing/fixtures.ts';

// The real registration imports the build-time `virtual:pwa-register` module (absent under test).
vi.mock('../../app/pwa.ts', () => ({
  applyStationUpdate: async () => undefined,
  checkForStationUpdate: async () => false,
  stationUpdateState: () => ({ supported: false, updateReady: false, lastCheckAt: null }),
  subscribeStationUpdate: () => () => undefined,
}));

/**
 * OPS-015 / TC-OPS-012 wiring in the station shell: the crash-loop guard runs before the controller
 * starts, a recovery never starts the controller (no scan handling on a broken build) and reloads,
 * and the next start reports the recovery as a `restarted` station event.
 */

function memoryKv(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
  };
}

const idlePort: UpdatePort = {
  state: () => ({ supported: false, updateReady: false }),
  subscribe: () => () => undefined,
  check: async () => false,
  apply: async () => undefined,
};

function realController(): StationController {
  return new StationController({
    openStore: async () => new MemoryStationStore(),
    fetchImpl: async () => problem(404, 'not-found'),
    sound: { play: vi.fn(), unlock: vi.fn() },
    win: window,
    serial: null,
    storageManager: {
      persisted: async () => true,
      estimate: async () => ({ usage: 1, quota: 2_000_000_000 }),
    },
    isOnline: () => true,
    userAgent: 'test-agent',
  });
}

afterEach(() => {
  cleanup();
  resetStationBootForTests();
  vi.restoreAllMocks();
});

describe('station shell crash-loop guard (OPS-015, TC-OPS-012)', () => {
  it('TC-OPS-012 the third start without a healthy run recovers instead of starting the controller', async () => {
    const kv = memoryKv();
    const now = Date.now();
    kv.setItem(
      BOOT_GUARD_KEY,
      JSON.stringify({
        starts: Array.from({ length: CRASH_LIMIT - 1 }, (_, i) => now - (i + 1) * 1000),
        version: '0.1.0',
        recoveredAt: null,
        report: null,
      }),
    );
    const factory = vi.fn(realController);
    const reload = vi.fn();
    await act(async () => {
      render(<StationApp factory={factory} updatePort={idlePort} bootStore={kv} reload={reload} />);
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(factory).not.toHaveBeenCalled();
    expect(reload).toHaveBeenCalledTimes(1);
    const saved = JSON.parse(kv.data.get(BOOT_GUARD_KEY)!) as {
      starts: number[];
      report: { attempts: number } | null;
    };
    expect(saved.starts).toEqual([]);
    expect(saved.report?.attempts).toBe(CRASH_LIMIT);
  });

  it('OPS-015 the start after a recovery reports it once as a restarted event (crash_loop_recovery)', async () => {
    const kv = memoryKv();
    kv.setItem(
      BOOT_GUARD_KEY,
      JSON.stringify({
        starts: [],
        version: '0.1.0',
        recoveredAt: Date.now() - 5_000,
        report: { attempts: 3, version: '0.1.0', at: Date.now() - 5_000 },
      }),
    );
    const noted = vi.spyOn(StationController.prototype, 'noteRecovery');
    const reload = vi.fn();
    await act(async () => {
      render(
        <StationApp
          factory={realController}
          updatePort={idlePort}
          bootStore={kv}
          reload={reload}
        />,
      );
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(reload).not.toHaveBeenCalled();
    expect(noted).toHaveBeenCalledWith({
      reason: 'crash_loop_recovery',
      attempts: 3,
      version: '0.1.0',
    });
    const saved = JSON.parse(kv.data.get(BOOT_GUARD_KEY)!) as { report: unknown; starts: number[] };
    expect(saved.report).toBeNull();
    expect(saved.starts).toHaveLength(1);
    expect(await screen.findByRole('main')).toBeTruthy();
  });
});
