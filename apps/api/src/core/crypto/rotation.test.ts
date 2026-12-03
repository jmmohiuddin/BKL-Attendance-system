import { createCipheriv, randomBytes } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { CredentialLookupResponse, RosterResponse, ScanResult } from '@bkl/contracts';
import { buildApp } from '../../app.ts';
import type { AppConfig } from '../../config.ts';
import { TEST_RATE_LIMITS, testConfig, useTestApp } from '../testing/app.ts';
import {
  createCenter,
  createCredential,
  createDevice,
  createStudent,
  createUser,
  type TestUser,
} from '../testing/factories.ts';
import { signIn } from '../testing/session.ts';
import { newId } from '../../modules/attendance/repo.ts';
import {
  credentialValueHash,
  dataKeyId,
  decryptString,
  encryptString,
  envelopeKeyId,
  maskValue,
  pepperId,
} from './index.ts';
import {
  KEY_ROTATION_LOCK,
  RotationError,
  rotateKeys,
  verifyKeys,
  type RotationKeys,
} from './rotation.ts';

/**
 * OPS-012 (TC-SEC-013 supporting) key and pepper rotation against real PostgreSQL: the API keeps
 * resolving scans, signing in MFA users and looking codes up while the re-key job runs; the job is
 * idempotent, resumable after a crash, audited per batch and verified at the end.
 */

const b64 = () => randomBytes(32).toString('base64');
const OLD = { CREDENTIAL_PEPPER: b64(), DATA_ENCRYPTION_KEY: b64() };
const NEW = { CREDENTIAL_PEPPER: b64(), DATA_ENCRYPTION_KEY: b64() };

function noonZone(now = new Date()): string {
  const offset = 12 - now.getUTCHours();
  if (offset === 0) return 'Etc/UTC';
  return offset > 0 ? `Etc/GMT-${offset}` : `Etc/GMT+${-offset}`;
}

/** A ciphertext in the pre-versioning envelope v1. */
function legacyV1(key: Buffer, plaintext: string, aad: string): Buffer {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key, iv);
  c.setAAD(Buffer.from(aad, 'utf8'));
  const ct = Buffer.concat([c.update(plaintext, 'utf8'), c.final()]);
  return Buffer.concat([Buffer.from([1]), iv, c.getAuthTag(), ct]);
}

interface Station {
  deviceId: string;
  token: string;
  seq: number;
}

