import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { Db } from '../../../apps/api/src/core/db/pool.ts';
import { burst, scriptedDay } from './api-load.ts';
import { capacityMarkdown, capacityReport } from './capacity.ts';
import { findNonSynthetic, generateRun, secretsFromEnv, type RunSecrets } from './generate.ts';
import { assertSafeTarget, redactUrl } from './safety.ts';
import { evaluateScalingTriggers, NFR_066_PROPOSED } from './scaling.ts';
import { SCENARIOS, scenario } from './scenarios.ts';

/* eslint-disable no-console -- command-line tool: progress and results go to the terminal */

const USAGE = `BKL synthetic test data (WP-E2; SEC-042, TEST-011, TEST-016). Never targets production.

Usage: node --env-file-if-exists=.env tools/testdata/src/cli.ts <command> [options]

Commands
  generate   Create a scenario (reference data + scan history) in a marked non-production database
             --scenario <${Object.keys(SCENARIOS).join('|')}>  (default small)
             --seed <text> (default 1)  --tag <A-Z0-9>  --as-of <YYYY-MM-DD>
             --out <dir> (default <tmp>/bkl-testdata)  --no-history  --no-outbox
             --allow-non-synthetic   (QA database that already holds test-suite records)
  verify     SEC-042 / DOC-035 ENV-05: fail when records without synthetic markers exist
  day        D-2 scripted day of scans through the real API     --secrets <file> --api-url <url>
  burst      H-2/H-5 burst through the real API  --secrets <file> --api-url <url>
             --centers <n> --arrivals <n per center, 20> --window-s <s, 600; 0 = all at once>
             --code-offset <n>
  capacity   WP-E1 EXPLAIN ANALYZE + timings of hot queries (markdown)  --runs <n, 30>
             --cpu-peak <percent>  database CPU at the month's peak, for the NFR-066 trigger check

Database: --database-url, else TESTDATA_DATABASE_URL, else DATABASE_MIGRATION_URL (owner connection;
the generator writes the ledger directly). The URL must carry a test|staging|local|scratch marker.
CREDENTIAL_PEPPER and DATA_ENCRYPTION_KEY must equal the target API's values.`;

function databaseUrl(flag: string | undefined): string | undefined {
  return flag ?? process.env.TESTDATA_DATABASE_URL ?? process.env.DATABASE_MIGRATION_URL;
}

async function readSecrets(path: string | undefined): Promise<RunSecrets> {
  if (!path) throw new Error('--secrets <file> is required (written by generate)');
  const parsed = JSON.parse(await readFile(path, 'utf8')) as RunSecrets;
  if (parsed.kind !== 'bkl-synthetic-secrets') throw new Error(`${path} is not a secrets file`);
  return parsed;
}

