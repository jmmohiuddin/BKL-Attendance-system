import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseCsvObjects, splitIds } from './csv.ts';
import { REQUIREMENT_TYPES } from './ids.ts';
import type { TestRecord } from './reports.ts';

/**
 * Requirements traceability (WP-G1; TEST-001, TEST-002, TEST-003, NFR-097): REG-002 requirements and
 * test cases joined with the automated test results, by the IDs carried in test names.
 *
 * A test traces to a requirement when its name names the requirement, or names a test case that
 * REG-002 links to the requirement (either sheet: Requirements."Test cases" or Tests."Requirements").
 */

export const REG002_DIR = 'docs/source/v2/csv';
export const REQUIREMENTS_CSV =
  'BKL-REG-002_Master-Requirements-Traceability-Matrix__Requirements.csv';
export const TESTS_CSV = 'BKL-REG-002_Master-Requirements-Traceability-Matrix__Tests.csv';

export interface Requirement {
  id: string;
  type: string;
  title: string;
  phase: string;
  priority: string;
  basis: string;
  testCases: string[];
}

export interface TestCase {
  id: string;
  requirements: string[];
  objective: string;
  type: string;
  priority: string;
  environment: string;
}

export interface Registry {
  requirements: Map<string, Requirement>;
  testCases: Map<string, TestCase>;
}

export async function loadRegistry(root: string): Promise<Registry> {
  const reqs = parseCsvObjects(await readFile(join(root, REG002_DIR, REQUIREMENTS_CSV), 'utf8'));
  const tcs = parseCsvObjects(await readFile(join(root, REG002_DIR, TESTS_CSV), 'utf8'));
  const requirements = new Map<string, Requirement>();
  for (const r of reqs) {
    if (!r.ID) continue;
    requirements.set(r.ID, {
      id: r.ID,
      type: r.Type ?? '',
      title: r.Title ?? '',
      phase: r.Phase ?? '-',
      priority: r.Priority ?? '-',
      basis: r['Basis / approval status'] ?? '',
      testCases: splitIds(r['Test cases']),
    });
  }
  const testCases = new Map<string, TestCase>();
  for (const t of tcs) {
    if (!t['Test case']) continue;
    testCases.set(t['Test case'], {
      id: t['Test case'],
      requirements: splitIds(t.Requirements),
      objective: t.Objective ?? '',
      type: t.Type ?? '',
      priority: t.Priority ?? '',
      environment: t.Environment ?? '',
    });
  }
  return { requirements, testCases };
}

/** In scope for this delivery (IMP-019): phase P1 and P1P. */
export function inScope(r: Requirement): boolean {
  return r.phase === 'P1' || r.phase === 'P1P';
}

/** Test cases that can only run on the bench, in staging/pilot or with people (not in CI). */
export function isManualCase(tc: TestCase): boolean {
  return (
    /HIL|Usability|UAT|Pilot|Accessibility \(manual\)/i.test(`${tc.type} ${tc.environment}`) ||
    /HIL bench|Pilot/i.test(tc.environment)
  );
}

/** Basis that makes expected results depend on a BKL decision (TEST-002). */
export function awaitingBkl(r: Requirement): boolean {
  return /awaiting BKL/i.test(r.basis);
}

export type CoverageStatus =
  'passing' | 'failing' | 'blocked-bkl' | 'skipped' | 'manual' | 'not-automated';

export interface RequirementRow {
  requirement: Requirement;
  /** REG-002 test cases (both sheets). */
  testCases: string[];
  tests: TestRecord[];
  status: CoverageStatus;
  passed: number;
  failed: number;
  skipped: number;
  evidence: string[];
}

export interface Matrix {
  rows: RequirementRow[];
  unknownIds: Array<{ id: string; tests: string[] }>;
  testsWithoutIds: Array<{ file: string; count: number }>;
  totals: { tests: number; passed: number; failed: number; skipped: number; traced: number };
}

