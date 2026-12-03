#!/usr/bin/env node
/**
 * Zero-violation accessibility gate (WP-G5 TEST-010, WP-D9 NFR-080; DOC-021 TC-ACC-001).
 *
 *   node .github/workflows/scripts/a11y-gate.mts [--findings <dir>] [--summary <file>]
 *
 * Reads the per-screen findings that e2e/a11y writes (default e2e/test-results/a11y-findings/*.json)
 * independently of the suite's own assertions and of its KNOWN_DEFECTS list, and fails when:
 *   - any axe violation tagged WCAG 2.0/2.1/2.2 A or AA is recorded (also a "known" one),
 *   - no screen state was audited (missing or empty folder: the suite did not really run),
 *   - a findings file cannot be read or does not have the expected shape.
 * Writes a Markdown summary to --summary (default $GITHUB_STEP_SUMMARY when set) and to stdout.
 * Exit codes: 0 pass, 1 gate failed, 2 usage.
 *
 * Kept in a file (not inline in ci.yml) so actionlint/shellcheck do not see JavaScript template
 * literals inside a single-quoted shell string (SC2016), and so the gate itself is unit tested
 * (a11y-gate.test.mts). Type-checked with `npx tsc -p .github/workflows/scripts/tsconfig.json`.
 */
import { appendFileSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const DEFAULT_FINDINGS = 'e2e/test-results/a11y-findings';

export interface GateResult {
  screens: number;
  violations: number;
  lines: string[];
  problems: string[];
}

interface AxeIssueLike {
  rule?: unknown;
  impact?: unknown;
  wcag?: unknown;
  targets?: unknown;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

const text = (v: unknown, fallback: string): string => (typeof v === 'string' ? v : fallback);

/** Evaluate every `*.json` findings file in `dir`. */
export function evaluate(dir: string): GateResult {
  const problems: string[] = [];
  let files: string[] = [];
  try {
    files = readdirSync(dir)
      .filter((f) => f.endsWith('.json'))
      .sort();
  } catch {
    problems.push(`findings folder ${dir} does not exist`);
  }
  let violations = 0;
  let screens = 0;
  const lines: string[] = [];
  for (const f of files) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(readFileSync(join(dir, f), 'utf8'));
    } catch {
      problems.push(`${f}: not valid JSON`);
      continue;
    }
    if (!isRecord(parsed) || typeof parsed.screen !== 'string' || !Array.isArray(parsed.axe)) {
      problems.push(`${f}: not an a11y findings file (screen, axe[] expected)`);
      continue;
    }
    screens += 1;
    for (const raw of parsed.axe as unknown[]) {
      if (!isRecord(raw)) continue;
      const issue = raw as AxeIssueLike;
      if (issue.wcag !== true) continue;
      const nodes = Array.isArray(issue.targets) ? Math.max(issue.targets.length, 1) : 1;
      violations += nodes;
      lines.push(
        `- ${parsed.screen} [${text(parsed.lang, '-')}] ${text(issue.rule, '?')} (${text(issue.impact, '-')}): ${nodes} node(s)`,
      );
    }
  }
  if (problems.length === 0 && screens === 0) {
    problems.push('no a11y findings: the suite audited no screen');
  }
  return { screens, violations, lines, problems };
}

/** Markdown summary for the CI run page. */
export function summary(r: GateResult): string {
  const head = `### Accessibility (TC-ACC-001)\n\n${r.screens} screen states audited, ${r.violations} axe WCAG A/AA violations\n`;
  const body = [...r.lines, ...r.problems.map((p) => `- gate problem: ${p}`)].join('\n');
  return `${head}\n${body}${body ? '\n' : ''}`;
}

export function passed(r: GateResult): boolean {
  return r.problems.length === 0 && r.violations === 0;
}

function main(): number {
  let values: { findings?: string | undefined; summary?: string | undefined };
  try {
    ({ values } = parseArgs({
      options: { findings: { type: 'string' }, summary: { type: 'string' } },
    }));
  } catch (err) {
    console.error(`usage: a11y-gate.mts [--findings <dir>] [--summary <file>] (${String(err)})`);
    return 2;
  }
  const r = evaluate(resolve(values.findings ?? DEFAULT_FINDINGS));
  const out = summary(r);
  const target = values.summary ?? process.env.GITHUB_STEP_SUMMARY;
  if (target) appendFileSync(target, out);
  process.stdout.write(out);
  for (const p of r.problems) console.error(`::error::${p}`);
  if (r.violations > 0) console.error(`::error::${r.violations} axe WCAG A/AA violations`);
  return passed(r) ? 0 : 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main();
}
