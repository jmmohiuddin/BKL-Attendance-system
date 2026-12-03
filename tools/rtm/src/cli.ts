import { spawn } from 'node:child_process';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, rm, stat, utimes, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { loadReports } from './reports.ts';
import {
  buildMatrix,
  compareEvidence,
  coreSuites,
  evidenceRegressionProblems,
  gateProblems,
  inScope,
  loadRegistry,
  nextBaselineRequirements,
  parseEvidenceBaseline,
  renderMarkdown,
  type EvidenceBaseline,
} from './rtm.ts';

/* eslint-disable no-console -- command-line tool */

/**
 * RTM automation (WP-G1): run every vitest project with the JSON reporter (and pick up a Playwright
 * JSON report when present), join the results with REG-002, write project-memory/RTM_EVIDENCE.md.
 *
 *   BKL_TEST_NS=qa node tools/rtm/src/cli.ts            # run tests, then write the RTM
 *   node tools/rtm/src/cli.ts --skip-run --reports <dir> # re-render from existing reports
 *   node tools/rtm/src/cli.ts --gate --baseline tools/rtm/evidence-baseline.json   # CI (NFR-097)
 *
 * Wiring this into package.json / CI is orchestrator-owned; the command above is the contract.
 */

const ROOT = resolve(fileURLToPath(new URL('../../..', import.meta.url)));
const USAGE = `Usage: node tools/rtm/src/cli.ts [--skip-run] [--gate] [--reports <dir>] [--out <file>] [--only <name,...>]
  --gate      exit 1 unless every in-scope requirement has a REG-002 test case (TEST-001), every core
              suite has a passing test and none fails (TEST-003), and no test failed (NFR-097)
  --baseline <file>   exit 1 when an in-scope requirement listed in the baseline (it had passing
              automated evidence) no longer has it (NFR-097 regression gate)
  --update-baseline   add the current passing in-scope requirements to the --baseline file (IDs
              already listed stay; IDs retired from REG-002 or P1/P1P are dropped). An existing
              baseline is still compared first, so lost evidence still fails the run
  --summary <file>    also write the JSON summary to this file (CI artifact)
  --reports   directory for JSON reports (default <repo>/test-results/rtm)
  --out       markdown output (default project-memory/RTM_EVIDENCE.md)
  --only      run only these projects (names: ${'apps/api, apps/web, packages/contracts, packages/domain, tools'})
  --playwright <file>  Playwright JSON report to include (default e2e/test-results/playwright.json if present)
Set BKL_TEST_NS for API/tools database tests (never share a namespace with another concurrent run).`;

interface Project {
  name: string;
  cwd: string;
  args: string[];
}

async function vitestProjects(): Promise<Project[]> {
  const out: Project[] = [];
  for (const group of ['packages', 'apps']) {
    const dir = join(ROOT, group);
    if (!existsSync(dir)) continue;
    for (const name of (await readdir(dir)).sort()) {
      const cwd = join(dir, name);
      const pkgPath = join(cwd, 'package.json');
      if (!existsSync(pkgPath)) continue;
      const pkg = JSON.parse(await readFile(pkgPath, 'utf8')) as {
        scripts?: Record<string, string>;
      };
      if (!/vitest/.test(pkg.scripts?.test ?? '')) continue;
      out.push({ name: `${group}/${name}`, cwd, args: ['vitest', 'run'] });
    }
  }
  out.push({
    name: 'tools',
    cwd: ROOT,
    args: ['vitest', 'run', '--config', 'tools/vitest.config.ts'],
  });
  return out;
}

function run(cmd: string, args: string[], cwd: string): Promise<number> {
  return new Promise((done) => {
    const child = spawn(cmd, args, {
      cwd,
      stdio: ['ignore', 'inherit', 'inherit'],
      env: process.env,
    });
    child.on('close', (code) => done(code ?? 1));
    child.on('error', () => done(1));
  });
}

function gitCommit(): string | null {
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
      cwd: ROOT,
      encoding: 'utf8',
    }).trim();
  } catch {
    return null;
  }
}

