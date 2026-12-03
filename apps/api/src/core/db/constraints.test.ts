import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { testConfig, useTestDatabase } from '../testing/app.ts';
import { createCenter, createDevice, createStudent, createUser } from '../testing/factories.ts';
import { scopeFor, SYSTEM_SCOPE, withTransaction } from './tx.ts';
import type { Db } from './pool.ts';

/**
 * Database guarantees (DOC-013 §15, DATA-012, SEC-015, IMP-008/IMP-009): one open session per
 * student and center, departure after arrival, append-only ledgers for the application role, and
 * center row-level security.
 */

interface Fixture {
  centerA: string;
  centerB: string;
  userId: string;
  studentA: string;
  studentB: string;
  deviceA: string;
}

async function insertArrival(
  db: Db,
  f: Fixture,
  studentId: string,
  centerId: string,
  at: string,
): Promise<string> {
  const { rows } = await db.query<{ attendance_event_id: string }>(
    `INSERT INTO attendance_event (student_id, center_id, type, effective_time, business_date, source, created_by)
     VALUES ($1, $2, 'arrival', $3, ($3::timestamptz AT TIME ZONE 'Asia/Dhaka')::date, 'staff', $4)
     RETURNING attendance_event_id`,
    [studentId, centerId, at, f.userId],
  );
  return rows[0]!.attendance_event_id;
}

