import { hash, verify } from '@node-rs/argon2';
import { randomToken } from '../../core/crypto/index.ts';

/**
 * Argon2id password hashing (FR-076, SEC-011). Parameters follow the OWASP minimum for Argon2id
 * (m = 19 MiB, t = 2, p = 1). The PHC string stores the parameters, so they can be raised later and
 * old hashes keep verifying (rehash on next successful sign-in).
 */
export const ARGON2_OPTIONS = {
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
  outputLen: 32,
} as const;

export function hashPassword(password: string): Promise<string> {
  return hash(password.normalize('NFKC'), ARGON2_OPTIONS);
}

export async function verifyPassword(phc: string, password: string): Promise<boolean> {
  try {
    return await verify(phc, password.normalize('NFKC'));
  } catch {
    return false;
  }
}

/** True when the stored hash uses weaker parameters than the current policy. */
export function needsRehash(phc: string): boolean {
  const m = /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$/.exec(phc);
  if (!m) return true;
  return (
    Number(m[1]) < ARGON2_OPTIONS.memoryCost ||
    Number(m[2]) < ARGON2_OPTIONS.timeCost ||
    Number(m[3]) !== ARGON2_OPTIONS.parallelism
  );
}

let dummyHash: Promise<string> | null = null;

/**
 * Verify against a throw-away hash so that an unknown login costs the same time as a wrong password
 * (no account enumeration through timing, SEC-012).
 */
export async function dummyVerify(password: string): Promise<void> {
  dummyHash ??= hashPassword(randomToken(24));
  await verifyPassword(await dummyHash, password);
}
