import { writeAudit } from '../audit/writer.ts';
import type { Db } from '../db/pool.ts';
import { SYSTEM_SCOPE, withTransaction, type Tx, type TxScope } from '../db/tx.ts';
import {
  credentialValueHash,
  dataKeyId,
  decrypt,
  encrypt,
  envelopeKeyId,
  KEY_ID_BYTES,
  pepperId,
  registerKeyRing,
} from './index.ts';

/**
 * Re-key job for DATA_ENCRYPTION_KEY and CREDENTIAL_PEPPER (OPS-012 "rotated on staff departure and
 * yearly", DOC-017 section 11, runbook "Key and pepper rotation"). Used by src/cli/rotate-keys.ts.
 *
 * Model:
 *  - Every ciphertext names its key (envelope v2 key id); every credential value hash is recomputable
 *    from the decrypted value. So the state of each row is derived from the row itself: a row is
 *    current when its key id is the current data key's id and its hash equals HMAC(current pepper,
 *    value). The job is therefore idempotent: re-running it skips current rows.
 *  - The API runs with the current key and pepper plus the previous ones (`*_PREVIOUS`) during the
 *    window, so reads and code lookups work whether or not a row has been re-keyed yet (no downtime).
 *  - Work is done in small batches. Each batch is one transaction: lock the rows (FOR UPDATE, short
 *    lock timeout), decrypt with the key ring, re-encrypt with the current key, recompute the hash,
 *    update, record the cursor in key_rotation_run and write one audit_event. A crash loses at most
 *    the open batch, which rolls back; the next run resumes from the recorded cursor.
 *  - The roster salt of every center is replaced (retire + new roster_secret + roster version bump),
 *    so stations re-download a full roster hashed with the new salt.
 *
 * Never logged or audited: keys, peppers, salts, values or hashes. Key ids are HMAC-derived and safe.
 */

export const ROTATION_TARGETS = [
  'scan_credential',
  'center_test_card',
  // Pending enrolment secrets before enrolled ones: a confirmation copies the pending ciphertext to
  // mfa_secret_enc, so a confirmation during the job either copies an already re-keyed secret or is
  // picked up by the staff_user_mfa pass that follows.
  'staff_user_mfa_pending',
  'staff_user_mfa',
  'export_file',
  'roster_salt',
] as const;
export type RotationTarget = (typeof ROTATION_TARGETS)[number];
type CipherTarget = Exclude<RotationTarget, 'roster_salt'>;

/** Session advisory lock held by a running re-key job (one at a time). */
export const KEY_ROTATION_LOCK = 7_420_042_130;

export const DEFAULT_BATCH_SIZE = 200;
export const MAX_BATCH_SIZE = 1000;

export interface RotationKeys {
  dataKey: Buffer;
  dataKeyPrevious?: Buffer | undefined;
  pepper: Buffer;
  pepperPrevious?: Buffer | undefined;
}

export class RotationError extends Error {
  override readonly name = 'RotationError';
}

interface CipherSpec {
  table: string;
  pk: string;
  enc: string;
  hash: string | null;
  /** Extra row filter (rows without a ciphertext). */
  where: string | null;
  /** Associated data, exactly as the owning module encrypts it (a mismatch fails closed). */
  aad: (id: string) => string;
  /** Upper bound for the batch size (export files can be large). */
  maxBatch: number;
}

