/**
 * Audit chain mode (migration 0160, finding F-3; FR-102, FR-103, NFR-003, OPS-003).
 *
 *   cd apps/api
 *   node --env-file-if-exists=../../.env src/cli/audit-chains.ts <status|enable> [--json]
 *
 * Commands:
 *   status   print the chain mode ('global' or 'per_center'), when it changed and the chain count
 *   enable   switch to per-center hash chains (one-way, audited as audit.chain_mode_changed). Run it
 *            only after EVERY API and worker instance runs a release that includes migration 0160:
 *            older releases cannot append once the switch is made, and a rollback below that release
 *            is no longer possible (forward-fix only). Idempotent.
 *
 * Connects with DATABASE_MIGRATION_URL (schema owner; falls back to DATABASE_URL). Prints no secret.
 */
import { parseArgs } from 'node:util';
import { chainModeStatus, enableCenterChains } from '../core/audit/chain-mode.ts';
import { Db } from '../core/db/pool.ts';
import { SYSTEM_SCOPE, withTransaction } from '../core/db/tx.ts';

const USAGE = 'Usage: audit-chains.ts <status|enable> [--json]';

async function main(): Promise<number> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { json: { type: 'boolean', default: false } },
  });
  const command = positionals[0];
  if (positionals.length !== 1 || (command !== 'status' && command !== 'enable')) {
    console.error(USAGE);
    return 2;
  }
  const connectionString = process.env.DATABASE_MIGRATION_URL || process.env.DATABASE_URL;
  if (!connectionString) {
    console.error('DATABASE_MIGRATION_URL (or DATABASE_URL) must be set');
    return 1;
  }
  const log = (line: string) => console.error(`[audit-chains] ${line}`);
  const db = new Db({
    connectionString,
    appRole: null,
    max: 1,
    applicationName: 'bkl-audit-chains',
  });
  try {
    if (command === 'status') {
      const status = await withTransaction(db, SYSTEM_SCOPE, (tx) => chainModeStatus(tx), {
        readOnly: true,
      });
      if (values.json) process.stdout.write(`${JSON.stringify(status)}\n`);
      log(`chain mode ${status.mode}; ${status.centerChains} center chains`);
      return 0;
    }
    const result = await enableCenterChains(db, 'cli:audit-chains');
    if (values.json) process.stdout.write(`${JSON.stringify(result)}\n`);
    log(
      result.previousMode === 'per_center'
        ? 'per-center chains were already enabled; nothing changed'
        : `per-center chains enabled; the global chain continues at position ${
            result.status.globalHeadPosition
          }`,
    );
    return 0;
  } catch (err) {
    const e = err as { code?: string; message?: string };
    if (e.code === '42501') {
      log('permission denied: connect as the schema owner (DATABASE_MIGRATION_URL)');
    } else {
      log(`failed: ${e.message ?? String(err)}`);
    }
    return 1;
  } finally {
    await db.close();
  }
}

main()
  .then((code) => process.exit(code))
  .catch((err: unknown) => {
    console.error(err);
    process.exit(1);
  });