export function buildMatrix(reg: Registry, tests: readonly TestRecord[]): Matrix {
  // requirement -> test cases (union of both REG-002 sheets)
  const reqCases = new Map<string, Set<string>>();
  for (const r of reg.requirements.values()) reqCases.set(r.id, new Set(r.testCases));
  for (const tc of reg.testCases.values()) {
    for (const rid of tc.requirements) {
      if (!reqCases.has(rid)) reqCases.set(rid, new Set());
      reqCases.get(rid)!.add(tc.id);
    }
  }
  const caseReqs = new Map<string, Set<string>>();
  for (const [rid, cases] of reqCases) {
    for (const c of cases) {
      if (!caseReqs.has(c)) caseReqs.set(c, new Set());
      caseReqs.get(c)!.add(rid);
    }
  }

  const byReq = new Map<string, TestRecord[]>();
  const unknown = new Map<string, Set<string>>();
  const withoutIds = new Map<string, number>();
  let traced = 0;
  for (const t of tests) {
    const reqs = new Set<string>(t.requirements);
    for (const tc of t.testCases) {
      const linked = caseReqs.get(tc);
      if (linked) for (const r of linked) reqs.add(r);
      else if (!reg.testCases.has(tc)) {
        if (!unknown.has(tc)) unknown.set(tc, new Set());
        unknown.get(tc)!.add(`${t.file} › ${t.name}`);
      }
    }
    for (const r of t.requirements) {
      if (!reg.requirements.has(r)) {
        if (!unknown.has(r)) unknown.set(r, new Set());
        unknown.get(r)!.add(`${t.file} › ${t.name}`);
      }
    }
    if (t.testCases.length === 0 && t.requirements.length === 0) {
      withoutIds.set(t.file, (withoutIds.get(t.file) ?? 0) + 1);
    }
    if (reqs.size > 0) traced++;
    for (const r of reqs) {
      if (!byReq.has(r)) byReq.set(r, []);
      byReq.get(r)!.push(t);
    }
  }

  const rows: RequirementRow[] = [];
  for (const r of reg.requirements.values()) {
    const testCases = [...(reqCases.get(r.id) ?? [])].sort();
    const ts = byReq.get(r.id) ?? [];
    const passed = ts.filter((t) => t.status === 'passed' && !t.bklPending).length;
    const failed = ts.filter((t) => t.status === 'failed').length;
    const skipped = ts.filter((t) => t.status === 'skipped').length;
    const pending = ts.some((t) => t.bklPending);
    const allManual =
      testCases.length > 0 &&
      testCases.every((c) => {
        const tc = reg.testCases.get(c);
        return tc ? isManualCase(tc) : false;
      });
    const status: CoverageStatus =
      failed > 0
        ? 'failing'
        : passed > 0
          ? 'passing'
          : pending
            ? 'blocked-bkl'
            : skipped > 0
              ? 'skipped'
              : allManual
                ? 'manual'
                : 'not-automated';
    rows.push({
      requirement: r,
      testCases,
      tests: ts,
      status,
      passed,
      failed,
      skipped,
      evidence: [...new Set(ts.map((t) => t.file))].sort(),
    });
  }
  return {
    rows,
    unknownIds: [...unknown]
      .map(([id, s]) => ({ id, tests: [...s].sort() }))
      .sort((a, b) => a.id.localeCompare(b.id)),
    testsWithoutIds: [...withoutIds]
      .map(([file, count]) => ({ file, count }))
      .sort((a, b) => a.file.localeCompare(b.file)),
    totals: {
      tests: tests.length,
      passed: tests.filter((t) => t.status === 'passed').length,
      failed: tests.filter((t) => t.status === 'failed').length,
      skipped: tests.filter((t) => t.status === 'skipped').length,
      traced,
    },
  };
}

/** TEST-003 core regression suites and the test-case families that make them up. */
export const CORE_SUITES: ReadonlyArray<{ suite: string; cases: RegExp }> = [
  { suite: 'arrival', cases: /^TC-ARR-/ },
  { suite: 'departure', cases: /^TC-DEP-/ },
  { suite: 'duplicate', cases: /^TC-DUP-/ },
  { suite: 'unknown', cases: /^TC-UNK-/ },
  { suite: 'correction', cases: /^TC-COR-/ },
  { suite: 'audit', cases: /^TC-AUD-/ },
  { suite: 'restart', cases: /^(TC-RES-|TC-CHD-011$|TC-E2E-006$)/ },
  { suite: 'permission', cases: /^(TC-SEC-001|TC-SEC-005|TC-COR-005|TC-STF-007)$/ },
];

