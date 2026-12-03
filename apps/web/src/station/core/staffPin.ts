import type { StaffPinRecord } from '../storage/types.ts';

/**
 * Station staff PIN (Track 13 §15, INT-12) - kept as a station-local secret only.
 *
 * FR-012 (REG-002): staff mode is reached ONLY through authenticated staff sign-in
 * (api/staffAuth.ts); the PIN is no longer a way into staff mode. It is still chosen at enrolment
 * and stored only as a PBKDF2-SHA-256 hash with a random salt in the station's IndexedDB (never
 * sent anywhere), so that a BKL-approved PIN fallback for offline staff mode can be switched on by
 * a center setting without re-enrolling stations (see project-memory/COMPLETENESS_AUDIT.md FR-012).
 * Verification keeps the five-tries / five-minutes lock.
 */

export const PIN_MIN_LENGTH = 6;
export const PIN_MAX_LENGTH = 12;
export const PIN_ITERATIONS = 150_000;
export const PIN_MAX_ATTEMPTS = 5;
export const PIN_LOCK_MS = 5 * 60_000;

export function isValidPinFormat(pin: string): boolean {
  return new RegExp(`^\\d{${PIN_MIN_LENGTH},${PIN_MAX_LENGTH}}$`).test(pin);
}

function toB64(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

function fromB64(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function derive(pin: string, salt: Uint8Array<ArrayBuffer>, iterations: number) {
  const subtle = globalThis.crypto.subtle;
  const key = await subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    key,
    256,
  );
  return new Uint8Array(bits);
}

export async function hashPin(pin: string, iterations = PIN_ITERATIONS): Promise<StaffPinRecord> {
  if (!isValidPinFormat(pin)) throw new RangeError('PIN must be 6-12 digits');
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(new ArrayBuffer(16)));
  const hash = await derive(pin, salt, iterations);
  return {
    saltB64: toB64(salt),
    hashB64: toB64(hash),
    iterations,
    failedAttempts: 0,
    lockedUntil: null,
  };
}

export type PinCheck =
  | { readonly ok: true; readonly record: StaffPinRecord }
  | { readonly ok: false; readonly locked: boolean; readonly record: StaffPinRecord };

export function isLocked(record: StaffPinRecord, now: number): boolean {
  return record.lockedUntil !== null && Date.parse(record.lockedUntil) > now;
}

/** Verify a PIN; returns the updated record (attempt counter / lock) to store. */
export async function verifyPin(
  record: StaffPinRecord,
  pin: string,
  now: number = Date.now(),
): Promise<PinCheck> {
  if (isLocked(record, now)) return { ok: false, locked: true, record };
  const expected = fromB64(record.hashB64);
  const actual = isValidPinFormat(pin)
    ? await derive(pin, fromB64(record.saltB64), record.iterations)
    : new Uint8Array(expected.length);
  let diff = expected.length === actual.length ? 0 : 1;
  for (let i = 0; i < expected.length; i++) diff |= (expected[i] ?? 0) ^ (actual[i] ?? 0);
  if (diff === 0 && isValidPinFormat(pin)) {
    return { ok: true, record: { ...record, failedAttempts: 0, lockedUntil: null } };
  }
  const failedAttempts = record.failedAttempts + 1;
  const lock = failedAttempts >= PIN_MAX_ATTEMPTS;
  return {
    ok: false,
    locked: lock,
    record: {
      ...record,
      failedAttempts: lock ? 0 : failedAttempts,
      lockedUntil: lock ? new Date(now + PIN_LOCK_MS).toISOString() : record.lockedUntil,
    },
  };
}
