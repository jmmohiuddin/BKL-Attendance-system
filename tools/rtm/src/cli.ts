import { spawn } from 'node:child_process';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { loadReports } from './reports.ts';
import { buildMatrix, coreSuites, inScope, loadRegistry, renderMarkdown } from './rtm.ts';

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
const USAGE = `Usage: node tools/rtm/src/cli.ts [--skip-run] [--reports <dir>] [--out <file>] [--only <name,...>]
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

  if (!values['skip-run']) {
    const only = values.only?.split(',').map((s) => s.trim());
    for (const p of await vitestProjects()) {
      if (only && !only.includes(p.name)) continue;
      const file = join(reportsDir, `vitest-${p.name.replace(/\//g, '_')}.json`);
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
    }
  }
  const pwReport = values.playwright ?? join(ROOT, 'e2e', 'test-results', 'playwright.json');
  if (existsSync(pwReport)) {
    await writeFile(join(reportsDir, 'playwright.json'), await readFile(pwReport));
  }

  const tests = await loadReports(reportsDir, ROOT);
  const reg = await loadRegistry(ROOT);
  const matrix = buildMatrix(reg, tests);
  const core = coreSuites(reg, tests);
  const reports = (await readdir(reportsDir))
    .filter((f) => f.endsWith('.json'))
    .map((f) => relative(ROOT, join(reportsDir, f)));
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
  console.log(JSON.stringify(summary, null, 2));
  return matrix.totals.failed > 0 || Object.values(exitCodes).some((c) => c !== 0) ? 1 : 0;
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
