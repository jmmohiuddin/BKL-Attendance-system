// Tests of the CI accessibility gate (TEST-010, NFR-080, TC-ACC-001):
//   node --test .github/workflows/scripts/*.test.mts
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { evaluate, passed, summary } from './a11y-gate.mts';

const GATE = fileURLToPath(new URL('./a11y-gate.mts', import.meta.url));
const roots: string[] = [];
after(() => {
  for (const r of roots) rmSync(r, { recursive: true, force: true });
});

function folder(files: Record<string, unknown>): string {
  const root = mkdtempSync(join(tmpdir(), 'bkl-a11y-gate-'));
  roots.push(root);
  const dir = join(root, 'a11y-findings');
  mkdirSync(dir);
  for (const [name, body] of Object.entries(files)) {
    writeFileSync(join(dir, name), typeof body === 'string' ? body : JSON.stringify(body));
  }
  return dir;
}

const screen = (name: string, axe: unknown[] = []) => ({
  screen: name,
  lang: 'bn',
  url: '/staff',
  axe,
  keyboard: null,
  structure: {},
  reflow: [],
  shaping: null,
});
const wcagIssue = {
  rule: 'color-contrast',
  impact: 'serious',
  help: 'contrast',
  wcag: true,
  targets: ['#a', '#b'],
};
const bestPractice = {
  rule: 'region',
  impact: 'moderate',
  help: 'x',
  wcag: false,
  targets: ['#c'],
};

function run(
  dir: string,
  extra: string[] = [],
): { status: number | null; stderr: string; summary: string } {
  const summaryFile = join(dir, '..', 'summary.md');
  const r = spawnSync(
    process.execPath,
    [GATE, '--findings', dir, '--summary', summaryFile, ...extra],
    {
      encoding: 'utf8',
      env: { ...process.env, GITHUB_STEP_SUMMARY: '' },
    },
  );
  let text = '';
  try {
    text = readFileSync(summaryFile, 'utf8');
  } catch {
    text = '';
  }
  return { status: r.status, stderr: r.stderr, summary: text };
}

void describe('TC-ACC-001 TEST-010 NFR-080 CI zero-violation accessibility gate', () => {
  void it('TC-ACC-001 passes when every audited screen has no WCAG A/AA violation', () => {
    const dir = folder({
      'today-bn.json': screen('today'),
      'today-en.json': screen('today', [bestPractice]),
    });
    const r = evaluate(dir);
    assert.deepEqual(r, { screens: 2, violations: 0, lines: [], problems: [] });
    assert.equal(passed(r), true);
    const cli = run(dir);
    assert.equal(cli.status, 0);
    assert.match(cli.summary, /2 screen states audited, 0 axe WCAG A\/AA violations/);
  });

  void it('TC-ACC-001 fails on any WCAG violation and counts its nodes (also one the suite lists as known)', () => {
    const dir = folder({ 'history-bn.json': screen('history', [wcagIssue, bestPractice]) });
    const r = evaluate(dir);
    assert.equal(r.violations, 2);
    assert.equal(passed(r), false);
    assert.deepEqual(r.lines, ['- history [bn] color-contrast (serious): 2 node(s)']);
    const cli = run(dir);
    assert.equal(cli.status, 1);
    assert.match(cli.stderr, /::error::2 axe WCAG A\/AA violations/);
    assert.match(cli.summary, /history \[bn\] color-contrast/);
  });

  void it('TC-ACC-001 a WCAG violation without node targets still fails the gate', () => {
    const dir = folder({ 'x-en.json': screen('x', [{ ...wcagIssue, targets: [] }]) });
    assert.equal(evaluate(dir).violations, 1);
    assert.equal(run(dir).status, 1);
  });

  void it('TC-ACC-001 fails when the suite audited no screen (empty or missing findings folder)', () => {
    const empty = folder({});
    assert.deepEqual(evaluate(empty).problems, ['no a11y findings: the suite audited no screen']);
    assert.equal(run(empty).status, 1);
    const missing = join(empty, 'does-not-exist');
    assert.match(evaluate(missing).problems[0] ?? '', /does not exist/);
    assert.equal(run(missing).status, 1);
  });

  void it('TC-ACC-001 fails on an unreadable or foreign findings file instead of ignoring it', () => {
    const dir = folder({
      'ok-bn.json': screen('ok'),
      'broken.json': '{"screen": ',
      'other.json': { tests: [] },
      'notes.txt': 'not json, ignored',
    });
    const r = evaluate(dir);
    assert.equal(r.screens, 1);
    assert.deepEqual(r.problems, [
      'broken.json: not valid JSON',
      'other.json: not an a11y findings file (screen, axe[] expected)',
    ]);
    assert.equal(passed(r), false);
    assert.match(summary(r), /gate problem: broken\.json/);
    assert.equal(run(dir).status, 1);
  });

  void it('TC-ACC-001 rejects unknown options with exit 2 (usage)', () => {
    const dir = folder({ 'a-bn.json': screen('a') });
    assert.equal(run(dir, ['--bogus']).status, 2);
  });
});
