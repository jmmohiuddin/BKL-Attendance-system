import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';

/**
 * Cryptographic helpers (IMP-007, IMP-016, DOC-017 §11). Keys and peppers come from the environment
 * (AppConfig.secrets) and are never stored in the database.
 */

export function sha256(data: string | Buffer): Buffer {
  return createHash('sha256').update(data).digest();
}

export function sha256Hex(data: string | Buffer): string {
  return createHash('sha256').update(data).digest('hex');
}

export function hmacSha256(key: Buffer, data: string | Buffer): Buffer {
  return createHmac('sha256', key).update(data).digest();
}

/**
 * Credential value hash: HMAC-SHA256(pepper, value) over the already-normalised value
 * (scan_credential.value_hash, UNIQUE for all time). 32 bytes.
 */
export function credentialValueHash(pepper: Buffer, normalisedValue: string): Buffer {
  return hmacSha256(pepper, `bkl:credential:v1:${normalisedValue}`);
}

/**
 * Roster hash for station offline resolution: HMAC-SHA256(per-center roster salt, value), hex.
 * Uses the roster salt (delivered to the center's stations), never the storage pepper.
 */
export function rosterValueHash(rosterSalt: Buffer, normalisedValue: string): string {
  return createHmac('sha256', rosterSalt).update(normalisedValue).digest('hex');
}

const GCM_IV_BYTES = 12;
const GCM_TAG_BYTES = 16;
/** Envelope v1 (before key versioning): [1 | iv(12) | tag(16) | ciphertext]. Still readable. */
const ENVELOPE_V1 = 1;
/** Envelope v2 (key versioning): [2 | key id(8) | iv(12) | tag(16) | ciphertext]. Always written. */
const ENVELOPE_V2 = 2;
export const KEY_ID_BYTES = 8;

/*
 * Key versioning and rotation (OPS-012, DOC-017 section 11, runbook "Key and pepper rotation").
 *
 * Every key or pepper has a key id: the first 8 bytes of HMAC-SHA256(key, purpose label), shown as
 * hex. It identifies the key without revealing it, so it can be stored with each ciphertext and
 * written to the audit log and to the rotation run table.
 *
 * During a rotation window the configuration holds the current key and the previous one
 * (DATA_ENCRYPTION_KEY_PREVIOUS, CREDENTIAL_PEPPER_PREVIOUS). loadConfig() registers the previous key
 * against the current key object with registerKeyRing(), so that every existing caller that passes
 * `config.secrets.dataEncryptionKey` / `config.secrets.credentialPepper` gets the ring for free:
 *  - decrypt() picks the key named by the ciphertext's key id (current or previous);
 *  - credentialValueHashCandidates() returns the hash under the current pepper first, then under the
 *    previous pepper, so lookups resolve rows that the re-key job has not reached yet.
 * New ciphertexts and new hashes always use the current key. The ring is held in a WeakMap keyed by
 * the key Buffer object: a copied Buffer has no ring (it then behaves as a single key).
 */

const DATA_KEY_LABEL = 'bkl:key-id:data-encryption:v1';
const PEPPER_LABEL = 'bkl:key-id:credential-pepper:v1';

const keyIdCache = new Map<string, WeakMap<Buffer, Buffer>>([
  [DATA_KEY_LABEL, new WeakMap()],
  [PEPPER_LABEL, new WeakMap()],
]);

function rawKeyId(key: Buffer, label: string = DATA_KEY_LABEL): Buffer {
  const cache = keyIdCache.get(label)!;
  let id = cache.get(key);
  if (!id) {
    id = createHmac('sha256', key).update(label).digest().subarray(0, KEY_ID_BYTES);
    cache.set(key, id);
  }
  return id;
}

/** Key id (16 hex characters) of a data encryption key. Safe to log and store. */
export function dataKeyId(key: Buffer): string {
  return rawKeyId(key).toString('hex');
}

/** Key id (16 hex characters) of a credential pepper. Safe to log and store. */
export function pepperId(pepper: Buffer): string {
  return rawKeyId(pepper, PEPPER_LABEL).toString('hex');
}

const previousKeys = new WeakMap<Buffer, readonly Buffer[]>();

/**
 * Register the keys that are still accepted next to `current` during a rotation window (decrypt and
 * hash lookups). Replaces any earlier registration for the same key object. A previous key equal to
 * the current key is ignored.
 */
export function registerKeyRing(current: Buffer, previous: readonly Buffer[]): void {
  previousKeys.set(
    current,
    Object.freeze(previous.filter((k) => !k.equals(current)).map((k) => Buffer.from(k))),
  );
}

/** The previous keys registered for `current` (empty outside a rotation window). */
export function previousKeysOf(current: Buffer): readonly Buffer[] {
  return previousKeys.get(current) ?? [];
}

