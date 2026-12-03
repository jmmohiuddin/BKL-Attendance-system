import { afterEach, describe, expect, it, vi } from 'vitest';
import type { StationSnapshot } from '../core/controller.ts';
import {
  APPLY_TIMEOUT_MS,
  CHECK_INTERVAL_MS,
  QUIET_MS,
  StationUpdater,
  decideAutomaticUpdate,
  decideStaffUpdate,
  type UpdateInputs,
  type UpdatePort,
  type UpdateSource,
} from '../core/update.ts';
import {
  BOOT_GUARD_KEY,
  CRASH_LIMIT,
  CRASH_WINDOW_MS,
  RECOVERY_COOLDOWN_MS,
  beginBoot,
  clearRecoveryReport,
  isStationCache,
  markHealthy,
  recoverStation,
  type KeyValueStore,
} from '../core/bootGuard.ts';

/** 22:00 in Dhaka (inside the 21:30-07:30 window) and 10:00 in Dhaka (class hours). */
const NIGHT = Date.parse('2026-12-01T16:00:00Z');
const DAY = Date.parse('2026-12-01T04:00:00Z');

const base = (over: Partial<UpdateInputs> = {}): UpdateInputs => ({
  now: NIGHT,
  timeZone: 'Asia/Dhaka',
  window: { from: '21:30', to: '07:30' },
  updateReady: true,
  required: false,
  phase: 'running',
  staffMode: false,
  pendingScans: 0,
  inFlight: 0,
  lastScanAt: null,
  ...over,
});

describe('station update policy (OPS-015, NFR-092, NFR-094)', () => {
  it('TC-OPS-012 an optional update applies only inside the window, when quiet and fully sent', () => {
    expect(decideAutomaticUpdate(base({ updateReady: false }))).toEqual({ kind: 'none' });
    expect(decideAutomaticUpdate(base())).toEqual({ kind: 'apply', reason: 'window' });
    expect(decideAutomaticUpdate(base({ now: DAY }))).toEqual({
      kind: 'wait',
      reason: 'outside_window',
    });
    expect(decideAutomaticUpdate(base({ pendingScans: 3 }))).toEqual({
      kind: 'wait',
      reason: 'unsent_scans',
    });
    expect(decideAutomaticUpdate(base({ staffMode: true }))).toEqual({
      kind: 'wait',
      reason: 'staff_mode',
    });
    expect(decideAutomaticUpdate(base({ inFlight: 1 }))).toEqual({
      kind: 'wait',
      reason: 'in_flight',
    });
    expect(decideAutomaticUpdate(base({ lastScanAt: NIGHT - QUIET_MS + 1 }))).toEqual({
      kind: 'wait',
      reason: 'recent_scan',
    });
    expect(decideAutomaticUpdate(base({ lastScanAt: NIGHT - QUIET_MS }))).toEqual({
      kind: 'apply',
      reason: 'window',
    });
    expect(decideAutomaticUpdate(base({ phase: 'booting' }))).toEqual({
      kind: 'wait',
      reason: 'not_running',
    });
  });

  it('TC-NFR-040 a required update (outdated build) applies when quiet at any hour, scans kept', () => {
    expect(decideAutomaticUpdate(base({ now: DAY, required: true, pendingScans: 9 }))).toEqual({
      kind: 'apply',
      reason: 'required',
    });
    // Never in the middle of a scan or a queue of students.
    expect(
      decideAutomaticUpdate(base({ now: DAY, required: true, lastScanAt: DAY - 1000 })),
    ).toEqual({ kind: 'wait', reason: 'recent_scan' });
  });

  it('OPS-015 staff "Update now" works outside the window but never leaves optional scans unsent', () => {
    expect(decideStaffUpdate(base({ now: DAY, staffMode: true }))).toEqual({
      kind: 'apply',
      reason: 'staff',
    });
    expect(decideStaffUpdate(base({ staffMode: true, pendingScans: 2 }))).toEqual({
      kind: 'wait',
      reason: 'unsent_scans',
    });
    expect(decideStaffUpdate(base({ staffMode: true, pendingScans: 2, required: true }))).toEqual({
      kind: 'apply',
      reason: 'required',
    });
    expect(decideStaffUpdate(base({ updateReady: false }))).toEqual({ kind: 'none' });
  });
});

