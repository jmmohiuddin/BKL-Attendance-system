import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { ScanResult } from '@bkl/contracts';
import { newId } from '../../modules/attendance/repo.ts';
import { testConfig, useTestApp } from '../testing/app.ts';
import {
  createCenter,
  createCredential,
  createDevice,
  createStudent,
  createUser,
} from '../testing/factories.ts';
import {
  credentialValueHash,
  dataKeyId,
  decryptString,
  encryptString,
  envelopeKeyId,
} from './index.ts';
import { rotateKeys, verifyKeys, type RotationKeys } from './rotation.ts';

/**
 * OPS-012 (TC-SEC-013 supporting) review fixes for the re-key tooling, against real PostgreSQL:
 *  - a started-but-unconfirmed MFA enrolment secret (staff_user.mfa_pending_secret_enc) is re-keyed and
 *    checked by verify, so the enrolment can still be confirmed after the window closes;
 *  - a scan resolves while the job changes the stored hash (one-snapshot lookup of both candidates);
 *  - a dry run counts roster salts with the same rule as a real run.
 */

const b64 = () => randomBytes(32).toString('base64');
const OLD = { CREDENTIAL_PEPPER: b64(), DATA_ENCRYPTION_KEY: b64() };
const NEW = { CREDENTIAL_PEPPER: b64(), DATA_ENCRYPTION_KEY: b64() };
const WINDOW = {
  ...NEW,
  CREDENTIAL_PEPPER_PREVIOUS: OLD.CREDENTIAL_PEPPER,
  DATA_ENCRYPTION_KEY_PREVIOUS: OLD.DATA_ENCRYPTION_KEY,
};

function noonZone(now = new Date()): string {
  const offset = 12 - now.getUTCHours();
  if (offset === 0) return 'Etc/UTC';
  return offset > 0 ? `Etc/GMT-${offset}` : `Etc/GMT+${-offset}`;
}

