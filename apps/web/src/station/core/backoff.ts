/**
 * Exponential backoff with full jitter for station retries (FR-099 "batches with backoff",
 * NFR-014). `attempt` starts at 1 for the first retry.
 */
export function backoffDelayMs(
  attempt: number,
  baseMs: number,
  maxMs: number,
  random: () => number = Math.random,
): number {
  const exp = Math.min(maxMs, baseMs * 2 ** Math.max(0, attempt - 1));
  // Full jitter, but never below half the step so retries do not bunch up at zero.
  return Math.round(exp / 2 + random() * (exp / 2));
}

/** Delay from a 429/503 `Retry-After` value in seconds, capped. */
export function retryAfterDelayMs(
  retryAfterS: number | undefined,
  fallbackMs: number,
  maxMs: number,
) {
  if (retryAfterS === undefined || !Number.isFinite(retryAfterS) || retryAfterS < 0)
    return fallbackMs;
  return Math.min(maxMs, Math.round(retryAfterS * 1000));
}
