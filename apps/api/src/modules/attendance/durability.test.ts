import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Db } from '../../core/db/pool.ts';
import { SettingsService } from '../../core/settings/service.ts';
import { useTestApp } from '../../core/testing/app.ts';
import {
  createCenter,
  createCredential,
  createDevice,
  createStudent,
  createUser,
} from '../../core/testing/factories.ts';
import { submitScan } from './ingestion.ts';

/**
 * NFR-025 / TC-NFR-008 "Database synchronous commit: always on" (Track 20 DUR-002, IMP-010): a scan
 * is acknowledged to the station only after its transaction is durable. The scan transaction sets
 * synchronous_commit = on itself, so it stays durable even when a database or role default was
 * lowered; and the configuration audit finds no lowered default for the application.
 */

describe('NFR-025 synchronous commit in the scan transaction', () => {
  const ctx = useTestApp();
  let centerId: string;
  let deviceId: string;
  let value: string;
  let fresh: Db;

  beforeAll(async () => {
    const admin = await createUser(ctx.ownerDb, ctx.config, { roles: [{ role: 'hq_admin' }] });
    centerId = (await createCenter(ctx.ownerDb)).centerId;
    deviceId = (await createDevice(ctx.ownerDb, { centerId })).deviceId;
    const { studentId } = await createStudent(ctx.ownerDb, { centerId, createdBy: admin.userId });
    value = (
      await createCredential(ctx.ownerDb, ctx.config, {
        studentId,
        centerId,
        createdBy: admin.userId,
      })
    ).value;
    // Probe: records the synchronous_commit in force when the raw scan row is written (inside the
    // scan transaction, after its SET LOCAL). Test database only.
    await ctx.ownerDb.query(`CREATE TABLE nfr025_probe (scan_id uuid, setting text)`);
    await ctx.ownerDb.query(`GRANT INSERT, SELECT ON nfr025_probe TO bkl_app`);
    await ctx.ownerDb.query(
      `CREATE FUNCTION nfr025_probe_fn() RETURNS trigger LANGUAGE plpgsql AS $$
       BEGIN
         INSERT INTO nfr025_probe VALUES (NEW.scan_id, current_setting('synchronous_commit'));
         RETURN NEW;
       END $$`,
    );
    await ctx.ownerDb.query(
      `CREATE TRIGGER nfr025_probe AFTER INSERT ON raw_scan_event
         FOR EACH ROW EXECUTE FUNCTION nfr025_probe_fn()`,
    );
  });

  afterAll(async () => {
    await fresh?.close();
  });

  it('TC-NFR-008 NFR-025 configuration audit: synchronous_commit is on for the application and nothing lowers it', async () => {
    const { rows } = await ctx.appDb.query<{ setting: string; current_user: string }>(
      `SELECT current_setting('synchronous_commit') AS setting, current_user`,
    );
    expect(rows[0]).toEqual({ setting: 'on', current_user: 'bkl_app' });
    // No per-database or per-role override for this database or the application role.
    const overrides = await ctx.ownerDb.query<{ setconfig: string[] }>(
      `SELECT s.setconfig FROM pg_db_role_setting s
        WHERE (s.setdatabase = (SELECT oid FROM pg_database WHERE datname = current_database())
               OR s.setdatabase = 0)
          AND (s.setrole = 0 OR s.setrole = (SELECT oid FROM pg_roles WHERE rolname = 'bkl_app'))`,
    );
    const lowered = overrides.rows
      .flatMap((r) => r.setconfig)
      .filter((c) => /^synchronous_commit=(off|local)$/i.test(c));
    expect(lowered).toEqual([]);
    // Server-wide durability settings the guarantee relies on.
    const server = await ctx.ownerDb.query<{ name: string; setting: string }>(
      `SELECT name, setting FROM pg_settings WHERE name IN ('synchronous_commit', 'fsync')`,
    );
    expect(Object.fromEntries(server.rows.map((r) => [r.name, r.setting]))).toEqual({
      synchronous_commit: 'on',
      fsync: 'on',
    });
  });

  it('TC-NFR-008 NFR-025 the scan transaction runs with synchronous_commit on even when the database default is off', async () => {
    const dbName = ctx.database.name;
    await ctx.ownerDb.query(`ALTER DATABASE "${dbName}" SET synchronous_commit = off`);
    try {
      // New connections pick up the lowered default.
      fresh = new Db({ connectionString: ctx.database.url, appRole: 'bkl_app', max: 2 });
      const before = await fresh.query<{ s: string }>(
        `SELECT current_setting('synchronous_commit') AS s`,
      );
      expect(before.rows[0]!.s).toBe('off');

      const eventId = randomUUID();
      const result = await submitScan(
        { db: fresh, settings: new SettingsService(fresh), config: ctx.config },
        {
          device: {
            kind: 'device',
            deviceId,
            centerId,
            label: 'Front desk',
            mode: 'keyboard_wedge',
            ip: '127.0.0.1',
          },
          requestId: 'nfr-025',
        },
        {
          event_id: eventId,
          station_id: deviceId,
          occurred_at: new Date().toISOString(),
          sequence: 1,
          value,
        },
      );
      expect(result.outcome).toBe('arrival');
      const probe = await ctx.ownerDb.query<{ setting: string }>(
        'SELECT setting FROM nfr025_probe WHERE scan_id = $1',
        [eventId],
      );
      expect(probe.rows).toEqual([{ setting: 'on' }]);

      // SET LOCAL: the connection is back to its default after the scan transaction.
      const after = await fresh.query<{ s: string }>(
        `SELECT current_setting('synchronous_commit') AS s`,
      );
      expect(after.rows[0]!.s).toBe('off');
    } finally {
      await ctx.ownerDb.query(`ALTER DATABASE "${dbName}" RESET synchronous_commit`);
    }
  });
});
