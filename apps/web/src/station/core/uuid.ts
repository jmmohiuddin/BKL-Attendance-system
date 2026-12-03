/**
 * UUIDv7 (RFC 9562 §5.7) generated on the station at capture time (FR-004, IMP-016).
 *
 * Layout: 48-bit Unix milliseconds | version 7 | 12-bit rand_a | variant 10 | 62-bit rand_b.
 * rand_a is used as a counter inside one millisecond (RFC 9562 §6.2 method 1), so identifiers
 * created by one station sort in creation order even when several are made in the same
 * millisecond or the wall clock steps back a little.
 */

export type RandomFill = (bytes: Uint8Array) => Uint8Array;

const defaultRandom: RandomFill = (bytes) => globalThis.crypto.getRandomValues(bytes);

export interface UuidV7Generator {
  (nowMs?: number): string;
}

export function createUuidV7Generator(random: RandomFill = defaultRandom): UuidV7Generator {
  let lastMs = -1;
  let counter = 0;
  return (nowMs = Date.now()) => {
    let ms = Math.floor(nowMs);
    if (ms <= lastMs) {
      counter += 1;
      if (counter > 0xfff) {
        // Counter exhausted inside one millisecond: borrow the next millisecond.
        lastMs += 1;
        counter = 0;
      }
      ms = lastMs;
    } else {
      lastMs = ms;
      const seed = random(new Uint8Array(2));
      // Start the counter in the lower half so it can grow without overflowing at once.
      counter = (((seed[0] ?? 0) << 8) | (seed[1] ?? 0)) & 0x7ff;
    }
    const bytes = new Uint8Array(16);
    let t = ms;
    for (let i = 5; i >= 0; i--) {
      bytes[i] = t % 256;
      t = Math.floor(t / 256);
    }
    bytes[6] = 0x70 | ((counter >> 8) & 0x0f);
    bytes[7] = counter & 0xff;
    const tail = random(new Uint8Array(8));
    bytes[8] = 0x80 | ((tail[0] ?? 0) & 0x3f);
    for (let i = 1; i < 8; i++) bytes[8 + i] = tail[i] ?? 0;
    return formatUuid(bytes);
  };
}

function formatUuid(bytes: Uint8Array): string {
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Milliseconds encoded in a UUIDv7 (for ordering checks and diagnostics). */
export function uuidV7Timestamp(id: string): number {
  const hex = id.replace(/-/g, '').slice(0, 12);
  return Number.parseInt(hex, 16);
}

export const UUID_V7_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** The station's shared generator. */
export const uuidv7: UuidV7Generator = createUuidV7Generator();
