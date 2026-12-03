import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { parseCsv, parseCsvObjects, splitIds } from './csv.ts';
import { extractIds } from './ids.ts';
import { fromPlaywright, fromVitest, type TestRecord } from './reports.ts';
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
  passingInScope,
  renderMarkdown,
  type Registry,
} from './rtm.ts';

const ROOT = resolve(fileURLToPath(new URL('../../..', import.meta.url)));

describe('RTM ID extraction and report parsing (WP-G1)', () => {
  it('TC-TEST-001 TEST-001 extracts test-case and requirement IDs from test names', () => {
    expect(extractIds('TC-ARR-001 FR-018 BR-ATT-005 first valid scan creates arrival')).toEqual({
      testCases: ['TC-ARR-001'],
      requirements: ['BR-ATT-005', 'FR-018'],
    });
    // A requirement inside a test-case ID is not a requirement mention.
    expect(extractIds('TC-FR-015 consent gate')).toEqual({
      testCases: ['TC-FR-015'],
      requirements: [],
    });
    expect(extractIds('NFR-0055 FR-01 XFR-018 no ids')).toEqual({
      testCases: [],
      requirements: [],
    });
    expect(extractIds('TC-BR-003, SEC-042 and NFR-005').requirements).toEqual([
      'NFR-005',
      'SEC-042',
    ]);
  });

  it('parses quoted CSV fields with commas, quotes and newlines', () => {
    expect(parseCsv('a,"b, c","d ""q""\nx",e\n1,2,3,4\n')).toEqual([
      ['a', 'b, c', 'd "q"\nx', 'e'],
      ['1', '2', '3', '4'],
    ]);
    expect(
      parseCsvObjects('<!-- SOURCE: x -->\nID,Test cases\nFR-001,"TC-A-001, TC-B-002"\n'),
    ).toEqual([{ ID: 'FR-001', 'Test cases': 'TC-A-001, TC-B-002' }]);
    expect(splitIds('-')).toEqual([]);
  });

  it('normalises vitest and Playwright JSON reports', () => {
    const v = fromVitest('vitest:x', '/repo', {
      testResults: [
        {
          name: '/repo/apps/api/src/a.test.ts',
          assertionResults: [
            {
              ancestorTitles: ['suite'],
              title: 'TC-ARR-001 ok',
              fullName: 'suite TC-ARR-001 ok',
              status: 'passed',
            },
            {
              ancestorTitles: [],
              title: 'TC-TIM-002 Blocked - BKL decision pending',
              status: 'skipped',
            },
            { ancestorTitles: [], title: 'x', status: 'failed' },
          ],
        },
      ],
    });
    expect(v.map((t) => [t.file, t.status, t.bklPending])).toEqual([
      ['apps/api/src/a.test.ts', 'passed', false],
      ['apps/api/src/a.test.ts', 'skipped', true],
      ['apps/api/src/a.test.ts', 'failed', false],
    ]);
    const p = fromPlaywright('/repo', {
      config: { rootDir: '/repo/e2e' },
      suites: [
        {
          title: 'specs/a.spec.ts',
          file: 'specs/a.spec.ts',
          specs: [],
          suites: [
            {
              title: 'staff',
              specs: [
                {
                  title: 'TC-E2E-001 day',
                  file: 'specs/a.spec.ts',
                  tests: [{ status: 'expected' }],
                },
              ],
            },
          ],
        },
      ],
    });
    expect(p).toEqual([
      expect.objectContaining({
        file: 'e2e/specs/a.spec.ts',
        name: 'staff TC-E2E-001 day',
        status: 'passed',
        testCases: ['TC-E2E-001'],
      }),
    ]);
  });
});

