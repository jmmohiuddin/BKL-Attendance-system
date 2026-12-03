import { describe, expect, it } from 'vitest';
import {
  base32Decode,
  base32Encode,
  generateTotpSecret,
  hotp,
  otpauthUrl,
  totpCode,
  verifyTotp,
} from './totp.ts';

describe('TOTP (RFC 6238 / RFC 4226)', () => {
  const rfcSecret = Buffer.from('12345678901234567890');
  const rfcBase32 = base32Encode(rfcSecret);

  it('matches the RFC 4226 HOTP test vectors', () => {
    const expected = [
      '755224',
      '287082',
      '359152',
      '969429',
      '338314',
      '254676',
      '287922',
      '162583',
      '399871',
      '520489',
    ];
    expected.forEach((code, counter) => expect(hotp(rfcSecret, counter)).toBe(code));
  });

  it('matches the RFC 6238 SHA-1 vectors (last 6 digits)', () => {
    expect(totpCode(rfcBase32, 59_000)).toBe('287082');
    expect(totpCode(rfcBase32, 1_111_111_109_000)).toBe('081804');
    expect(totpCode(rfcBase32, 1_234_567_890_000)).toBe('005924');
    expect(totpCode(rfcBase32, 2_000_000_000_000)).toBe('279037');
  });

  it('round-trips base32', () => {
    expect(base32Encode(Buffer.from('foobar'))).toBe('MZXW6YTBOI');
    expect(base32Decode('MZXW6YTBOI').toString()).toBe('foobar');
    expect(generateTotpSecret()).toMatch(/^[A-Z2-7]{32}$/);
  });

  it('accepts one step of drift, rejects replays and wrong codes', () => {
    const secret = generateTotpSecret();
    const now = 1_800_000_000_000;
    const step = Math.floor(now / 30_000);
    expect(verifyTotp(secret, totpCode(secret, now), null, now)).toBe(step);
    expect(verifyTotp(secret, totpCode(secret, now - 30_000), null, now)).toBe(step - 1);
    expect(verifyTotp(secret, totpCode(secret, now + 30_000), null, now)).toBe(step + 1);
    expect(verifyTotp(secret, totpCode(secret, now - 90_000), null, now)).toBeNull();
    expect(verifyTotp(secret, totpCode(secret, now), step, now)).toBeNull();
    expect(verifyTotp(secret, 'abcdef', null, now)).toBeNull();
  });

  it('builds an otpauth URL for authenticator apps', () => {
    const url = otpauthUrl('BKL Attendance', 'rahim.uddin', 'JBSWY3DPEHPK3PXP');
    expect(url).toBe(
      'otpauth://totp/BKL%20Attendance:rahim.uddin?secret=JBSWY3DPEHPK3PXP&issuer=BKL+Attendance&algorithm=SHA1&digits=6&period=30',
    );
  });
});
