import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { createStudentBodySchema } from '@bkl/contracts';
import { useTestApp } from '../testing/app.ts';
import {
  createCenter,
  createCredential,
  createDevice,
  createStudent,
  createUser,
} from '../testing/factories.ts';
import type { PoolClient } from './pool.ts';

/**
 * Schema-wide guarantees, table-driven over the live catalogue so that a table added later is
 * covered (or must be classified on an allow-list with its reason):
 *  - DATA-013 / TC-SEC-002 (SEC-020): row-level security on every center-scoped table: catalogue
 *    (policy expression), writes into another center refused, reads/updates/deletes of another
 *    center's rows see nothing, no scope sees nothing.
 *  - NFR-065 / TC-NFR-028: center_id NOT NULL on every business table.
 *  - DATA-002 / TC-DATA-002: student_id is a system-generated UUIDv7 and immutable.
 *  - DATA-020 / TC-DATA-011: version + last-modified timestamp on every master record.
 */

interface TableInfo {
  table: string;
  rls: boolean;
  hasCenter: boolean;
  centerNotNull: boolean;
}

/**
 * Tables whose rows have no center by design (DOC-013), or are not business records.
 * Every other table must carry center_id NOT NULL (NFR-065).
 */
const NO_CENTER_COLUMN: Record<string, string> = {
  student: 'DOC-013 §21.3: the learner exists independently of centers (student_center_assignment)',
  scan_credential: 'DOC-013 §21.6: placed at a center by credential_assignment',
  staff_user: 'DOC-013 §21.9: placed at centers by role_assignment',
  program: 'global reference data (MATH, ENGLISH)',
  external_identifier: 'dormant integration mapping of a student (API-013), no center of its own',
  audit_chain_head: 'single global hash-chain head (FR-102)',
  audit_digest: 'global daily audit digest (FR-102)',
  idempotency_key: 'transport bookkeeping keyed by principal (API-004), not a business record',
  key_rotation_run: 'operations record of a key rotation (OPS-012)',
  login_attempt: 'authentication telemetry (SEC-012), not center data',
  retention_run: 'operations record of a retention purge (DOC-013 §18)',
  schema_migration: 'migration ledger',
  staff_session: 'authentication session of a staff user',
};

/** Tables with a nullable center_id: a NULL row is global / HQ-wide by design. */
const NULLABLE_CENTER: Record<string, string> = {
  audit_event: 'HQ-wide and system actions have no center (DOC-013 §21.19)',
  configuration: 'NULL = global default, center rows override (DOC-013 §21.18)',
  export_file: 'HQ exports may span all centers (FR-089)',
  export_log: 'HQ exports may span all centers (FR-089)',
  import_batch: 'an HQ import may cover several centers (FR-092)',
  job: 'system-wide jobs have no center',
  role_assignment: 'HQ-wide roles have center_id NULL (FR-072)',
  break_glass_grant: 'a grant may cover all centers (FR-077)',
  audit_digest_chain: 'NULL = head of the global audit chain of the day (migration 0160)',
};

/** Center-column tables protected by the application instead of RLS (with the reason). */
const NO_RLS_WITH_CENTER: Record<string, string> = {
  role_assignment:
    'read before a scope exists (sign-in computes the scope from it); HQ rows have no center',
  break_glass_grant: 'read at sign-in to compute the scope; may cover all centers',
};

/** RLS tables whose INSERT policy deliberately accepts any center (with the reason). */
const OPEN_INSERT_POLICY: Record<string, string> = {
  audit_event:
    'append-only evidence: a refused cross-center attempt must still be recorded (DOC-015 §17)',
};

/**
 * SECURITY DEFINER functions bkl_app may call (they bypass RLS), with what they may reveal. A new
 * one must be reviewed and added here.
 */
const DEFINER_FUNCTIONS: Record<string, string> = {
  bkl_scan_credential_facts:
    'scan resolution (BR-ATT-004): credential id, status and student id for one value hash only',
  bkl_scan_student_facts:
    'scan resolution: status, assignment and enrollment facts of one student, never names',
  bkl_audit_chain_reserve:
    'migration 0160 (audit chains): reserves positions in a chain head; no business data',
};

