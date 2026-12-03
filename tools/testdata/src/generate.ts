import { chmod, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { writeAudit } from '../../../apps/api/src/core/audit/writer.ts';
import { Db } from '../../../apps/api/src/core/db/pool.ts';
import { SYSTEM_SCOPE, withTransaction } from '../../../apps/api/src/core/db/tx.ts';
import { generateHistory, type HistoryCounts } from './history.ts';
import { SYNTHETIC_MARKERS } from './names.ts';
import {
  addDays,
  generateReference,
  tagFromSeed,
  type GenSecrets,
  type ReferenceData,
} from './reference.ts';
import { Rng } from './rng.ts';
import { assertSafeTarget, redactUrl } from './safety.ts';
import type { Scenario } from './scenarios.ts';
import type { Queryable } from './sql.ts';

/**
 * One synthetic data run: guard -> reference data -> history -> provenance audit -> ANALYZE ->
 * manifest (counts, ids; no secrets) + secrets file (mode 0600: staff password, TOTP seeds, station
 * tokens, scannable codes) outside the repository. DOC-035 §7: test passwords and MFA seeds never live
 * in scripts or documents, so they are generated per run unless supplied through the environment.
 */

export class TestDataError extends Error {
  override readonly name = 'TestDataError';
}

function parseKey(name: string, value: string | undefined, exact?: number): Buffer {
  if (!value) throw new TestDataError(`${name} is not set (must match the target API's value)`);
  const buf = Buffer.from(value, 'base64');
  if (/replace|change-?me|example/i.test(value))
    throw new TestDataError(`${name} is a placeholder`);
  if (exact !== undefined ? buf.length !== exact : buf.length < 32) {
    throw new TestDataError(`${name} must decode to ${exact ?? 'at least 32'} bytes`);
  }
  return buf;
}

/** Credential pepper and encryption key of the target environment (never logged). */
export function secretsFromEnv(env: NodeJS.ProcessEnv = process.env): GenSecrets {
  return {
    credentialPepper: parseKey('CREDENTIAL_PEPPER', env.CREDENTIAL_PEPPER),
    dataEncryptionKey: parseKey('DATA_ENCRYPTION_KEY', env.DATA_ENCRYPTION_KEY, 32),
  };
}

export interface NonSyntheticReport {
  students: number;
  centers: number;
  staff: number;
}

/**
 * SEC-042 / DOC-035 ENV-05: records that do not carry the synthetic markers. Seed rows of the
 * migrations (programs, configuration) are not personal data and are not counted.
 */
export async function findNonSynthetic(db: Queryable): Promise<NonSyntheticReport> {
  const { rows } = await db.query<NonSyntheticReport>(
    `SELECT
       (SELECT count(*)::int FROM student s
         WHERE s.student_number IS NULL OR s.student_number NOT LIKE $1
            OR NOT EXISTS (SELECT 1 FROM import_batch b WHERE b.batch_id = s.import_batch_id
                                                          AND b.file_name LIKE $2)) AS students,
       (SELECT count(*)::int FROM center WHERE center_code NOT LIKE $3) AS centers,
       (SELECT count(*)::int FROM staff_user WHERE login NOT LIKE $4) AS staff`,
    [
      `${SYNTHETIC_MARKERS.studentNumberPrefix}%`,
      `${SYNTHETIC_MARKERS.batchFilePrefix}%`,
      `${SYNTHETIC_MARKERS.centerCodePrefix}%`,
      `${SYNTHETIC_MARKERS.loginPrefix}%`,
    ],
  );
  return rows[0]!;
}

export interface GenerateOptions {
  databaseUrl: string;
  scenario: Scenario;
  seed: string;
  tag?: string;
  /** Generation date (YYYY-MM-DD); history ends the day before. Default: today (UTC). */
  asOf?: string;
  outDir: string;
  secrets: GenSecrets;
  password?: string;
  history?: boolean;
  outbox?: boolean;
  /** Generate even though the target holds records without synthetic markers (never production). */
  allowNonSynthetic?: boolean;
  log?: (msg: string) => void;
  env?: NodeJS.ProcessEnv;
}

export interface RunManifest {
  kind: 'bkl-synthetic-run';
  version: 1;
  scenario: Scenario;
  seed: string;
  tag: string;
  asOf: string;
  historyStart: string;
  historyEnd: string;
  database: string;
  generatedAt: string;
  durationsMs: Record<string, number>;
  counts: Record<string, number>;
  centers: Array<{
    code: string;
    centerId: string;
    name: string;
    devices: Array<{ deviceId: string; label: string }>;
    students: number;
  }>;
  staff: Array<{ login: string; role: string; centerCode: string | null; status: string }>;
}

export interface RunSecrets {
  kind: 'bkl-synthetic-secrets';
  tag: string;
  password: string;
  staff: Array<{ login: string; role: string; centerCode: string | null; totpSecret: string }>;
  centers: Array<{
    code: string;
    centerId: string;
    devices: Array<{ deviceId: string; token: string }>;
    testCard: string;
    /** Currently scannable codes (active student, active credential). */
    codes: Array<{ studentId: string; value: string }>;
    /** A few codes that must be rejected (D-4): revoked codes and codes of inactive students. */
    rejectCodes: Array<{ value: string; expect: 'revoked' | 'inactive' }>;
  }>;
}

export interface GenerateResult {
  manifest: RunManifest;
  secrets: RunSecrets;
  ref: ReferenceData;
  history: HistoryCounts;
  manifestPath: string;
  secretsPath: string;
}

export async function generateRun(opts: GenerateOptions): Promise<GenerateResult> {
  assertSafeTarget({ databaseUrl: opts.databaseUrl }, opts.env);
  const log = opts.log ?? (() => undefined);
  const asOf = opts.asOf ?? new Date().toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(asOf)) throw new TestDataError('--as-of must be YYYY-MM-DD');
  const tag = (opts.tag ?? tagFromSeed(opts.seed)).toUpperCase();
  if (!/^[A-Z0-9]{2,6}$/.test(tag)) throw new TestDataError('--tag must be 2-6 characters A-Z0-9');
  const db = new Db({
    connectionString: opts.databaseUrl,
    appRole: null,
    max: 4,
    applicationName: 'bkl-testdata',
    statementTimeoutMs: 600_000,
  });
  const durations: Record<string, number> = {};
  const timed = async <T>(name: string, fn: () => Promise<T>): Promise<T> => {
    const t0 = Date.now();
    try {
      return await fn();
    } finally {
      durations[name] = Date.now() - t0;
    }
  };
  try {
    const before = await findNonSynthetic(db);
    // Any unmarked center, staff account or student means the target may be a real environment
    // (a production database is configured - centers, staff - before its first student exists).
    const unmarked = before.students + before.centers + before.staff;
    if (unmarked > 0 && !opts.allowNonSynthetic) {
      throw new TestDataError(
        `target already holds records without synthetic markers (${before.students} student(s), ` +
          `${before.centers} center(s), ${before.staff} staff account(s)); ` +
          'it may contain real data (SEC-042). Use an empty or synthetic-only database ' +
          '(or --allow-non-synthetic for a QA database seeded by tests).',
      );
    }
    const rng = new Rng(opts.seed, `scenario:${opts.scenario.name}`);
    const ref = await timed('reference', () =>
      withTransaction(
        db,
        SYSTEM_SCOPE,
        (tx) =>
          generateReference({
            db: tx,
            secrets: opts.secrets,
            scenario: opts.scenario,
            rng: rng.fork('reference'),
            tag,
            asOf,
            password: opts.password,
            log,
          }),
        { retries: 0 },
      ),
    );
    const historyEnd = addDays(asOf, -1);
    const history = await timed('history', () =>
      opts.history === false
        ? Promise.resolve({
            days: 0,
            rawScans: 0,
            attendanceEvents: 0,
            sessions: 0,
            incompleteSessions: 0,
            outbox: 0,
            audit: 0,
          })
        : generateHistory({
            db,
            secrets: opts.secrets,
            scenario: opts.scenario,
            ref,
            rng: rng.fork('history'),
            lastDay: historyEnd,
            outbox: opts.outbox,
            log,
          }),
    );
    // Provenance: the load itself is an audited change (DOC-015 §17), no personal data in it.
    await withTransaction(db, SYSTEM_SCOPE, (tx) =>
      writeAudit(tx, {
        actorType: 'system',
        actorId: null,
        action: 'testdata.generated',
        objectType: 'import_batch',
        objectId: ref.centers[0]!.batchId,
        after: {
          scenario: opts.scenario.name,
          tag,
          seed: opts.seed,
          counts: { ...ref.counts, raw_scans: history.rawScans, sessions: history.sessions },
        },
        reason: 'SEC-042 synthetic test data (tools/testdata)',
      }),
    );
    await timed('analyze', async () => {
      await db.query('ANALYZE');
    });

    const centerCode = (id: string | null) =>
      id === null ? null : (ref.centers.find((c) => c.centerId === id)?.code ?? null);
    const manifest: RunManifest = {
      kind: 'bkl-synthetic-run',
      version: 1,
      scenario: opts.scenario,
      seed: opts.seed,
      tag,
      asOf,
      historyStart: ref.historyStart,
      historyEnd,
      database: redactUrl(opts.databaseUrl),
      generatedAt: new Date().toISOString(),
      durationsMs: durations,
      counts: { ...ref.counts, ...history },
      centers: ref.centers.map((c) => ({
        code: c.code,
        centerId: c.centerId,
        name: c.name,
        devices: c.devices.map((d) => ({ deviceId: d.deviceId, label: d.label })),
        students: c.students.length,
      })),
      staff: ref.staff.map((s) => ({
        login: s.login,
        role: s.role,
        centerCode: centerCode(s.centerId),
        status: s.status,
      })),
    };
    const secrets: RunSecrets = {
      kind: 'bkl-synthetic-secrets',
      tag,
      password: ref.password,
      staff: ref.staff
        .filter((s) => s.status === 'active')
        .map((s) => ({
          login: s.login,
          role: s.role,
          centerCode: centerCode(s.centerId),
          totpSecret: s.totpSecret,
        })),
      centers: ref.centers.map((c) => ({
        code: c.code,
        centerId: c.centerId,
        devices: c.devices.map((d) => ({ deviceId: d.deviceId, token: d.token })),
        testCard: c.testCardValue,
        codes: c.students
          .filter((s) => s.status === 'active')
          .map((s) => ({
            studentId: s.studentId,
            value: s.credentials[s.credentials.length - 1]!.value,
          })),
        rejectCodes: [
          ...c.students
            .filter((s) => s.status === 'active')
            .flatMap((s) => s.credentials.filter((k) => k.status === 'revoked'))
            .slice(0, 3)
            .map((k) => ({ value: k.value, expect: 'revoked' as const })),
          ...c.students
            .filter((s) => s.status === 'inactive')
            .slice(0, 2)
            .map((s) => ({
              value: s.credentials[s.credentials.length - 1]!.value,
              expect: 'inactive' as const,
            })),
        ],
      })),
    };
    await mkdir(opts.outDir, { recursive: true, mode: 0o700 });
    const manifestPath = join(opts.outDir, `manifest-${tag}.json`);
    const secretsPath = join(opts.outDir, `secrets-${tag}.json`);
    await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, { mode: 0o644 });
    await writeFile(secretsPath, `${JSON.stringify(secrets, null, 2)}\n`, { mode: 0o600 });
    await chmod(secretsPath, 0o600);
    return { manifest, secrets, ref, history, manifestPath, secretsPath };
  } finally {
    await db.close();
  }
}