function fakes(initial: { outdated?: boolean; pending?: number; ready?: boolean } = {}) {
  let snapshot = {
    phase: 'running',
    staffMode: false,
    queue: { pending: initial.pending ?? 0 },
    version: { current: '1.0.0', minSupported: '1.0.0', outdated: initial.outdated ?? false },
    config: { timeZone: 'Asia/Dhaka', updateWindow: { from: '21:30', to: '07:30' } },
  } as unknown as StationSnapshot;
  const sourceListeners = new Set<() => void>();
  const portListeners = new Set<() => void>();
  let ready = initial.ready ?? false;
  const port = {
    state: () => ({ supported: true, updateReady: ready }),
    subscribe: (l: () => void) => {
      portListeners.add(l);
      return () => portListeners.delete(l);
    },
    check: vi.fn(async () => ready),
    apply: vi.fn(async () => undefined),
  } satisfies UpdatePort;
  const flushOutbox = vi.fn(async () => 0);
  const source: UpdateSource = {
    getSnapshot: () => snapshot,
    subscribe: (l) => {
      sourceListeners.add(l);
      return () => sourceListeners.delete(l);
    },
    updateGate: () => ({ inFlight: 0, lastScanAt: null }),
    flushOutbox,
  };
  return {
    port,
    source,
    flushOutbox,
    setSnapshot(patch: Record<string, unknown>) {
      snapshot = { ...snapshot, ...patch };
      for (const l of sourceListeners) l();
    },
    setReady(v: boolean) {
      ready = v;
      for (const l of portListeners) l();
    },
  };
}

describe('StationUpdater (NFR-092 updates reach stations without center action)', () => {
  afterEach(() => vi.useRealTimers());

  it('TC-NFR-038 checks at start and periodically, and applies a ready update in the window', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(NIGHT);
    const f = fakes();
    const u = new StationUpdater(f.source, f.port);
    u.start();
    expect(f.port.check).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(CHECK_INTERVAL_MS);
    expect(f.port.check).toHaveBeenCalledTimes(2);
    expect(f.port.apply).not.toHaveBeenCalled();
    f.setReady(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(f.port.apply).toHaveBeenCalledTimes(1);
    expect(u.getView().applying).toBe(true);
    u.stop();
  });

  it('TC-NFR-040 learning it is outdated triggers an immediate check and the required update', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(DAY);
    const f = fakes({ ready: true, pending: 4 });
    const u = new StationUpdater(f.source, f.port);
    u.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(f.port.apply).not.toHaveBeenCalled();
    expect(u.getView().decision).toEqual({ kind: 'wait', reason: 'outside_window' });
    f.setSnapshot({ version: { current: '1.0.0', minSupported: '1.1.0', outdated: true } });
    await vi.advanceTimersByTimeAsync(0);
    expect(f.port.check).toHaveBeenCalledTimes(2);
    expect(f.port.apply).toHaveBeenCalledTimes(1);
    expect(f.flushOutbox).not.toHaveBeenCalled();
    u.stop();
  });

  it('OPS-015 an activation that does not reload the page is retried instead of staying "updating"', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(NIGHT);
    const f = fakes({ ready: true });
    const u = new StationUpdater(f.source, f.port);
    u.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(f.port.apply).toHaveBeenCalledTimes(1);
    expect(u.getView().applying).toBe(true);
    // The page is still here: the waiting build did not take over. Before the timeout the updater
    // does not try again (one activation at a time) ...
    await vi.advanceTimersByTimeAsync(APPLY_TIMEOUT_MS - 1);
    expect(f.port.apply).toHaveBeenCalledTimes(1);
    // ... after it, the next evaluation tries again.
    await vi.advanceTimersByTimeAsync(30_000);
    expect(f.port.apply).toHaveBeenCalledTimes(2);
    u.stop();
  });

  it('OPS-015 staff update flushes the outbox first and reports scans that could not be sent', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(DAY);
    const f = fakes({ ready: true, pending: 2 });
    f.flushOutbox.mockResolvedValueOnce(2).mockResolvedValueOnce(0);
    const u = new StationUpdater(f.source, f.port);
    await expect(u.staffUpdate()).resolves.toEqual({
      kind: 'wait',
      reason: 'unsent_scans',
      pending: 2,
    });
    expect(f.port.apply).not.toHaveBeenCalled();
    await expect(u.staffUpdate()).resolves.toEqual({ kind: 'applying' });
    expect(f.flushOutbox).toHaveBeenCalledTimes(2);
    expect(f.port.apply).toHaveBeenCalledTimes(1);
  });
});