/** Master records (DOC-013 §21) that carry version + updated_at (DATA-020, FR-053). */
const MASTER_TABLES: Record<string, string> = {
  center: 'center_id',
  program: 'program_id',
  student: 'student_id',
  staff_user: 'user_id',
  scan_credential: 'credential_id',
  device: 'device_id',
  program_enrollment: 'enrollment_id',
};

describe('schema guarantees (DATA-013, NFR-065, DATA-002, DATA-020)', () => {
  const ctx = useTestApp();
  let tables: TableInfo[];
  let centerA: string;
  let centerB: string;
  let adminId: string;

  /** Run `fn` as bkl_app inside a transaction scoped to `centerIds`, then roll back. */
  async function inScope<T>(
    centerIds: string[] | 'all' | 'none',
    fn: (c: PoolClient) => Promise<T>,
  ): Promise<T> {
    const client = await ctx.appDb.connect();
    try {
      await client.query('BEGIN');
      if (centerIds !== 'none') {
        await client.query(
          `SELECT set_config('app.all_centers', $1, true), set_config('app.center_ids', $2, true)`,
          [centerIds === 'all' ? 'on' : 'off', centerIds === 'all' ? '' : centerIds.join(',')],
        );
      }
      return await fn(client);
    } finally {
      await client.query('ROLLBACK').catch(() => undefined);
      client.release();
    }
  }

  async function seedCenter(centerId: string): Promise<void> {
    const device = await createDevice(ctx.ownerDb, { centerId });
    const { studentId } = await createStudent(ctx.ownerDb, { centerId, createdBy: adminId });
    const cred = await createCredential(ctx.ownerDb, ctx.config, {
      studentId,
      centerId,
      createdBy: adminId,
    });
    const auth = { authorization: `Bearer ${device.token}` };
    const hb = await ctx.app.inject({
      method: 'POST',
      url: `/api/v1/devices/${device.deviceId}/heartbeat`,
      headers: auth,
      payload: {
        app_version: '1.4.0',
        queue_depth: 0,
        persistence_granted: true,
        scanner_mode: 'keyboard_wedge',
        readiness: 'ready',
        device_time: new Date().toISOString(),
        station_events: [{ type: 'not_saved', at: new Date().toISOString() }],
      },
    });
    expect(hb.statusCode, hb.body).toBe(200);
    let seq = 1;
    for (const value of [cred.value, 'ZZNOTACODE42']) {
      const eventId = randomUUID();
      const r = await ctx.app.inject({
        method: 'POST',
        url: '/api/v1/scans',
        headers: { ...auth, 'idempotency-key': eventId },
        payload: {
          event_id: eventId,
          station_id: device.deviceId,
          occurred_at: new Date().toISOString(),
          sequence: seq++,
          value,
        },
      });
      expect(r.statusCode, r.body).toBe(200);
    }
    const roster = await ctx.app.inject({
      method: 'GET',
      url: `/api/v1/devices/${device.deviceId}/roster`,
      headers: auth,
    });
    expect(roster.statusCode, roster.body).toBe(200);
    await ctx.ownerDb.query(
      `INSERT INTO configuration (center_id, key, value, changed_by) VALUES ($1, 'volume', '40', $2)`,
      [centerId, adminId],
    );
  }

  beforeAll(async () => {
    adminId = (await createUser(ctx.ownerDb, ctx.config, { roles: [{ role: 'hq_admin' }] })).userId;
    centerA = (await createCenter(ctx.ownerDb)).centerId;
    centerB = (await createCenter(ctx.ownerDb)).centerId;
    await seedCenter(centerA);
    await seedCenter(centerB);
    const { rows } = await ctx.ownerDb.query<TableInfo>(
      `SELECT c.relname AS table, c.relrowsecurity AS rls,
              a.attname IS NOT NULL AS "hasCenter", coalesce(a.attnotnull, false) AS "centerNotNull"
         FROM pg_class c
         JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = 'public'
         LEFT JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'center_id' AND NOT a.attisdropped
        WHERE c.relkind IN ('r', 'p')
        ORDER BY c.relname`,
    );
    tables = rows;
  });

  const rlsTables = () => tables.filter((t) => t.rls).map((t) => t.table);

  describe('DATA-013 TC-SEC-002 SEC-020 row-level security on every center-scoped table', () => {
    it('TC-SEC-002 TC-SEC-025 DATA-013 SEC-020 every table with a center_id has RLS, except the documented allow-list', () => {
      const missing = tables
        .filter((t) => t.hasCenter && !t.rls && !(t.table in NO_RLS_WITH_CENTER))
        .map((t) => t.table);
      expect(missing).toEqual([]);
      // The allow-list stays accurate (no stale entries).
      for (const t of Object.keys(NO_RLS_WITH_CENTER)) {
        expect(
          tables.find((x) => x.table === t),
          t,
        ).toMatchObject({ hasCenter: true, rls: false });
      }
      // 35 center-scoped tables at migration 0142; the number only grows.
      expect(rlsTables().length).toBeGreaterThanOrEqual(35);
    });

    it('TC-SEC-002 TC-SEC-025 DATA-013 SEC-020 every RLS table restricts bkl_app by bkl_center_visible(center_id) in USING and WITH CHECK', async () => {
      const { rows } = await ctx.ownerDb.query<{
        table: string;
        policy: string;
        cmd: string;
        roles: string[];
        qual: string | null;
        with_check: string | null;
      }>(
        `SELECT tablename AS table, policyname AS policy, cmd, roles::text[] AS roles, qual, with_check
           FROM pg_policies WHERE schemaname = 'public'`,
      );
      const scoped = /bkl_center_visible\(center_id\)/;
      for (const table of rlsTables()) {
        const policies = rows.filter((p) => p.table === table);
        expect(policies.length, `${table} has no policy`).toBeGreaterThan(0);
        for (const p of policies) {
          expect(p.roles, `${table}.${p.policy}`).toEqual(['bkl_app']);
          if (p.cmd === 'SELECT' || p.cmd === 'ALL' || p.cmd === 'UPDATE' || p.cmd === 'DELETE') {
            expect(p.qual, `${table}.${p.policy} USING`).toMatch(scoped);
          }
          if (p.cmd === 'INSERT' || p.cmd === 'ALL' || p.cmd === 'UPDATE') {
            if (table in OPEN_INSERT_POLICY && p.cmd === 'INSERT') {
              expect(p.with_check, `${table}.${p.policy}`).toBe('true');
            } else {
              expect(p.with_check, `${table}.${p.policy} WITH CHECK`).toMatch(scoped);
            }
          }
        }
      }
      // No permissive policy for PUBLIC or another role widens access.
      expect(rows.filter((p) => !p.roles.every((r) => r === 'bkl_app'))).toEqual([]);
    });

    it('TC-SEC-002 TC-SEC-025 DATA-013 SEC-020 bkl_app cannot insert a row for a center outside its scope, in any RLS table', async () => {
      const results: Record<string, string> = {};
      for (const table of rlsTables()) {
        if (table in OPEN_INSERT_POLICY) continue;
        const client = await ctx.ownerDb.connect();
        try {
          await client.query('BEGIN');
          // Isolate the policy: BEFORE triggers (ledger guards, consistency checks) would otherwise
          // reject the incomplete row first. Rolled back below.
          await client.query(`ALTER TABLE ${table} DISABLE TRIGGER USER`);
          await client.query('SET LOCAL ROLE bkl_app');
          await client.query(
            `SELECT set_config('app.all_centers', 'off', true), set_config('app.center_ids', $1, true)`,
            [centerA],
          );
          const canInsert = (
            await client.query<{ ok: boolean }>(
              `SELECT has_table_privilege('bkl_app', $1, 'INSERT') AS ok`,
              [table],
            )
          ).rows[0]!.ok;
          const err = await client
            .query(`INSERT INTO ${table} (center_id) VALUES ($1)`, [centerB])
            .then(
              () => null,
              (e: { code?: string; message?: string }) => e,
            );
          expect(err, `${table}: insert into another center succeeded`).not.toBeNull();
          expect(err!.code, `${table}: ${err!.message}`).toBe('42501');
          expect(err!.message, table).toMatch(
            canInsert ? /row-level security/ : /permission denied/,
          );
          results[table] = canInsert ? 'rls' : 'no_privilege';
        } finally {
          await client.query('ROLLBACK').catch(() => undefined);
          client.release();
        }
      }
      expect(Object.keys(results).length).toBe(
        rlsTables().length - Object.keys(OPEN_INSERT_POLICY).length,
      );
    });

    it('TC-SEC-002 TC-SEC-025 DATA-013 SEC-020 no view or SECURITY DEFINER function reachable by bkl_app bypasses RLS unreviewed', async () => {
      // A view runs with its owner's rights unless security_invoker is set: it would read every
      // center's rows past the policies above.
      const views = await ctx.ownerDb.query<{ name: string; invoker: boolean }>(
        `SELECT c.relname AS name,
                coalesce('security_invoker=true' = ANY (c.reloptions), false) AS invoker
           FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = 'public'
          WHERE c.relkind IN ('v', 'm') AND has_table_privilege('bkl_app', c.oid, 'SELECT')`,
      );
      expect(views.rows.filter((v) => !v.invoker).map((v) => v.name)).toEqual([]);
      // Callable SECURITY DEFINER functions (trigger functions cannot be called directly) bypass RLS
      // by design; each one is reviewed and listed with what it may reveal.
      const fns = await ctx.ownerDb.query<{ name: string }>(
        `SELECT p.proname AS name
           FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace AND n.nspname = 'public'
          WHERE p.prosecdef AND p.prorettype <> 'trigger'::regtype
            AND has_function_privilege('bkl_app', p.oid, 'EXECUTE')
          ORDER BY 1`,
      );
      const unreviewed = fns.rows.map((f) => f.name).filter((n) => !(n in DEFINER_FUNCTIONS));
      expect(unreviewed).toEqual([]);
    });

    it('TC-SEC-002 TC-SEC-025 DATA-013 SEC-020 reads, updates and deletes see only the centers in scope; no scope sees nothing', async () => {
      const covered: string[] = [];
      for (const table of rlsTables()) {
        const owner = (
          await ctx.ownerDb.query<{ a: number; b: number }>(
            `SELECT count(*) FILTER (WHERE center_id = $1)::int AS a,
                    count(*) FILTER (WHERE center_id = $2)::int AS b FROM ${table}`,
            [centerA, centerB],
          )
        ).rows[0]!;
        const priv = (
          await ctx.ownerDb.query<{ upd: boolean; del: boolean }>(
            `SELECT has_column_privilege('bkl_app', $1, 'center_id', 'UPDATE') AS upd,
                    has_table_privilege('bkl_app', $1, 'DELETE') AS del`,
            [table],
          )
        ).rows[0]!;
        const seen = await inScope([centerA], async (c) => {
          const counts = (
            await c.query<{ a: number; other: number }>(
              `SELECT count(*) FILTER (WHERE center_id = $1)::int AS a,
                      count(*) FILTER (WHERE center_id IS NOT NULL AND center_id <> $1)::int AS other
                 FROM ${table}`,
              [centerA],
            )
          ).rows[0]!;
          const updated = priv.upd
            ? ((
                await c.query(`UPDATE ${table} SET center_id = center_id WHERE center_id = $1`, [
                  centerB,
                ])
              ).rowCount ?? 0)
            : 0;
          const deleted = priv.del
            ? ((await c.query(`DELETE FROM ${table} WHERE center_id = $1`, [centerB])).rowCount ??
              0)
            : 0;
          return { ...counts, updated, deleted };
        });
        expect(seen, table).toEqual({ a: owner.a, other: 0, updated: 0, deleted: 0 });
        const none = await inScope('none', async (c) => {
          return (
            await c.query<{ n: number }>(
              `SELECT count(*)::int AS n FROM ${table} WHERE center_id IS NOT NULL`,
            )
          ).rows[0]!.n;
        });
        expect(none, `${table} without a scope`).toBe(0);
        if (owner.a > 0 && owner.b > 0) covered.push(table);
      }
      // The seeded data exercises the behavioural check on the hot tables of both centers.
      expect(covered).toEqual(
        expect.arrayContaining([
          'center',
          'device',
          'student_center_assignment',
          'program_enrollment',
          'credential_assignment',
          'raw_scan_event',
          'attendance_event',
          'attendance_session',
          'outbox',
          'live_feed',
          'audit_event',
          'configuration',
          'attention_item',
          'station_status_log',
          'roster_snapshot',
          'roster_entry',
          'roster_secret',
          'roster_version',
        ]),
      );
    });
  });

  describe('NFR-065 TC-NFR-028 center ID on every business record', () => {
    it('TC-NFR-028 NFR-065 every business table has center_id NOT NULL; exceptions are documented', () => {
      const offenders = tables
        .filter((t) => !(t.table in NO_CENTER_COLUMN) && !(t.table in NULLABLE_CENTER))
        .filter((t) => !t.hasCenter || !t.centerNotNull)
        .map((t) => `${t.table}${t.hasCenter ? ' (nullable)' : ' (no center_id)'}`);
      expect(offenders).toEqual([]);
      // Allow-lists describe the schema exactly (no stale or contradicting entries).
      for (const t of Object.keys(NO_CENTER_COLUMN)) {
        expect(
          tables.find((x) => x.table === t),
          t,
        ).toMatchObject({ hasCenter: false });
      }
      for (const t of Object.keys(NULLABLE_CENTER)) {
        expect(
          tables.find((x) => x.table === t),
          t,
        ).toMatchObject({ hasCenter: true, centerNotNull: false });
      }
    });

    it('TC-NFR-028 NFR-065 records without their own center reach one through a center-scoped link', async () => {
      // student -> student_center_assignment, scan_credential -> credential_assignment,
      // staff_user -> role_assignment: the link tables carry the center (NOT NULL where scoped).
      const { rows } = await ctx.ownerDb.query<{ table: string; ref: string }>(
        `SELECT cl.relname AS table, rf.relname AS ref
           FROM pg_constraint k
           JOIN pg_class cl ON cl.oid = k.conrelid
           JOIN pg_class rf ON rf.oid = k.confrelid
          WHERE k.contype = 'f' AND rf.relname IN ('student', 'scan_credential', 'staff_user')
            AND cl.relname IN ('student_center_assignment', 'credential_assignment', 'role_assignment')`,
      );
      const links = rows.map((r) => `${r.table}->${r.ref}`);
      expect(links).toEqual(
        expect.arrayContaining([
          'student_center_assignment->student',
          'credential_assignment->scan_credential',
          'role_assignment->staff_user',
        ]),
      );
      const t = (name: string) => tables.find((x) => x.table === name)!;
      expect(t('student_center_assignment')).toMatchObject({ centerNotNull: true, rls: true });
      expect(t('credential_assignment')).toMatchObject({ centerNotNull: true, rls: true });
    });
  });

  describe('DATA-002 TC-DATA-002 internal student ID', () => {
    it('TC-DATA-002 DATA-002 student_id is a system-generated, time-ordered UUIDv7', async () => {
      const ids: string[] = [];
      for (let i = 0; i < 3; i++) {
        ids.push(
          (await createStudent(ctx.ownerDb, { centerId: centerA, createdBy: adminId })).studentId,
        );
      }
      const before = Date.now() - 60_000;
      for (const id of ids) {
        expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
        const ms = parseInt(id.replace(/-/g, '').slice(0, 12), 16);
        expect(ms).toBeGreaterThan(before);
        expect(ms).toBeLessThanOrEqual(Date.now() + 1000);
      }
      expect([...ids].sort()).toEqual(ids);
      const { rows } = await ctx.ownerDb.query<{ d: string }>(
        `SELECT column_default AS d FROM information_schema.columns
          WHERE table_name = 'student' AND column_name = 'student_id'`,
      );
      expect(rows[0]!.d).toBe('bkl_uuid_v7()');
      // Never chosen by a client: the create body has no ID field (strict schema, API-018).
      expect(
        createStudentBodySchema.safeParse({
          student_id: ids[0],
          display_name: 'A Student',
          short_display_name: 'A',
          center_id: centerA,
        }).success,
      ).toBe(false);
    });

    it('TC-DATA-002 DATA-002 student_id cannot be changed, by the application or the owner', async () => {
      const { studentId } = await createStudent(ctx.ownerDb, {
        centerId: centerA,
        createdBy: adminId,
      });
      await expect(
        inScope('all', (c) =>
          c.query('UPDATE student SET student_id = $2 WHERE student_id = $1', [
            studentId,
            randomUUID(),
          ]),
        ),
      ).rejects.toMatchObject({ code: '23514' });
      await expect(
        ctx.ownerDb.query('UPDATE student SET student_id = $2 WHERE student_id = $1', [
          studentId,
          randomUUID(),
        ]),
      ).rejects.toMatchObject({ code: '23514' });
      // Other updates still work and the ID stays.
      await ctx.ownerDb.query(
        `UPDATE student SET short_display_name = 'Moni' WHERE student_id = $1`,
        [studentId],
      );
      const { rowCount } = await ctx.ownerDb.query('SELECT 1 FROM student WHERE student_id = $1', [
        studentId,
      ]);
      expect(rowCount).toBe(1);
    });

    it('TC-DATA-002 DATA-002 every master identifier is immutable', async () => {
      for (const [table, key] of Object.entries(MASTER_TABLES)) {
        const { rows } = await ctx.ownerDb.query<{ n: number }>(
          `SELECT count(*)::int AS n FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
            WHERE c.relname = $1 AND NOT t.tgisinternal AND t.tgname = $2`,
          [table, `${table}_id_immutable`],
        );
        expect(rows[0]!.n, `${table}.${key}`).toBe(1);
      }
    });
  });

  describe('DATA-020 TC-DATA-011 change metadata on master records', () => {
    it('TC-DATA-011 DATA-020 every master table has version and updated_at, maintained by a trigger', async () => {
      for (const table of Object.keys(MASTER_TABLES)) {
        const { rows } = await ctx.ownerDb.query<{
          column_name: string;
          data_type: string;
          is_nullable: string;
        }>(
          `SELECT column_name, data_type, is_nullable FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = $1
              AND column_name IN ('version', 'updated_at')`,
          [table],
        );
        const cols = Object.fromEntries(rows.map((r) => [r.column_name, r]));
        expect(cols.version, `${table}.version`).toMatchObject({
          data_type: 'integer',
          is_nullable: 'NO',
        });
        expect(cols.updated_at, `${table}.updated_at`).toMatchObject({
          data_type: 'timestamp with time zone',
          is_nullable: 'NO',
        });
        const trig = await ctx.ownerDb.query<{ fn: string }>(
          `SELECT p.proname AS fn FROM pg_trigger t
             JOIN pg_class c ON c.oid = t.tgrelid JOIN pg_proc p ON p.oid = t.tgfoid
            WHERE c.relname = $1 AND NOT t.tgisinternal
              AND p.proname IN ('bkl_touch_row', 'bkl_staff_user_touch', 'bkl_device_touch')`,
          [table],
        );
        expect(trig.rowCount, `${table} touch trigger`).toBe(1);
      }
    });

    it('TC-DATA-011 DATA-020 a change bumps the version and the last-modified time of each master record', async () => {
      const ids: Record<string, string> = {
        center: centerA,
        program: (
          await ctx.ownerDb.query<{ id: string }>(
            `SELECT program_id AS id FROM program WHERE program_code = 'MATH'`,
          )
        ).rows[0]!.id,
        student: (await createStudent(ctx.ownerDb, { centerId: centerA, createdBy: adminId }))
          .studentId,
        staff_user: adminId,
        device: (await createDevice(ctx.ownerDb, { centerId: centerA })).deviceId,
      };
      const studentId = ids.student!;
      ids.scan_credential = (
        await createCredential(ctx.ownerDb, ctx.config, {
          studentId,
          centerId: centerA,
          createdBy: adminId,
        })
      ).credentialId;
      ids.program_enrollment = (
        await ctx.ownerDb.query<{ id: string }>(
          'SELECT enrollment_id AS id FROM program_enrollment WHERE student_id = $1',
          [studentId],
        )
      ).rows[0]!.id;
      // A real change per table (staff_user and device count administrator-visible changes only).
      const change: Record<string, string> = {
        center: `name = name || ''`,
        program: `name = name || ''`,
        student: `short_display_name = 'Tuli'`,
        staff_user: `display_name = 'Renamed Person'`,
        scan_credential: `status = 'suspended'`,
        device: `label = 'Back desk'`,
        program_enrollment: `start_date = start_date`,
      };
      for (const [table, key] of Object.entries(MASTER_TABLES)) {
        const read = async () =>
          (
            await ctx.ownerDb.query<{ version: number; updated_at: Date }>(
              `SELECT version, updated_at FROM ${table} WHERE ${key} = $1`,
              [ids[table]],
            )
          ).rows[0]!;
        const before = await read();
        await ctx.ownerDb.query(`UPDATE ${table} SET ${change[table]} WHERE ${key} = $1`, [
          ids[table],
        ]);
        const after = await read();
        expect(after.version, table).toBe(before.version + 1);
        expect(after.updated_at.getTime(), table).toBeGreaterThanOrEqual(
          before.updated_at.getTime(),
        );
      }
    });
  });
});
