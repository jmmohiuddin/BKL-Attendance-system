/**
 * Verify the audit hash chain of a BKL database (FR-103, SEC-029, DOC-045 PR-04, TC-BK-001..004).
 *
 *   node scripts/ops/verify-audit-chain.mts --database-url postgres://... [--json] \
 *     [--metrics-file /var/lib/node_exporter/textfile/bkl_audit_chain.prom]
 *
 * Reuses the API's own verifier (apps/api/src/core/audit/writer.ts) so a restored database is checked
 * with exactly the rules that wrote it. Runs read-only with all-centers scope (audit_event is protected
 * by RLS). Also compares every stored daily digest (audit_digest) with the chain: the digest's
 * last_hash must equal the hash of the row at its last_seq, which proves the restored chain matches
 * what was digested before the backup.
 *
 * With --metrics-file the result is also written for the node_exporter textfile collector
 * (bkl_audit_chain_ok, bkl_audit_chain_last_check_timestamp_seconds, ...; alert rules in
 * infra/monitoring/prometheus/rules/bkl-security-alerts.yml). Run daily (systemd timer
 * infra/monitoring/systemd/bkl-audit-verify.timer).
 *
 * Exit codes: 0 chain verifies, 1 chain or digest mismatch (raise a P1 incident, NFR-043), 2 usage or
 * connection error. The connection string is never printed.
 */
import { parseArgs } from 'node:util';
import { verifyAuditChain } from '../../apps/api/src/core/audit/writer.ts';
import { Db } from '../../apps/api/src/core/db/pool.ts';
import { SYSTEM_SCOPE, withReadTransaction } from '../../apps/api/src/core/db/tx.ts';
import { checkDigests, headProblem, type DigestRow } from './lib/audit-digests.mts';
import { TextfileWriter } from './lib/prom-textfile.mts';

async function main(): Promise<number> {
  const { values } = parseArgs({
    options: {
      'database-url': { type: 'string' },
      'app-role': { type: 'string' },
      json: { type: 'boolean', default: false },
      'metrics-file': { type: 'string' },
    },
  });
  const url = values['database-url'] ?? process.env.BKL_VERIFY_DATABASE_URL;
  if (!url) {
    console.error(
      'usage: verify-audit-chain.mts --database-url <url> [--app-role bkl_app] [--json]',
    );
    return 2;
  }
  const metricsFile = values['metrics-file'];
  const writeMetrics = async (ok: boolean | null, rows: number, brokenAt: number | null) => {
    if (!metricsFile) return;
    const now = Math.floor(Date.now() / 1000);
    const w = new TextfileWriter();
    w.header(
      'bkl_audit_chain_last_check_timestamp_seconds',
      'gauge',
      'Unix time of the last audit chain check (successful run, ok or not).',
    );
    if (ok !== null) w.sample('bkl_audit_chain_last_check_timestamp_seconds', {}, now);
    w.header(
      'bkl_audit_chain_ok',
      'gauge',
      '1 when the audit chain and all stored digests verify, 0 when they do not.',
    );
    if (ok !== null) w.sample('bkl_audit_chain_ok', {}, ok ? 1 : 0);
    w.header(
      'bkl_audit_chain_checked_rows',
      'gauge',
      'Audit rows checked by the last verification.',
    );
    w.sample('bkl_audit_chain_checked_rows', {}, rows);
    w.header(
      'bkl_audit_chain_broken_at_seq',
      'gauge',
      'Sequence number where the chain broke (0 = not broken).',
    );
    w.sample('bkl_audit_chain_broken_at_seq', {}, brokenAt ?? 0);
    w.header(
      'bkl_audit_chain_check_error',
      'gauge',
      '1 when the last verification could not run (connection or query error).',
    );
    w.sample('bkl_audit_chain_check_error', {}, ok === null ? 1 : 0);
    await w.write(metricsFile);
  };
  const db = new Db({
    connectionString: url,
    appRole: values['app-role'] ?? null,
    max: 1,
    applicationName: 'bkl-ops-verify-audit',
    statementTimeoutMs: 600_000,
  });
  try {
    const started = Date.now();
    const result = await withReadTransaction(db, SYSTEM_SCOPE, async (tx) => {
      const chain = await verifyAuditChain(tx);
      const digests = await tx.query<{ digest_date: string; last_seq: number; last_hash: Buffer }>(
        'SELECT digest_date, last_seq, last_hash FROM audit_digest ORDER BY digest_date',
      );
      const rows: DigestRow[] = [];
      for (const d of digests.rows) {
        const row = await tx.query<{ hash: Buffer }>(
          'SELECT hash FROM audit_event WHERE seq = $1',
          [d.last_seq],
        );
        rows.push({ ...d, row_hash: row.rows[0]?.hash ?? null });
      }
      const checks = checkDigests(chain, rows);
      const head = await tx.query<{ last_seq: number }>(
        'SELECT last_seq FROM audit_chain_head WHERE id = 1',
      );
      const truncated = headProblem(chain, head.rows[0]?.last_seq ?? null);
      if (truncated && chain.ok) {
        return {
          chain: { ...chain, ok: false, brokenAtSeq: 1, problem: truncated },
          digests: checks,
        };
      }
      return { chain, digests: checks };
    });
    const ok = result.chain.ok && result.digests.every((d) => d.ok);
    const report = {
      ok,
      checked_rows: result.chain.checked,
      first_seq: result.chain.firstSeq,
      last_seq: result.chain.lastSeq,
      last_hash: result.chain.lastHash,
      broken_at_seq: result.chain.brokenAtSeq,
      problem: result.chain.problem,
      digests_checked: result.digests.length,
      digest_failures: result.digests.filter((d) => !d.ok),
      duration_ms: Date.now() - started,
    };
    if (values.json) {
      process.stdout.write(`${JSON.stringify(report)}\n`);
    } else {
      console.warn(
        ok
          ? `audit chain OK: ${report.checked_rows} rows (seq ${report.first_seq ?? '-'}..${report.last_seq ?? '-'}), ${report.digests_checked} digests match`
          : `audit chain FAILED at seq ${report.broken_at_seq ?? '-'}: ${report.problem ?? 'digest mismatch'}`,
      );
    }
    await writeMetrics(ok, report.checked_rows, report.broken_at_seq);
    return ok ? 0 : 1;
  } catch (err) {
    console.error(`audit chain verification error: ${(err as Error).message}`);
    await writeMetrics(null, 0, null).catch(() => undefined);
    return 2;
  } finally {
    await db.close();
  }
}

main().then(
  (code) => process.exit(code),
  (err: unknown) => {
    console.error((err as Error).message);
    process.exit(2);
  },
);
