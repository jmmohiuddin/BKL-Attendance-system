/**
 * Crash-loop guard and automatic rollback (OPS-015 "automatic rollback on repeated crash", Track 22
 * failure table "Failed software update (station): crash on start -> station keeps or reverts to the
 * previous version"; NFR-093).
 *
 * Every start of the station app is recorded before anything else runs. A start that does not reach
 * a healthy state (running or waiting for enrolment for HEALTHY_AFTER_MS) and is followed by another
 * start counts as a crash. CRASH_LIMIT starts within CRASH_WINDOW_MS without a healthy run trigger a
 * recovery:
 *
 *   1. the station's service worker is unregistered and its precache is deleted, so the next load
 *      comes straight from the server: the build the server serves now (after a server-side rollback
 *      of a bad release, the previous build; after a corrupted or half-installed update, a clean copy);
 *   2. the page reloads; the worker registers again and caches that build.
 *
 * The scan outbox, roster and station identity live in IndexedDB and are never touched (no scan is
 * lost). A recovery is reported in the next heartbeat as a `restarted` station event with
 * `reason: crash_loop_recovery`, so support sees it on the fleet board. At most one recovery per
 * RECOVERY_COOLDOWN_MS, so a release that is broken on the server cannot make the station reload
 * forever; staff then see the station's own error screen.
 */

export const BOOT_GUARD_KEY = 'bkl.station.boot.v1';
export const CRASH_WINDOW_MS = 10 * 60_000;
export const CRASH_LIMIT = 3;
export const HEALTHY_AFTER_MS = 60_000;
export const RECOVERY_COOLDOWN_MS = 30 * 60_000;

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface RecoveryReport {
  readonly attempts: number;
  readonly version: string;
  readonly at: number;
}

interface BootRecord {
  /** Starts that have not (yet) been followed by a healthy run, newest last. */
  starts: number[];
  version: string | null;
  recoveredAt: number | null;
  report: RecoveryReport | null;
}

const EMPTY: BootRecord = { starts: [], version: null, recoveredAt: null, report: null };

function read(store: KeyValueStore): BootRecord {
  try {
    const raw = store.getItem(BOOT_GUARD_KEY);
    if (!raw) return { ...EMPTY, starts: [] };
    const v = JSON.parse(raw) as Partial<BootRecord>;
    return {
      starts: Array.isArray(v.starts) ? v.starts.filter((n) => typeof n === 'number') : [],
      version: typeof v.version === 'string' ? v.version : null,
      recoveredAt: typeof v.recoveredAt === 'number' ? v.recoveredAt : null,
      report:
        v.report && typeof v.report === 'object' && typeof v.report.attempts === 'number'
          ? v.report
          : null,
    };
  } catch {
    return { ...EMPTY, starts: [] };
  }
}

function write(store: KeyValueStore, record: BootRecord): void {
  try {
    store.setItem(BOOT_GUARD_KEY, JSON.stringify(record));
  } catch {
    // Storage blocked: the guard cannot count starts; the station still runs normally.
  }
}

export type BootDecision =
  | { readonly kind: 'continue'; readonly report: RecoveryReport | null }
  | { readonly kind: 'recover'; readonly attempts: number };

/** Record a start of the station app and decide whether to recover from a crash loop. */
export function beginBoot(store: KeyValueStore, version: string, now: number): BootDecision {
  const record = read(store);
  const starts = [...record.starts.filter((t) => now - t >= 0 && now - t < CRASH_WINDOW_MS), now];
  const coolingDown =
    record.recoveredAt !== null && now - record.recoveredAt < RECOVERY_COOLDOWN_MS;
  if (starts.length >= CRASH_LIMIT && !coolingDown) {
    write(store, {
      starts: [],
      version,
      recoveredAt: now,
      report: { attempts: starts.length, version, at: now },
    });
    return { kind: 'recover', attempts: starts.length };
  }
  write(store, { ...record, starts, version });
  return { kind: 'continue', report: record.report };
}

/** The app ran healthily: the starts so far were not crashes. */
export function markHealthy(store: KeyValueStore): void {
  const record = read(store);
  write(store, { ...record, starts: [] });
}

/** The recovery report was handed to the heartbeat queue: forget it. */
export function clearRecoveryReport(store: KeyValueStore): void {
  const record = read(store);
  write(store, { ...record, report: null });
}

export interface RecoveryDeps {
  readonly serviceWorker: Pick<ServiceWorkerContainer, 'getRegistrations'> | null;
  readonly caches: Pick<CacheStorage, 'keys' | 'delete'> | null;
  readonly reload: () => void;
}

/** Station worker caches (workbox precache / runtime). Never IndexedDB (the outbox). */
export function isStationCache(name: string): boolean {
  return /workbox|precache|station/i.test(name);
}

/** Drop the station's service worker and caches, then reload from the server. */
export async function recoverStation(deps: RecoveryDeps): Promise<void> {
  try {
    const regs = (await deps.serviceWorker?.getRegistrations()) ?? [];
    await Promise.all(
      regs
        .filter((r) => {
          try {
            return new URL(r.scope).pathname.startsWith('/station');
          } catch {
            return false;
          }
        })
        .map((r) => r.unregister()),
    );
  } catch {
    // Continue: the cache deletion alone already forces fresh assets.
  }
  try {
    const names = (await deps.caches?.keys()) ?? [];
    await Promise.all(names.filter(isStationCache).map((n) => deps.caches!.delete(n)));
  } catch {
    // Nothing more can be done from the page; the reload still tries the network first.
  }
  deps.reload();
}
