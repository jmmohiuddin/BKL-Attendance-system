/**
 * Persistent storage request and storage health (FR-096, NFR-026, NFR-091, TC-RES-012).
 *
 * The station asks the browser to make its storage persistent (`navigator.storage.persist()`), so
 * the outbox is not evicted under storage pressure, and shows the answer to staff. A refused
 * request, a very small quota (typical of private/incognito windows) or a failed write probe is
 * reported as an unsupported storage mode (NFR-091).
 */

export interface StorageHealth {
  /** True when persistence is granted; null when the browser has no StorageManager. */
  readonly persisted: boolean | null;
  readonly usage: number | null;
  readonly quota: number | null;
  /** Heuristic: private windows get a small, non-persistable quota. */
  readonly suspectedPrivateMode: boolean;
}

/** Below this quota the window is treated as private / ephemeral (Chromium incognito ~100 MB). */
export const PRIVATE_MODE_QUOTA_BYTES = 120 * 1024 * 1024;

interface StorageManagerLike {
  persisted?: () => Promise<boolean>;
  persist?: () => Promise<boolean>;
  estimate?: () => Promise<{ usage?: number; quota?: number }>;
}

function storageManager(): StorageManagerLike | null {
  const nav = globalThis.navigator as (Navigator & { storage?: StorageManagerLike }) | undefined;
  return nav?.storage ?? null;
}

/** Request persistence (once per start) and read the estimate. Never throws. */
export async function requestPersistence(
  manager: StorageManagerLike | null = storageManager(),
): Promise<StorageHealth> {
  if (!manager) return { persisted: null, usage: null, quota: null, suspectedPrivateMode: false };
  let persisted: boolean | null = null;
  try {
    persisted = (await manager.persisted?.()) ?? null;
    if (persisted === false && manager.persist) persisted = await manager.persist();
  } catch {
    persisted = false;
  }
  return { ...(await estimate(manager)), persisted };
}

/** Current usage/quota without asking for persistence again. */
export async function readStorageHealth(
  persisted: boolean | null,
  manager: StorageManagerLike | null = storageManager(),
): Promise<StorageHealth> {
  if (!manager) return { persisted, usage: null, quota: null, suspectedPrivateMode: false };
  return { ...(await estimate(manager)), persisted };
}

async function estimate(
  manager: StorageManagerLike,
): Promise<Omit<StorageHealth, 'persisted'>> {
  try {
    const e = (await manager.estimate?.()) ?? {};
    const usage = typeof e.usage === 'number' ? e.usage : null;
    const quota = typeof e.quota === 'number' ? e.quota : null;
    return {
      usage,
      quota,
      suspectedPrivateMode: quota !== null && quota > 0 && quota < PRIVATE_MODE_QUOTA_BYTES,
    };
  } catch {
    return { usage: null, quota: null, suspectedPrivateMode: false };
  }
}

/** Storage used as a percentage of the quota (for the offline_queue_warn_pct warning). */
export function usagePercent(health: StorageHealth): number | null {
  if (health.usage === null || health.quota === null || health.quota <= 0) return null;
  return Math.round((health.usage / health.quota) * 1000) / 10;
}

/** True for the DOMException a full disk / exhausted quota raises (TC-RES-012). */
export function isQuotaError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'name' in err &&
    (err as { name: unknown }).name === 'QuotaExceededError'
  );
}
