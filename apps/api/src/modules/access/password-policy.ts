import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH_WITH_MFA,
  PASSWORD_MIN_LENGTH_WITHOUT_MFA,
  type ProblemFieldError,
} from '@bkl/contracts';

/**
 * Password policy (FR-076, NIST SP 800-63B-4 §3.1.1.2): length-based (15+ characters for
 * password-only accounts, 8+ when the account uses MFA; at most 128), no composition rules, every
 * printable character and spaces allowed, checked against a bundled blocklist of common passwords,
 * repetitive/sequential strings and context words (login, display name, product names).
 */

export const COMMON_PASSWORDS_FILE = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../../data/common-passwords.txt',
);

let common: Set<string> | null = null;

export function commonPasswords(): Set<string> {
  if (!common) {
    const text = readFileSync(COMMON_PASSWORDS_FILE, 'utf8');
    common = new Set(
      text
        .split('\n')
        .map((l) => l.trim().toLowerCase())
        .filter((l) => l.length > 0 && !l.startsWith('#')),
    );
  }
  return common;
}

const CONTEXT_WORDS = ['bkl', 'kumon', 'brac', 'attendance', 'password'];

export interface PasswordContext {
  login: string;
  displayName?: string;
  /** True when the account has or must have MFA (lower minimum length). */
  mfa: boolean;
  /** Current password, when known (reuse of the same password is refused). */
  currentPassword?: string;
}

export type PasswordViolation =
  | 'too_short'
  | 'too_long'
  | 'common'
  | 'contains_login'
  | 'contains_name'
  | 'repetitive'
  | 'sequential'
  | 'same_as_current'
  | 'control_characters';

const MESSAGES: Record<PasswordViolation, string> = {
  too_short: 'Password is too short',
  too_long: `Password must be at most ${PASSWORD_MAX_LENGTH} characters`,
  common: 'Password is too common or easy to guess',
  contains_login: 'Password must not contain the login name',
  contains_name: 'Password must not contain your name',
  repetitive: 'Password must not be a repeated character or pattern',
  sequential: 'Password must not be a simple sequence',
  same_as_current: 'New password must differ from the current password',
  control_characters: 'Password must not contain control characters',
};

export function minimumLength(mfa: boolean): number {
  return mfa ? PASSWORD_MIN_LENGTH_WITH_MFA : PASSWORD_MIN_LENGTH_WITHOUT_MFA;
}

/** Strip leading/trailing digits, symbols and whitespace ("Password2024!" -> "password"). */
function core(s: string): string {
  return s.replace(/^[^\p{L}]+/u, '').replace(/[^\p{L}]+$/u, '');
}

function unleet(s: string): string {
  return s
    .replace(/@|4/g, 'a')
    .replace(/3/g, 'e')
    .replace(/[1!|]/g, 'i')
    .replace(/0/g, 'o')
    .replace(/\$|5/g, 's')
    .replace(/7/g, 't');
}

function isRepetitive(s: string): boolean {
  if (s.length === 0) return false;
  if (new Set(s).size <= 2 && s.length >= 6) return true;
  // Whole string is one short unit repeated: "abcabcabc", "1212121212".
  for (let unit = 1; unit <= Math.floor(s.length / 3); unit++) {
    if (s.length % unit !== 0) continue;
    const u = s.slice(0, unit);
    if (u.repeat(s.length / unit) === s) return true;
  }
  return false;
}

function isSequential(s: string): boolean {
  if (s.length < 4) return false;
  if (/^\d+$/.test(s)) {
    // Digit runs wrap around: "1234567890123", "9876543210987".
    const d = [...s].map(Number);
    const step = (d[1]! - d[0]! + 10) % 10;
    if (step !== 1 && step !== 9) return false;
    for (let i = 2; i < d.length; i++) if ((d[i]! - d[i - 1]! + 10) % 10 !== step) return false;
    return true;
  }
  const codes = [...s].map((c) => c.codePointAt(0)!);
  const step = codes[1]! - codes[0]!;
  if (Math.abs(step) !== 1) return false;
  for (let i = 2; i < codes.length; i++) if (codes[i]! - codes[i - 1]! !== step) return false;
  return true;
}

/** Returns all violations (empty when the password is acceptable). */
export function checkPassword(password: string, ctx: PasswordContext): PasswordViolation[] {
  const out: PasswordViolation[] = [];
  const normalized = password.normalize('NFKC');
  const chars = [...normalized].length;

  if (/[\u0000-\u001f\u007f]/.test(normalized)) out.push('control_characters');
  if (chars < minimumLength(ctx.mfa)) out.push('too_short');
  if (chars > PASSWORD_MAX_LENGTH) out.push('too_long');

  const lower = normalized.toLowerCase();
  const compact = lower.replace(/\s+/g, '');
  const list = commonPasswords();
  const candidates = new Set([
    lower,
    compact,
    core(compact),
    unleet(compact),
    core(unleet(compact)),
  ]);
  for (const c of candidates) {
    if (c.length > 0 && (list.has(c) || CONTEXT_WORDS.includes(c))) {
      out.push('common');
      break;
    }
  }

  const login = ctx.login.toLowerCase();
  const loginCore = login.replace(/[^\p{L}\p{N}]/gu, '');
  const compactCore = compact.replace(/[^\p{L}\p{N}]/gu, '');
  if (compact.includes(login) || (loginCore.length >= 3 && compactCore.includes(loginCore))) {
    out.push('contains_login');
  }
  if (ctx.displayName) {
    const parts = ctx.displayName
      .toLowerCase()
      .split(/[\s._-]+/)
      .filter((p) => [...p].length >= 4);
    if (parts.some((p) => compact.includes(p))) out.push('contains_name');
  }
  if (isRepetitive(compact)) out.push('repetitive');
  if (isSequential(compact)) out.push('sequential');
  if (ctx.currentPassword !== undefined && ctx.currentPassword.normalize('NFKC') === normalized) {
    out.push('same_as_current');
  }
  return [...new Set(out)];
}

export function passwordFieldErrors(
  field: string,
  violations: PasswordViolation[],
): ProblemFieldError[] {
  return violations.map((v) => ({ path: field, code: v, message: MESSAGES[v] }));
}