function memoryStore(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
  };
}

describe('crash-loop guard (OPS-015 automatic rollback on repeated crash)', () => {
  it('TC-OPS-012 recovers after CRASH_LIMIT starts without a healthy run inside the window', () => {
    const store = memoryStore();
    const t0 = 1_000_000;
    for (let i = 0; i < CRASH_LIMIT - 1; i += 1) {
      expect(beginBoot(store, '1.4.0', t0 + i * 1000).kind).toBe('continue');
    }
    expect(beginBoot(store, '1.4.0', t0 + 5000)).toEqual({
      kind: 'recover',
      attempts: CRASH_LIMIT,
    });
    // The next start reports the recovery once.
    const next = beginBoot(store, '1.4.0', t0 + 6000);
    expect(next).toEqual({
      kind: 'continue',
      report: { attempts: CRASH_LIMIT, version: '1.4.0', at: t0 + 5000 },
    });
    clearRecoveryReport(store);
    expect(beginBoot(store, '1.4.0', t0 + 7000)).toEqual({ kind: 'continue', report: null });
  });

  it('OPS-015 healthy runs and old starts do not count; a recovery is not repeated within the cooldown', () => {
    const store = memoryStore();
    beginBoot(store, '1.4.0', 0);
    beginBoot(store, '1.4.0', 1000);
    markHealthy(store);
    expect(beginBoot(store, '1.4.0', 2000).kind).toBe('continue');
    expect(beginBoot(store, '1.4.0', 2000 + CRASH_WINDOW_MS + 1).kind).toBe('continue');

    const s2 = memoryStore();
    for (let i = 0; i < CRASH_LIMIT; i += 1) beginBoot(s2, '1', i);
    for (let i = 0; i < CRASH_LIMIT; i += 1) {
      expect(beginBoot(s2, '1', 100 + i).kind).toBe('continue');
    }
    let later = RECOVERY_COOLDOWN_MS + 10;
    let last = beginBoot(s2, '1', later);
    for (let i = 1; i < CRASH_LIMIT; i += 1) last = beginBoot(s2, '1', (later += 1));
    expect(last.kind).toBe('recover');
  });

  it('OPS-015 a corrupt or blocked store never stops the station from starting', () => {
    const store = memoryStore();
    store.data.set(BOOT_GUARD_KEY, '{not json');
    expect(beginBoot(store, '1', 0).kind).toBe('continue');
    const blocked: KeyValueStore = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    expect(beginBoot(blocked, '1', 0).kind).toBe('continue');
  });

  it('TC-OPS-012 recovery drops only the station worker and caches (never the outbox) and reloads', async () => {
    const unregisterStation = vi.fn(async () => true);
    const unregisterStaff = vi.fn(async () => true);
    const del = vi.fn(async () => true);
    const reload = vi.fn();
    await recoverStation({
      serviceWorker: {
        getRegistrations: async () =>
          [
            { scope: 'https://bkl.example/station/', unregister: unregisterStation },
            { scope: 'https://bkl.example/staff/', unregister: unregisterStaff },
          ] as unknown as ServiceWorkerRegistration[],
      },
      caches: { keys: async () => ['workbox-precache-v2', 'bkl-staff-fonts'], delete: del },
      reload,
    });
    expect(unregisterStation).toHaveBeenCalled();
    expect(unregisterStaff).not.toHaveBeenCalled();
    expect(del).toHaveBeenCalledWith('workbox-precache-v2');
    expect(del).not.toHaveBeenCalledWith('bkl-staff-fonts');
    expect(reload).toHaveBeenCalledTimes(1);
    expect(isStationCache('station-runtime')).toBe(true);
  });
});
