import { createCipheriv, randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { ConfigError, loadConfig } from '../../config.ts';
import {
  constantTimeEqual,
  credentialValueHash,
  credentialValueHashCandidates,
  dataKeyId,
  decryptString,
  encryptString,
  envelopeKeyId,
  maskValue,
  pepperId,
  previousKeysOf,
  randomDigits,
  randomToken,
  registerKeyRing,
  rosterValueHash,
} from './index.ts';

/** A ciphertext in the pre-versioning envelope v1: [1 | iv | tag | ciphertext]. */
function legacyV1(key: Buffer, plaintext: string, aad: string): Buffer {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key, iv);
  c.setAAD(Buffer.from(aad, 'utf8'));
  const ct = Buffer.concat([c.update(plaintext, 'utf8'), c.final()]);
  return Buffer.concat([Buffer.from([1]), iv, c.getAuthTag(), ct]);
}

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

  describe('OPS-012 key versioning and rotation window', () => {
    it('writes envelope v2 carrying the key id, which never reveals the key', () => {
      const k = randomBytes(32);
      const blob = encryptString(k, 'WS0001', 'scan_credential.value');
      expect(blob[0]).toBe(2);
      expect(envelopeKeyId(blob)).toBe(dataKeyId(k));
      expect(dataKeyId(k)).toMatch(/^[0-9a-f]{16}$/);
      expect(k.toString('hex')).not.toContain(dataKeyId(k));
      // Data key ids and pepper ids are domain-separated.
      expect(pepperId(k)).not.toBe(dataKeyId(k));
      expect(() => envelopeKeyId(Buffer.from([9, 1, 2]))).toThrow(
        'Unsupported ciphertext envelope',
      );
    });

    it('reads legacy v1 envelopes with the current key and, in the window, with the previous key', () => {
      const oldKey = randomBytes(32);
      const newKey = randomBytes(32);
      const v1 = legacyV1(oldKey, 'secret-1', 'a');
      expect(envelopeKeyId(v1)).toBeNull();
      expect(decryptString(oldKey, v1, 'a')).toBe('secret-1');
      expect(() => decryptString(newKey, v1, 'a')).toThrow();
      registerKeyRing(newKey, [oldKey]);
      expect(decryptString(newKey, v1, 'a')).toBe('secret-1');
      expect(() => decryptString(newKey, v1, 'b')).toThrow();
    });

    it('decrypts with the key named by the envelope; unknown key ids fail closed', () => {
      const oldKey = randomBytes(32);
      const newKey = randomBytes(32);
      const old = encryptString(oldKey, 'totp-seed', 'staff_user.mfa_secret:u1');
      expect(() => decryptString(newKey, old, 'staff_user.mfa_secret:u1')).toThrow(
        `No configured data encryption key has key id ${dataKeyId(oldKey)}`,
      );
      registerKeyRing(newKey, [oldKey]);
      expect(decryptString(newKey, old, 'staff_user.mfa_secret:u1')).toBe('totp-seed');
      // New ciphertexts always use the current key.
      expect(envelopeKeyId(encryptString(newKey, 'x', 'a'))).toBe(dataKeyId(newKey));
      // Closing the window: the previous key is no longer accepted.
      registerKeyRing(newKey, []);
      expect(() => decryptString(newKey, old, 'staff_user.mfa_secret:u1')).toThrow();
      // A copied Buffer carries no ring.
      registerKeyRing(newKey, [oldKey]);
      expect(previousKeysOf(Buffer.from(newKey))).toEqual([]);
    });

    it('returns lookup hashes for the current pepper first, then the previous pepper', () => {
      const oldPepper = randomBytes(32);
      const newPepper = randomBytes(32);
      expect(credentialValueHashCandidates(newPepper, 'WS1')).toEqual([
        credentialValueHash(newPepper, 'WS1'),
      ]);
      registerKeyRing(newPepper, [oldPepper, newPepper]);
      const hashes = credentialValueHashCandidates(newPepper, 'WS1');
      expect(hashes).toHaveLength(2);
      expect(hashes[0]!.equals(credentialValueHash(newPepper, 'WS1'))).toBe(true);
      expect(hashes[1]!.equals(credentialValueHash(oldPepper, 'WS1'))).toBe(true);
    });

    it('loadConfig registers *_PREVIOUS as the rotation window and refuses a previous equal to the current', () => {
      const b64 = () => randomBytes(32).toString('base64');
      const base = {
        NODE_ENV: 'test',
        BASE_URL: 'http://localhost:3000',
        DATABASE_URL: 'postgres://localhost/x',
        SESSION_SECRET: b64(),
        CREDENTIAL_PEPPER: b64(),
        DATA_ENCRYPTION_KEY: b64(),
      };
      const plain = loadConfig(base);
      expect(plain.secrets.dataEncryptionKeyPrevious).toBeUndefined();
      expect(previousKeysOf(plain.secrets.dataEncryptionKey)).toEqual([]);
      const empty = loadConfig({
        ...base,
        CREDENTIAL_PEPPER_PREVIOUS: '',
        DATA_ENCRYPTION_KEY_PREVIOUS: '',
      });
      expect(empty.secrets.credentialPepperPrevious).toBeUndefined();

      const prevKey = b64();
      const prevPepper = b64();
      const windowed = loadConfig({
        ...base,
        DATA_ENCRYPTION_KEY_PREVIOUS: prevKey,
        CREDENTIAL_PEPPER_PREVIOUS: prevPepper,
      });
      expect(
        windowed.secrets.dataEncryptionKeyPrevious!.equals(Buffer.from(prevKey, 'base64')),
      ).toBe(true);
      expect(previousKeysOf(windowed.secrets.dataEncryptionKey)).toHaveLength(1);
      expect(credentialValueHashCandidates(windowed.secrets.credentialPepper, 'WS1')).toHaveLength(
        2,
      );

      expect(() =>
        loadConfig({ ...base, DATA_ENCRYPTION_KEY_PREVIOUS: base.DATA_ENCRYPTION_KEY }),
      ).toThrow(ConfigError);
      expect(() =>
        loadConfig({ ...base, CREDENTIAL_PEPPER_PREVIOUS: base.CREDENTIAL_PEPPER }),
      ).toThrow(/CREDENTIAL_PEPPER_PREVIOUS: must differ/);
      // Wrong size and placeholders are refused; the message never contains the value.
      const short = randomBytes(16).toString('base64');
      let message = '';
      try {
        loadConfig({ ...base, DATA_ENCRYPTION_KEY_PREVIOUS: short });
      } catch (err) {
        message = (err as Error).message;
      }
      expect(message).toContain('DATA_ENCRYPTION_KEY_PREVIOUS');
      expect(message).not.toContain(short);
      expect(() => loadConfig({ ...base, CREDENTIAL_PEPPER_PREVIOUS: 'replace-me' })).toThrow(
        ConfigError,
      );
    });
  });
});
