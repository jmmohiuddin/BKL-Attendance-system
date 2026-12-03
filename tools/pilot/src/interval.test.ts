import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { analyseIntervals, parseVideoTime, quantile, readTimingSheet } from './interval.ts';
import { main } from './interval-cli.ts';

/* Synthetic timing sheets only (WP-G7; NFR-072, TC-HW-006, DOC-043 D2). */

function sheet(rows: Array<[string, number, string, string]>): string {
  return [
    'run,child_seq,code_shown,outcome,note',
    ...rows.map(([run, seq, t, o]) => `${run},${seq},${t},${o},`),
  ].join('\n');
}

/** `n` children, `gap` seconds apart, all ok. */
function evenRun(run: string, n: number, gap: number): Array<[string, number, string, string]> {
  return Array.from({ length: n }, (_, i) => [run, i + 1, (10 + i * gap).toFixed(1), 'ok']);
}

describe('NFR-072 TC-HW-006 peak interval and consecutive children', () => {
  it('NFR-072 video times: seconds, m:ss.s, h:mm:ss.s and Bangla digits', () => {
    expect(parseVideoTime('83.4')).toBeCloseTo(83.4);
    expect(parseVideoTime('1:23.4')).toBeCloseTo(83.4);
    expect(parseVideoTime('1:00:05')).toBe(3605);
    expect(parseVideoTime('১:০৫')).toBe(65);
    expect(() => parseVideoTime('1:75')).toThrow();
    expect(() => parseVideoTime('soon')).toThrow();
  });

  it('NFR-072 median of an odd and an even list; nearest-rank p90', () => {
    expect(quantile([1, 2, 9], 0.5)).toBe(2);
    expect(quantile([1, 2, 3, 9], 0.5)).toBe(2.5);
    expect(quantile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 0.9)).toBe(9);
    expect(quantile([], 0.5)).toBeNull();
  });

  it('TC-HW-006 NFR-072 30 clean children 4 s apart pass both checks', () => {
    const { rows, problems } = readTimingSheet(sheet(evenRun('bench-1', 30, 4)));
    expect(problems).toEqual([]);
    const r = analyseIntervals(rows);
    expect(r.runs[0]).toMatchObject({
      children: 30,
      intervals: 29,
      medianS: 4,
      consecutivePass: true,
    });
    expect(r.verdict).toEqual({ nfr072: true, tcHw006: true });
    expect(r.severityOne).toBe(0);
  });

  it('NFR-072 a median above 5 s fails; exactly 5 s passes (inclusive target)', () => {
    expect(analyseIntervals(readTimingSheet(sheet(evenRun('p', 10, 5))).rows).verdict.nfr072).toBe(
      true,
    );
    expect(analyseIntervals(readTimingSheet(sheet(evenRun('p', 10, 6))).rows).verdict.nfr072).toBe(
      false,
    );
  });

  it('TC-HW-006 one merged, dropped or misread child fails the run; a wrong student is severity 1', () => {
    for (const bad of ['merged', 'dropped', 'no_read', 'rescan', 'wrong_student']) {
      const rows = evenRun('bench', 30, 4);
      rows[12] = [rows[12]![0], rows[12]![1], rows[12]![2], bad];
      const r = analyseIntervals(readTimingSheet(sheet(rows)).rows);
      expect(r.verdict.tcHw006, bad).toBe(false);
      expect(r.severityOne, bad).toBe(bad === 'wrong_student' ? 1 : 0);
    }
  });

  it('TC-HW-006 is not judged on runs shorter than 30 children', () => {
    const r = analyseIntervals(readTimingSheet(sheet(evenRun('peak', 12, 3))).rows);
    expect(r.runs[0]!.consecutivePass).toBe(false);
    expect(r.verdict.tcHw006).toBeNull();
    expect(r.verdict.nfr072).toBe(true);
  });

  it('NFR-072 the pooled median spans every peak run', () => {
    const rows = [...evenRun('a', 5, 3), ...evenRun('b', 5, 8)];
    const r = analyseIntervals(readTimingSheet(sheet(rows)).rows);
    expect(r.overall).toMatchObject({ children: 10, intervals: 8, medianS: 5.5 });
    expect(r.verdict.nfr072).toBe(false);
  });

  it('NFR-072 bad rows are reported by line, never guessed', () => {
    const { problems } = readTimingSheet(
      sheet([
        ['a', 1, '10', 'ok'],
        ['a', 2, '9', 'ok'], // earlier than child 1
        ['a', 2, '12', 'ok'], // duplicate seq
        ['a', 0, '13', 'ok'],
        ['a', 4, '14', 'great'],
        ['', 5, '15', 'ok'],
      ]),
    );
    expect(problems.map((p) => p.line).sort()).toEqual([3, 4, 5, 6, 7]);
    expect(readTimingSheet('run,outcome\n').problems[0]!.message).toContain('missing columns');
  });
});

describe('NFR-072 TC-HW-006 command line', () => {
  let dir = '';
  afterEach(async () => {
    vi.restoreAllMocks();
    if (dir) await rm(dir, { recursive: true, force: true });
  });

  it('NFR-072 exit 0 pass, 1 fail or severity 1, 2 input problems', async () => {
    dir = await mkdtemp(join(tmpdir(), 'bkl-interval-'));
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const write = async (name: string, text: string) => {
      await writeFile(join(dir, name), text);
      return ['--sheet', join(dir, name)];
    };
    expect(await main(await write('ok.csv', sheet(evenRun('b', 30, 4))))).toBe(0);
    expect(await main(await write('slow.csv', sheet(evenRun('b', 30, 7))))).toBe(1);
    const wrong = evenRun('b', 8, 3);
    wrong[2] = ['b', 3, wrong[2]![2], 'wrong_student'];
    expect(await main(await write('wrong.csv', sheet(wrong)))).toBe(1);
    expect(await main(await write('bad.csv', 'run,child_seq\n'))).toBe(2);
    expect(await main(['--sheet', join(dir, 'ok.csv'), '--children', '1'])).toBe(2);
    expect(await main([])).toBe(2);
    // A looser provisional target set by BKL (OQ-044) is honoured.
    expect(await main(['--sheet', join(dir, 'slow.csv'), '--median-max-s', '8'])).toBe(0);
  });
});