describe('database constraints', () => {
  const ctx = useTestDatabase();
  const f = {} as Fixture;

  beforeAll(async () => {
    const config = testConfig(ctx.database.url);
    f.centerA = (await createCenter(ctx.ownerDb)).centerId;
    f.centerB = (await createCenter(ctx.ownerDb)).centerId;
    f.userId = (await createUser(ctx.ownerDb, config, { roles: [{ role: 'hq_admin' }] })).userId;
    f.studentA = (
      await createStudent(ctx.ownerDb, { centerId: f.centerA, createdBy: f.userId })
    ).studentId;
    f.studentB = (
      await createStudent(ctx.ownerDb, { centerId: f.centerB, createdBy: f.userId })
    ).studentId;
    f.deviceA = (await createDevice(ctx.ownerDb, { centerId: f.centerA })).deviceId;
  });

  describe('attendance_session', () => {
    it('allows at most one open session per student and center', async () => {
      const a1 = await insertArrival(ctx.ownerDb, f, f.studentA, f.centerA, '2026-11-02T10:00:00Z');
      const a2 = await insertArrival(ctx.ownerDb, f, f.studentA, f.centerA, '2026-11-02T10:05:00Z');
      await ctx.ownerDb.query(
        `INSERT INTO attendance_session (student_id, center_id, business_date, arrival_event_id, arrival_time)
         VALUES ($1, $2, '2026-11-02', $3, '2026-11-02T10:00:00Z')`,
        [f.studentA, f.centerA, a1],
      );
      await expect(
        ctx.ownerDb.query(
          `INSERT INTO attendance_session (student_id, center_id, business_date, arrival_event_id, arrival_time)
           VALUES ($1, $2, '2026-11-02', $3, '2026-11-02T10:05:00Z')`,
          [f.studentA, f.centerA, a2],
        ),
      ).rejects.toMatchObject({ code: '23505', constraint: 'attendance_session_one_open' });
    });

    it('requires departure after arrival', async () => {
      const arr = await insertArrival(
        ctx.ownerDb,
        f,
        f.studentB,
        f.centerB,
        '2026-11-03T10:00:00Z',
      );
      const { rows } = await ctx.ownerDb.query<{ attendance_event_id: string }>(
        `INSERT INTO attendance_event (student_id, center_id, type, effective_time, business_date, source, created_by)
         VALUES ($1, $2, 'departure', '2026-11-03T09:00:00Z', '2026-11-03', 'staff', $3) RETURNING attendance_event_id`,
        [f.studentB, f.centerB, f.userId],
      );
      await expect(
        ctx.ownerDb.query(
          `INSERT INTO attendance_session (student_id, center_id, business_date, arrival_event_id, arrival_time,
                                           departure_event_id, departure_time, state, duration_seconds)
           VALUES ($1, $2, '2026-11-03', $3, '2026-11-03T10:00:00Z', $4, '2026-11-03T09:00:00Z', 'closed', 1)`,
          [f.studentB, f.centerB, arr, rows[0]!.attendance_event_id],
        ),
      ).rejects.toMatchObject({
        code: '23514',
        constraint: 'attendance_session_departure_after_arrival',
      });
    });
  });

  describe('append-only ledgers for bkl_app', () => {
    it('rejects UPDATE and DELETE of raw scan events', async () => {
      const scanId = randomUUID();
      await withTransaction(ctx.appDb, SYSTEM_SCOPE, async (tx) => {
        await tx.query(
          `INSERT INTO raw_scan_event (scan_id, device_id, center_id, value_masked, occurred_at, sequence, outcome, rule_config_version)
           VALUES ($1, $2, $3, '•••123', now(), 1, 'unknown', 1)`,
          [scanId, f.deviceA, f.centerA],
        );
      });
      await expect(
        withTransaction(ctx.appDb, SYSTEM_SCOPE, (tx) =>
          tx.query(`UPDATE raw_scan_event SET outcome = 'arrival' WHERE scan_id = $1`, [scanId]),
        ),
      ).rejects.toMatchObject({ code: '42501' });
      await expect(
        withTransaction(ctx.appDb, SYSTEM_SCOPE, (tx) =>
          tx.query(`DELETE FROM raw_scan_event WHERE scan_id = $1`, [scanId]),
        ),
      ).rejects.toMatchObject({ code: '42501' });
      // Even the owner cannot update evidence; deletion only through an explicit retention purge.
      await expect(
        ctx.ownerDb.query(`UPDATE raw_scan_event SET sequence = 2 WHERE scan_id = $1`, [scanId]),
      ).rejects.toMatchObject({
        code: '42501',
      });
    });

    it('rejects changes to attendance events except the status transition', async () => {
      const id = await insertArrival(ctx.ownerDb, f, f.studentA, f.centerA, '2026-11-04T10:00:00Z');
      await expect(
        withTransaction(ctx.appDb, SYSTEM_SCOPE, (tx) =>
          tx.query(
            `UPDATE attendance_event SET effective_time = now() WHERE attendance_event_id = $1`,
            [id],
          ),
        ),
      ).rejects.toMatchObject({ code: '42501' });
      await expect(
        withTransaction(ctx.appDb, SYSTEM_SCOPE, (tx) =>
          tx.query(`DELETE FROM attendance_event WHERE attendance_event_id = $1`, [id]),
        ),
      ).rejects.toMatchObject({ code: '42501' });
      await withTransaction(ctx.appDb, SYSTEM_SCOPE, (tx) =>
        tx.query(`UPDATE attendance_event SET status = 'voided' WHERE attendance_event_id = $1`, [
          id,
        ]),
      );
      await expect(
        withTransaction(ctx.appDb, SYSTEM_SCOPE, (tx) =>
          tx.query(
            `UPDATE attendance_event SET status = 'effective' WHERE attendance_event_id = $1`,
            [id],
          ),
        ),
      ).rejects.toMatchObject({ code: '42501' });
    });

    it('rejects UPDATE, DELETE and TRUNCATE of audit events and configuration', async () => {
      await expect(
        withTransaction(ctx.appDb, SYSTEM_SCOPE, (tx) =>
          tx.query(`UPDATE audit_event SET reason = 'x'`),
        ),
      ).rejects.toMatchObject({ code: '42501' });
      await expect(
        withTransaction(ctx.appDb, SYSTEM_SCOPE, (tx) => tx.query(`DELETE FROM audit_event`)),
      ).rejects.toMatchObject({
        code: '42501',
      });
      await expect(
        withTransaction(ctx.appDb, SYSTEM_SCOPE, (tx) =>
          tx.query(`UPDATE configuration SET value = '1'::jsonb`),
        ),
      ).rejects.toMatchObject({ code: '42501' });
      await expect(ctx.ownerDb.query(`TRUNCATE audit_event`)).rejects.toMatchObject({
        code: '42501',
      });
    });

    it('allows the owner to delete evidence only inside an explicit retention purge', async () => {
      const scanId = randomUUID();
      await ctx.ownerDb.query(
        `INSERT INTO raw_scan_event (scan_id, device_id, center_id, value_masked, occurred_at, sequence, outcome, rule_config_version)
         VALUES ($1, $2, $3, '•••999', now(), 9, 'unknown', 1)`,
        [scanId, f.deviceA, f.centerA],
      );
      await expect(
        ctx.ownerDb.query(`DELETE FROM raw_scan_event WHERE scan_id = $1`, [scanId]),
      ).rejects.toMatchObject({
        code: '42501',
      });
      const client = await ctx.ownerDb.connect();
      try {
        await client.query('BEGIN');
        await client.query(`SET LOCAL bkl.retention_purge = 'on'`);
        const r = await client.query(`DELETE FROM raw_scan_event WHERE scan_id = $1`, [scanId]);
        await client.query('COMMIT');
        expect(r.rowCount).toBe(1);
      } finally {
        client.release();
      }
    });
  });

  describe('row-level security', () => {
    it('shows only rows of centers in scope and fails closed without a scope', async () => {
      const scopedA = await withTransaction(
        ctx.appDb,
        scopeFor([f.centerA], 'test'),
        async (tx) => {
          const centers = await tx.query<{ center_id: string }>('SELECT center_id FROM center');
          const devices = await tx.query<{ center_id: string }>('SELECT center_id FROM device');
          return {
            centers: centers.rows.map((r) => r.center_id),
            devices: devices.rows.map((r) => r.center_id),
          };
        },
      );
      expect(scopedA.centers).toEqual([f.centerA]);
      expect(new Set(scopedA.devices)).toEqual(new Set([f.centerA]));

      // No scope at all (plain pool query as bkl_app): nothing is visible.
      const { rows } = await ctx.appDb.query('SELECT center_id FROM center');
      expect(rows).toEqual([]);

      const all = await withTransaction(ctx.appDb, SYSTEM_SCOPE, (tx) =>
        tx.query('SELECT center_id FROM center'),
      );
      expect(all.rows.length).toBeGreaterThanOrEqual(2);
    });

    it('rejects writes into a center outside the scope', async () => {
      await expect(
        withTransaction(ctx.appDb, scopeFor([f.centerA], 'test'), (tx) =>
          tx.query(`INSERT INTO device (center_id, label) VALUES ($1, 'Other')`, [f.centerB]),
        ),
      ).rejects.toMatchObject({ code: '42501' });
    });
  });
});
