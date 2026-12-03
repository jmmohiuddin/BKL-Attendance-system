import { spawn } from 'node:child_process';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, rm, stat, utimes, writeFile } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { loadReports } from './reports.ts';
import {
  buildMatrix,
  coreSuites,
  gateProblems,
  inScope,
  loadRegistry,
  renderMarkdown,
} from './rtm.ts';

/* eslint-disable no-console -- command-line tool */

/**
 * RTM automation (WP-G1): run every vitest project with the JSON reporter (and pick up a Playwright
 * JSON report when present), join the results with REG-002, write project-memory/RTM_EVIDENCE.md.
 *
 *   BKL_TEST_NS=qa node tools/rtm/src/cli.ts            # run tests, then write the RTM
 *   node tools/rtm/src/cli.ts --skip-run --reports <dir> # re-render from existing reports
 *
 * Wiring this into package.json / CI is orchestrator-owned; the command above is the contract.
 */

const ROOT = resolve(fileURLToPath(new URL('../../..', import.meta.url)));
const USAGE = `Usage: node tools/rtm/src/cli.ts [--skip-run] [--gate] [--reports <dir>] [--out <file>] [--only <name,...>]
  --gate      exit 1 unless every in-scope requirement has a REG-002 test case (TEST-001), every core
              suite has a passing test and none fails (TEST-003), and no test failed (NFR-097)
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
      help: { type: 'boolean', default: false },
    },
  });
  if (values.help) {
    console.log(USAGE);
    return 0;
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
  console.log(JSON.stringify({ ...summary, missingReports, gate }, null, 2));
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
