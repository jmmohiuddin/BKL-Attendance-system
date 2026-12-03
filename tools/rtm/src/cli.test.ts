import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

/**
 * End-to-end tests of the RTM command line for the NFR-097 baseline gate (WP-I1, TC-NFR-043): the
 * exit code is what CI acts on, so it is tested through the real entry point on fixture reports.
 */

const ROOT = resolve(fileURLToPath(new URL('../../..', import.meta.url)));
const CLI = join(ROOT, 'tools', 'rtm', 'src', 'cli.ts');

let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'bkl-rtm-cli-'));
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

/** Writes a vitest JSON report with the given test names and statuses. */
async function report(tests: Array<[name: string, status: 'passed' | 'failed']>) {
  const reports = join(dir, 'reports');
  await rm(reports, { recursive: true, force: true });
  await mkdir(reports, { recursive: true });
  await writeFile(
    join(reports, 'vitest-fixture.json'),
    JSON.stringify({
      testResults: [
        {
          name: join(ROOT, 'tools/rtm/src/fixture.test.ts'),
          assertionResults: tests.map(([title, status]) => ({ title, status })),
        },
      ],
    }),
  );
  return reports;
}

function cli(...args: string[]) {
  const r = spawnSync(
    process.execPath,
    [
      CLI,
      '--skip-run',
      '--playwright',
      join(dir, 'no-playwright.json'),
      '--out',
      join(dir, 'RTM.md'),
      ...args,
    ],
    { cwd: ROOT, encoding: 'utf8', timeout: 60_000 },
  );
  return { code: r.status, out: r.stdout, err: r.stderr };
}

async function baselineIds(file: string): Promise<string[]> {
  return (JSON.parse(await readFile(file, 'utf8')) as { requirements: string[] }).requirements;
}

describe('RTM command line: NFR-097 evidence baseline (TC-NFR-043)', () => {
  it('TC-NFR-043 NFR-097 exits 1 when a baseline requirement loses its passing evidence, 0 when it keeps it', async () => {
    const baseline = join(dir, 'baseline.json');
    await writeFile(baseline, JSON.stringify({ requirements: ['FR-018', 'NFR-005'] }));

    const green = await report([
      ['TC-ARR-001 FR-018 arrival', 'passed'],
      ['NFR-005 history query', 'passed'],
    ]);
    const ok = cli('--reports', green, '--baseline', baseline);
    expect(ok.err).not.toContain('NFR-097:');
    expect(ok.code).toBe(0);

    // NFR-005's test is gone (not failed): losing the evidence alone fails the run.
    const lost = await report([['TC-ARR-001 FR-018 arrival', 'passed']]);
    const bad = cli('--reports', lost, '--baseline', baseline, '--summary', join(dir, 's.json'));
    expect(bad.code).toBe(1);
    expect(bad.err).toContain('NFR-097: NFR-005 had passing automated evidence');
    const summary = JSON.parse(await readFile(join(dir, 's.json'), 'utf8')) as {
      baseline: { lost: Array<{ id: string }> };
    };
    expect(summary.baseline.lost.map((l) => l.id)).toEqual(['NFR-005']);
  });

  it('TC-NFR-043 NFR-097 --update-baseline still fails on lost evidence and keeps the lost ID listed', async () => {
    const baseline = join(dir, 'baseline.json');
    await writeFile(baseline, JSON.stringify({ requirements: ['FR-018', 'NFR-005', 'FR-999'] }));
    const reports = await report([
      ['TC-ARR-001 FR-018 arrival', 'failed'],
      ['SEC-042 synthetic data only', 'passed'],
    ]);
    const r = cli('--reports', reports, '--baseline', baseline, '--update-baseline');
    // A refresh must not hide the regression it is run on.
    expect(r.code).toBe(1);
    expect(r.err).toContain('NFR-097: FR-018 had passing automated evidence');
    expect(r.err).toContain('NFR-097: NFR-005 had passing automated evidence');
    // Lost IDs stay protected, the newly passing one is added, the retired one (not in REG-002) goes.
    expect(await baselineIds(baseline)).toEqual(['FR-018', 'NFR-005', 'SEC-042']);
  });

  it('TC-NFR-043 NFR-097 --update-baseline creates a missing baseline from the passing requirements', async () => {
    const baseline = join(dir, 'new-baseline.json');
    const reports = await report([['TC-ARR-001 FR-018 arrival', 'passed']]);
    const r = cli('--reports', reports, '--baseline', baseline, '--update-baseline');
    expect(r.code).toBe(0);
    expect(await baselineIds(baseline)).toContain('FR-018');
  });

  it('TC-NFR-043 NFR-097 a missing or malformed baseline fails the run instead of passing it', async () => {
    const reports = await report([['TC-ARR-001 FR-018 arrival', 'passed']]);
    const missing = cli('--reports', reports, '--baseline', join(dir, 'absent.json'));
    expect(missing.code).toBe(2);
    expect(existsSync(join(dir, 'absent.json'))).toBe(false);

    const typo = join(dir, 'typo.json');
    await writeFile(typo, JSON.stringify({ requirements: ['FR-018', 'FR-18', 7] }));
    const t = cli('--reports', reports, '--baseline', typo);
    expect(t.code).toBe(2);
    expect(t.err).toContain('not requirement IDs: "FR-18", 7');
    // Even a refresh refuses to rewrite a malformed baseline.
    expect(cli('--reports', reports, '--baseline', typo, '--update-baseline').code).toBe(2);

    const notJson = join(dir, 'broken.json');
    await writeFile(notJson, '{ "requirements": [');
    expect(cli('--reports', reports, '--baseline', notJson).code).toBe(2);

    const noArray = join(dir, 'no-array.json');
    await writeFile(noArray, JSON.stringify({ requirements: 'FR-018' }));
    expect(cli('--reports', reports, '--baseline', noArray).code).toBe(2);
  });
});