describe('OPS-012 key and pepper rotation (rotate-keys)', () => {
  // The database is populated under the OLD key and pepper (ctx.app runs with them).
  const ctx = useTestApp({ env: OLD });
  /** API during the window: NEW current, OLD previous (rolling restart done before the job). */
  let windowApp: FastifyInstance;
  let windowConfig: AppConfig;
  /** API after the window: NEW only. */
  let afterApp: FastifyInstance;
  let afterConfig: AppConfig;
  let admin: TestUser;
  let centerId: string;
  let station: Station;
  const students: Array<{ studentId: string; value: string; credentialId: string }> = [];
  let testCardValue: string;
  let legacyCredential: { credentialId: string; value: string };
  let exportId: string;
  const exportContent = 'student,minutes\nRafi,90\n';
  /** Keys of the latest rotation (set by the mid-traffic test). */
  let latestKeys: RotationKeys;

  const newKeys = (): RotationKeys => ({
    dataKey: windowConfig.secrets.dataEncryptionKey,
    dataKeyPrevious: windowConfig.secrets.dataEncryptionKeyPrevious,
    pepper: windowConfig.secrets.credentialPepper,
    pepperPrevious: windowConfig.secrets.credentialPepperPrevious,
  });

  const scan = (app: FastifyInstance, value: string) => {
    const eventId = newId();
    return app.inject({
      method: 'POST',
      url: '/api/v1/scans',
      headers: { authorization: `Bearer ${station.token}`, 'idempotency-key': eventId },
      payload: {
        event_id: eventId,
        station_id: station.deviceId,
        occurred_at: new Date().toISOString(),
        sequence: station.seq++,
        value,
      },
    });
  };

  const roster = (app: FastifyInstance, since?: number) =>
    app.inject({
      method: 'GET',
      url: `/api/v1/devices/${station.deviceId}/roster${since === undefined ? '' : `?since_version=${since}`}`,
      headers: { authorization: `Bearer ${station.token}` },
    });

  const auditCount = async (action: string) =>
    (
      await ctx.ownerDb.query<{ n: number }>(
        'SELECT count(*)::int AS n FROM audit_event WHERE action = $1',
        [action],
      )
    ).rows[0]!.n;

  const runs = async () =>
    (
      await ctx.ownerDb.query<{
        run_id: string;
        status: string;
        progress: Record<string, { done: boolean; scanned: number; cursor: string | null }>;
        verified_at: Date | null;
      }>('SELECT run_id, status, progress, verified_at FROM key_rotation_run ORDER BY started_at')
    ).rows;

  const credentialRow = async (id: string) =>
    (
      await ctx.ownerDb.query<{ value_hash: Buffer; value_enc: Buffer; version: number }>(
        'SELECT value_hash, value_enc, version FROM scan_credential WHERE credential_id = $1',
        [id],
      )
    ).rows[0]!;

  beforeAll(async () => {
    windowConfig = testConfig(ctx.database.url, {
      ...NEW,
      CREDENTIAL_PEPPER_PREVIOUS: OLD.CREDENTIAL_PEPPER,
      DATA_ENCRYPTION_KEY_PREVIOUS: OLD.DATA_ENCRYPTION_KEY,
    });
    afterConfig = testConfig(ctx.database.url, NEW);
    for (const [cfg, set] of [
      [windowConfig, (a: FastifyInstance) => (windowApp = a)],
      [afterConfig, (a: FastifyInstance) => (afterApp = a)],
    ] as const) {
      const app = await buildApp({
        config: cfg,
        db: ctx.appDb,
        logger: false,
        rateLimits: TEST_RATE_LIMITS,
      });
      await app.ready();
      set(app);
    }

    admin = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'hq_admin', centerId: null }],
      mfa: true,
    });
    centerId = (await createCenter(ctx.ownerDb, { timeZone: noonZone() })).centerId;
    const d = await createDevice(ctx.ownerDb, { centerId });
    station = { deviceId: d.deviceId, token: d.token!, seq: 1 };
    await ctx.ownerDb.query(
      `INSERT INTO configuration (center_id, key, value, changed_by) VALUES ($1, 'clock_tolerance_s', '3600', $2)`,
      [centerId, admin.userId],
    );
    for (let i = 0; i < 24; i++) {
      const { studentId } = await createStudent(ctx.ownerDb, {
        centerId,
        createdBy: admin.userId,
        shortName: `S${i}`,
      });
      const c = await createCredential(ctx.ownerDb, ctx.config, {
        studentId,
        centerId,
        createdBy: admin.userId,
      });
      students.push({ studentId, ...c });
    }
    // One credential still in the pre-versioning envelope v1 (written before this release).
    const legacyStudent = await createStudent(ctx.ownerDb, {
      centerId,
      createdBy: admin.userId,
      shortName: 'Legacy',
    });
    const legacyValue = `WS${randomBytes(4).toString('hex').toUpperCase()}`;
    const legacy = await ctx.ownerDb.query<{ credential_id: string }>(
      `INSERT INTO scan_credential (value_hash, value_enc, value_masked, kind, status, created_by)
       VALUES ($1, $2, $3, 'worksheet_code', 'active', $4) RETURNING credential_id`,
      [
        credentialValueHash(ctx.config.secrets.credentialPepper, legacyValue),
        legacyV1(ctx.config.secrets.dataEncryptionKey, legacyValue, 'scan_credential.value'),
        maskValue(legacyValue),
        admin.userId,
      ],
    );
    legacyCredential = { credentialId: legacy.rows[0]!.credential_id, value: legacyValue };
    await ctx.ownerDb.query(
      `INSERT INTO credential_assignment (credential_id, student_id, center_id, reason, assigned_by)
       VALUES ($1, $2, $3, 'issued', $4)`,
      [legacyCredential.credentialId, legacyStudent.studentId, centerId, admin.userId],
    );
    // A center test card under the old key and pepper (as attendance/test-card.ts stores it).
    testCardValue = `TEST${randomBytes(4).toString('hex').toUpperCase()}`;
    await ctx.ownerDb.query(
      `INSERT INTO center_test_card (center_id, value_hash, value_enc, value_masked, created_by)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        centerId,
        credentialValueHash(ctx.config.secrets.credentialPepper, testCardValue),
        encryptString(
          ctx.config.secrets.dataEncryptionKey,
          testCardValue,
          'center_test_card.value',
        ),
        maskValue(testCardValue),
        admin.userId,
      ],
    );
    // A stored export file (reporting/exports.ts AAD export_file:<id>).
    const log = await ctx.ownerDb.query<{ export_id: string }>(
      `INSERT INTO export_log (user_id, center_id, report, row_count, file_name, expires_at)
       VALUES ($1, $2, 'attendance', 1, 'a.csv', now() + interval '1 day') RETURNING export_id`,
      [admin.userId, centerId],
    );
    exportId = log.rows[0]!.export_id;
    await ctx.ownerDb.query(
      `INSERT INTO export_file (export_id, center_id, content_type, byte_size, content_enc)
       VALUES ($1, $2, 'text/csv', $3, $4)`,
      [
        exportId,
        centerId,
        exportContent.length,
        encryptString(
          ctx.config.secrets.dataEncryptionKey,
          exportContent,
          `export_file:${exportId}`,
        ),
      ],
    );
  });

  afterAll(async () => {
    await windowApp?.close();
    await afterApp?.close();
  });

  it('OPS-012 a new key alone (no previous) cannot read or resolve the old data: the window is needed', async () => {
    const r = await scan(afterApp, students[0]!.value);
    expect(r.json<ScanResult>().outcome).toBe('unknown');
    const row = await credentialRow(students[0]!.credentialId);
    expect(() =>
      decryptString(afterConfig.secrets.dataEncryptionKey, row.value_enc, 'scan_credential.value'),
    ).toThrow();
  });

  it('OPS-012 dry run counts the work and writes nothing', async () => {
    const before = await credentialRow(students[1]!.credentialId);
    const auditsBefore = await auditCount('key_rotation.batch');
    const report = await rotateKeys(ctx.ownerDb, newKeys(), { dryRun: true, batchSize: 7 });
    expect(report.dryRun).toBe(true);
    expect(report.runId).toBeNull();
    expect(report.targets.scan_credential).toMatchObject({
      scanned: 25,
      reencrypted: 25,
      rehashed: 25,
    });
    expect(report.targets.center_test_card).toMatchObject({ reencrypted: 1, rehashed: 1 });
    expect(report.targets.staff_user_mfa!.reencrypted).toBeGreaterThanOrEqual(1);
    expect(report.targets.export_file).toMatchObject({ reencrypted: 1 });
    expect(report.targets.roster_salt!.rehashed).toBeGreaterThanOrEqual(1);
    const after = await credentialRow(students[1]!.credentialId);
    expect(after.value_hash.equals(before.value_hash)).toBe(true);
    expect(after.value_enc.equals(before.value_enc)).toBe(true);
    expect(await runs()).toEqual([]);
    expect(await auditCount('key_rotation.batch')).toBe(auditsBefore);
  });

  it('OPS-012 during the window the API resolves old codes, reads old secrets and refuses duplicates', async () => {
    // Scan resolves through the previous pepper.
    const r = await scan(windowApp, students[2]!.value);
    expect(r.statusCode).toBe(200);
    expect(r.json<ScanResult>().outcome).toBe('arrival');
    // The test card is still recognised (readiness check, never attendance).
    const t = await scan(windowApp, testCardValue);
    expect(t.statusCode).toBe(200);
    const selfTests = await ctx.ownerDb.query(
      `SELECT 1 FROM station_status_log WHERE device_id = $1 AND event = 'self_test'`,
      [station.deviceId],
    );
    expect(selfTests.rows.length).toBe(1);
    // MFA sign-in decrypts the TOTP secret written under the old key.
    const hq = await signIn(windowApp, ctx.ownerDb, admin);
    const lookup = await hq.request({
      method: 'POST',
      url: '/api/v1/credentials/lookup',
      payload: { center_id: centerId, value: legacyCredential.value },
    });
    expect(lookup.json<CredentialLookupResponse>().result).toBe('found');
    // Student search by code (FR-041) also tries the previous pepper.
    const byCode = await hq.request({
      method: 'GET',
      url: `/api/v1/students?q=${students[3]!.value}&center_id=${centerId}`,
    });
    expect(
      byCode.json<{ items: Array<{ student_id: string }> }>().items.map((i) => i.student_id),
    ).toEqual([students[3]!.studentId]);
    // The same value cannot be registered again under the new pepper (uniqueness for all time).
    const dup = await hq.request({
      method: 'POST',
      url: `/api/v1/students/${students[3]!.studentId}/credentials`,
      payload: { value: students[4]!.value, input: 'scanned' },
    });
    expect(dup.statusCode).toBe(409);
    expect(dup.json<{ code: string }>().code).toBe('credential_value_in_use');
  });

  it('OPS-012 a crash mid-batch rolls the batch back and the run resumes from the last committed batch', async () => {
    const rosterBefore = (await roster(windowApp)).json<RosterResponse>();
    // Hold a row lock on one credential so that the batch containing it cannot commit.
    const sorted = [...students.map((s) => s.credentialId), legacyCredential.credentialId].sort();
    const blocked = sorted[12]!;
    const blocker = await ctx.ownerDb.pool.connect();
    await blocker.query('BEGIN');
    await blocker.query('SELECT 1 FROM scan_credential WHERE credential_id = $1 FOR UPDATE', [
      blocked,
    ]);
    let failure: unknown;
    try {
      await rotateKeys(ctx.ownerDb, newKeys(), { batchSize: 5, lockTimeoutMs: 20 });
    } catch (err) {
      failure = err;
    } finally {
      await blocker.query('ROLLBACK');
      blocker.release();
    }
    expect((failure as { code?: string }).code).toBe('55P03');
    const [open] = await runs();
    expect(open!.status).toBe('running');
    // Batches 1 and 2 (10 rows) committed; the third (rows 11-15) rolled back entirely.
    expect(open!.progress.scan_credential).toMatchObject({ scanned: 10, done: false });
    expect(open!.progress.scan_credential!.cursor).toBe(sorted[9]);
    const done = await credentialRow(sorted[9]!);
    const notDone = await credentialRow(sorted[10]!);
    expect(envelopeKeyId(done.value_enc)).toBe(dataKeyId(windowConfig.secrets.dataEncryptionKey));
    expect(envelopeKeyId(notDone.value_enc)).toBe(dataKeyId(ctx.config.secrets.dataEncryptionKey));
    expect(await auditCount('key_rotation.batch')).toBe(2);
    expect(await auditCount('key_rotation.started')).toBe(1);

    // Scans resolve for re-keyed and not yet re-keyed codes alike.
    for (const id of [sorted[0]!, sorted[20]!]) {
      const s = students.find((x) => x.credentialId === id) ?? legacyCredential;
      const r = await scan(windowApp, s.value);
      expect(r.json<ScanResult>().outcome).not.toBe('unknown');
    }

    // Stop after two more batches (operator interrupt), then resume to the end.
    const partial = await rotateKeys(ctx.ownerDb, newKeys(), { batchSize: 5, maxBatches: 2 });
    expect(partial).toMatchObject({ resumed: true, completed: false, runId: open!.run_id });
    expect((await runs())[0]!.progress.scan_credential).toMatchObject({ scanned: 20 });

    const lines: string[] = [];
    const final = await rotateKeys(ctx.ownerDb, newKeys(), {
      batchSize: 5,
      log: (l) => lines.push(l),
    });
    expect(final).toMatchObject({ resumed: true, completed: true, runId: open!.run_id });
    expect(final.targets.scan_credential).toMatchObject({
      scanned: 25,
      reencrypted: 25,
      rehashed: 25,
    });
    expect(final.targets.center_test_card).toMatchObject({ reencrypted: 1, rehashed: 1 });
    expect(final.targets.export_file).toMatchObject({ reencrypted: 1 });
    // Progress lines carry ids and counts only, never keys or values.
    const text = lines.join('\n');
    for (const secret of [...Object.values(OLD), ...Object.values(NEW), students[0]!.value]) {
      expect(text).not.toContain(secret);
    }
    const [completed] = await runs();
    expect(completed!.status).toBe('completed');
    expect(await auditCount('key_rotation.completed')).toBe(1);
    const batchAudits = await ctx.ownerDb.query<{ after_summary: Record<string, unknown> }>(
      `SELECT after_summary FROM audit_event WHERE action = 'key_rotation.batch' ORDER BY seq`,
    );
    expect(batchAudits.rows.length).toBeGreaterThanOrEqual(5 + 1 + 1 + 1 + 1);
    expect(batchAudits.rows[0]!.after_summary).toMatchObject({
      target: 'scan_credential',
      data_key_id: dataKeyId(windowConfig.secrets.dataEncryptionKey),
      pepper_id: pepperId(windowConfig.secrets.credentialPepper),
    });
    expect(JSON.stringify(batchAudits.rows)).not.toContain(students[0]!.value);

    // Roster salt replaced and the roster version bumped: the station gets a full roster again.
    expect(await auditCount('roster.salt_rotated')).toBeGreaterThanOrEqual(1);
    const rosterAfter = (await roster(windowApp, rosterBefore.version)).json<RosterResponse>();
    expect(rosterAfter.hash_salt_id).not.toBe(rosterBefore.hash_salt_id);
    expect(rosterAfter.full).toBe(true);
    expect(rosterAfter.version).toBeGreaterThan(rosterBefore.version);
    expect(rosterAfter.items.length).toBe(rosterBefore.items.length);
  });

  it('OPS-012 verify passes and is recorded; the API works without the previous key afterwards', async () => {
    const report = await verifyKeys(ctx.ownerDb, newKeys(), { record: true });
    expect(report.ok).toBe(true);
    expect(report.previousKeysConfigured).toBe(true);
    expect(report.targets.scan_credential).toMatchObject({
      rows: 25,
      notCurrentKey: 0,
      undecryptable: 0,
      staleHash: 0,
    });
    expect((await runs())[0]!.verified_at).not.toBeNull();
    expect(await auditCount('key_rotation.verified')).toBe(1);

    // Window closed: NEW key and pepper only.
    for (const s of [students[5]!, legacyCredential]) {
      const r = await scan(afterApp, s.value);
      expect(r.json<ScanResult>().outcome).not.toBe('unknown');
    }
    await scan(afterApp, testCardValue);
    const selfTests = await ctx.ownerDb.query(
      `SELECT 1 FROM station_status_log WHERE device_id = $1 AND event = 'self_test'`,
      [station.deviceId],
    );
    expect(selfTests.rows.length).toBe(2);
    const hq = await signIn(afterApp, ctx.ownerDb, admin); // TOTP secret re-encrypted
    expect(hq.me).not.toBeNull();
    const file = await ctx.ownerDb.query<{ content_enc: Buffer }>(
      'SELECT content_enc FROM export_file WHERE export_id = $1',
      [exportId],
    );
    expect(
      decryptString(
        afterConfig.secrets.dataEncryptionKey,
        file.rows[0]!.content_enc,
        `export_file:${exportId}`,
      ),
    ).toBe(exportContent);
  });

  it('OPS-012 an idempotent re-run changes nothing (no re-encryption, no new salts)', async () => {
    const before = await credentialRow(students[6]!.credentialId);
    const salts = await ctx.ownerDb.query(
      'SELECT salt_id FROM roster_secret WHERE retired_at IS NULL ORDER BY center_id',
    );
    const report = await rotateKeys(ctx.ownerDb, newKeys(), { batchSize: 50 });
    expect(report).toMatchObject({ completed: true, resumed: false });
    for (const t of Object.values(report.targets)) {
      expect(t.reencrypted).toBe(0);
      expect(t.rehashed).toBe(0);
    }
    const after = await credentialRow(students[6]!.credentialId);
    expect(after.value_enc.equals(before.value_enc)).toBe(true);
    expect(after.version).toBe(before.version);
    const saltsAfter = await ctx.ownerDb.query(
      'SELECT salt_id FROM roster_secret WHERE retired_at IS NULL ORDER BY center_id',
    );
    expect(saltsAfter.rows).toEqual(salts.rows);
    expect((await verifyKeys(ctx.ownerDb, newKeys())).ok).toBe(true);
  });

  it('OPS-012 rotate mid-traffic: scans keep resolving while every batch commits', async () => {
    // Second rotation: NEW -> NEWER, with the API in its window (NEWER current, NEW previous).
    const NEWER = { CREDENTIAL_PEPPER: b64(), DATA_ENCRYPTION_KEY: b64() };
    const cfg = testConfig(ctx.database.url, {
      ...NEWER,
      CREDENTIAL_PEPPER_PREVIOUS: NEW.CREDENTIAL_PEPPER,
      DATA_ENCRYPTION_KEY_PREVIOUS: NEW.DATA_ENCRYPTION_KEY,
    });
    const app = await buildApp({
      config: cfg,
      db: ctx.appDb,
      logger: false,
      rateLimits: TEST_RATE_LIMITS,
    });
    await app.ready();
    try {
      const keys: RotationKeys = {
        dataKey: cfg.secrets.dataEncryptionKey,
        dataKeyPrevious: cfg.secrets.dataEncryptionKeyPrevious,
        pepper: cfg.secrets.credentialPepper,
        pepperPrevious: cfg.secrets.credentialPepperPrevious,
      };
      latestKeys = keys;
      const outcomes: string[] = [];
      let running = true;
      const traffic = (async () => {
        let i = 0;
        while (running || i < students.length) {
          const s = students[i % students.length]!;
          const r = await scan(app, s.value);
          expect(r.statusCode).toBe(200);
          outcomes.push(r.json<ScanResult>().outcome);
          i++;
        }
      })();
      const report = await rotateKeys(ctx.ownerDb, keys, { batchSize: 3, pauseMs: 5 });
      running = false;
      await traffic;
      expect(report.completed).toBe(true);
      expect(report.targets.scan_credential).toMatchObject({ reencrypted: 25, rehashed: 25 });
      expect(outcomes.length).toBeGreaterThanOrEqual(students.length);
      expect(outcomes).not.toContain('unknown');
      expect(outcomes).not.toContain('error');
      // After the job, the old pepper is no longer needed.
      const report2 = await verifyKeys(ctx.ownerDb, keys, { record: true });
      expect(report2.ok).toBe(true);
      const closed = testConfig(ctx.database.url, NEWER);
      const app2 = await buildApp({
        config: closed,
        db: ctx.appDb,
        logger: false,
        rateLimits: TEST_RATE_LIMITS,
      });
      await app2.ready();
      try {
        const r = await scan(app2, students[7]!.value);
        expect(r.json<ScanResult>().outcome).not.toBe('unknown');
      } finally {
        await app2.close();
      }
    } finally {
      await app.close();
    }
  });

  it('OPS-012 verify finds a straggler written with the previous key; a re-run fixes only that row', async () => {
    // Written by an API instance that still ran with the previous key and pepper (restart missed).
    const straggler = await createCredential(ctx.ownerDb, windowConfig, {
      studentId: students[8]!.studentId,
      centerId,
      createdBy: admin.userId,
    });
    const report = await verifyKeys(ctx.ownerDb, latestKeys, { record: true });
    expect(report.ok).toBe(false);
    expect(report.targets.scan_credential).toMatchObject({
      rows: 26,
      notCurrentKey: 1,
      undecryptable: 0,
      staleHash: 1,
    });
    const salts = await ctx.ownerDb.query(
      'SELECT salt_id FROM roster_secret WHERE retired_at IS NULL ORDER BY center_id',
    );
    const rerun = await rotateKeys(ctx.ownerDb, latestKeys);
    expect(rerun.targets.scan_credential).toMatchObject({
      scanned: 26,
      reencrypted: 1,
      rehashed: 1,
    });
    expect(rerun.targets.roster_salt).toMatchObject({ rehashed: 0 });
    const row = await credentialRow(straggler.credentialId);
    expect(envelopeKeyId(row.value_enc)).toBe(dataKeyId(latestKeys.dataKey));
    expect(row.value_hash.equals(credentialValueHash(latestKeys.pepper, straggler.value))).toBe(
      true,
    );
    expect(
      (
        await ctx.ownerDb.query(
          'SELECT salt_id FROM roster_secret WHERE retired_at IS NULL ORDER BY center_id',
        )
      ).rows,
    ).toEqual(salts.rows);
    expect((await verifyKeys(ctx.ownerDb, latestKeys)).ok).toBe(true);
  });

  it('OPS-012 data that no configured key opens stops the job without changes; another run must be abandoned explicitly', async () => {
    const wrong: RotationKeys = {
      dataKey: randomBytes(32),
      pepper: randomBytes(32),
    };
    const report = await verifyKeys(ctx.ownerDb, wrong);
    expect(report.ok).toBe(false);
    expect(report.targets.scan_credential.undecryptable).toBe(26);
    const before = await credentialRow(students[10]!.credentialId);
    await expect(rotateKeys(ctx.ownerDb, wrong, { targets: ['scan_credential'] })).rejects.toThrow(
      /cannot be decrypted with the configured data keys/,
    );
    const after = await credentialRow(students[10]!.credentialId);
    expect(after.value_enc.equals(before.value_enc)).toBe(true);
    // The failed run stays open; a run for other keys is refused until it is abandoned.
    expect((await runs()).filter((r) => r.status === 'running')).toHaveLength(1);
    await expect(rotateKeys(ctx.ownerDb, latestKeys)).rejects.toThrow(/is open for other keys/);
    expect((await verifyKeys(ctx.ownerDb, latestKeys)).ok).toBe(false); // open run
    const abandoned = await rotateKeys(ctx.ownerDb, latestKeys, { abandonOpenRun: true });
    expect(abandoned.completed).toBe(true);
    expect(await auditCount('key_rotation.abandoned')).toBe(1);
    expect((await runs()).filter((r) => r.status === 'abandoned')).toHaveLength(1);
    expect((await verifyKeys(ctx.ownerDb, latestKeys)).ok).toBe(true);
  });

  it('OPS-012 only one job at a time, only as the schema owner, and only with valid options', async () => {
    const holder = await ctx.ownerDb.pool.connect();
    try {
      await holder.query('SELECT pg_advisory_lock($1)', [KEY_ROTATION_LOCK]);
      await expect(rotateKeys(ctx.ownerDb, latestKeys)).rejects.toThrow(
        'Another re-key job is running',
      );
    } finally {
      await holder.query('SELECT pg_advisory_unlock($1)', [KEY_ROTATION_LOCK]);
      holder.release();
    }
    await expect(rotateKeys(ctx.appDb, latestKeys)).rejects.toThrow(/schema owner/);
    await expect(rotateKeys(ctx.ownerDb, newKeys(), { batchSize: 0 })).rejects.toThrow(
      RotationError,
    );
    await expect(
      rotateKeys(ctx.ownerDb, newKeys(), { targets: ['nope' as 'export_file'] }),
    ).rejects.toThrow(/Unknown target/);
  });

  it('OPS-012 FR-065 the credential value stays immutable for the API role and outside a rotation', async () => {
    const id = students[9]!.credentialId;
    const bogus = randomBytes(32);
    // bkl_app, even with the rotation flag set.
    const app = await ctx.appDb.pool.connect();
    try {
      await app.query('BEGIN');
      await app.query(
        `SELECT set_config('app.all_centers', 'on', true), set_config('bkl.key_rotation', 'on', true)`,
      );
      await expect(
        app.query('UPDATE scan_credential SET value_hash = $2 WHERE credential_id = $1', [
          id,
          bogus,
        ]),
      ).rejects.toThrow(/immutable|permission denied/);
    } finally {
      await app.query('ROLLBACK');
      app.release();
    }
    // The owner without the rotation flag.
    await expect(
      ctx.ownerDb.query('UPDATE scan_credential SET value_hash = $2 WHERE credential_id = $1', [
        id,
        bogus,
      ]),
    ).rejects.toThrow(/immutable/);
    await expect(
      ctx.ownerDb.query(
        `UPDATE scan_credential SET kind = 'student_card' WHERE credential_id = $1`,
        [id],
      ),
    ).rejects.toThrow(/immutable/);
    // The API role cannot read or write the run table.
    await expect(ctx.appDb.query('SELECT 1 FROM key_rotation_run')).rejects.toThrow(
      /permission denied/,
    );
  });
});