async function main(argv: string[]): Promise<number> {
  const { positionals, values } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      scenario: { type: 'string', default: 'small' },
      seed: { type: 'string', default: '1' },
      tag: { type: 'string' },
      'as-of': { type: 'string' },
      out: { type: 'string' },
      'database-url': { type: 'string' },
      'api-url': { type: 'string' },
      secrets: { type: 'string' },
      'no-history': { type: 'boolean', default: false },
      'no-outbox': { type: 'boolean', default: false },
      'allow-non-synthetic': { type: 'boolean', default: false },
      centers: { type: 'string' },
      arrivals: { type: 'string' },
      'window-s': { type: 'string' },
      'code-offset': { type: 'string' },
      runs: { type: 'string' },
      'cpu-peak': { type: 'string' },
      json: { type: 'boolean', default: false },
      help: { type: 'boolean', default: false },
    },
  });
  const command = positionals[0];
  if (!command || values.help) {
    console.log(USAGE);
    return command ? 0 : 2;
  }
  const num = (v: string | undefined) => {
    if (v === undefined) return undefined;
    const n = Number(v);
    if (v.trim() === '' || !Number.isFinite(n) || n < 0) {
      throw new Error(`expected a non-negative number, got "${v}"`);
    }
    return n;
  };

  switch (command) {
    case 'generate': {
      const url = databaseUrl(values['database-url']);
      assertSafeTarget({ databaseUrl: url });
      const sc = scenario(values.scenario);
      console.log(`generating scenario ${sc.name} into ${redactUrl(url!)} - ${sc.description}`);
      const res = await generateRun({
        databaseUrl: url!,
        scenario: sc,
        seed: values.seed,
        tag: values.tag,
        asOf: values['as-of'],
        outDir: values.out ?? join(tmpdir(), 'bkl-testdata'),
        secrets: secretsFromEnv(),
        password: process.env.TESTDATA_STAFF_PASSWORD,
        history: !values['no-history'],
        outbox: !values['no-outbox'],
        allowNonSynthetic: values['allow-non-synthetic'],
        log: (m) => console.log(`  ${m}`),
      });
      console.log(
        JSON.stringify(
          { counts: res.manifest.counts, durationsMs: res.manifest.durationsMs },
          null,
          2,
        ),
      );
      console.log(`manifest: ${res.manifestPath}`);
      console.log(`secrets (mode 0600, never commit): ${res.secretsPath}`);
      return 0;
    }
    case 'verify': {
      const url = databaseUrl(values['database-url']);
      assertSafeTarget({ databaseUrl: url });
      const db = new Db({ connectionString: url!, appRole: null, max: 1 });
      try {
        const r = await findNonSynthetic(db);
        console.log(JSON.stringify({ nonSynthetic: r }, null, 2));
        if (r.students + r.centers + r.staff > 0) {
          console.error(
            `FAIL: records without synthetic markers (SEC-042): ${r.students} student(s), ` +
              `${r.centers} center(s), ${r.staff} staff account(s)`,
          );
          return 1;
        }
        console.log('PASS: every student, center and staff record carries the synthetic markers');
        return 0;
      } finally {
        await db.close();
      }
    }
    case 'day': {
      const report = await scriptedDay({
        apiUrl: values['api-url'] ?? '',
        secrets: await readSecrets(values.secrets),
        seed: values.seed,
      });
      console.log(JSON.stringify(report, null, 2));
      return report.mismatches.length === 0 ? 0 : 1;
    }
    case 'burst': {
      const report = await burst({
        apiUrl: values['api-url'] ?? '',
        secrets: await readSecrets(values.secrets),
        centers: num(values.centers),
        arrivalsPerCenter: num(values.arrivals),
        windowS: num(values['window-s']),
        codeOffset: num(values['code-offset']),
        seed: values.seed,
      });
      console.log(JSON.stringify(report, null, 2));
      return Object.keys(report.outcomes).some((k) => k.startsWith('error:')) ? 1 : 0;
    }
    case 'capacity': {
      const url = databaseUrl(values['database-url']);
      const report = await capacityReport({ databaseUrl: url ?? '', runs: num(values.runs) });
      // NFR-066 (thresholds proposed, awaiting BKL): daily p95 comes from production monitoring
      // (/api/v1/ops/metrics), so the review records it separately; CPU is supplied by the operator.
      const scaling = evaluateScalingTriggers({
        dailyP95: [],
        dbCpuPeakPct: num(values['cpu-peak']) ?? null,
        activeCenters: report.activeCenters,
      });
      if (values.json) console.log(JSON.stringify({ ...report, scaling }, null, 2));
      else {
        console.log(capacityMarkdown(report));
        console.log(
          `\nNFR-066 scaling triggers (proposed limits ${JSON.stringify(NFR_066_PROPOSED)}): ` +
            `${scaling.triggered.map((t) => t.detail).join('; ') || 'none'}; ` +
            `not measured here: ${scaling.notMeasured.join(', ') || '-'}`,
        );
      }
      return report.queries.every((q) => q.pass) && scaling.triggered.length === 0 ? 0 : 1;
    }
    default:
      console.error(`unknown command ${command}\n\n${USAGE}`);
      return 2;
  }
}

main(process.argv.slice(2)).then(
  (code) => {
    process.exitCode = code;
  },
  (err: unknown) => {
    console.error(err instanceof Error ? `${err.name}: ${err.message}` : 'failed');
    process.exitCode = 1;
  },
);
