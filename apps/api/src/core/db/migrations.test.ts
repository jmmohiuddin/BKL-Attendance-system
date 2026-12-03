import { describe, expect, it } from 'vitest';
import { SETTINGS, SETTING_KEYS } from '@bkl/contracts';
import { loadMigrationFiles, migrate, schemaStatus } from './migrate.ts';
import { useTestDatabase } from '../testing/app.ts';

/** DOC-013 tables (21.1-21.23). */
const DOC_013_TABLES = [
  'center',
  'program',
  'student',
  'student_center_assignment',
  'program_enrollment',
  'scan_credential',
  'credential_assignment',
  'external_identifier',
  'staff_user',
  'role_assignment',
  'device',
  'raw_scan_event',
  'attendance_event',
  'attendance_session',
  'correction',
  'reporting_period',
  'monthly_summary',
  'configuration',
  'audit_event',
  'audit_digest',
  'export_log',
  'import_batch',
  'outbox',
];

describe('migrations', () => {
  const ctx = useTestDatabase();

  it('creates every DOC-013 table plus the supporting tables', async () => {
    const { rows } = await ctx.ownerDb.query<{ table_name: string }>(
      `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'`,
    );
    const tables = new Set(rows.map((r) => r.table_name));
    expect(DOC_013_TABLES).toHaveLength(23);
    for (const t of DOC_013_TABLES) expect(tables, t).toContain(t);
    for (const t of [
      'staff_session',
      'login_attempt',
      'break_glass_grant',
      'idempotency_key',
      'job',
      'live_feed',
      'correction_approval',
      'roster_secret',
      'roster_version',
      'audit_chain_head',
      'schema_migration',
    ]) {
      expect(tables, t).toContain(t);
    }
  });

  it('reports the schema as current and re-running is a no-op', async () => {
    const status = await schemaStatus((sql) => ctx.ownerDb.query(sql));
    expect(status.current).toBe(true);
    const files = await loadMigrationFiles();
    expect(status.latestApplied).toBe(files.at(-1)!.version);
    const again = await migrate({ connectionString: ctx.database.url });
    expect(again.applied).toEqual([]);
    expect(again.skipped.length).toBe(files.length);
  });

  it('detects a modified migration (checksum mismatch)', async () => {
    await ctx.ownerDb.query(
      `UPDATE schema_migration SET checksum = 'tampered' WHERE version = (SELECT min(version) FROM schema_migration)`,
    );
    try {
      const status = await schemaStatus((sql) => ctx.ownerDb.query(sql));
      expect(status.current).toBe(false);
      expect(status.problem).toMatch(/checksum/i);
    } finally {
      const files = await loadMigrationFiles();
      await ctx.ownerDb.query(`UPDATE schema_migration SET checksum = $1 WHERE version = $2`, [
        files[0]!.checksum,
        files[0]!.version,
      ]);
    }
  });

  it('seeds global configuration equal to the contract defaults', async () => {
    const { rows } = await ctx.ownerDb.query<{ key: string; value: unknown; source: string }>(
      `SELECT key, value, source FROM configuration WHERE center_id IS NULL`,
    );
    const byKey = new Map(rows.map((r) => [r.key, r]));
    for (const key of SETTING_KEYS) {
      const row = byKey.get(key);
      expect(row, key).toBeDefined();
      expect(row!.source).toBe('seed');
      expect(row!.value, key).toEqual(SETTINGS[key].default);
    }
    expect(rows.length).toBe(SETTING_KEYS.length);
  });

  it('seeds the MATH and ENGLISH programs', async () => {
    const { rows } = await ctx.ownerDb.query<{ program_code: string }>(
      'SELECT program_code FROM program ORDER BY 1',
    );
    expect(rows.map((r) => r.program_code)).toEqual(['ENGLISH', 'MATH']);
  });

  it('runs the API as the non-owner role bkl_app without DDL rights', async () => {
    const { rows } = await ctx.appDb.query<{
      current_user: string;
      rolsuper: boolean;
      owner: string;
    }>(
      `SELECT current_user, r.rolsuper, (SELECT tableowner FROM pg_tables WHERE tablename = 'attendance_event') AS owner
         FROM pg_roles r WHERE r.rolname = current_user`,
    );
    expect(rows[0]!.current_user).toBe('bkl_app');
    expect(rows[0]!.rolsuper).toBe(false);
    expect(rows[0]!.owner).not.toBe('bkl_app');
    await expect(ctx.appDb.query('CREATE TABLE bkl_should_fail (id int)')).rejects.toMatchObject({
      code: '42501',
    });
    await expect(ctx.appDb.query('TRUNCATE audit_event')).rejects.toBeTruthy();
  });

  it('creates the roster secret and version rows for a new center', async () => {
    const { rows } = await ctx.ownerDb.query<{ center_id: string }>(
      `INSERT INTO center (center_code, name) VALUES ('MIGTEST', 'Migration test') RETURNING center_id`,
    );
    const id = rows[0]!.center_id;
    const s = await ctx.ownerDb.query('SELECT 1 FROM roster_secret WHERE center_id = $1', [id]);
    const v = await ctx.ownerDb.query('SELECT 1 FROM roster_version WHERE center_id = $1', [id]);
    expect(s.rowCount).toBe(1);
    expect(v.rowCount).toBe(1);
  });
});
