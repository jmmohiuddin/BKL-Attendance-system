/**
 * Service worker registration for the station only (IMP-014). The worker (station-sw.js) is
 * scoped to /station/ so staff pages are never served from a cache. Called from main.tsx when the
 * app starts on a /station/ URL. The station agent may call `updateStationServiceWorker` to apply
 * an update at a quiet moment.
 */
let updateFn: ((reload?: boolean) => Promise<void>) | null = null;

export function isStationPath(pathname: string): boolean {
  return pathname === '/station' || pathname.startsWith('/station/');
}

export async function registerStationServiceWorker(): Promise<void> {
  if (!('serviceWorker' in navigator) || import.meta.env.DEV) return;
  const { registerSW } = await import('virtual:pwa-register');
  updateFn = registerSW({
    immediate: true,
    onRegisterError(error: unknown) {
      console.error('Station service worker registration failed', error);
    },
  });
}

export async function updateStationServiceWorker(): Promise<void> {
  if (updateFn) await updateFn(true);
}