/**
 * Credential value hashes to look up: the current pepper's hash first, then the previous pepper's
 * hash while a rotation window is open. Queries use `value_hash = ANY(...)`. A row matches at most
 * one candidate (HMAC outputs under different peppers do not collide in practice).
 */
export function credentialValueHashCandidates(pepper: Buffer, normalisedValue: string): Buffer[] {
  return [pepper, ...previousKeysOf(pepper)].map((p) => credentialValueHash(p, normalisedValue));
}

/**
 * AES-256-GCM encryption. Output layout (envelope v2): [2 | key id(8) | iv(12) | tag(16) |
 * ciphertext]. `aad` binds the ciphertext to its context (e.g. 'scan_credential.value') so blobs
 * cannot be swapped between columns.
 */
export function encrypt(key: Buffer, plaintext: string | Buffer, aad: string): Buffer {
  if (key.length !== 32) throw new Error('AES-256-GCM key must be 32 bytes');
  const iv = randomBytes(GCM_IV_BYTES);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(aad, 'utf8'));
  const ct = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([Buffer.from([ENVELOPE_V2]), rawKeyId(key), iv, tag, ct]);
}

/**
 * Key id stored in a ciphertext envelope (hex), or null for a v1 envelope (written before key
 * versioning, always with the key that was current at the time). Throws on an unknown envelope.
 */
export function envelopeKeyId(blob: Buffer): string | null {
  if (blob.length >= 1 + GCM_IV_BYTES + GCM_TAG_BYTES && blob[0] === ENVELOPE_V1) return null;
  if (blob.length >= 1 + KEY_ID_BYTES + GCM_IV_BYTES + GCM_TAG_BYTES && blob[0] === ENVELOPE_V2) {
    return blob.subarray(1, 1 + KEY_ID_BYTES).toString('hex');
  }
  throw new Error('Unsupported ciphertext envelope');
}

function gcmOpen(key: Buffer, body: Buffer, aad: string): Buffer {
  const iv = body.subarray(0, GCM_IV_BYTES);
  const tag = body.subarray(GCM_IV_BYTES, GCM_IV_BYTES + GCM_TAG_BYTES);
  const ct = body.subarray(GCM_IV_BYTES + GCM_TAG_BYTES);
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAAD(Buffer.from(aad, 'utf8'));
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ct), decipher.final()]);
}

/**
 * Decrypt an envelope with `key` or, during a rotation window, with the previous key registered for
 * it (registerKeyRing). A v2 envelope names its key; a v1 envelope is tried with the current key and
 * then with the previous keys (GCM authentication rejects a wrong key).
 */
export function decrypt(key: Buffer, blob: Buffer, aad: string): Buffer {
  if (key.length !== 32) throw new Error('AES-256-GCM key must be 32 bytes');
  const id = envelopeKeyId(blob);
  const ring = [key, ...previousKeysOf(key)];
  if (id === null) {
    const body = blob.subarray(1);
    let lastError: unknown;
    for (const k of ring) {
      try {
        return gcmOpen(k, body, aad);
      } catch (err) {
        lastError = err;
      }
    }
    throw lastError instanceof Error
      ? lastError
      : new Error('Unsupported state or unable to authenticate data');
  }
  const match = ring.find((k) => k.length === 32 && dataKeyId(k) === id);
  if (!match) throw new Error(`No configured data encryption key has key id ${id}`);
  return gcmOpen(match, blob.subarray(1 + KEY_ID_BYTES), aad);
}

export function encryptString(key: Buffer, plaintext: string, aad: string): Buffer {
  return encrypt(key, Buffer.from(plaintext, 'utf8'), aad);
}

export function decryptString(key: Buffer, blob: Buffer, aad: string): string {
  return decrypt(key, blob, aad).toString('utf8');
}

/**
 * Mask a code for display and logs: only the last 3 characters are kept (API-017, DOC-013 21.12
 * value_masked text(8)). Example: 'TEST-QR-1001' -> '•••001'.
 */
export function maskValue(value: string, visible = 3): string {
  const chars = Array.from(value);
  const tail = chars.slice(-visible).join('');
  return `•••${tail}`.slice(0, 8);
}

/** Random URL-safe token (default 32 bytes = 256 bits). */
export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url');
}

/** Numeric one-time code (e.g. station pairing code) with uniform digits. */
export function randomDigits(length: number): string {
  let out = '';
  while (out.length < length) {
    const b = randomBytes(1)[0]!;
    if (b < 250) out += String(b % 10);
  }
  return out;
}

export function constantTimeEqual(a: string | Buffer, b: string | Buffer): boolean {
  const ab = typeof a === 'string' ? Buffer.from(a) : a;
  const bb = typeof b === 'string' ? Buffer.from(b) : b;
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}