describe('OPS-012 key rotation review fixes', () => {
  // ctx.app runs in the rotation window: NEW current, OLD previous.
  const ctx = useTestApp({ env: WINDOW });

  const windowKeys = (): RotationKeys => ({
    dataKey: ctx.config.secrets.dataEncryptionKey,
    dataKeyPrevious: ctx.config.secrets.dataEncryptionKeyPrevious,
    pepper: ctx.config.secrets.credentialPepper,
    pepperPrevious: ctx.config.secrets.credentialPepperPrevious,
  });

  it('OPS-012 a pending MFA enrolment secret under the old key is reported by verify and re-keyed', async () => {
    const oldConfig = testConfig(ctx.database.url, OLD);
    const user = await createUser(ctx.ownerDb, oldConfig, {});
    const secret = 'JBSWY3DPEHPK3PXP';
    const aad = `staff_user.mfa_secret:${user.userId}`;
    await ctx.ownerDb.query(
      'UPDATE staff_user SET mfa_pending_secret_enc = $2 WHERE user_id = $1',
      [user.userId, encryptString(oldConfig.secrets.dataEncryptionKey, secret, aad)],
    );

    const before = await verifyKeys(ctx.ownerDb, windowKeys());
    expect(before.ok).toBe(false);
    expect(before.targets.staff_user_mfa_pending).toMatchObject({
      rows: 1,
      notCurrentKey: 1,
      undecryptable: 0,
    });

    const dry = await rotateKeys(ctx.ownerDb, windowKeys(), {
      dryRun: true,
      targets: ['staff_user_mfa_pending'],
    });
    expect(dry.targets.staff_user_mfa_pending).toMatchObject({ reencrypted: 1 });

    const report = await rotateKeys(ctx.ownerDb, windowKeys(), {
      targets: ['staff_user_mfa_pending'],
    });
    expect(report.completed).toBe(true);
    expect(report.targets.staff_user_mfa_pending).toMatchObject({ scanned: 1, reencrypted: 1 });

    const { rows } = await ctx.ownerDb.query<{ enc: Buffer }>(
      'SELECT mfa_pending_secret_enc AS enc FROM staff_user WHERE user_id = $1',
      [user.userId],
    );
    expect(envelopeKeyId(rows[0]!.enc)).toBe(dataKeyId(ctx.config.secrets.dataEncryptionKey));
    // After the window: the new key alone opens it, so the enrolment can still be confirmed.
    const after = testConfig(ctx.database.url, NEW);
    expect(decryptString(after.secrets.dataEncryptionKey, rows[0]!.enc, aad)).toBe(secret);
    const clean = await verifyKeys(ctx.ownerDb, windowKeys());
    expect(clean.targets.staff_user_mfa_pending).toMatchObject({ rows: 1, notCurrentKey: 0 });
  });

  it('OPS-012 FR-013 a scan never reads as unknown while the stored hash moves to the new pepper', async () => {
    const admin = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'hq_admin', centerId: null }],
    });
    const { centerId } = await createCenter(ctx.ownerDb, { timeZone: noonZone() });
    await ctx.ownerDb.query(
      `INSERT INTO configuration (center_id, key, value, changed_by) VALUES ($1, 'clock_tolerance_s', '3600', $2)`,
      [centerId, admin.userId],
    );
    const device = await createDevice(ctx.ownerDb, { centerId });
    const { studentId } = await createStudent(ctx.ownerDb, {
      centerId,
      createdBy: admin.userId,
      shortName: 'Race',
    });
    const oldConfig = testConfig(ctx.database.url, OLD);
    const cred = await createCredential(ctx.ownerDb, oldConfig, {
      studentId,
      centerId,
      createdBy: admin.userId,
    });
    const hashes = [
      credentialValueHash(oldConfig.secrets.credentialPepper, cred.value),
      credentialValueHash(ctx.config.secrets.credentialPepper, cred.value),
    ];

    // Stand-in for the re-key job at its worst: the stored hash moves between the two peppers and
    // commits as often as possible while the station keeps scanning the same code.
    let flipping = true;
    let flips = 0;
    const flipper = (async () => {
      const client = await ctx.ownerDb.pool.connect();
      try {
        while (flipping) {
          await client.query('BEGIN');
          await client.query(`SELECT set_config('bkl.key_rotation', 'on', true)`);
          await client.query(
            'UPDATE scan_credential SET value_hash = $2 WHERE credential_id = $1',
            [cred.credentialId, hashes[flips % 2 === 0 ? 1 : 0]],
          );
          await client.query('COMMIT');
          flips++;
        }
      } finally {
        client.release();
      }
    })();

    const outcomes: string[] = [];
    try {
      for (let seq = 1; seq <= 150; seq++) {
        const eventId = newId();
        const r = await ctx.app.inject({
          method: 'POST',
          url: '/api/v1/scans',
          headers: { authorization: `Bearer ${device.token!}`, 'idempotency-key': eventId },
          payload: {
            event_id: eventId,
            station_id: device.deviceId,
            occurred_at: new Date().toISOString(),
            sequence: seq,
            value: cred.value,
          },
        });
        expect(r.statusCode).toBe(200);
        outcomes.push(r.json<ScanResult>().outcome);
      }
    } finally {
      flipping = false;
      await flipper;
    }
    expect(flips).toBeGreaterThan(10);
    expect(outcomes).toHaveLength(150);
    expect(outcomes).not.toContain('unknown');
  });

  it('OPS-012 a dry run does not count roster salts that a run for the same keys already replaced', async () => {
    const first = await rotateKeys(ctx.ownerDb, windowKeys(), { dryRun: true });
    expect(first.targets.roster_salt!.rehashed).toBeGreaterThanOrEqual(1);
    const run = await rotateKeys(ctx.ownerDb, windowKeys());
    expect(run.completed).toBe(true);
    expect(run.targets.roster_salt!.rehashed).toBeGreaterThanOrEqual(1);
    const again = await rotateKeys(ctx.ownerDb, windowKeys(), { dryRun: true });
    expect(again.targets.roster_salt).toMatchObject({ rehashed: 0 });
    for (const t of Object.values(again.targets)) {
      expect(t.reencrypted).toBe(0);
      expect(t.rehashed).toBe(0);
    }
    const verify = await verifyKeys(ctx.ownerDb, windowKeys(), { record: true });
    expect(verify.ok).toBe(true);
  });
});