export interface CoreSuiteStatus {
  suite: string;
  catalogue: number;
  automated: number;
  passed: number;
  failed: number;
  cases: string[];
}

export function coreSuites(reg: Registry, tests: readonly TestRecord[]): CoreSuiteStatus[] {
  return CORE_SUITES.map(({ suite, cases }) => {
    const catalogue = [...reg.testCases.keys()].filter((id) => cases.test(id));
    const hits = tests.filter((t) => t.testCases.some((c) => cases.test(c)));
    const automatedCases = new Set(hits.flatMap((t) => t.testCases.filter((c) => cases.test(c))));
    return {
      suite,
      catalogue: catalogue.length,
      automated: automatedCases.size,
      passed: hits.filter((t) => t.status === 'passed').length,
      failed: hits.filter((t) => t.status === 'failed').length,
      cases: [...automatedCases].sort(),
    };
  });
}

/**
 * Release-gate checks (`--gate`; TEST-001, TEST-003, NFR-097, DOC-020 gates): every in-scope
 * requirement has at least one REG-002 test case, every core regression suite has at least one
 * passing automated test case, and nothing failed. Returns the problems (empty = gate passes).
 */
export function gateProblems(m: Matrix, core: readonly CoreSuiteStatus[]): string[] {
  const problems: string[] = [];
  for (const r of m.rows) {
    if (inScope(r.requirement) && r.testCases.length === 0) {
      problems.push(`TEST-001: ${r.requirement.id} has no test case in REG-002`);
    }
  }
  for (const c of core) {
    if (c.passed === 0) problems.push(`TEST-003: core suite "${c.suite}" has no passing test`);
    if (c.failed > 0)
      problems.push(`TEST-003: core suite "${c.suite}" has ${c.failed} failing test(s)`);
  }
  if (m.totals.failed > 0) problems.push(`${m.totals.failed} automated test(s) failed`);
  return problems;
}

// --- NFR-097 evidence regression gate -------------------------------------------------------------

/**
 * Committed list of the in-scope requirements that had passing automated evidence (WP-I1, NFR-097:
 * "automated tests on every change"; DOC-037: the core suite runs on every merge and nothing that
 * passed may silently stop passing). `--baseline` fails the run when any of them loses it.
 */
export interface EvidenceBaseline {
  /** Free-text note kept in the file (how to update it). */
  '//'?: string;
  generatedAt?: string;
  commit?: string | null;
  requirements: string[];
}

/** In-scope requirement IDs with at least one passing automated test, sorted. */
export function passingInScope(m: Matrix): string[] {
  return m.rows
    .filter((r) => inScope(r.requirement) && r.status === 'passing')
    .map((r) => r.requirement.id)
    .sort();
}

export interface EvidenceComparison {
  /** Baseline requirements that are still in scope but no longer pass: these fail the gate. */
  lost: Array<{ id: string; status: CoverageStatus }>;
  /** Baseline IDs no longer in REG-002 or no longer P1/P1P (changed by change control): reported only. */
  retired: string[];
  /** Passing now but not in the baseline: the baseline should be refreshed to protect them. */
  gained: string[];
}

export function compareEvidence(m: Matrix, baseline: readonly string[]): EvidenceComparison {
  const rows = new Map(m.rows.map((r) => [r.requirement.id, r]));
  const lost: EvidenceComparison['lost'] = [];
  const retired: string[] = [];
  for (const id of [...new Set(baseline)].sort()) {
    const row = rows.get(id);
    if (!row || !inScope(row.requirement)) retired.push(id);
    else if (row.status !== 'passing') lost.push({ id, status: row.status });
  }
  const base = new Set(baseline);
  const gained = passingInScope(m).filter((id) => !base.has(id));
  return { lost, retired, gained };
}

const BASELINE_ID_RE = new RegExp(`^(${REQUIREMENT_TYPES.join('|')})-\\d{3}$`);

/**
 * Validates a parsed baseline file. A malformed baseline must fail the gate, never weaken it: an
 * entry that is not a requirement ID (a typo, a number, an empty string) would otherwise be reported
 * as "retired" and silently stop protecting the requirement it was meant to name.
 */