async function main(argv: string[]): Promise<number> {
  const { values } = parseArgs({
    args: argv,
    options: {
      'skip-run': { type: 'boolean', default: false },
      reports: { type: 'string' },
      out: { type: 'string' },
      only: { type: 'string' },
      playwright: { type: 'string' },
      gate: { type: 'boolean', default: false },
      baseline: { type: 'string' },
      'update-baseline': { type: 'boolean', default: false },
      summary: { type: 'string' },
      help: { type: 'boolean', default: false },
    },
  });
  if (values.help) {
    console.log(USAGE);
    return 0;
  }
  if (values['update-baseline'] && !values.baseline) {
    console.error('--update-baseline needs --baseline <file>');
    return 2;
  }
  const baselineFile = values.baseline ? resolve(values.baseline) : null;
  let baseline: EvidenceBaseline | null = null;
  // A missing, unreadable or malformed baseline fails the run, never silently passes it. Only
  // --update-baseline may start from no file (it creates one). An existing baseline is always
  // compared, also when it is being refreshed, so a refresh never hides lost evidence.
  if (baselineFile && (existsSync(baselineFile) || !values['update-baseline'])) {
    try {
      baseline = parseEvidenceBaseline(JSON.parse(await readFile(baselineFile, 'utf8')));
    } catch (err) {
      console.error(
        `${relative(ROOT, baselineFile)}: ${err instanceof Error ? err.message : String(err)}`,
      );
      return 2;
    }
  }
  const reportsDir = resolve(values.reports ?? join(ROOT, 'test-results', 'rtm'));
  const outFile = resolve(values.out ?? join(ROOT, 'project-memory', 'RTM_EVIDENCE.md'));
  await mkdir(reportsDir, { recursive: true });
  const exitCodes: Record<string, number> = {};
  const missingReports: string[] = [];

  if (!values['skip-run']) {
    const only = values.only?.split(',').map((s) => s.trim());
    for (const p of await vitestProjects()) {
      if (only && !only.includes(p.name)) continue;
      const file = join(reportsDir, `vitest-${p.name.replace(/\//g, '_')}.json`);
      // Never let an earlier run's report stand in for a project that did not report this time.
      await rm(file, { force: true });
      console.log(`\n== ${p.name}: vitest (JSON report ${relative(ROOT, file)})`);
      exitCodes[p.name] = await run(
        'npx',
        [
          '--no-install',
          ...p.args,
          '--reporter=default',
          '--reporter=json',
          `--outputFile.json=${file}`,
        ],
        p.cwd,
      );
      if (!existsSync(file)) {
        console.error(`${p.name}: vitest wrote no JSON report (crashed before reporting)`);
        missingReports.push(p.name);
      }
    }
  }
  const pwReport = values.playwright ?? join(ROOT, 'e2e', 'test-results', 'playwright.json');
  const pwCopy = join(reportsDir, 'playwright.json');
  if (!values['skip-run']) await rm(pwCopy, { force: true });
  if (existsSync(pwReport)) {
    await writeFile(pwCopy, await readFile(pwReport));
    // Keep the original time so an old E2E report shows as old in the evidence file.
    const src = await stat(pwReport);
    await utimes(pwCopy, src.atime, src.mtime);
  }

  const tests = await loadReports(reportsDir, ROOT);
  const reg = await loadRegistry(ROOT);
  const matrix = buildMatrix(reg, tests);
  const core = coreSuites(reg, tests);
  // Each report with its time, so an old Playwright report is visible as such in the evidence file.
  const reports: string[] = [];
  for (const f of (await readdir(reportsDir)).filter((n) => n.endsWith('.json')).sort()) {
    const path = join(reportsDir, f);
    reports.push(`${relative(ROOT, path)} (${(await stat(path)).mtime.toISOString()})`);
  }
  const md = renderMarkdown(reg, matrix, core, {
    generatedAt: new Date().toISOString(),
    commit: gitCommit(),
    reports,
    command: 'node tools/rtm/src/cli.ts',
  });
  await writeFile(outFile, md);
  const scoped = matrix.rows.filter((r) => inScope(r.requirement));
  const summary = {
    tests: matrix.totals,
    inScope: scoped.length,
    passing: scoped.filter((r) => r.status === 'passing').length,
    failing: scoped.filter((r) => r.status === 'failing').length,
    exitCodes,
    out: relative(ROOT, outFile),
  };
  const gate = values.gate ? gateProblems(matrix, core) : [];
  let evidence: ReturnType<typeof compareEvidence> | null = null;
  if (baseline) {
    evidence = compareEvidence(matrix, baseline.requirements);
    gate.push(...evidenceRegressionProblems(evidence));
  }
  if (baselineFile && values['update-baseline']) {
    const next: EvidenceBaseline = {
      '//': 'NFR-097 evidence baseline (tools/rtm). In-scope requirements with passing automated evidence; CI fails when one loses it. Refresh with: BKL_TEST_NS=<ns> node tools/rtm/src/cli.ts --baseline tools/rtm/evidence-baseline.json --update-baseline (after a full run including the Playwright report). Removing an ID needs a reason in the pull request.',
      generatedAt: new Date().toISOString(),
      commit: gitCommit(),
      // Only grows: listed IDs stay protected even if they fail in this run (removing one is a
      // reviewed hand edit); IDs retired from REG-002 or from P1/P1P are dropped.
      requirements: nextBaselineRequirements(matrix, baseline?.requirements ?? []),
    };
    await writeFile(baselineFile, `${JSON.stringify(next, null, 2)}\n`);
    console.log(`wrote ${relative(ROOT, baselineFile)} (${next.requirements.length} requirements)`);
  }
  const result = {
    ...summary,
    missingReports,
    ...(evidence
      ? {
          baseline: {
            file: relative(ROOT, baselineFile!),
            requirements: baseline!.requirements.length,
            lost: evidence.lost,
            retired: evidence.retired,
            gained: evidence.gained,
          },
        }
      : {}),
    gate,
  };
  console.log(JSON.stringify(result, null, 2));
  if (values.summary) {
    const file = resolve(values.summary);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, `${JSON.stringify(result, null, 2)}\n`);
  }
  if (evidence && evidence.gained.length > 0) {
    console.log(
      `${evidence.gained.length} requirement(s) pass but are not in the baseline yet: ${evidence.gained.join(', ')} (refresh with --update-baseline)`,
    );
  }
  if (gate.length > 0) console.error(`RTM gate failed:\n- ${gate.join('\n- ')}`);
  return matrix.totals.failed > 0 ||
    missingReports.length > 0 ||
    gate.length > 0 ||
    Object.values(exitCodes).some((c) => c !== 0)
    ? 1
    : 0;
}

main(process.argv.slice(2)).then(
  (code) => {
    process.exitCode = code;
  },
  (err: unknown) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  },
);
