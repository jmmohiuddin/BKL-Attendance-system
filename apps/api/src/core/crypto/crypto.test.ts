import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  constantTimeEqual,
  credentialValueHash,
  decryptString,
  encryptString,
  maskValue,
  randomDigits,
  randomToken,
  rosterValueHash,
} from './index.ts';

describe('crypto', () => {
  const key = randomBytes(32);

  it('round-trips AES-256-GCM and binds the associated data', () => {
    const blob = encryptString(key, 'TEST-QR-1001', 'scan_credential.value');
    expect(blob.toString('utf8')).not.toContain('TEST-QR-1001');
    expect(decryptString(key, blob, 'scan_credential.value')).toBe('TEST-QR-1001');
    expect(() => decryptString(key, blob, 'staff_user.mfa_secret')).toThrow();
    expect(() => decryptString(randomBytes(32), blob, 'scan_credential.value')).toThrow();
    const tampered = Buffer.from(blob);
    tampered[tampered.length - 1] = tampered[tampered.length - 1]! ^ 1;
    expect(() => decryptString(key, tampered, 'scan_credential.value')).toThrow();
    // Fresh IV per encryption.
    expect(encryptString(key, 'x', 'a').equals(encryptString(key, 'x', 'a'))).toBe(false);
  });

  it('hashes credential values with a pepper (deterministic, 32 bytes)', () => {
    const pepper = randomBytes(32);
    const a = credentialValueHash(pepper, 'WS0001');
    expect(a).toHaveLength(32);
    expect(a.equals(credentialValueHash(pepper, 'WS0001'))).toBe(true);
    expect(a.equals(credentialValueHash(randomBytes(32), 'WS0001'))).toBe(false);
    expect(rosterValueHash(pepper, 'WS0001')).toMatch(/^[0-9a-f]{64}$/);
  });

  it('masks values to the last three characters within 8 characters', () => {
    expect(maskValue('TEST-QR-1001')).toBe('•••001');
    expect(maskValue('AB')).toBe('•••AB');
    expect([...maskValue('x'.repeat(40))].length).toBeLessThanOrEqual(8);
  });

  it('creates random tokens and digit codes', () => {
    expect(randomToken(32)).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(randomToken()).not.toBe(randomToken());
    expect(randomDigits(8)).toMatch(/^\d{8}$/);
    expect(constantTimeEqual('abc', 'abc')).toBe(true);
    expect(constantTimeEqual('abc', 'abd')).toBe(false);
    expect(constantTimeEqual('abc', 'abcd')).toBe(false);
  });
});
