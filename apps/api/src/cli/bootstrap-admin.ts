/**
 * Create the first HQ administrator (DOC-011 deployment step; FR-071, FR-076).
 *
 *   BOOTSTRAP_ADMIN_LOGIN=... BOOTSTRAP_ADMIN_DISPLAY_NAME=... BOOTSTRAP_ADMIN_PASSWORD=... \
 *     pnpm --filter @bkl/api bootstrap:admin
 *
 * Arguments --login/--display-name override the environment; the password is read ONLY from
 * BOOTSTRAP_ADMIN_PASSWORD or, when that is unset, from standard input (never from argv, which is
 * visible in process listings). The account must change its password and enrol MFA at first
 * sign-in. Refuses to run when an active hq_admin already exists unless --force is given.
 */
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';
import { loginSchema } from '@bkl/contracts';
import { writeAudit } from '../core/audit/writer.ts';
import { Db } from '../core/db/pool.ts';
import { SYSTEM_SCOPE, withTransaction } from '../core/db/tx.ts';
import { isGenericLogin } from '../modules/access/account-audit.ts';
import { hashPassword } from '../modules/access/password-hash.ts';
import { checkPassword } from '../modules/access/password-policy.ts';

async function readPasswordFromStdin(): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stderr, terminal: false });
  try {
    process.stderr.write('Initial password (input is read from stdin): ');
    const line = await rl.question('');
    return line.replace(/\r?\n$/, '');
  } finally {
    rl.close();
  }
}

async function main(): Promise<number> {
  const { values } = parseArgs({
    options: {
      login: { type: 'string' },
      'display-name': { type: 'string' },
      force: { type: 'boolean', default: false },
    },
  });
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error('DATABASE_URL must be set');
    return 1;
  }
  const loginRaw = values.login ?? process.env.BOOTSTRAP_ADMIN_LOGIN;
  const displayName = (
    values['display-name'] ??
    process.env.BOOTSTRAP_ADMIN_DISPLAY_NAME ??
    ''
  ).trim();
  const login = loginSchema.safeParse(loginRaw ?? '');
  if (!login.success) {
    console.error('A valid login is required (--login or BOOTSTRAP_ADMIN_LOGIN)');
    return 1;
  }
  // FR-071: the first administrator is a named person too; "admin" or "hq-admin" is refused.
  if (isGenericLogin(login.data)) {
    console.error('The login must name the person; a generic login such as admin is not allowed');
    return 1;
  }
  if (displayName.length < 1 || displayName.length > 120) {
    console.error(
      'A display name of 1-120 characters is required (--display-name or BOOTSTRAP_ADMIN_DISPLAY_NAME)',
    );
    return 1;
  }
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD ?? (await readPasswordFromStdin());
  // The administrator role requires MFA, so the 8-character minimum applies (FR-076).
  const violations = checkPassword(password, { login: login.data, displayName, mfa: true });
  if (violations.length > 0) {
    console.error(`Password rejected by the password policy: ${violations.join(', ')}`);
    return 1;
  }

  const appRole =
    process.env.DATABASE_APP_ROLE === '' ? null : (process.env.DATABASE_APP_ROLE ?? 'bkl_app');
  const db = new Db({ connectionString, appRole, max: 1, applicationName: 'bkl-bootstrap-admin' });
  try {
    const passwordHash = await hashPassword(password);
    const result = await withTransaction(
      db,
      { ...SYSTEM_SCOPE, actor: 'cli:bootstrap-admin' },
      async (tx) => {
        const existing = await tx.query(
          `SELECT 1 FROM role_assignment ra JOIN staff_user u ON u.user_id = ra.user_id
          WHERE ra.role = 'hq_admin' AND u.status = 'active'
            AND ra.valid_from <= now() AND (ra.valid_to IS NULL OR ra.valid_to > now())
          LIMIT 1`,
        );
        if (existing.rows.length > 0 && !values.force)
          return {
            ok: false as const,
            reason: 'an active HQ administrator already exists (use --force to add another)',
          };
        const taken = await tx.query('SELECT 1 FROM staff_user WHERE login = $1', [login.data]);
        if (taken.rows.length > 0)
          return { ok: false as const, reason: 'the login is already in use' };
        const { rows } = await tx.query<{ user_id: string }>(
          `INSERT INTO staff_user (login, display_name, locale, password_hash, must_change_password)
         VALUES ($1, $2, 'bn', $3, true) RETURNING user_id`,
          [login.data, displayName, passwordHash],
        );
        const userId = rows[0]!.user_id;
        const ra = await tx.query<{ role_assignment_id: string }>(
          `INSERT INTO role_assignment (user_id, role, center_id, granted_by) VALUES ($1, 'hq_admin', NULL, NULL)
         RETURNING role_assignment_id`,
          [userId],
        );
        await writeAudit(tx, {
          actorType: 'system',
          actorId: null,
          action: 'user.bootstrap_admin_created',
          objectType: 'staff_user',
          objectId: userId,
          after: {
            login: login.data,
            role: 'hq_admin',
            role_assignment_id: ra.rows[0]!.role_assignment_id,
          },
          ipOrDevice: 'cli',
        });
        return { ok: true as const, userId };
      },
    );
    if (!result.ok) {
      console.error(`Not created: ${result.reason}`);
      return 1;
    }
    console.warn(
      `Created HQ administrator ${login.data} (${result.userId}); password change and MFA enrolment are required at first sign-in.`,
    );
    return 0;
  } finally {
    await db.close();
  }
}

main()
  .then((code) => process.exit(code))
  .catch((err: unknown) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
