/**
 * Canonical JSON (sorted object keys, no whitespace) used for hashing audit rows and idempotency
 * fingerprints. Values must already be JSON-compatible (Dates are converted to ISO strings).
 */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(
    sortValue(value === undefined ? null : JSON.parse(JSON.stringify(value) ?? 'null')),
  );
}

function sortValue(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(sortValue);
  if (v !== null && typeof v === 'object') {
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(v).sort()) out[k] = sortValue((v as Record<string, unknown>)[k]);
    return out;
  }
  return v;
}

/** JSON round-trip so that stored jsonb and hashed content are identical. */
export function toJsonValue(value: unknown): unknown {
  if (value === undefined || value === null) return null;
  return JSON.parse(JSON.stringify(value)) as unknown;
}
