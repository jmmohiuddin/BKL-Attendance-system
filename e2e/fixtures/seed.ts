import { readFile } from 'node:fs/promises';
import type { RunSecrets } from '../../tools/testdata/src/generate.ts';
import { SECRETS_FILE } from './env.ts';

/**
 * The synthetic data set seeded by fixtures/start-api.ts (DOC-035 D-1: two centers, every role).
 * Read from the private secrets file of this run; values are never logged or attached to reports.
 */
let cached: RunSecrets | null = null;

export async function seededRun(): Promise<RunSecrets> {
  cached ??= JSON.parse(await readFile(SECRETS_FILE, 'utf8')) as RunSecrets;
  return cached;
}

export type StaffRole =
  'hq_admin' | 'hq_viewer' | 'auditor' | 'technical_admin' | 'center_lead' | 'center_staff';

export interface StaffAccount {
  login: string;
  password: string;
  totpSecret: string;
  role: string;
  centerCode: string | null;
}

/** First active synthetic account with this role (optionally at a given center). */
export async function staffAccount(role: StaffRole, centerCode?: string): Promise<StaffAccount> {
  const run = await seededRun();
  const s = run.staff.find(
    (x) =>
      x.role === role &&
      !x.login.endsWith('-x') &&
      (centerCode === undefined || x.centerCode === centerCode),
  );
  if (!s) throw new Error(`no synthetic ${role} account${centerCode ? ` at ${centerCode}` : ''}`);
  return { ...s, password: run.password };
}