const CIPHER_SPECS: Record<CipherTarget, CipherSpec> = {
  // modules/credentials/values.ts CREDENTIAL_VALUE_AAD
  scan_credential: {
    table: 'scan_credential',
    pk: 'credential_id',
    enc: 'value_enc',
    hash: 'value_hash',
    where: null,
    aad: () => 'scan_credential.value',
    maxBatch: MAX_BATCH_SIZE,
  },
  // modules/attendance/test-card.ts AAD
  center_test_card: {
    table: 'center_test_card',
    pk: 'test_card_id',
    enc: 'value_enc',
    hash: 'value_hash',
    where: null,
    aad: () => 'center_test_card.value',
    maxBatch: MAX_BATCH_SIZE,
  },
  // modules/access/auth-service.ts MFA_SECRET_AAD
  staff_user_mfa: {
    table: 'staff_user',
    pk: 'user_id',
    enc: 'mfa_secret_enc',
    hash: null,
    where: 'mfa_secret_enc IS NOT NULL',
    aad: (id) => `staff_user.mfa_secret:${id}`,
    maxBatch: MAX_BATCH_SIZE,
  },
  // modules/access/auth-service.ts: an enrolment that is started but not yet confirmed keeps its
  // secret in mfa_pending_secret_enc (same AAD); confirming copies the ciphertext to mfa_secret_enc.
  staff_user_mfa_pending: {
    table: 'staff_user',
    pk: 'user_id',
    enc: 'mfa_pending_secret_enc',
    hash: null,
    where: 'mfa_pending_secret_enc IS NOT NULL',
    aad: (id) => `staff_user.mfa_secret:${id}`,
    maxBatch: MAX_BATCH_SIZE,
  },
  // modules/reporting/exports.ts fileAad
  export_file: {
    table: 'export_file',
    pk: 'export_id',
    enc: 'content_enc',
    hash: null,
    where: null,
    aad: (id) => `export_file:${id}`,
    maxBatch: 10,
  },
};

export interface TargetProgress {
  cursor: string | null;
  done: boolean;
  scanned: number;
  reencrypted: number;
  rehashed: number;
  batches: number;
}

const emptyProgress = (): TargetProgress => ({
  cursor: null,
  done: false,
  scanned: 0,
  reencrypted: 0,
  rehashed: 0,
  batches: 0,
});

export interface RotateOptions {
  targets?: readonly RotationTarget[];
  batchSize?: number;
  /** Report what would change; writes nothing (no run row, no audit, no lock). */
  dryRun?: boolean;
  /** Stop after this many batches (the run stays open and resumes next time). */
  maxBatches?: number;
  /** Pause between batches, to limit the load on a live system. */
  pauseMs?: number;
  /** Close an open run made for other key ids (status abandoned) instead of refusing. */
  abandonOpenRun?: boolean;
  /** Lock timeout per batch; a batch that cannot lock its rows in time is retried. */
  lockTimeoutMs?: number;
  actor?: string;
  log?: (line: string) => void;
}

export interface RotateReport {
  runId: string | null;
  resumed: boolean;
  dryRun: boolean;
  completed: boolean;
  dataKeyId: string;
  pepperId: string;
  targets: Partial<Record<RotationTarget, TargetProgress>>;
}

interface RunRow {
  run_id: string;
  data_key_id: string;
  pepper_id: string;
  targets: string[];
  progress: Partial<Record<RotationTarget, TargetProgress>>;
  started_at: Date;
}

function keyIds(keys: RotationKeys) {
  return {
    dataKeyId: dataKeyId(keys.dataKey),
    pepperId: pepperId(keys.pepper),
    previousDataKeyId: keys.dataKeyPrevious ? dataKeyId(keys.dataKeyPrevious) : null,
    previousPepperId: keys.pepperPrevious ? pepperId(keys.pepperPrevious) : null,
  };
}

function prepareKeys(keys: RotationKeys): void {
  if (keys.dataKey.length !== 32)
    throw new RotationError('The data encryption key must be 32 bytes');
  if (keys.dataKeyPrevious && keys.dataKeyPrevious.length !== 32) {
    throw new RotationError('The previous data encryption key must be 32 bytes');
  }
  registerKeyRing(keys.dataKey, keys.dataKeyPrevious ? [keys.dataKeyPrevious] : []);
  registerKeyRing(keys.pepper, keys.pepperPrevious ? [keys.pepperPrevious] : []);
}

function normaliseTargets(targets: readonly RotationTarget[] | undefined): RotationTarget[] {
  const list = targets && targets.length > 0 ? targets : ROTATION_TARGETS;
  for (const t of list) {
    if (!ROTATION_TARGETS.includes(t)) throw new RotationError(`Unknown target ${String(t)}`);
  }
  // Always in the canonical order (credentials first: they matter most for scanning).
  return ROTATION_TARGETS.filter((t) => list.includes(t));
}

