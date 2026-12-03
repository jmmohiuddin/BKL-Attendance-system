/**
 * Service worker registration for the station only (IMP-014). The worker (station-sw.js) is
 * scoped to /station/ so staff pages are never served from a cache. Called from main.tsx when the
 * app starts on a /station/ URL.
 *
 * Updates (OPS-015, NFR-092, NFR-094): the worker is registered in *prompt* mode. A new build is
 * downloaded (precached) in the background but does NOT take control by itself; the station's
 * update manager (src/station/core/update.ts) decides when it is safe to apply it (quiet station,
 * outbox flushed, update window) and calls `applyStationUpdate()`, which activates the waiting
 * worker and reloads. The offline outbox lives in IndexedDB, never in the worker cache, so applying
 * an update never loses queued scans.
 */
type UpdateSW = (reloadPage?: boolean) => Promise<void>;

export interface StationUpdateState {
  /** The service worker is registered (production build on a supporting browser). */
  readonly supported: boolean;
  /** A new build is downloaded and waiting to be applied. */
  readonly updateReady: boolean;
  /** Last time the server was asked for a newer build (epoch ms). */
  readonly lastCheckAt: number | null;
}

let updateFn: UpdateSW | null = null;
let registration: ServiceWorkerRegistration | null = null;
let state: StationUpdateState = { supported: false, updateReady: false, lastCheckAt: null };
const listeners = new Set<() => void>();

function setState(next: Partial<StationUpdateState>): void {
  state = { ...state, ...next };
  for (const l of listeners) l();
}

export function isStationPath(pathname: string): boolean {
  return pathname === '/station' || pathname.startsWith('/station/');
}

export async function registerStationServiceWorker(): Promise<void> {
  if (!('serviceWorker' in navigator) || import.meta.env.DEV) return;
  const { registerSW } = await import('virtual:pwa-register');
  updateFn = registerSW({
    immediate: true,
    onNeedRefresh() {
      setState({ updateReady: true });
    },
    onRegisteredSW(_swUrl: string, reg: ServiceWorkerRegistration | undefined) {
      registration = reg ?? null;
      setState({ supported: true, updateReady: Boolean(reg?.waiting) || state.updateReady });
    },
    onRegisterError(error: unknown) {
      console.error('Station service worker registration failed', error);
    },
  });
}

/** Current update state (stable object between changes, for useSyncExternalStore). */
export function stationUpdateState(): StationUpdateState {
  return state;
}

export function subscribeStationUpdate(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Ask the server for a newer build now (a kiosk never navigates, so the browser's own check after
 * navigation does not happen). Resolves true when a check was made.
 */
export async function checkForStationUpdate(): Promise<boolean> {
  if (!registration) return false;
  try {
    await registration.update();
    setState({
      lastCheckAt: Date.now(),
      updateReady: Boolean(registration.waiting) || state.updateReady,
    });
    return true;
  } catch {
    return false;
  }
}

/** Activate the waiting build and reload. Only the station update manager calls this. */
export async function applyStationUpdate(): Promise<void> {
  if (updateFn) await updateFn(true);
}
