import { randomBytes } from 'node:crypto';
import type { Role } from '@bkl/contracts';
import type { AppConfig } from '../../config.ts';
import {
  credentialValueHash,
  encryptString,
  maskValue,
  randomToken,
  sha256,
} from '../crypto/index.ts';
import type { Db } from '../db/pool.ts';
import { hashPassword } from '../../modules/access/password-hash.ts';
import { generateTotpSecret } from '../../modules/access/totp.ts';

/**
 * Test data factories (IMP-016). They write with the OWNER connection (no RLS) and return plain ids.
 * Never used by production code.
 */

let seq = 0;
const unique = (prefix: string) =>
  `${prefix}${process.pid % 1000}${(++seq).toString(36)}${randomBytes(2).toString('hex')}`;

/** Passwords that satisfy the policy (15+ characters, not common, no login). */
export const STRONG_PASSWORD = 'Velvet-Harbor-Orbit-42';

export async function createCenter(
  db: Db,
  opts: { code?: string; name?: string; timeZone?: string; status?: 'active' | 'inactive' } = {},
): Promise<{ centerId: string; code: string }> {
  const code = (opts.code ?? unique('C'))
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 16);
  const { rows } = await db.query<{ center_id: string }>(
    `INSERT INTO center (center_code, name, time_zone, status) VALUES ($1, $2, $3, $4) RETURNING center_id`,
    [code, opts.name ?? `Center ${code}`, opts.timeZone ?? 'Asia/Dhaka', opts.status ?? 'active'],
  );
  return { centerId: rows[0]!.center_id, code };
}

export async function getProgram(db: Db, code = 'MATH'): Promise<string> {
  const { rows } = await db.query<{ program_id: string }>(
    'SELECT program_id FROM program WHERE program_code = $1',
    [code],
  );
  if (!rows[0]) throw new Error(`program ${code} missing`);
  return rows[0].program_id;
}

export interface TestUser {
  userId: string;
  login: string;
  password: string;
  displayName: string;
  /** Base32 TOTP secret when MFA is enrolled. */
  totpSecret: string | null;
}

export async function createUser(
  db: Db,
  config: AppConfig,
  opts: {
    login?: string;
    password?: string;
    displayName?: string;
    roles?: Array<{ role: Role; centerId?: string | null }>;
    mfa?: boolean;
    mustChangePassword?: boolean;
    status?: 'active' | 'deactivated';
  } = {},
): Promise<TestUser> {
  const login = (opts.login ?? unique('user')).toLowerCase();
  const password = opts.password ?? STRONG_PASSWORD;
  const displayName = opts.displayName ?? 'Test Person';
  const totpSecret = opts.mfa ? generateTotpSecret() : null;
  const { rows } = await db.query<{ user_id: string }>(
    `INSERT INTO staff_user (login, display_name, locale, password_hash, must_change_password, status, deactivated_at)
     VALUES ($1, $2, 'en', $3, $4, $5, CASE WHEN $5 = 'deactivated' THEN now() END) RETURNING user_id`,
    [
      login,
      displayName,
      await hashPassword(password),
      opts.mustChangePassword ?? false,
      opts.status ?? 'active',
    ],
  );
  const userId = rows[0]!.user_id;
  if (totpSecret) {
    await db.query(
      `UPDATE staff_user SET mfa_secret_enc = $2, mfa_enrolled_at = now() WHERE user_id = $1`,
      [
        userId,
        encryptString(
          config.secrets.dataEncryptionKey,
          totpSecret,
          `staff_user.mfa_secret:${userId}`,
        ),
      ],
    );
  }
  for (const r of opts.roles ?? []) {
    await db.query(`INSERT INTO role_assignment (user_id, role, center_id) VALUES ($1, $2, $3)`, [
      userId,
      r.role,
      r.centerId ?? null,
    ]);
  }
  return { userId, login, password, displayName, totpSecret };
}

export async function createDevice(
  db: Db,
  opts: { centerId: string; label?: string; status?: 'pending' | 'active' | 'revoked' },
): Promise<{ deviceId: string; token: string | null }> {
  const status = opts.status ?? 'active';
  const token = status === 'pending' ? null : randomToken(32);
  const { rows } = await db.query<{ device_id: string }>(
    `INSERT INTO device (center_id, label, credential_hash, status, registered_at, revoked_at)
     VALUES ($1, $2, $3, $4, CASE WHEN $4 <> 'pending' THEN now() END, CASE WHEN $4 = 'revoked' THEN now() END)
     RETURNING device_id`,
    [opts.centerId, opts.label ?? 'Front desk', token ? sha256(token) : null, status],
  );
  return { deviceId: rows[0]!.device_id, token };
}

export async function createStudent(
  db: Db,
  opts: {
    centerId: string;
    createdBy: string;
    displayName?: string;
    shortName?: string;
    programCode?: string;
  },
): Promise<{ studentId: string }> {
  const { rows } = await db.query<{ student_id: string }>(
    `INSERT INTO student (display_name, short_display_name, created_by) VALUES ($1, $2, $3) RETURNING student_id`,
    [opts.displayName ?? 'Student Example', opts.shortName ?? 'Student', opts.createdBy],
  );
  const studentId = rows[0]!.student_id;
  await db.query(
    `INSERT INTO student_center_assignment (student_id, center_id, valid_from, created_by)
     VALUES ($1, $2, current_date - 30, $3)`,
    [studentId, opts.centerId, opts.createdBy],
  );
  await db.query(
    `INSERT INTO program_enrollment (student_id, program_id, center_id, start_date, created_by)
     VALUES ($1, $2, $3, current_date - 30, $4)`,
    [studentId, await getProgram(db, opts.programCode ?? 'MATH'), opts.centerId, opts.createdBy],
  );
  return { studentId };
}

export async function createCredential(
  db: Db,
  config: AppConfig,
  opts: {
    studentId: string;
    centerId: string;
    createdBy: string;
    value?: string;
    kind?: 'worksheet_code' | 'student_card';
  },
): Promise<{ credentialId: string; value: string }> {
  const value = opts.value ?? `WS${randomBytes(4).toString('hex').toUpperCase()}`;
  const { rows } = await db.query<{ credential_id: string }>(
    `INSERT INTO scan_credential (value_hash, value_enc, value_masked, kind, status, created_by)
     VALUES ($1, $2, $3, $4, 'active', $5) RETURNING credential_id`,
    [
      credentialValueHash(config.secrets.credentialPepper, value),
      encryptString(config.secrets.dataEncryptionKey, value, 'scan_credential.value'),
      maskValue(value),
      opts.kind ?? 'worksheet_code',
      opts.createdBy,
    ],
  );
  const credentialId = rows[0]!.credential_id;
  await db.query(
    `INSERT INTO credential_assignment (credential_id, student_id, center_id, reason, assigned_by)
     VALUES ($1, $2, $3, 'issued', $4)`,
    [credentialId, opts.studentId, opts.centerId, opts.createdBy],
  );
  return { credentialId, value };
}
