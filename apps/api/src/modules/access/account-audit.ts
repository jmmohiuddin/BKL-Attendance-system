import {
  ACCOUNT_AUDIT_PRIVILEGED_ROLES,
  GENERIC_LOGIN_WORDS,
  roleRequiresMfa,
  type AccountAuditFinding,
  type AccountAuditItem,
  type AccountAuditQuery,
  type AccountAuditResponse,
  type Role,
} from '@bkl/contracts';
import type { Tx } from '../../core/db/tx.ts';

/**
 * Staff account audit (NFR-046 "named accounts and MFA for HQ, admin and support", TC-NFR-014;
 * FR-071, FR-073). One row per account with its current roles, MFA state, last sign-in and password
 * age, plus the findings a reviewer has to act on. Read-only: computed from staff_user and
 * role_assignment, never from session data; no secret, hash or MFA material is selected.
 */

const PRIVILEGED = new Set<Role>(ACCOUNT_AUDIT_PRIVILEGED_ROLES);
const GENERIC = new Set<string>(GENERIC_LOGIN_WORDS);

interface Row {
  user_id: string;
  login: string;
  display_name: string;
  status: 'active' | 'deactivated';
  mfa_enrolled_at: Date | null;
  last_sign_in_at: Date | null;
  password_changed_at: Date;
  must_change_password: boolean;
  created_at: Date;
  roles: Array<{ role: Role; center_id: string | null }>;
}

/**
 * True when the login names no person (FR-071: individual accounts only): every part of the login,
 * split at '.', '_' or '-' and without trailing digits, is a generic word ("admin", "admin2",
 * "center.staff", "hq-admin", "it.support"). A login with a personal part ("tanvir.support") is named.
 */
export function isGenericLogin(login: string): boolean {
  const parts = login
    .toLowerCase()
    .split(/[._-]+/)
    .map((p) => p.replace(/\d+$/, ''))
    .filter((p) => p.length > 0);
  return parts.length > 0 && parts.every((p) => GENERIC.has(p));
}

export function findingsFor(
  row: Row,
  mfaRequired: boolean,
  privileged: boolean,
  now: Date,
  dormantDays: number,
): AccountAuditFinding[] {
  const out: AccountAuditFinding[] = [];
  const mfa = row.mfa_enrolled_at !== null;
  if (mfaRequired && !mfa) out.push('mfa_missing');
  if (privileged && !mfa && !mfaRequired) out.push('privileged_without_mfa');
  if (row.status === 'active') {
    if (row.last_sign_in_at === null) out.push('never_signed_in');
    else if (now.getTime() - row.last_sign_in_at.getTime() > dormantDays * 86_400_000) {
      out.push('dormant');
    }
    if (row.must_change_password) out.push('password_change_pending');
  }
  if (isGenericLogin(row.login)) out.push('generic_login');
  return out;
}

export async function accountAudit(
  tx: Tx,
  query: AccountAuditQuery,
): Promise<AccountAuditResponse> {
  const { rows: nowRows } = await tx.query<{ now: Date }>('SELECT now() AS now');
  const now = nowRows[0]!.now;
  const { rows } = await tx.query<Row>(
    `SELECT u.user_id, u.login, u.display_name, u.status, u.mfa_enrolled_at, u.last_sign_in_at,
            u.password_changed_at, u.must_change_password, u.created_at,
            coalesce(
              (SELECT jsonb_agg(jsonb_build_object('role', ra.role, 'center_id', ra.center_id)
                                ORDER BY ra.role, ra.center_id NULLS FIRST)
                 FROM role_assignment ra
                WHERE ra.user_id = u.user_id AND ra.valid_from <= now()
                  AND (ra.valid_to IS NULL OR ra.valid_to > now())),
              '[]'::jsonb) AS roles
       FROM staff_user u
      WHERE ($1::boolean OR u.status = 'active')
      ORDER BY u.login, u.user_id`,
    [query.include_deactivated === true],
  );

  const items: AccountAuditItem[] = [];
  for (const r of rows) {
    const privileged = r.roles.some((ra) => PRIVILEGED.has(ra.role));
    if (query.scope === 'privileged' && !privileged) continue;
    const mfaRequired = r.roles.some((ra) => roleRequiresMfa(ra.role));
    items.push({
      user_id: r.user_id,
      login: r.login,
      display_name: r.display_name,
      status: r.status,
      roles: r.roles,
      privileged,
      mfa_required: mfaRequired,
      mfa_enrolled: r.mfa_enrolled_at !== null,
      mfa_enrolled_at: r.mfa_enrolled_at?.toISOString() ?? null,
      last_sign_in_at: r.last_sign_in_at?.toISOString() ?? null,
      password_changed_at: r.password_changed_at.toISOString(),
      must_change_password: r.must_change_password,
      created_at: r.created_at.toISOString(),
      findings: findingsFor(r, mfaRequired, privileged, now, query.dormant_days),
    });
  }

  return {
    generated_at: now.toISOString(),
    scope: query.scope,
    dormant_days: query.dormant_days,
    summary: {
      accounts: items.length,
      mfa_required: items.filter((i) => i.mfa_required).length,
      mfa_enrolled: items.filter((i) => i.mfa_enrolled).length,
      compliant: items.filter((i) => i.findings.length === 0).length,
      with_findings: items.filter((i) => i.findings.length > 0).length,
    },
    items,
  };
}
