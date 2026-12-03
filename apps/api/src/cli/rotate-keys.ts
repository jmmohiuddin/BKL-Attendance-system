/**
 * Re-key the stored data after a DATA_ENCRYPTION_KEY and/or CREDENTIAL_PEPPER change, and replace the
 * station roster salts (OPS-012; runbook docs/runbooks/README.md "Key and pepper rotation").
 *
 *   cd apps/api
 *   node --env-file-if-exists=../../.env src/cli/rotate-keys.ts <command> [options]
 *
 * Commands:
 *   status   read-only report: rows per target that are not under the current key or pepper
 *   rotate   re-encrypt and re-hash in committed batches (resumes an open run for the same keys)
 *   verify   check every row against the current key and pepper; audited; exit 1 when not clean
 *
 * Options:
 *   --dry-run              (rotate) count what would change; writes nothing
 *   --targets a,b          scan_credential, center_test_card, staff_user_mfa_pending,
 *                          staff_user_mfa, export_file, roster_salt (default: all)
 *   --batch-size N         rows per batch and transaction (1-1000, default 200)
 *   --max-batches N        (rotate) stop after N batches; the run stays open and resumes next time
 *   --pause-ms N           (rotate) pause between batches to limit load on the live system
 *   --abandon-open-run     (rotate) close an open run that was started for other keys
 *   --json                 print the report as JSON on stdout
 *
 * Keys come from the same environment as the API: the NEW key and pepper in DATA_ENCRYPTION_KEY and
 * CREDENTIAL_PEPPER, the OLD ones in DATA_ENCRYPTION_KEY_PREVIOUS and CREDENTIAL_PEPPER_PREVIOUS. The
 * job connects with DATABASE_MIGRATION_URL (schema owner): the API role may not change stored hashes.
 * Nothing secret is printed: only key ids (derived by HMAC), counts and row ids.
 */
import { parseArgs } from 'node:util';
import { ConfigError, loadConfig } from '../config.ts';
import {
  ROTATION_TARGETS,
  RotationError,
  rotateKeys,
  verifyKeys,
  type RotationKeys,
  type RotationTarget,
} from '../core/crypto/rotation.ts';
import { Db } from '../core/db/pool.ts';

const USAGE =
  'Usage: rotate-keys.ts <status|rotate|verify> [--dry-run] [--targets a,b] [--batch-size N] ' +
  '[--max-batches N] [--pause-ms N] [--abandon-open-run] [--json]';

function intOption(name: string, raw: string | undefined, min: number): number | undefined {
  if (raw === undefined) return undefined;
  if (!/^\d+$/.test(raw) || Number(raw) < min) {
    throw new RotationError(`--${name} must be an integer of at least ${min}`);
  }
  return Number(raw);
}

function parseTargets(raw: string | undefined): RotationTarget[] | undefined {
  if (raw === undefined) return undefined;
  const list = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  for (const t of list) {
    if (!(ROTATION_TARGETS as readonly string[]).includes(t)) {
      throw new RotationError(`Unknown target "${t}"; use ${ROTATION_TARGETS.join(', ')}`);
    }
  }
  return list as RotationTarget[];
}

async function main(): Promise<number> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      'dry-run': { type: 'boolean', default: false },
      targets: { type: 'string' },
      'batch-size': { type: 'string' },
      'max-batches': { type: 'string' },
      'pause-ms': { type: 'string' },
      'abandon-open-run': { type: 'boolean', default: false },
      json: { type: 'boolean', default: false },
    },
  });
  const command = positionals[0];
  if (positionals.length !== 1 || !['status', 'rotate', 'verify'].includes(command ?? '')) {
    console.error(USAGE);
    return 2;
  }
  const config = loadConfig(process.env);
  const keys: RotationKeys = {
    dataKey: config.secrets.dataEncryptionKey,
    dataKeyPrevious: config.secrets.dataEncryptionKeyPrevious,
    pepper: config.secrets.credentialPepper,
    pepperPrevious: config.secrets.credentialPepperPrevious,
  };
  const log = (line: string) => console.error(`[rotate-keys] ${line}`);
  const batchSize = intOption('batch-size', values['batch-size'], 1);
  const targets = parseTargets(values.targets);
  const db = new Db({
    connectionString: config.database.migrationUrl,
    appRole: null,
    max: 3,
    applicationName: 'bkl-rotate-keys',
    statementTimeoutMs: 120_000,
  });
  const print = (report: unknown) => {
    if (values.json) process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  };
  try {
    if (command === 'rotate') {
      const report = await rotateKeys(db, keys, {
        targets,
        batchSize,
        dryRun: values['dry-run'],
        maxBatches: intOption('max-batches', values['max-batches'], 1),
        pauseMs: intOption('pause-ms', values['pause-ms'], 0),
        abandonOpenRun: values['abandon-open-run'],
        actor: 'cli:rotate-keys',
        log,
      });
      print(report);
      return report.completed || report.dryRun ? 0 : 3;
    }
    const report = await verifyKeys(db, keys, {
      batchSize,
      record: command === 'verify',
      actor: 'cli:rotate-keys',
      log,
    });
    print(report);
    if (report.testCardCollisions > 0) {
      log(`${report.testCardCollisions} test card values are also student codes`);
    }
    if (report.centersWithoutRosterSalt > 0) {
      log(`${report.centersWithoutRosterSalt} centers have no current roster salt`);
    }
    if (report.openRunId) log(`run ${report.openRunId} is still open: run "rotate" to finish it`);
    if (report.ok) {
      log(
        `all data is under data key ${report.dataKeyId} and pepper ${report.pepperId}` +
          (report.previousKeysConfigured
            ? '; remove the *_PREVIOUS variables after the grace period (runbook)'
            : ''),
      );
    } else {
      log('NOT clean: run "rotate" (with the old key or pepper in *_PREVIOUS) and verify again');
    }
    return report.ok ? 0 : 1;
  } finally {
    await db.close();
  }
}

main()
  .then((code) => process.exit(code))
  .catch((err: unknown) => {
    // Configuration and rotation errors name variables, targets and row ids, never values.
    if (err instanceof ConfigError || err instanceof RotationError) console.error(err.message);
    else console.error(err instanceof Error ? `rotate-keys failed: ${err.message}` : err);
    process.exit(1);
  });
