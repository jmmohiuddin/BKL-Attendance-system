/**
 * Per-browser preferences (language before sign-in, selected center, sidebar state). Never used
 * for attendance data or anything that must be shared or persist reliably. Every access is
 * guarded because storage can be blocked (private mode, policies).
 */
export function readPreference(key: string): string | null {
  try {
    return globalThis.localStorage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

export function writePreference(key: string, value: string | null): void {
  try {
    if (value === null) globalThis.localStorage?.removeItem(key);
    else globalThis.localStorage?.setItem(key, value);
  } catch {
    // Storage unavailable: the preference simply is not remembered on this browser.
  }
}

export const PREF_LOCALE = 'bkl.locale';
export const PREF_SIDEBAR = 'bkl.sidebar';
export const prefCenterKey = (userId: string) => `bkl.center.${userId}`;