export function parseEvidenceBaseline(raw: unknown): EvidenceBaseline {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new Error('baseline must be a JSON object with a "requirements" array');
  }
  const reqs = (raw as { requirements?: unknown }).requirements;
  if (!Array.isArray(reqs)) throw new Error('baseline "requirements" must be an array of IDs');
  const bad = reqs.filter((id) => typeof id !== 'string' || !BASELINE_ID_RE.test(id));
  if (bad.length > 0) {
    throw new Error(
      `baseline "requirements" has entries that are not requirement IDs: ${bad.map((b) => JSON.stringify(b)).join(', ')}`,
    );
  }
  return raw as EvidenceBaseline;
}

/**
 * The requirement list of a refreshed baseline: everything passing now plus every earlier entry
 * that is still in scope. The list only grows; an earlier entry that fails in this run stays listed
 * (removing one is a reviewed hand edit), and entries retired from REG-002 or P1/P1P are dropped.
 */
export function nextBaselineRequirements(m: Matrix, previous: readonly string[]): string[] {
  const retired = new Set(compareEvidence(m, previous).retired);
  return [...new Set([...passingInScope(m), ...previous.filter((id) => !retired.has(id))])].sort();
}

/** Gate problems for `--baseline`: one line per requirement that lost its passing evidence. */
export function evidenceRegressionProblems(c: EvidenceComparison): string[] {
  return c.lost.map(
    (l) =>
      `NFR-097: ${l.id} had passing automated evidence in the baseline and is now "${STATUS_LABEL[l.status]}"`,
  );
}

// --- markdown -------------------------------------------------------------------------------------

export const STATUS_LABEL: Record<CoverageStatus, string> = {
  passing: 'Pass',
  failing: 'FAIL',
  'blocked-bkl': 'Blocked - BKL decision pending',
  skipped: 'Skipped',
  manual: 'Manual / bench',
  'not-automated': 'Not automated',
};

const esc = (s: string) => s.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');

export interface RenderOptions {
  generatedAt: string;
  commit: string | null;
  reports: string[];
  command: string;
}

