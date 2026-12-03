import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { testConfig, useTestDatabase } from '../core/testing/index.ts';
import {
  createCenter,
  createCredential,
  createStudent,
  createUser,
} from '../core/testing/factories.ts';

/**
 * OPS-012 rotate-keys command line: exit codes, JSON reports, and no secret in its output.
 */

const CLI = fileURLToPath(new URL('./rotate-keys.ts', import.meta.url));
const b64 = () => randomBytes(32).toString('base64');

describe('OPS-012 rotate-keys CLI', () => {
  const ctx = useTestDatabase();
  const OLD = { CREDENTIAL_PEPPER: b64(), DATA_ENCRYPTION_KEY: b64() };
  const NEW = { CREDENTIAL_PEPPER: b64(), DATA_ENCRYPTION_KEY: b64() };

  function run(args: string[], env: Record<string, string>) {
    const r = spawnSync(process.execPath, [CLI, ...args], {
      encoding: 'utf8',
      timeout: 60_000,
      env: {
        PATH: process.env.PATH ?? '',
        NODE_ENV: 'test',
        BASE_URL: 'http://localhost:3000',
        DATABASE_URL: ctx.database.url,
        DATABASE_MIGRATION_URL: ctx.database.url,
        SESSION_SECRET: b64(),
        ...env,
      },
    });
    return { code: r.status, stdout: r.stdout, stderr: r.stderr };
  }

  const windowEnv = {
    ...NEW,
    CREDENTIAL_PEPPER_PREVIOUS: OLD.CREDENTIAL_PEPPER,
    DATA_ENCRYPTION_KEY_PREVIOUS: OLD.DATA_ENCRYPTION_KEY,
  };

  it('OPS-012 refuses unknown commands and invalid configuration without echoing values', () => {
    expect(run([], OLD).code).toBe(2);
    expect(run(['explode'], OLD).code).toBe(2);
    const bad = run(['status'], { ...OLD, DATA_ENCRYPTION_KEY_PREVIOUS: OLD.DATA_ENCRYPTION_KEY });
    expect(bad.code).toBe(1);
    expect(bad.stderr).toContain('DATA_ENCRYPTION_KEY_PREVIOUS');
    expect(bad.stderr).not.toContain(OLD.DATA_ENCRYPTION_KEY);
    const target = run(['rotate', '--targets', 'nope'], OLD);
    expect(target.code).toBe(1);
    expect(target.stderr).toContain('Unknown target "nope"');
  });

  it('OPS-012 status, dry run, rotate and verify end to end', async () => {
    const config = testConfig(ctx.database.url, OLD);
    const admin = await createUser(ctx.ownerDb, config, {
      roles: [{ role: 'hq_admin', centerId: null }],
      mfa: true,
    });
    const { centerId } = await createCenter(ctx.ownerDb);
    const { studentId } = await createStudent(ctx.ownerDb, { centerId, createdBy: admin.userId });
    const cred = await createCredential(ctx.ownerDb, config, {
      studentId,
      centerId,
      createdBy: admin.userId,
    });

    const status = run(['status', '--json'], windowEnv);
    expect(status.code).toBe(1);
    const before = JSON.parse(status.stdout) as {
      ok: boolean;
      targets: Record<string, { notCurrentKey: number; staleHash: number }>;
    };
    expect(before.ok).toBe(false);
    expect(before.targets.scan_credential).toMatchObject({ notCurrentKey: 1, staleHash: 1 });

    const dry = run(['rotate', '--dry-run', '--json'], windowEnv);
    expect(dry.code).toBe(0);
    expect(JSON.parse(dry.stdout)).toMatchObject({ dryRun: true, runId: null });

    const rotate = run(['rotate', '--batch-size', '1', '--json'], windowEnv);
    expect(rotate.code).toBe(0);
    expect(JSON.parse(rotate.stdout)).toMatchObject({ completed: true });
    expect(rotate.stderr).toContain('completed');

    const verify = run(['verify'], windowEnv);
    expect(verify.code).toBe(0);
    expect(verify.stderr).toContain('remove the *_PREVIOUS variables');
    const after = run(['verify', '--json'], NEW);
    expect(after.code).toBe(0);

    const output = [status, dry, rotate, verify, after].map((r) => r.stdout + r.stderr).join('\n');
    for (const secret of [...Object.values(OLD), ...Object.values(NEW), cred.value]) {
      expect(output).not.toContain(secret);
    }
    const audits = await ctx.ownerDb.query<{ action: string }>(
      `SELECT DISTINCT action FROM audit_event WHERE action LIKE 'key_rotation.%' ORDER BY action`,
    );
    expect(audits.rows.map((r) => r.action)).toEqual([
      'key_rotation.batch',
      'key_rotation.completed',
      'key_rotation.started',
      'key_rotation.verified',
    ]);
  });

  it('OPS-012 the job refuses to run as the API role', () => {
    const appUrl = new URL(ctx.database.url);
    // A connection that runs as the API role (as DATABASE_URL does) is refused.
    appUrl.searchParams.set('options', '-c role=bkl_app');
    const r = run(['rotate'], { ...NEW, DATABASE_MIGRATION_URL: appUrl.toString() });
    expect(r.code).toBe(1);
    expect(r.stderr).toContain('schema owner');
  });
});