describe('RTM join against the real REG-002 sheets', () => {
  let reg: Registry;
  beforeAll(async () => {
    reg = await loadRegistry(ROOT);
  });

  const t = (name: string, status: TestRecord['status'], bklPending = false): TestRecord => ({
    suite: 'vitest:x',
    file: 'apps/api/src/x.test.ts',
    name,
    status,
    bklPending,
    ...extractIds(name),
  });

  it('TC-TEST-001 TEST-001 every requirement row of REG-002 is loaded with its test cases', () => {
    expect(reg.requirements.size).toBeGreaterThan(400);
    expect(reg.testCases.size).toBeGreaterThan(300);
    expect(reg.requirements.get('FR-018')?.testCases).toContain('TC-ARR-001');
    expect(inScope(reg.requirements.get('SEC-042')!)).toBe(true);
    // TEST-001: every in-scope requirement has at least one catalogue test case before G1.
    const without = [...reg.requirements.values()].filter(
      (r) => inScope(r) && r.testCases.length === 0,
    );
    expect(without.map((r) => r.id)).toEqual([]);
  });

  it('TC-NFR-043 NFR-097 traces through test-case IDs and direct requirement IDs; failures win', () => {
    const m = buildMatrix(reg, [
      t('TC-ARR-001 first valid scan creates arrival', 'passed'),
      t('TC-DUP-005 two stations one arrival', 'failed'),
      t('NFR-005 credential lookup', 'passed'),
      t('TC-ZZZ-999 unknown id', 'passed'),
      t('no id at all', 'passed'),
    ]);
    const row = (id: string) => m.rows.find((r) => r.requirement.id === id)!;
    expect(row('FR-018').status).toBe('passing'); // via TC-ARR-001
    expect(row('BR-ATT-005').status).toBe('passing');
    expect(row('DATA-011').status).toBe('failing'); // via TC-DUP-005
    expect(row('NFR-005').status).toBe('passing');
    expect(row('NFR-005').evidence).toEqual(['apps/api/src/x.test.ts']);
    expect(m.unknownIds.map((u) => u.id)).toEqual(['TC-ZZZ-999']);
    expect(m.testsWithoutIds).toEqual([{ file: 'apps/api/src/x.test.ts', count: 1 }]);
  });

  it('TC-TEST-002 TEST-002 tests marked "Blocked - BKL decision pending" never count as passing', () => {
    const m = buildMatrix(reg, [
      t('NFR-008 history p95 Blocked - BKL decision pending', 'passed', true),
    ]);
    expect(m.rows.find((r) => r.requirement.id === 'NFR-008')!.status).toBe('blocked-bkl');
    // Requirements with no automated test whose catalogue cases are all bench/pilot work are manual.
    expect(m.rows.find((r) => r.requirement.id === 'HW-012')!.status).toMatch(
      /manual|not-automated/,
    );
  });

  it('TC-TEST-003 TEST-003 reports the eight core regression suites', () => {
    const core = coreSuites(reg, [
      t('TC-ARR-001 arrival', 'passed'),
      t('TC-AUD-002 ledger immutable', 'passed'),
      t('TC-SEC-001 role matrix', 'failed'),
    ]);
    expect(core.map((c) => c.suite)).toEqual([
      'arrival',
      'departure',
      'duplicate',
      'unknown',
      'correction',
      'audit',
      'restart',
      'permission',
    ]);
    expect(core.find((c) => c.suite === 'arrival')).toMatchObject({ automated: 1, passed: 1 });
    expect(core.find((c) => c.suite === 'permission')).toMatchObject({ automated: 1, failed: 1 });
    for (const c of core) expect(c.catalogue).toBeGreaterThan(0);
  });

  it('TC-TEST-001 TC-TEST-003 TC-NFR-043 --gate fails on a missing core suite, a failure or an untested requirement', () => {
    const allCore = [
      'TC-ARR-001',
      'TC-DEP-001',
      'TC-DUP-001',
      'TC-UNK-001',
      'TC-COR-001',
      'TC-AUD-001',
      'TC-RES-001',
      'TC-SEC-001',
    ].map((id) => t(`${id} core`, 'passed'));
    const ok = buildMatrix(reg, allCore);
    expect(gateProblems(ok, coreSuites(reg, allCore))).toEqual([]);

    const noRestart = allCore.filter((x) => !x.name.startsWith('TC-RES'));
    expect(gateProblems(buildMatrix(reg, noRestart), coreSuites(reg, noRestart))).toEqual([
      'TEST-003: core suite "restart" has no passing test',
    ]);

    const failing = [...allCore, t('TC-ARR-001 again', 'failed')];
    expect(gateProblems(buildMatrix(reg, failing), coreSuites(reg, failing))).toEqual([
      'TEST-003: core suite "arrival" has 1 failing test(s)',
      '1 automated test(s) failed',
    ]);

    // TEST-001: an in-scope requirement without any REG-002 test case.
    const req = reg.requirements.get('FR-018')!;
    const bare: Registry = {
      requirements: new Map([['FR-018', { ...req, testCases: [] }]]),
      testCases: new Map(),
    };
    expect(gateProblems(buildMatrix(bare, []), [])).toEqual([
      'TEST-001: FR-018 has no test case in REG-002',
    ]);
  });

  it('TC-NFR-043 NFR-097 baseline gate fails when a requirement loses its passing automated evidence', () => {
    const before = [t('TC-ARR-001 FR-018 arrival', 'passed'), t('NFR-005 history query', 'passed')];
    const baseline = passingInScope(buildMatrix(reg, before));
    expect(baseline).toContain('FR-018');
    expect(baseline).toContain('NFR-005');
    expect(baseline).toEqual([...baseline].sort());
    // Same evidence: nothing lost, nothing gained.
    const same = compareEvidence(buildMatrix(reg, before), baseline);
    expect(same).toEqual({ lost: [], retired: [], gained: [] });
    expect(evidenceRegressionProblems(same)).toEqual([]);

    // FR-018's test now fails and NFR-005's test disappeared; SEC-042 newly passes.
    const after = [
      t('TC-ARR-001 FR-018 arrival', 'failed'),
      t('SEC-042 synthetic data only', 'passed'),
    ];
    const cmp = compareEvidence(buildMatrix(reg, after), baseline);
    expect(cmp.lost).toEqual(
      expect.arrayContaining([
        { id: 'FR-018', status: 'failing' },
        { id: 'NFR-005', status: expect.not.stringMatching(/^passing$/) },
      ]),
    );
    expect(cmp.gained).toContain('SEC-042');
    const problems = evidenceRegressionProblems(cmp);
    expect(problems).toContain(
      'NFR-097: FR-018 had passing automated evidence in the baseline and is now "FAIL"',
    );
    expect(problems.some((p) => p.startsWith('NFR-097: NFR-005 '))).toBe(true);

    // Evidence that only becomes "Blocked - BKL decision pending" is lost too (TEST-002).
    const pending = compareEvidence(
      buildMatrix(reg, [t('NFR-005 history Blocked - BKL decision pending', 'passed', true)]),
      ['NFR-005'],
    );
    expect(pending.lost).toEqual([{ id: 'NFR-005', status: 'blocked-bkl' }]);
  });

  it('TC-NFR-043 NFR-097 baseline IDs removed from REG-002 or moved out of P1/P1P are retired, not failed', () => {
    const outOfScope = [...reg.requirements.values()].find((r) => !inScope(r));
    expect(outOfScope).toBeDefined();
    const cmp = compareEvidence(buildMatrix(reg, []), ['FR-999', outOfScope!.id]);
    expect(cmp.lost).toEqual([]);
    expect(cmp.retired).toEqual(['FR-999', outOfScope!.id].sort());
  });

  it('TC-NFR-043 NFR-097 a refreshed baseline only grows: lost IDs stay, gained IDs join, retired IDs go', () => {
    const outOfScope = [...reg.requirements.values()].find((r) => !inScope(r))!;
    const m = buildMatrix(reg, [
      t('TC-ARR-001 FR-018 arrival', 'failed'),
      t('SEC-042 synthetic data only', 'passed'),
    ]);
    expect(
      nextBaselineRequirements(m, ['NFR-005', 'FR-018', 'FR-999', outOfScope.id, 'FR-018']),
    ).toEqual(['FR-018', 'NFR-005', 'SEC-042']);
    expect(nextBaselineRequirements(m, [])).toEqual(['SEC-042']);
  });

  it('TC-NFR-043 NFR-097 rejects a malformed baseline instead of treating its entries as retired', () => {
    expect(parseEvidenceBaseline({ requirements: ['FR-018', 'BR-ATT-005'] }).requirements).toEqual([
      'FR-018',
      'BR-ATT-005',
    ]);
    expect(() => parseEvidenceBaseline(null)).toThrow(/JSON object/);
    expect(() => parseEvidenceBaseline(['FR-018'])).toThrow(/JSON object/);
    expect(() => parseEvidenceBaseline({})).toThrow(/must be an array/);
    expect(() => parseEvidenceBaseline({ requirements: 'FR-018' })).toThrow(/must be an array/);
    expect(() =>
      parseEvidenceBaseline({ requirements: ['FR-018', 'fr-018', ' FR-018', ''] }),
    ).toThrow('not requirement IDs: "fr-018", " FR-018", ""');
    expect(() => parseEvidenceBaseline({ requirements: ['TC-ARR-001'] })).toThrow(/TC-ARR-001/);
  });

  it('TC-NFR-043 NFR-097 the committed evidence baseline is valid and lists only in-scope REG-002 requirements', async () => {
    const raw = JSON.parse(
      await readFile(resolve(ROOT, 'tools/rtm/evidence-baseline.json'), 'utf8'),
    ) as unknown;
    const b = parseEvidenceBaseline(raw);
    expect(b.requirements.length).toBeGreaterThan(0);
    expect(b.requirements).toEqual([...new Set(b.requirements)].sort());
    const cmp = compareEvidence(buildMatrix(reg, []), b.requirements);
    expect(cmp.retired).toEqual([]);
  });

  it('TC-TEST-004 TEST-004 renders the evidence file with summary, core suites and per-requirement rows', () => {
    const tests = [t('TC-ARR-001 arrival', 'passed')];
    const md = renderMarkdown(reg, buildMatrix(reg, tests), coreSuites(reg, tests), {
      generatedAt: '2026-12-03T00:00:00Z',
      commit: 'abc1234',
      reports: ['test-results/rtm/vitest-apps_api.json'],
      command: 'node tools/rtm/src/cli.ts',
    });
    expect(md).toContain('## Coverage summary (in-scope P1 / P1P requirements)');
    expect(md).toContain('| FR-018 | P1 |');
    expect(md).toContain('## Core regression suites (TEST-003, NFR-097)');
    expect(md).toMatch(/\| With >= 1 passing automated test \| \d+ \|/);
  });
});