function clampBatch(n: number | undefined): number {
  const v = n ?? DEFAULT_BATCH_SIZE;
  if (!Number.isInteger(v) || v < 1 || v > MAX_BATCH_SIZE) {
    throw new RotationError(`The batch size must be an integer from 1 to ${MAX_BATCH_SIZE}`);
  }
  return v;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** True when the connection may re-key (owner of the tables, not bkl_app). */
export async function assertOwnerConnection(db: Db): Promise<void> {
  const { rows } = await db.query<{ ok: boolean }>(
    `SELECT current_user <> 'bkl_app'
            AND pg_has_role(current_user, (SELECT relowner FROM pg_class
                                             WHERE oid = 'public.scan_credential'::regclass), 'USAGE') AS ok`,
  );
  if (!rows[0]?.ok) {
    throw new RotationError(
      'The re-key job must connect as the schema owner (DATABASE_MIGRATION_URL), not as the API role',
    );
  }
}

interface CipherRow {
  id: string;
  enc: Buffer;
  hash: Buffer | null;
}

interface BatchResult {
  rows: number;
  lastId: string | null;
  reencrypted: number;
  rehashed: number;
}

function describeEnvelope(enc: Buffer): string {
  try {
    return envelopeKeyId(enc) ?? 'v1 envelope';
  } catch {
    return 'unknown envelope';
  }
}

/** Decrypt, re-encrypt with the current key when needed, recompute the hash when needed. */
function rekeyRow(
  spec: CipherSpec,
  target: CipherTarget,
  keys: RotationKeys,
  currentKeyId: string,
  row: CipherRow,
): { enc: Buffer | null; hash: Buffer | null } {
  const aad = spec.aad(row.id);
  let plain: Buffer;
  try {
    plain = decrypt(keys.dataKey, row.enc, aad);
  } catch {
    throw new RotationError(
      `${target} ${row.id}: the stored ciphertext (${describeEnvelope(row.enc)}) cannot be decrypted ` +
        'with the configured data keys; set DATA_ENCRYPTION_KEY_PREVIOUS to the key it was written with',
    );
  }
  let enc: Buffer | null = null;
  if (describeEnvelope(row.enc) !== currentKeyId) {
    enc = encrypt(keys.dataKey, plain, aad);
    // Read back before writing: never store a ciphertext that does not open to the same bytes.
    if (!decrypt(keys.dataKey, enc, aad).equals(plain)) {
      throw new RotationError(`${target} ${row.id}: re-encryption check failed`);
    }
  }
  let hash: Buffer | null = null;
  if (spec.hash) {
    const fresh = credentialValueHash(keys.pepper, plain.toString('utf8'));
    if (!row.hash || !fresh.equals(row.hash)) hash = fresh;
  }
  plain.fill(0);
  return { enc, hash };
}

async function selectCipherRows(
  tx: Tx,
  spec: CipherSpec,
  cursor: string | null,
  limit: number,
  currentKeyId: string,
  lock: boolean,
): Promise<CipherRow[]> {
  const where = [`($1::uuid IS NULL OR ${spec.pk} > $1::uuid)`];
  if (spec.where) where.push(spec.where);
  const params: unknown[] = [cursor, limit];
  if (!spec.hash) {
    // Without a hash to recompute, only ciphertexts under another key need work (filtered in SQL so
    // that large export files under the current key are never read).
    params.push(Buffer.from(currentKeyId, 'hex'));
    where.push(
      `(get_byte(${spec.enc}, 0) <> 2 OR substring(${spec.enc} FROM 2 FOR ${KEY_ID_BYTES}) <> $3::bytea)`,
    );
  }
  const { rows } = await tx.query<CipherRow>(
    `SELECT ${spec.pk}::text AS id, ${spec.enc} AS enc, ${spec.hash ?? 'NULL::bytea'} AS hash
       FROM ${spec.table}
      WHERE ${where.join(' AND ')}
      ORDER BY ${spec.pk}
      LIMIT $2${lock ? ' FOR UPDATE' : ''}`,
    params,
  );
  return rows;
}

async function cipherBatch(
  tx: Tx,
  target: CipherTarget,
  keys: RotationKeys,
  cursor: string | null,
  batchSize: number,
  dryRun: boolean,
): Promise<BatchResult> {
  const spec = CIPHER_SPECS[target];
  const currentKeyId = dataKeyId(keys.dataKey);
  const rows = await selectCipherRows(
    tx,
    spec,
    cursor,
    Math.min(batchSize, spec.maxBatch),
    currentKeyId,
    !dryRun,
  );
  let reencrypted = 0;
  let rehashed = 0;
  for (const row of rows) {
    const next = rekeyRow(spec, target, keys, currentKeyId, row);
    if (next.enc) reencrypted++;
    if (next.hash) rehashed++;
    if (dryRun || (!next.enc && !next.hash)) continue;
    const sets: string[] = [];
    const params: unknown[] = [row.id];
    if (next.enc) {
      params.push(next.enc);
      sets.push(`${spec.enc} = $${params.length}`);
    }
    if (next.hash && spec.hash) {
      params.push(next.hash);
      sets.push(`${spec.hash} = $${params.length}`);
    }
    try {
      await tx.query(`UPDATE ${spec.table} SET ${sets.join(', ')} WHERE ${spec.pk} = $1`, params);
    } catch (err) {
      if ((err as { code?: string }).code === '23505') {
        throw new RotationError(
          `${target} ${row.id}: its value is already stored under another row with the new pepper ` +
            '(a duplicate code was created during the rotation window); resolve the duplicate, then re-run',
        );
      }
      throw err;
    }
  }
  return { rows: rows.length, lastId: rows.at(-1)?.id ?? null, reencrypted, rehashed };
}

/** Replace the roster salt of centers whose current salt predates the run (resumable). */
async function rosterSaltBatch(
  tx: Tx,
  cursor: string | null,
  batchSize: number,
  since: Date,
  dryRun: boolean,
): Promise<BatchResult & { centers: string[] }> {
  const { rows } = await tx.query<{ center_id: string; salt_id: string; created_at: Date }>(
    `SELECT rs.center_id::text AS center_id, rs.salt_id, rs.created_at
       FROM roster_secret rs
      WHERE rs.retired_at IS NULL AND ($1::uuid IS NULL OR rs.center_id > $1::uuid)
      ORDER BY rs.center_id
      LIMIT $2${dryRun ? '' : ' FOR UPDATE'}`,
    [cursor, batchSize],
  );
  const due = rows.filter((r) => r.created_at.getTime() < since.getTime());
  if (!dryRun && due.length > 0) {
    const ids = due.map((r) => r.center_id);
    await tx.query(
      `UPDATE roster_secret SET retired_at = now()
        WHERE center_id = ANY($1::uuid[]) AND retired_at IS NULL`,
      [ids],
    );
    await tx.query(`INSERT INTO roster_secret (center_id) SELECT unnest($1::uuid[])`, [ids]);
    // Stations see the new version on their next heartbeat; the snapshot rebuild notices the salt
    // change and serves a full roster from the next version (devices/roster.ts).
    await tx.query(
      `UPDATE roster_version SET version = version + 1, updated_at = now()
        WHERE center_id = ANY($1::uuid[])`,
      [ids],
    );
  }
  return {
    rows: rows.length,
    lastId: rows.at(-1)?.center_id ?? null,
    reencrypted: 0,
    rehashed: due.length,
    centers: due.map((r) => r.center_id),
  };
}

/**
 * Roster salts older than the first run for the same key ids are replaced. A re-run for keys that
 * were already rotated therefore leaves the salts alone (idempotent); a crashed run resumes.
 */
async function rosterSince(
  tx: Tx,
  ids: { data_key_id: string; pepper_id: string },
  fallback: Date,
): Promise<Date> {
  const { rows } = await tx.query<{ since: Date | null }>(
    `SELECT min(started_at) AS since FROM key_rotation_run
      WHERE data_key_id = $1 AND pepper_id = $2 AND status IN ('running', 'completed')
        AND 'roster_salt' = ANY(targets)`,
    [ids.data_key_id, ids.pepper_id],
  );
  return rows[0]?.since ?? fallback;
}

async function openRun(
  db: Db,
  scope: TxScope,
  keys: RotationKeys,
  targets: RotationTarget[],
  opts: RotateOptions,
): Promise<{ run: RunRow; resumed: boolean; since: Date }> {
  const ids = keyIds(keys);
  return withTransaction(db, scope, async (tx) => {
    const open = await tx.query<RunRow>(
      `SELECT run_id, data_key_id, pepper_id, targets, progress, started_at
         FROM key_rotation_run WHERE status = 'running' FOR UPDATE`,
    );
    const existing = open.rows[0];
    if (existing) {
      const sameKeys =
        existing.data_key_id === ids.dataKeyId && existing.pepper_id === ids.pepperId;
      if (sameKeys) {
        const missing = targets.filter((t) => !existing.targets.includes(t));
        if (missing.length > 0) {
          await tx.query(
            `UPDATE key_rotation_run SET targets = targets || $2::text[], updated_at = now()
              WHERE run_id = $1`,
            [existing.run_id, missing],
          );
          existing.targets = [...existing.targets, ...missing];
        }
        return {
          run: existing,
          resumed: true,
          since: await rosterSince(tx, existing, existing.started_at),
        };
      }
      if (!opts.abandonOpenRun) {
        throw new RotationError(
          `Run ${existing.run_id} is open for other keys (data key ${existing.data_key_id}, pepper ` +
            `${existing.pepper_id}); finish it with those keys or pass --abandon-open-run`,
        );
      }
      await tx.query(
        `UPDATE key_rotation_run SET status = 'abandoned', finished_at = now(), updated_at = now()
          WHERE run_id = $1`,
        [existing.run_id],
      );
      await writeAudit(tx, {
        actorType: 'system',
        actorId: null,
        action: 'key_rotation.abandoned',
        objectType: 'key_rotation_run',
        objectId: existing.run_id,
        before: { data_key_id: existing.data_key_id, pepper_id: existing.pepper_id },
        ipOrDevice: 'cli',
      });
    }
    const { rows } = await tx.query<RunRow>(
      `INSERT INTO key_rotation_run
              (data_key_id, pepper_id, previous_data_key_id, previous_pepper_id, targets, actor)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING run_id, data_key_id, pepper_id, targets, progress, started_at`,
      [
        ids.dataKeyId,
        ids.pepperId,
        ids.previousDataKeyId,
        ids.previousPepperId,
        targets,
        (opts.actor ?? 'cli:rotate-keys').slice(0, 120),
      ],
    );
    const run = rows[0]!;
    await writeAudit(tx, {
      actorType: 'system',
      actorId: null,
      action: 'key_rotation.started',
      objectType: 'key_rotation_run',
      objectId: run.run_id,
      after: {
        data_key_id: ids.dataKeyId,
        pepper_id: ids.pepperId,
        previous_data_key_id: ids.previousDataKeyId,
        previous_pepper_id: ids.previousPepperId,
        targets,
      },
      ipOrDevice: 'cli',
    });
    return { run, resumed: false, since: await rosterSince(tx, run, run.started_at) };
  });
}

function isLockTimeout(err: unknown): boolean {
  return (err as { code?: string }).code === '55P03';
}

/**
 * Re-key the stored data to the given current key and pepper. Resumes the open run for the same key
 * ids; otherwise starts a new run. With dryRun, only counts what would change.
 */
export async function rotateKeys(
  db: Db,
  keys: RotationKeys,
  opts: RotateOptions = {},
): Promise<RotateReport> {
  prepareKeys(keys);
  const targets = normaliseTargets(opts.targets);
  const batchSize = clampBatch(opts.batchSize);
  const log = opts.log ?? (() => undefined);
  const ids = keyIds(keys);
  const scope: TxScope = {
    ...SYSTEM_SCOPE,
    actor: (opts.actor ?? 'cli:rotate-keys').slice(0, 120),
  };
  const dryRun = opts.dryRun === true;
  const report: RotateReport = {
    runId: null,
    resumed: false,
    dryRun,
    completed: false,
    dataKeyId: ids.dataKeyId,
    pepperId: ids.pepperId,
    targets: {},
  };

  if (dryRun) {
    // Same rule as a real run: salts already replaced for these key ids are not counted again.
    const since = await withTransaction(
      db,
      scope,
      (tx) => rosterSince(tx, { data_key_id: ids.dataKeyId, pepper_id: ids.pepperId }, new Date()),
      { readOnly: true },
    );
    for (const target of targets) {
      const p = emptyProgress();
      for (;;) {
        const r = await withTransaction(
          db,
          scope,
          (tx) =>
            target === 'roster_salt'
              ? rosterSaltBatch(tx, p.cursor, batchSize, since, true)
              : cipherBatch(tx, target, keys, p.cursor, batchSize, true),
          { readOnly: true },
        );
        if (r.rows === 0) break;
        p.scanned += r.rows;
        p.reencrypted += r.reencrypted;
        p.rehashed += r.rehashed;
        p.batches++;
        p.cursor = r.lastId;
      }
      p.done = true;
      p.cursor = null;
      report.targets[target] = p;
      log(
        `[dry-run] ${target}: ${p.scanned} rows checked, ${p.reencrypted} to re-encrypt, ` +
          `${p.rehashed} to ${target === 'roster_salt' ? 'replace' : 're-hash'}`,
      );
    }
    report.completed = true;
    return report;
  }

  await assertOwnerConnection(db);
  const lockClient = await db.connect();
  let locked = false;
  try {
    const got = await lockClient.query<{ ok: boolean }>('SELECT pg_try_advisory_lock($1) AS ok', [
      KEY_ROTATION_LOCK,
    ]);
    locked = got.rows[0]?.ok === true;
    if (!locked) throw new RotationError('Another re-key job is running');

    const { run, resumed, since } = await openRun(db, scope, keys, targets, opts);
    report.runId = run.run_id;
    report.resumed = resumed;
    const runTargets = ROTATION_TARGETS.filter((t) => run.targets.includes(t));
    log(
      `${resumed ? 'Resuming' : 'Started'} run ${run.run_id}: data key ${ids.dataKeyId}, pepper ` +
        `${ids.pepperId}, targets ${runTargets.join(', ')}`,
    );
    let batchesThisCall = 0;
    let stopped = false;

    for (const target of runTargets) {
      const p: TargetProgress = { ...emptyProgress(), ...(run.progress[target] ?? {}) };
      report.targets[target] = p;
      while (!p.done) {
        if (opts.maxBatches !== undefined && batchesThisCall >= opts.maxBatches) {
          stopped = true;
          break;
        }
        let attempt = 0;
        for (;;) {
          try {
            const { r, next } = await withTransaction(db, scope, async (tx) => {
              await tx.query(
                `SELECT set_config('bkl.key_rotation', 'on', true),
                        set_config('lock_timeout', $1, true)`,
                [`${opts.lockTimeoutMs ?? 5000}ms`],
              );
              const r: BatchResult & { centers?: string[] } =
                target === 'roster_salt'
                  ? await rosterSaltBatch(tx, p.cursor, batchSize, since, false)
                  : await cipherBatch(tx, target, keys, p.cursor, batchSize, false);
              const next: TargetProgress = {
                cursor: r.rows === 0 ? p.cursor : r.lastId,
                done: r.rows === 0,
                scanned: p.scanned + r.rows,
                reencrypted: p.reencrypted + r.reencrypted,
                rehashed: p.rehashed + r.rehashed,
                batches: p.batches + (r.rows === 0 ? 0 : 1),
              };
              await tx.query(
                `UPDATE key_rotation_run
                    SET progress = jsonb_set(progress, ARRAY[$2::text], $3::jsonb), updated_at = now()
                  WHERE run_id = $1`,
                [run.run_id, target, JSON.stringify(next)],
              );
              if (r.rows > 0) {
                await writeAudit(tx, {
                  actorType: 'system',
                  actorId: null,
                  action: 'key_rotation.batch',
                  objectType: 'key_rotation_run',
                  objectId: run.run_id,
                  after: {
                    target,
                    batch: next.batches,
                    rows: r.rows,
                    reencrypted: r.reencrypted,
                    [target === 'roster_salt' ? 'salts_replaced' : 'rehashed']: r.rehashed,
                    last_id: r.lastId,
                    data_key_id: ids.dataKeyId,
                    pepper_id: ids.pepperId,
                  },
                  ipOrDevice: 'cli',
                });
              }
              for (const centerId of r.centers ?? []) {
                await writeAudit(tx, {
                  actorType: 'system',
                  actorId: null,
                  action: 'roster.salt_rotated',
                  objectType: 'roster_secret',
                  objectId: null,
                  centerId,
                  after: { run_id: run.run_id },
                  ipOrDevice: 'cli',
                });
              }
              return { r, next };
            });
            // Only after COMMIT: the in-memory progress follows what is durable.
            Object.assign(p, next);
            if (r.rows > 0) {
              log(
                `${target} batch ${next.batches}: ${r.rows} rows, ${r.reencrypted} re-encrypted, ` +
                  `${r.rehashed} ${target === 'roster_salt' ? 'salts replaced' : 're-hashed'} ` +
                  `(total ${next.scanned})`,
              );
            }
            break;
          } catch (err) {
            if (isLockTimeout(err) && attempt < 5) {
              attempt++;
              log(`${target}: rows are busy, retrying the batch (${attempt})`);
              await sleep(200 * attempt);
              continue;
            }
            throw err;
          }
        }
        batchesThisCall++;
        if (!p.done && opts.pauseMs) await sleep(opts.pauseMs);
      }
      if (stopped) break;
      log(
        `${target}: done (${p.scanned} rows, ${p.reencrypted} re-encrypted, ${p.rehashed} changed)`,
      );
    }

    if (!stopped) {
      await withTransaction(db, scope, async (tx) => {
        await tx.query(
          `UPDATE key_rotation_run SET status = 'completed', finished_at = now(), updated_at = now()
            WHERE run_id = $1`,
          [run.run_id],
        );
        await writeAudit(tx, {
          actorType: 'system',
          actorId: null,
          action: 'key_rotation.completed',
          objectType: 'key_rotation_run',
          objectId: run.run_id,
          after: Object.fromEntries(
            Object.entries(report.targets).map(([t, v]) => [
              t,
              { rows: v.scanned, reencrypted: v.reencrypted, changed: v.rehashed },
            ]),
          ),
          ipOrDevice: 'cli',
        });
      });
      report.completed = true;
      log(`Run ${run.run_id} completed; run "verify" next`);
    } else {
      log(
        `Stopped after ${batchesThisCall} batches; run ${run.run_id} stays open and resumes next time`,
      );
    }
    return report;
  } finally {
    if (locked) {
      await lockClient
        .query('SELECT pg_advisory_unlock($1)', [KEY_ROTATION_LOCK])
        .catch(() => undefined);
    }
    lockClient.release();
  }
}

export interface VerifyTargetReport {
  rows: number;
  /** Ciphertexts under another key (or v1 envelopes without a key id). */
  notCurrentKey: number;
  /** Ciphertexts no configured key opens. */
  undecryptable: number;
  /** Hashes not equal to HMAC(current pepper, value). */
  staleHash: number;
}

export interface VerifyReport {
  ok: boolean;
  dataKeyId: string;
  pepperId: string;
  previousKeysConfigured: boolean;
  targets: Record<CipherTarget, VerifyTargetReport>;
  /** Values that are both a credential and a test card (must be 0). */
  testCardCollisions: number;
  /** Centers without a current roster salt (must be 0). */
  centersWithoutRosterSalt: number;
  openRunId: string | null;
}

/**
 * Check every stored ciphertext and hash against the current key and pepper. With `record`, the
 * outcome is audited and, when everything is current, the latest completed run is marked verified.
 */
export async function verifyKeys(
  db: Db,
  keys: RotationKeys,
  opts: { batchSize?: number; record?: boolean; actor?: string; log?: (line: string) => void } = {},
): Promise<VerifyReport> {
  prepareKeys(keys);
  const batchSize = clampBatch(opts.batchSize ?? MAX_BATCH_SIZE);
  const ids = keyIds(keys);
  const scope: TxScope = {
    ...SYSTEM_SCOPE,
    actor: (opts.actor ?? 'cli:rotate-keys').slice(0, 120),
  };
  const targets = {} as Record<CipherTarget, VerifyTargetReport>;
  for (const target of Object.keys(CIPHER_SPECS) as CipherTarget[]) {
    const spec = CIPHER_SPECS[target];
    const t: VerifyTargetReport = { rows: 0, notCurrentKey: 0, undecryptable: 0, staleHash: 0 };
    let cursor: string | null = null;
    for (;;) {
      const rows = await withTransaction(
        db,
        scope,
        async (tx) => {
          const where = [`($1::uuid IS NULL OR ${spec.pk} > $1::uuid)`];
          if (spec.where) where.push(spec.where);
          // Export contents are only opened when not under the current key (they can be large).
          const enc = spec.hash
            ? spec.enc
            : `CASE WHEN get_byte(${spec.enc}, 0) = 2
                     AND substring(${spec.enc} FROM 2 FOR ${KEY_ID_BYTES}) = $3::bytea
                    THEN NULL ELSE ${spec.enc} END`;
          const params: unknown[] = [cursor, batchSize];
          if (!spec.hash) params.push(Buffer.from(ids.dataKeyId, 'hex'));
          return (
            await tx.query<{ id: string; enc: Buffer | null; hash: Buffer | null }>(
              `SELECT ${spec.pk}::text AS id, ${enc} AS enc, ${spec.hash ?? 'NULL::bytea'} AS hash
                 FROM ${spec.table} WHERE ${where.join(' AND ')}
                ORDER BY ${spec.pk} LIMIT $2`,
              params,
            )
          ).rows;
        },
        { readOnly: true },
      );
      if (rows.length === 0) break;
      for (const row of rows) {
        t.rows++;
        if (row.enc === null) continue; // under the current key (checked in SQL)
        if (describeEnvelope(row.enc) !== ids.dataKeyId) t.notCurrentKey++;
        let plain: Buffer;
        try {
          plain = decrypt(keys.dataKey, row.enc, spec.aad(row.id));
        } catch {
          t.undecryptable++;
          continue;
        }
        if (spec.hash) {
          const fresh = credentialValueHash(keys.pepper, plain.toString('utf8'));
          if (!row.hash || !fresh.equals(row.hash)) t.staleHash++;
        }
        plain.fill(0);
      }
      cursor = rows.at(-1)!.id;
    }
    targets[target] = t;
    opts.log?.(
      `${target}: ${t.rows} rows, ${t.notCurrentKey} not under the current key, ` +
        `${t.undecryptable} undecryptable, ${t.staleHash} stale hashes`,
    );
  }
  const extra = await withTransaction(
    db,
    scope,
    async (tx) => {
      const collisions = await tx.query<{ n: number }>(
        `SELECT count(*)::int AS n FROM scan_credential c JOIN center_test_card t ON t.value_hash = c.value_hash`,
      );
      const salts = await tx.query<{ n: number }>(
        `SELECT count(*)::int AS n FROM center c
          WHERE NOT EXISTS (SELECT 1 FROM roster_secret rs
                             WHERE rs.center_id = c.center_id AND rs.retired_at IS NULL)`,
      );
      const open = await tx.query<{ run_id: string }>(
        `SELECT run_id FROM key_rotation_run WHERE status = 'running'`,
      );
      return {
        collisions: collisions.rows[0]!.n,
        salts: salts.rows[0]!.n,
        open: open.rows[0]?.run_id ?? null,
      };
    },
    { readOnly: true },
  );
  const report: VerifyReport = {
    ok:
      extra.collisions === 0 &&
      extra.salts === 0 &&
      extra.open === null &&
      Object.values(targets).every(
        (t) => t.notCurrentKey === 0 && t.undecryptable === 0 && t.staleHash === 0,
      ),
    dataKeyId: ids.dataKeyId,
    pepperId: ids.pepperId,
    previousKeysConfigured: Boolean(keys.dataKeyPrevious || keys.pepperPrevious),
    targets,
    testCardCollisions: extra.collisions,
    centersWithoutRosterSalt: extra.salts,
    openRunId: extra.open,
  };
  if (opts.record) {
    await assertOwnerConnection(db);
    await withTransaction(db, scope, async (tx) => {
      let runId: string | null = null;
      if (report.ok) {
        const { rows } = await tx.query<{ run_id: string }>(
          `UPDATE key_rotation_run SET verified_at = now(), updated_at = now()
            WHERE run_id = (SELECT run_id FROM key_rotation_run
                             WHERE status = 'completed' AND data_key_id = $1 AND pepper_id = $2
                             ORDER BY finished_at DESC LIMIT 1)
          RETURNING run_id`,
          [ids.dataKeyId, ids.pepperId],
        );
        runId = rows[0]?.run_id ?? null;
      }
      await writeAudit(tx, {
        actorType: 'system',
        actorId: null,
        action: 'key_rotation.verified',
        objectType: 'key_rotation_run',
        objectId: runId ?? report.openRunId,
        after: {
          ok: report.ok,
          data_key_id: ids.dataKeyId,
          pepper_id: ids.pepperId,
          test_card_collisions: report.testCardCollisions,
          centers_without_roster_salt: report.centersWithoutRosterSalt,
          targets: Object.fromEntries(
            Object.entries(targets).map(([k, v]) => [
              k,
              {
                rows: v.rows,
                not_current_key: v.notCurrentKey,
                undecryptable: v.undecryptable,
                stale: v.staleHash,
              },
            ]),
          ),
        },
        ipOrDevice: 'cli',
      });
    });
  }
  return report;
}
