import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { checkPassword, commonPasswords } from './password-policy.ts';
import { hashPassword, needsRehash, verifyPassword } from './password-hash.ts';

describe('password policy (FR-076, NIST SP 800-63B-4)', () => {
  const ctx = { login: 'rahim.uddin', displayName: 'Rahim Uddin', mfa: false };

  it('bundles a common-password list of at least 10 000 entries', () => {
    const list = commonPasswords();
    expect(list.size).toBeGreaterThanOrEqual(10_000);
    for (const p of ['password', '123456789', 'qwerty123', 'iloveyou', 'bangladesh', 'dhaka2024']) {
      expect(list.has(p), p).toBe(true);
    }
  });

  it('applies length limits by MFA status', () => {
    expect(checkPassword('Tulip river 9', ctx)).toContain('too_short'); // 13 < 15
    expect(checkPassword('Tulip river 9', { ...ctx, mfa: true })).toEqual([]);
    expect(checkPassword('Tulip river 9 lamp', ctx)).toEqual([]);
    expect(checkPassword('x'.repeat(129) + 'Ab1', ctx)).toContain('too_long');
    expect(checkPassword('Short7', { ...ctx, mfa: true })).toContain('too_short');
  });

  it('rejects common and decorated common passwords', () => {
    expect(checkPassword('password123456789', ctx)).toContain('common');
    expect(checkPassword('Password2024!!!!!!', ctx)).toContain('common');
    expect(checkPassword('P@ssw0rd', { ...ctx, mfa: true })).toContain('common');
    expect(checkPassword('qwertyuiop123456', ctx)).toContain('common');
    expect(checkPassword('1234567890123456', ctx)).toContain('sequential');
    expect(checkPassword('9876543210987654', ctx)).toContain('sequential');
  });

  it('TC-SEC-008 FR-076 bundles an offline breach-derived list and refuses breached passwords', () => {
    const breached = readFileSync(
      fileURLToPath(new URL('../../../data/breached-passwords.txt', import.meta.url)),
      'utf8',
    );
    // Provenance header: the sources and their checksums are recorded with the data.
    expect(breached).toMatch(/PwnedPasswordsTop100k/);
    expect(breached).toMatch(/sha256: [0-9a-f]{64}/);
    const list = commonPasswords();
    expect(list.size).toBeGreaterThanOrEqual(100_000);
    for (const p of ['password123', 'qwerty123456']) expect(list.has(p), p).toBe(true);
    const mfa = { ...ctx, mfa: true };
    for (const p of [
      'password123',
      'qwerty123456',
      'Password123',
      'QWERTY123456!',
      'Qwerty123456',
    ]) {
      expect(checkPassword(p, mfa), p).toContain('common');
    }
    // Long passphrases built from ordinary words are still accepted.
    expect(checkPassword('Tulip river 9 lamp', ctx)).toEqual([]);
  });

  it('rejects context words, repetition and sequences', () => {
    expect(checkPassword('rahim.uddin-secure-77', ctx)).toContain('contains_login');
    expect(checkPassword('my name is Rahim forever', ctx)).toContain('contains_name');
    expect(checkPassword('aaaaaaaaaaaaaaaaaa', ctx)).toContain('repetitive');
    expect(checkPassword('abcabcabcabcabcabc', ctx)).toContain('repetitive');
    expect(checkPassword('abcdefghijklmnopq', ctx)).toContain('sequential');
    expect(
      checkPassword('Same old password 1', { ...ctx, currentPassword: 'Same old password 1' }),
    ).toContain('same_as_current');
  });

  it('accepts long passphrases, spaces and any Unicode', () => {
    expect(checkPassword('correct horse battery staple', ctx)).toEqual([]);
    expect(checkPassword('আমার সোনার বাংলা ভালোবাসি', ctx)).toEqual([]);
  });

  it('hashes with Argon2id and verifies', async () => {
    const phc = await hashPassword('correct horse battery staple');
    expect(phc).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(needsRehash(phc)).toBe(false);
    expect(needsRehash('$argon2id$v=19$m=4096,t=3,p=1$abc$def')).toBe(true);
    expect(await verifyPassword(phc, 'correct horse battery staple')).toBe(true);
    expect(await verifyPassword(phc, 'correct horse battery stapler')).toBe(false);
    expect(await verifyPassword('not-a-hash', 'x')).toBe(false);
  });
});
