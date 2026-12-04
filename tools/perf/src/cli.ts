import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { defaultDatabaseUrl, loadRun, runDir, startApi, startApiCluster } from './run-env.ts';
import { dropDatabase, enrolStations, setupRun } from './setup.ts';
import { SCENARIO_NAMES, runScenario, type ScenarioName } from './scenarios.ts';
import { CommitProfiler } from './commit-profile.ts';

/* eslint-disable no-console -- command-line tool: progress and results go to the terminal */

const USAGE = `BKL performance harness (WP-G3; NFR-001..NFR-010, NFR-063). Scratch databases only.

Usage: node tools/perf/src/cli.ts <command> [options]

Commands
  setup      drop + create the scratch database, migrate, generate the scenario
             --scenario <large|...> (default large)  --seed <text>
             --history-months <n>  override the scenario's months of history (for example h5 with
             36: 50 centers x 3 years, NFR-063 / BIZ-012)
  enrol      start the built API and enrol one station per center through the API
  run        start the built API (apps/api/dist/server.js) and run scenarios
             --only <${SCENARIO_NAMES.join(',')}>  (default: all, in that order)
             --soak-min <n> (default 15)  --rate <scans/s> (default 30)  --dashboards <n> (default 630)
             --api-processes <n> (default 1)  run n API processes behind a round-robin balancer on
             PERF_API_PORT (horizontal scaling, NFR-010 / BIZ-012); results record the connection split
             --rounds <n> (history: rounds over every center, default 10; lookup: lookups per
             center, sequential and concurrent, default 20)
             --commit-profile  NFR-004: log every statement of the API's sessions on the scratch
             database for the run and write commit-<scenario>.json (scan transaction COMMIT and
             BEGIN..COMMIT times, plus pg_stat_statements when the server preloads it)
             --commit-threshold <ms>  with --commit-profile: log only statements >= ms (almost no
             overhead) and report the share of scan transactions whose COMMIT took that long
  teardown   drop the scratch database and forget the run

Environment: PERF_RUN_DIR (default <tmp>/bkl-perf), PERF_DATABASE_URL (scratch DB), PERF_API_PORT (3410).
Results: JSON per scenario in <run dir>/results/. Build the API first: pnpm --filter @bkl/api build`;

async function main(argv: string[]): Promise<number> {
  const { positionals, values } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      scenario: { type: 'string', default: 'large' },
      seed: { type: 'string', default: 'perf-2026' },
      'history-months': { type: 'string' },
      'api-processes': { type: 'string', default: '1' },
      only: { type: 'string' },
      'soak-min': { type: 'string', default: '15' },
      rate: { type: 'string', default: '30' },
      dashboards: { type: 'string', default: '630' },
      rounds: { type: 'string' },
      'commit-profile': { type: 'boolean', default: false },
      'commit-threshold': { type: 'string' },
      help: { type: 'boolean', default: false },
    },
  });
  const command = positionals[0];
  const log = (m: string) => console.log(`[perf ${new Date().toISOString()}] ${m}`);
  if (!command || values.help) {
    console.log(USAGE);
    return command ? 0 : 2;
  }
  switch (command) {
    case 'setup': {
      await setupRun({
        databaseUrl: defaultDatabaseUrl(),
        apiPort: Number(process.env.PERF_API_PORT ?? '3410'),
        scenario: values.scenario,
        seed: values.seed,
        ...(values['history-months'] ? { historyMonths: Number(values['history-months']) } : {}),
        log,
      });
      log(`run file written to ${runDir()}`);
      return 0;
    }
    case 'enrol': {
      const run = await loadRun();
      const api = await startApi(run);
      try {
        await enrolStations(run, log);
      } finally {
        await api.stop();
      }
      return 0;
    }
    case 'run': {
      let run = await loadRun();
      if (run.stations.length === 0) throw new Error('no stations: run `enrol` first');
      const names = (values.only ? values.only.split(',') : [...SCENARIO_NAMES]) as ScenarioName[];
      for (const n of names) {
        if (!SCENARIO_NAMES.includes(n)) throw new Error(`unknown scenario ${n}`);
      }
      const outDir = join(runDir(), 'results');
      await mkdir(outDir, { recursive: true, mode: 0o700 });
      // Statement logging must be on before the API opens its pooled connections.
      const profiler = values['commit-profile']
        ? await CommitProfiler.start(run.databaseUrl, Number(values['commit-threshold'] ?? '0'))
        : null;
      try {
        const processes = Number(values['api-processes']);
        const api = await startApiCluster(run, processes, { jobs: true });
        if (processes > 1) log(`${processes} API processes behind the balancer on ${api.url}`);
        try {
          for (const name of names) {
            log(`scenario ${name} ...`);
            const mark = profiler ? await profiler.mark() : null;
            const result = await runScenario(name, {
              run,
              api,
              log,
              soakMinutes: Number(values['soak-min']),
              rate: Number(values.rate),
              dashboards: Number(values.dashboards),
              ...(values.rounds ? { rounds: Number(values.rounds) } : {}),
            });
            const topology = {
              apiProcesses: processes,
              balancerConnections: api.balancer?.counts() ?? null,
            };
            await writeFile(
              join(outDir, `${name}.json`),
              JSON.stringify({ ...result, topology }, null, 2),
            );
            log(`scenario ${name}: ${JSON.stringify(result.summary)}`);
            if (profiler && mark) {
              const commit = await profiler.collect(mark);
              await writeFile(
                join(outDir, `commit-${name}.json`),
                JSON.stringify({ scenario: name, ...commit }, null, 2),
              );
              log(`commit profile ${name}: ${JSON.stringify(commit.scanTransactions)}`);
            }
            run = await loadRun();
          }
        } finally {
          await api.stop();
        }
      } finally {
        await profiler?.stop();
      }
      return 0;
    }
    case 'teardown': {
      await dropDatabase(defaultDatabaseUrl());
      log('scratch database dropped');
      return 0;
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
