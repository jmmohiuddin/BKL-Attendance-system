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
const ENVELOPE_VERSION = 1;

/**
 * AES-256-GCM encryption. Output layout: [version(1) | iv(12) | tag(16) | ciphertext]. `aad` binds the
 * ciphertext to its context (e.g. 'scan_credential.value') so blobs cannot be swapped between columns.
 */
export function encrypt(key: Buffer, plaintext: string | Buffer, aad: string): Buffer {
  if (key.length !== 32) throw new Error('AES-256-GCM key must be 32 bytes');
  const iv = randomBytes(GCM_IV_BYTES);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(aad, 'utf8'));
  const ct = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([Buffer.from([ENVELOPE_VERSION]), iv, tag, ct]);
}

export function decrypt(key: Buffer, blob: Buffer, aad: string): Buffer {
  if (key.length !== 32) throw new Error('AES-256-GCM key must be 32 bytes');
  if (blob.length < 1 + GCM_IV_BYTES + GCM_TAG_BYTES || blob[0] !== ENVELOPE_VERSION) {
    throw new Error('Unsupported ciphertext envelope');
  }
  const iv = blob.subarray(1, 1 + GCM_IV_BYTES);
  const tag = blob.subarray(1 + GCM_IV_BYTES, 1 + GCM_IV_BYTES + GCM_TAG_BYTES);
  const ct = blob.subarray(1 + GCM_IV_BYTES + GCM_TAG_BYTES);
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAAD(Buffer.from(aad, 'utf8'));
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ct), decipher.final()]);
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
