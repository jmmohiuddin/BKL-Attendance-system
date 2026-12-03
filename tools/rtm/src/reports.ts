import { readdir, readFile } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { BKL_PENDING_RE, extractIds } from './ids.ts';

/** One automated test result, normalised from vitest or Playwright JSON reports. */
export interface TestRecord {
  /** Source report (e.g. `vitest:@bkl/api`, `playwright`). */
  suite: string;
  /** Test file relative to the repository root (the evidence file). */
  file: string;
  name: string;
  status: 'passed' | 'failed' | 'skipped';
  /** TEST-002: marked 'Blocked - BKL decision pending'. */
  bklPending: boolean;
  testCases: string[];
  requirements: string[];
}

interface VitestAssertion {
  ancestorTitles?: string[];
  title: string;
  fullName?: string;
  status: string;
}

interface VitestReport {
  testResults?: Array<{ name: string; assertionResults?: VitestAssertion[] }>;
}

function normaliseStatus(s: string): TestRecord['status'] {
  if (s === 'passed' || s === 'expected' || s === 'flaky') return 'passed';
  if (s === 'failed' || s === 'unexpected' || s === 'timedOut' || s === 'interrupted')
    return 'failed';
  return 'skipped'; // skipped, pending, todo, disabled
}

function record(
  suite: string,
  root: string,
  file: string,
  name: string,
  status: string,
): TestRecord {
  const ids = extractIds(name);
  return {
    suite,
    file: relative(root, resolve(root, file)).split('\\').join('/'),
    name,
    status: normaliseStatus(status),
    bklPending: BKL_PENDING_RE.test(name),
    testCases: ids.testCases,
    requirements: ids.requirements,
  };
}

/** vitest `--reporter=json` output. */
export function fromVitest(suite: string, root: string, json: unknown): TestRecord[] {
  const report = json as VitestReport;
  const out: TestRecord[] = [];
  for (const file of report.testResults ?? []) {
    for (const a of file.assertionResults ?? []) {
      const name = a.fullName ?? [...(a.ancestorTitles ?? []), a.title].join(' ');
      out.push(record(suite, root, file.name, name, a.status));
    }
  }
  return out;
}

interface PwSpec {
  title: string;
  file?: string;
  tests?: Array<{ status?: string; results?: Array<{ status?: string }> }>;
}
interface PwSuite {
  title: string;
  file?: string;
  specs?: PwSpec[];
  suites?: PwSuite[];
}

/** Playwright `--reporter=json` output (`config.rootDir`-relative files). */
export function fromPlaywright(root: string, json: unknown): TestRecord[] {
  const report = json as { suites?: PwSuite[]; config?: { rootDir?: string } };
  const base = report.config?.rootDir ?? root;
  const out: TestRecord[] = [];
  const walk = (suite: PwSuite, titles: string[], file: string | undefined) => {
    const f = suite.file ?? file;
    const path = suite.title && !suite.file ? [...titles, suite.title] : titles;
    for (const spec of suite.specs ?? []) {
      for (const t of spec.tests ?? []) {
        const last = t.results?.[t.results.length - 1]?.status;
        const status = t.status === 'skipped' ? 'skipped' : (t.status ?? last ?? 'skipped');
        out.push(
          record(
            'playwright',
            root,
            join(base, spec.file ?? f ?? ''),
            [...path, spec.title].join(' '),
            status,
          ),
        );
      }
    }
    for (const child of suite.suites ?? []) walk(child, path, f);
  };
  for (const s of report.suites ?? []) walk(s, [], s.file);
  return out;
}

/** Load every `*.json` report in a directory (vitest-*.json and playwright*.json). */
export async function loadReports(dir: string, root: string): Promise<TestRecord[]> {
  const files = (await readdir(dir)).filter((f) => f.endsWith('.json')).sort();
  const out: TestRecord[] = [];
  for (const f of files) {
    const json: unknown = JSON.parse(await readFile(join(dir, f), 'utf8'));
    if (f.startsWith('playwright')) out.push(...fromPlaywright(root, json));
    else out.push(...fromVitest(`vitest:${f.replace(/^vitest-|\.json$/g, '')}`, root, json));
  }
  return out;
}