export function renderMarkdown(
  reg: Registry,
  m: Matrix,
  core: CoreSuiteStatus[],
  o: RenderOptions,
): string {
  const scoped = m.rows.filter((r) => inScope(r.requirement));
  const count = (rows: RequirementRow[], s: CoverageStatus) =>
    rows.filter((r) => r.status === s).length;
  const pct = (n: number, d: number) => (d === 0 ? '0%' : `${Math.round((n / d) * 1000) / 10}%`);
  const out: string[] = [];
  out.push(
    '# RTM Evidence (generated)',
    '',
    `Generated ${o.generatedAt}${o.commit ? ` at commit \`${o.commit}\`` : ''} by \`${o.command}\` (tools/rtm, WP-G1). Do not edit by hand: re-run the command.`,
    '',
    `Sources: REG-002 Requirements and Tests sheets (\`${REG002_DIR}\`); test reports: ${o.reports.map((r) => `\`${r}\``).join(', ') || 'none'}.`,
    '',
    'Tracing rule: a test traces to a requirement when its name carries the requirement ID, or a test-case ID that REG-002 links to the requirement. Status per requirement: **FAIL** if any traced test failed; **Pass** if at least one traced test passed; **Blocked - BKL decision pending** when the only traced tests carry that marker (TEST-002); **Manual / bench** when every REG-002 test case of the requirement is HIL, usability, UAT or pilot work; otherwise **Not automated**.',
    '',
    '## Coverage summary (in-scope P1 / P1P requirements)',
    '',
    `| Measure | Count | Share |`,
    `|---|---|---|`,
    `| In-scope requirements | ${scoped.length} | 100% |`,
    `| With >= 1 passing automated test | ${count(scoped, 'passing')} | ${pct(count(scoped, 'passing'), scoped.length)} |`,
    `| With a failing automated test | ${count(scoped, 'failing')} | ${pct(count(scoped, 'failing'), scoped.length)} |`,
    `| Blocked - BKL decision pending | ${count(scoped, 'blocked-bkl')} | ${pct(count(scoped, 'blocked-bkl'), scoped.length)} |`,
    `| Automated but skipped only | ${count(scoped, 'skipped')} | ${pct(count(scoped, 'skipped'), scoped.length)} |`,
    `| Manual / bench only (HIL, usability, UAT, pilot) | ${count(scoped, 'manual')} | ${pct(count(scoped, 'manual'), scoped.length)} |`,
    `| Not yet automated | ${count(scoped, 'not-automated')} | ${pct(count(scoped, 'not-automated'), scoped.length)} |`,
    `| With >= 1 REG-002 test case (TEST-001) | ${scoped.filter((r) => r.testCases.length > 0).length} | ${pct(scoped.filter((r) => r.testCases.length > 0).length, scoped.length)} |`,
    `| Proposed - awaiting BKL approval (TEST-002 candidates) | ${scoped.filter((r) => awaitingBkl(r.requirement)).length} | - |`,
    '',
    `Automated tests: ${m.totals.tests} (${m.totals.passed} passed, ${m.totals.failed} failed, ${m.totals.skipped} skipped); ${m.totals.traced} carry at least one traceable ID.`,
    '',
    '### By requirement type (in scope)',
    '',
    '| Type | In scope | Pass | FAIL | Blocked BKL | Manual | Not automated |',
    '|---|---|---|---|---|---|---|',
  );
  for (const type of REQUIREMENT_TYPES) {
    const rows = scoped.filter((r) => r.requirement.type === type);
    if (rows.length === 0) continue;
    out.push(
      `| ${type} | ${rows.length} | ${count(rows, 'passing')} | ${count(rows, 'failing')} | ${count(rows, 'blocked-bkl')} | ${count(rows, 'manual')} | ${count(rows, 'not-automated') + count(rows, 'skipped')} |`,
    );
  }
  out.push(
    '',
    '## Core regression suites (TEST-003, NFR-097)',
    '',
    '| Suite | Catalogue test cases | Automated test cases | Passing tests | Failing tests | Automated cases |',
    '|---|---|---|---|---|---|',
  );
  for (const c of core) {
    out.push(
      `| ${c.suite} | ${c.catalogue} | ${c.automated} | ${c.passed} | ${c.failed} | ${c.cases.join(', ') || '-'} |`,
    );
  }
  out.push(
    '',
    '## Requirement -> test cases -> automated tests',
    '',
    '| Requirement | Phase | Title | REG-002 test cases | Automated tests | Result | Evidence |',
    '|---|---|---|---|---|---|---|',
  );
  for (const r of m.rows) {
    const names = r.tests
      .slice(0, 3)
      .map(
        (t) =>
          `${t.status === 'passed' ? '✓' : t.status === 'failed' ? '✗' : '○'} ${esc(t.name).slice(0, 90)}`,
      );
    if (r.tests.length > 3) names.push(`(+${r.tests.length - 3} more)`);
    out.push(
      `| ${r.requirement.id} | ${r.requirement.phase} | ${esc(r.requirement.title)} | ${r.testCases.join(', ') || '-'} | ${names.join('<br>') || '-'} | ${STATUS_LABEL[r.status]}${r.tests.length ? ` (${r.passed}/${r.tests.length})` : ''} | ${r.evidence.map((e) => `\`${e}\``).join('<br>') || '-'} |`,
    );
  }
  out.push('', '## Quality checks', '');
  out.push(
    `### IDs in test names that REG-002 does not know (${m.unknownIds.length})`,
    '',
    m.unknownIds.length === 0
      ? 'None.'
      : m.unknownIds
          .map(
            (u) =>
              `- \`${u.id}\`: ${u.tests.slice(0, 3).map(esc).join('; ')}${u.tests.length > 3 ? ` (+${u.tests.length - 3})` : ''}`,
          )
          .join('\n'),
    '',
    `### Test files with tests that carry no ID (${m.testsWithoutIds.reduce((a, b) => a + b.count, 0)} tests)`,
    '',
    m.testsWithoutIds.length === 0
      ? 'None.'
      : [
          '| File | Tests without ID |',
          '|---|---|',
          ...m.testsWithoutIds.map((t) => `| \`${t.file}\` | ${t.count} |`),
        ].join('\n'),
    '',
  );
  void reg;
  return out.join('\n');
}
