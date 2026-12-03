import { randomInt } from 'node:crypto';
import {
  checkCharacterFor,
  checkScanValuePattern,
  scanValuePatternFromSettings,
  validateScanValue,
  type ScanPatternSettings,
  type ScanValuePattern,
  type ScanValueRejection,
} from '@bkl/domain';
import type { AppConfig } from '../../config.ts';
import {
  credentialValueHash,
  credentialValueHashCandidates,
  decryptString,
  encryptString,
  maskValue,
} from '../../core/crypto/index.ts';
import { AppError, unprocessable } from '../../core/errors/problem.ts';

/**
 * Credential value handling (FR-003, FR-064, FR-068, IMP-016, SEC-005).
 *
 *  - Values are normalised with the center's configured scan pattern (the same `validateScanValue`
 *    the scan pipeline uses), so a code linked here hashes exactly like the same code scanned at a
 *    station of that center.
 *  - Stored as HMAC-SHA256(pepper, value) (unique for all time) plus AES-256-GCM ciphertext; only the
 *    last 3 characters are ever logged or listed (API-017).
 *  - Opaque cards carry at least 64 random bits and no name, birth date, center or sequence (FR-068).
 */

export const CREDENTIAL_VALUE_AAD = 'scan_credential.value';
/** Minimum randomness of a generated card (FR-068). */
export const OPAQUE_MIN_BITS = 64;

/** Crockford base32 (no I, L, O, U): unambiguous when typed from a printed card. */
const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const DIGITS = '0123456789';

export function patternFromSettings(setting: ScanPatternSettings): ScanValuePattern {
  const pattern = scanValuePatternFromSettings(setting);
  const issues = checkScanValuePattern(pattern);
  if (issues.length > 0) {
    throw unprocessable(
      'The center scan pattern is not usable; ask the administrator to correct it',
      issues.map((i) => ({ path: `settings.scan_pattern.${i.field}`, message: i.message })),
      'scan_pattern_invalid',
    );
  }
  return pattern;
}

/** Pattern for typed or printed values: the scanner prefix/suffix are not part of what is typed. */
export function withoutAffixes(pattern: ScanValuePattern): ScanValuePattern {
  const { prefix: _p, suffix: _s, ...rest } = pattern;
  return rest;
}

export type NormaliseResult =
  { ok: true; value: string } | { ok: false; reason: ScanValueRejection };

export function normaliseValue(
  pattern: ScanValuePattern,
  raw: string,
  input: 'scanned' | 'typed',
): NormaliseResult {
  return validateScanValue(raw, input === 'typed' ? withoutAffixes(pattern) : pattern);
}

/** Normalise or throw 422 with the FR-003 rejection reason. */
export function normaliseOrThrow(
  pattern: ScanValuePattern,
  raw: string,
  input: 'scanned' | 'typed',
  path = 'value',
): string {
  const r = normaliseValue(pattern, raw, input);
  if (!r.ok) {
    throw unprocessable(
      'The code does not match the configured code format',
      [{ path, message: 'Invalid code format', code: r.reason }],
      'invalid_code_format',
    );
  }
  return r.value;
}

function randomString(alphabet: string, length: number): string {
  let out = '';
  for (let i = 0; i < length; i++) out += alphabet[randomInt(alphabet.length)];
  return out;
}

/**
 * Generate an opaque random value that the center's pattern accepts (FR-068). Tries an unambiguous
 * base32 alphabet, then digits; appends the configured check character. Throws 422 when the pattern
 * cannot hold 64 random bits.
 */
export function generateOpaqueValue(pattern: ScanValuePattern): string {
  const scheme = pattern.checkDigit ?? 'none';
  const printable = withoutAffixes(pattern);
  const alphabets = scheme === 'luhn' ? [DIGITS] : [CROCKFORD, DIGITS];
  for (const alphabet of alphabets) {
    const bitsPerChar = Math.log2(alphabet.length);
    const checkLen = scheme === 'none' ? 0 : 1;
    const bodyLen = Math.max(
      Math.ceil(OPAQUE_MIN_BITS / bitsPerChar),
      pattern.minLength - checkLen,
    );
    if (bodyLen + checkLen > pattern.maxLength) continue;
    for (let attempt = 0; attempt < 5; attempt++) {
      const body = randomString(alphabet, bodyLen);
      const candidate = scheme === 'none' ? body : body + checkCharacterFor(body, scheme);
      const r = validateScanValue(candidate, printable);
      if (r.ok) return r.value;
    }
  }
  throw unprocessable(
    'Opaque cards cannot be generated with the configured code format',
    [
      {
        path: 'generate',
        message: 'Pattern cannot hold 64 random bits',
        code: 'pattern_incompatible',
      },
    ],
    'pattern_incompatible',
  );
}

export interface StoredValue {
  hash: Buffer;
  enc: Buffer;
  masked: string;
}

export function protectValue(config: AppConfig, value: string): StoredValue {
  return {
    hash: credentialValueHash(config.secrets.credentialPepper, value),
    enc: encryptString(config.secrets.dataEncryptionKey, value, CREDENTIAL_VALUE_AAD),
    masked: maskValue(value),
  };
}

export function hashValue(config: AppConfig, value: string): Buffer {
  return credentialValueHash(config.secrets.credentialPepper, value);
}

/**
 * Hashes to look a value up by: the current pepper's hash, then (only during a pepper rotation
 * window, CREDENTIAL_PEPPER_PREVIOUS) the previous pepper's hash. Use with `value_hash = ANY(...)`.
 */
export function hashCandidates(config: AppConfig, value: string): Buffer[] {
  return credentialValueHashCandidates(config.secrets.credentialPepper, value);
}

export function revealValue(config: AppConfig, enc: Buffer): string {
  return decryptString(config.secrets.dataEncryptionKey, enc, CREDENTIAL_VALUE_AAD);
}

/** Map a unique violation on insert (value hash or the reserved test-card trigger) to 409. */
export function credentialInsertConflict(err: unknown): AppError | null {
  const e = err as { code?: string; constraint?: string };
  if (e?.code !== '23505') return null;
  if (e.constraint === 'scan_credential_value_hash_key') {
    return new AppError('conflict', {
      detail: 'This code is already used',
      code: 'credential_value_in_use',
      errors: [
        { path: 'value', message: 'This code is already used', code: 'credential_value_in_use' },
      ],
    });
  }
  return new AppError('conflict', {
    detail: 'This code is reserved and cannot be linked to a student',
    code: 'credential_value_reserved',
    errors: [{ path: 'value', message: 'Reserved code', code: 'credential_value_reserved' }],
  });
}
