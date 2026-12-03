import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { toCsv, type CellValue } from '../../../apps/api/src/modules/reporting/format.ts';
import { main } from './cli.ts';
import {
  duplicateSystemVisits,
  exportFileInfo,
  mismatchesCsv,
  parseDate,
  parseTime,
  readExplanations,
  readPaper,
  readSystem,
  reconcile,
  type PaperVisit,
  type SystemVisit,
} from './reconcile.ts';

/*
 * Pilot reconciliation tool (WP-G7; TEST-015, OPS-028, TC-PIL-001). All data is synthetic. The
 * system side is serialised with the API's own CSV writer (apps/api reporting/format.ts: BOM, CRLF,
 * RFC 4180, formula neutralisation) using the Daily Register column set, so the tool is tested
 * against the real export format, not a hand-made imitation.
 */

const SESSION_COLUMNS = [
  'schema_version',
  'date',
  'student_name',
  'student_number',
  'arrival',
  'departure',
  'duration_minutes',
  'status',
  'source',
  'assisted',
  'flags',
  'corrections',
  'session_id',
  'student_id',
].map((k) => ({ key: k, header: k }));

interface Sys {
  date?: string;
  number: string;
  name?: string;
  arrival: string;
  departure?: string | null;
  status?: string;
  id?: string;
}

let seq = 0;
function systemCsv(rows: Sys[]): string {
  return toCsv({
    columns: SESSION_COLUMNS,
    rows: rows.map((r): Record<string, CellValue> => {
      seq += 1;
      return {
        schema_version: 'export.v1',
        date: r.date ?? '2026-12-01',
        student_name: r.name ?? `Synthetic ${r.number}`,
        student_number: r.number,
        arrival: r.arrival,
        departure: r.departure ?? null,
        duration_minutes: null,
        status: r.status ?? (r.departure ? 'closed' : 'incomplete'),
        source: 'scanned',
        assisted: false,
        flags: '',
        corrections: 0,
        session_id: r.id ?? `00000000-0000-4000-8000-${String(seq).padStart(12, '0')}`,
        student_id: `10000000-0000-4000-8000-${String(seq).padStart(12, '0')}`,
      };
    }),
  }).toString('utf8');
}

interface Pap {
  date?: string;
  number: string;
  name?: string;
  arrival: string;
  departure?: string;
}
function paperCsv(rows: Array<Pap & { center?: string }>): string {
  const lines = ['center_code,date,student_number,student_name,arrival,departure,initials,note'];
  for (const r of rows) {
    lines.push(
      [
        r.center ?? 'DEMO',
        r.date ?? '2026-12-01',
        r.number,
        r.name ?? `Synthetic ${r.number}`,
        r.arrival,
        r.departure ?? '',
        'AB',
        '',
      ].join(','),
    );
  }
  return lines.join('\n');
}

function load(paper: Pap[], system: Sys[]): { paper: PaperVisit[]; system: SystemVisit[] } {
  const p = readPaper(paperCsv(paper), 'paper.csv');
  const s = readSystem(systemCsv(system), 'system.csv');
  expect(p.problems).toEqual([]);
  expect(s.problems).toEqual([]);
  return { paper: p.visits, system: s.visits };
}

describe('TC-PIL-001 pilot reconciliation (TEST-015, OPS-028)', () => {
  it('TC-PIL-001 identical paper and system records reconcile with zero mismatches', () => {
    const { paper, system } = load(
      [
        { number: 'S-1', arrival: '3:05 PM', departure: '4:40 PM' },
        { number: 'S-2', arrival: '15:10', departure: '16:30' },
      ],
      [
        { number: 'S-1', arrival: '15:06', departure: '16:41' },
        { number: 'S-2', arrival: '15:10', departure: '16:30' },
      ],
    );
    const r = reconcile(paper, system);
    expect(r.mismatches).toEqual([]);
    expect(r.totals).toMatchObject({ matched: 2, unexplained: 0, matchRate: 1 });
  });

  it('TC-PIL-001 reports each kind of mismatch once, with the system session to correct', () => {
    const { paper, system } = load(
      [
        { number: 'S-1', arrival: '15:00', departure: '16:00' }, // missing in system
        { number: 'S-2', arrival: '15:00', departure: '16:00' }, // arrival differs
        { number: 'S-3', arrival: '15:00', departure: '16:00' }, // departure differs
        { number: 'S-4', arrival: '15:00', departure: '16:00' }, // still open in system
        { number: 'S-5', arrival: '15:00' }, // departure only in system
        { number: 'S-6', arrival: '15:00', departure: '16:00' }, // voided in system
      ],
      [
        { number: 'S-2', arrival: '15:25', departure: '16:00' },
        { number: 'S-3', arrival: '15:00', departure: '17:00' },
        { number: 'S-4', arrival: '15:00', departure: null, status: 'incomplete' },
        { number: 'S-5', arrival: '15:00', departure: '16:00' },
        { number: 'S-6', arrival: '15:00', departure: '16:00', status: 'voided' },
        { number: 'S-7', arrival: '15:30', departure: '16:00', id: 'sess-only-in-system' },
      ],
    );
    const r = reconcile(paper, system);
    const byNumber = Object.fromEntries(r.mismatches.map((m) => [m.studentNumber, m]));
    expect(byNumber['S-1']!.type).toBe('missing_in_system');
    expect(byNumber['S-2']).toMatchObject({ type: 'arrival_time_differs', differenceMin: 25 });
    expect(byNumber['S-3']).toMatchObject({ type: 'departure_time_differs', differenceMin: 60 });
    expect(byNumber['S-4']).toMatchObject({
      type: 'departure_missing_in_system',
      systemStatus: 'incomplete',
    });
    expect(byNumber['S-5']!.type).toBe('departure_missing_on_paper');
    expect(byNumber['S-6']!.type).toBe('voided_in_system');
    expect(byNumber['S-7']).toMatchObject({
      type: 'missing_on_paper',
      sessionId: 'sess-only-in-system',
      systemArrival: '3:30 PM',
    });
    expect(r.mismatches).toHaveLength(7);
    expect(r.totals.matched).toBe(0);
    expect(r.days[0]).toMatchObject({ voidedSystemVisits: 1, unresolvedSystemVisits: 1 });
    // 6 paper visits, plus S-7 seen only in the system: no visit is counted twice.
    expect(r.totals.matchRate).toBe(0);
  });

  it('TC-PIL-001 time tolerance is inclusive and presence-only ignores times (OQ-044)', () => {
    const { paper, system } = load(
      [{ number: 'S-1', arrival: '15:00', departure: '16:00' }],
      [{ number: 'S-1', arrival: '15:10', departure: '15:49' }],
    );
    expect(reconcile(paper, system, { toleranceMin: 10 }).mismatches.map((m) => m.type)).toEqual([
      'departure_time_differs',
    ]);
    expect(reconcile(paper, system, { toleranceMin: 11 }).mismatches).toEqual([]);
    expect(reconcile(paper, system, { toleranceMin: 0, presenceOnly: true }).mismatches).toEqual(
      [],
    );
  });

  it('TC-PIL-001 pairs several visits of one child on one day by nearest arrival', () => {
    const { paper, system } = load(
      [
        { number: 'S-1', arrival: '17:30', departure: '18:00' },
        { number: 'S-1', arrival: '15:00', departure: '16:00' },
      ],
      [
        { number: 'S-1', arrival: '15:02', departure: '16:01' },
        { number: 'S-1', arrival: '17:31', departure: '18:02' },
      ],
    );
    const r = reconcile(paper, system);
    expect(r.mismatches).toEqual([]);
    expect(r.totals.matched).toBe(2);
  });

  it('TC-PIL-001 a paper row far outside the pairing window is a separate visit', () => {
    const { paper, system } = load(
      [{ number: 'S-1', arrival: '9:00 AM', departure: '10:00 AM' }],
      [{ number: 'S-1', arrival: '15:00', departure: '16:00' }],
    );
    expect(
      reconcile(paper, system)
        .mismatches.map((m) => m.type)
        .sort(),
    ).toEqual(['missing_in_system', 'missing_on_paper']);
  });

  it('TC-PIL-001 overlapping duplicate paper rows are flagged', () => {
    const { paper, system } = load(
      [
        { number: 'S-1', arrival: '15:00', departure: '16:00' },
        { number: 'S-1', arrival: '15:05', departure: '16:00' },
      ],
      [{ number: 'S-1', arrival: '15:00', departure: '16:00' }],
    );
    const types = reconcile(paper, system).mismatches.map((m) => m.type);
    expect(types).toContain('duplicate_paper_row');
    expect(types).toContain('missing_in_system');
  });

  it('TC-PIL-001 matches a paper row without a number by name; Bangla digits and DD/MM/YYYY are read', () => {
    const { paper, system } = load(
      [
        {
          number: '',
          name: 'Synthetic  child five.',
          date: '01/12/2026',
          arrival: '৩:৪৫ PM',
          departure: '৫:১০ PM',
        },
      ],
      [{ number: 'S-5', name: 'Synthetic Child Five', arrival: '15:46', departure: '17:09' }],
    );
    expect(paper[0]).toMatchObject({ date: '2026-12-01', arrival: 225 + 720, departure: 1030 });
    expect(reconcile(paper, system).mismatches).toEqual([]);
  });

  it('TC-PIL-001 neutralised names in the export (formula lead) are read back as written', () => {
    const { paper, system } = load(
      [{ number: '', name: '=Synthetic Child', arrival: '15:00', departure: '16:00' }],
      [{ number: 'S-9', name: '=Synthetic Child', arrival: '15:00', departure: '16:00' }],
    );
    expect(systemCsv([{ number: 'S-9', name: '=X', arrival: '15:00' }])).toContain(",'=X,");
    expect(system[0]!.studentName).toBe('=Synthetic Child');
    expect(reconcile(paper, system).mismatches).toEqual([]);
  });

  it('TC-PIL-001 paper rows for days without an export are not reported as mismatches', () => {
    const { paper, system } = load(
      [
        { number: 'S-1', arrival: '15:00', departure: '16:00' },
        { number: 'S-1', date: '2026-12-02', arrival: '15:00', departure: '16:00' },
      ],
      [{ number: 'S-1', arrival: '15:00', departure: '16:00' }],
    );
    const r = reconcile(paper, system);
    expect(r.dates).toEqual(['2026-12-01']);
    expect(r.mismatches).toEqual([]);
  });

  it('TC-PIL-001 a covered day with no system visit reports every paper visit as missing', () => {
    // Review fix: a header-only export (scanner down all day) used to drop the day entirely, so
    // the run ended with 'zero unexplained mismatches'.
    const { paper } = load([{ number: 'S-1', arrival: '15:00', departure: '16:00' }], []);
    expect(reconcile(paper, []).mismatches).toEqual([]);
    const r = reconcile(paper, [], { coveredDates: ['2026-12-01'] });
    expect(r.dates).toEqual(['2026-12-01']);
    expect(r.mismatches.map((m) => m.type)).toEqual(['missing_in_system']);
    expect(r.totals.unexplained).toBe(1);
  });

  it('TC-PIL-001 export file names give the center and the business date', () => {
    expect(exportFileInfo('DHK-01_daily-register_2026-12-01.csv')).toEqual({
      centerCode: 'DHK-01',
      date: '2026-12-01',
    });
    expect(exportFileInfo('DHK-01_daily-register_2026-12-01_provisional.csv')).toEqual({
      centerCode: 'DHK-01',
      date: '2026-12-01',
    });
    expect(exportFileInfo('register.csv')).toEqual({ centerCode: null, date: null });
    expect(exportFileInfo('X_daily-register_2026-02-30.csv')).toEqual({
      centerCode: 'X',
      date: null,
    });
  });

  it('TC-PIL-001 the same visit supplied twice is an input problem, not two visits', () => {
    const one = readSystem(systemCsv([{ number: 'S-1', arrival: '15:00', id: 'sess-1' }]), 'a.csv');
    const two = readSystem(systemCsv([{ number: 'S-1', arrival: '15:00', id: 'sess-1' }]), 'b.csv');
    const problems = duplicateSystemVisits([...one.visits, ...two.visits]);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatchObject({ source: 'b.csv', line: 2 });
    expect(problems[0]!.message).toContain('a.csv line 2');
  });

  it('TC-PIL-001 explanations from an earlier mismatch list carry over by stable id', () => {
    const { paper, system } = load(
      [{ number: 'S-1', arrival: '15:00', departure: '16:00' }],
      [{ number: 'S-2', arrival: '15:00', departure: '16:00', id: 'sess-x' }],
    );
    const first = reconcile(paper, system);
    expect(first.totals.unexplained).toBe(2);
    const csv = mismatchesCsv(first.mismatches);
    expect(csv.startsWith('﻿mismatch_id,')).toBe(true);
    const filled = csv
      .split('\r\n')
      .map((line, i) =>
        i === 0 || line === ''
          ? line
          : line.replace(/,,,$/, ',"Sibling\'s worksheet, corrected",RK,2026-12-02'),
      )
      .join('\r\n');
    const notes = readExplanations(filled);
    expect(notes.size).toBe(2);
    const second = reconcile(paper, system, {}, notes);
    expect(second.totals.unexplained).toBe(0);
    expect(second.mismatches[0]).toMatchObject({
      explanation: "Sibling's worksheet, corrected",
      resolvedBy: 'RK',
    });
    expect(second.mismatches.map((m) => m.id)).toEqual(first.mismatches.map((m) => m.id));
  });

  it('TC-PIL-001 mismatch CSV neutralises formula leads in names', () => {
    const { paper, system } = load([{ number: 'S-1', name: '+cmd', arrival: '15:00' }], []);
    const r = reconcile(paper, [
      ...system,
      ...readSystem(systemCsv([{ number: 'S-0', arrival: '15:00' }]), 's').visits,
    ]);
    expect(mismatchesCsv(r.mismatches)).toContain(",'+cmd,");
  });

  it('TC-PIL-001 bad input is reported by file and line, never guessed', () => {
    const paper = readPaper(
      [
        'center_code,date,student_number,student_name,arrival,departure,initials,note',
        'DEMO,2026-12-01,S-1,A,25:00,,,',
        'DEMO,31/02/2026,S-2,B,15:00,,,',
        'DEMO,2026-12-01,S-3,C,16:00,15:00,,',
        'DEMO,2026-12-01,,,15:00,,,',
        ',,,,,,,',
      ].join('\n'),
      'paper.csv',
    );
    expect(paper.visits).toEqual([]);
    expect(paper.problems.map((p) => p.line)).toEqual([2, 3, 4, 5]);
    expect(readPaper('date,student\n', 'p.csv').problems[0]!.message).toMatch(/missing columns/);
    const wrongSchema = readSystem(
      systemCsv([{ number: 'S-1', arrival: '15:00' }]).replace('export.v1', 'export.v9'),
      's.csv',
    );
    expect(wrongSchema.problems[0]!.message).toMatch(/unsupported export schema/);
  });

  it('TC-PIL-001 time and date parsing', () => {
    expect(parseTime('12:05 AM')).toBe(5);
    expect(parseTime('12:05 PM')).toBe(725);
    expect(parseTime('4.35 p.m.')).toBe(16 * 60 + 35);
    expect(parseTime('0435')).toBe(4 * 60 + 35);
    expect(parseTime('')).toBeNull();
    expect(() => parseTime('13:00 PM')).toThrow();
    expect(() => parseTime('4:60')).toThrow();
    expect(parseDate('2026-12-01')).toBe('2026-12-01');
    expect(parseDate('১/১২/২০২৬')).toBe('2026-12-01');
    expect(() => parseDate('12/31/2026')).toThrow();
  });
});

describe('TC-PIL-001 command line', () => {
  let dir = '';
  afterEach(async () => {
    vi.restoreAllMocks();
    if (dir) await rm(dir, { recursive: true, force: true });
  });

  it('TC-PIL-001 writes the summary and mismatch list; the terminal shows counts, never names', async () => {
    dir = await mkdtemp(join(tmpdir(), 'bkl-pilot-'));
    await writeFile(
      join(dir, 'paper.csv'),
      paperCsv([
        { number: 'S-1', name: 'Synthetic Secret Name', arrival: '15:00', departure: '16:00' },
      ]),
    );
    await writeFile(
      join(dir, 'system.csv'),
      systemCsv([
        { number: 'S-2', name: 'Other Secret Name', arrival: '15:00', departure: '16:00' },
      ]),
    );
    const out: string[] = [];
    vi.spyOn(console, 'log').mockImplementation((s: string) => void out.push(s));
    vi.spyOn(console, 'error').mockImplementation((s: string) => void out.push(s));
    const args = ['--paper', join(dir, 'paper.csv'), '--system', join(dir, 'system.csv')];
    expect(await main([...args, '--out', join(dir, 'out')])).toBe(1);
    const printed = out.join('\n');
    expect(printed).not.toMatch(/Secret Name/);
    expect(JSON.parse(out[0]!)).toMatchObject({ mismatches: 2, unexplained: 2, inputProblems: 0 });
    const summary = await readFile(join(dir, 'out', 'reconciliation-summary.md'), 'utf8');
    expect(summary).toContain('2 unexplained mismatch(es)');
    const list = await readFile(join(dir, 'out', 'mismatches.csv'), 'utf8');
    expect(list).toContain('Synthetic Secret Name');

    // Explain both, run again: exit 0.
    const explained = list
      .split('\r\n')
      .map((l, i) =>
        i === 0 || l === '' ? l : l.replace(/,,,$/, ',Wrong code scanned,RK,2026-12-02'),
      )
      .join('\r\n');
    await writeFile(join(dir, 'explained.csv'), explained);
    out.length = 0;
    expect(
      await main([...args, '--explained', join(dir, 'explained.csv'), '--out', join(dir, 'out2')]),
    ).toBe(0);
    expect(JSON.parse(out[0]!)).toMatchObject({ unexplained: 0 });
  });

  it('TC-PIL-001 a header-only export named by the app reconciles its day; unknown date exits 2', async () => {
    dir = await mkdtemp(join(tmpdir(), 'bkl-pilot-'));
    await writeFile(
      join(dir, 'paper.csv'),
      paperCsv([{ number: 'S-1', arrival: '15:00', departure: '16:00' }]),
    );
    const named = join(dir, 'DEMO_daily-register_2026-12-01.csv');
    await writeFile(named, systemCsv([]));
    await writeFile(join(dir, 'renamed.csv'), systemCsv([]));
    const out: string[] = [];
    vi.spyOn(console, 'log').mockImplementation((s: string) => void out.push(s));
    vi.spyOn(console, 'error').mockImplementation((s: string) => void out.push(s));
    const paperArg = ['--paper', join(dir, 'paper.csv')];
    expect(await main([...paperArg, '--system', named, '--out', join(dir, 'o1')])).toBe(1);
    expect(JSON.parse(out[0]!)).toMatchObject({
      mismatches: 1,
      byType: { missing_in_system: 1 },
      inputProblems: 0,
    });
    out.length = 0;
    const renamed = ['--system', join(dir, 'renamed.csv')];
    expect(await main([...paperArg, ...renamed, '--out', join(dir, 'o2')])).toBe(2);
    expect(out.join('\n')).toContain('date is unknown');
    out.length = 0;
    expect(
      await main([...paperArg, ...renamed, '--date', '2026-12-01', '--out', join(dir, 'o3')]),
    ).toBe(1);
    expect(JSON.parse(out[0]!)).toMatchObject({ byType: { missing_in_system: 1 } });
  });

  it('TC-PIL-001 a paper day without its export, a doubled export or two centers exit 2', async () => {
    dir = await mkdtemp(join(tmpdir(), 'bkl-pilot-'));
    const sys = join(dir, 'DEMO_daily-register_2026-12-01.csv');
    await writeFile(sys, systemCsv([{ number: 'S-1', arrival: '15:00', departure: '16:00' }]));
    const out: string[] = [];
    vi.spyOn(console, 'log').mockImplementation((s: string) => void out.push(s));
    vi.spyOn(console, 'error').mockImplementation((s: string) => void out.push(s));

    // Paper has a second day with no export: never 'zero unexplained'.
    await writeFile(
      join(dir, 'two-days.csv'),
      paperCsv([
        { number: 'S-1', arrival: '15:00', departure: '16:00' },
        { number: 'S-1', date: '2026-12-02', arrival: '15:00', departure: '16:00' },
      ]),
    );
    expect(
      await main(['--paper', join(dir, 'two-days.csv'), '--system', sys, '--out', join(dir, 'a')]),
    ).toBe(2);
    expect(out.join('\n')).toContain('no system export for that day');
    const summary = await readFile(join(dir, 'a', 'reconciliation-summary.md'), 'utf8');
    expect(summary).toContain('INPUT PROBLEMS');

    // The same export twice.
    await writeFile(
      join(dir, 'one-day.csv'),
      paperCsv([{ number: 'S-1', arrival: '15:00', departure: '16:00' }]),
    );
    const copy = join(dir, 'copy.csv');
    await writeFile(copy, await readFile(sys, 'utf8'));
    const oneDay = ['--paper', join(dir, 'one-day.csv')];
    expect(
      await main([...oneDay, '--system', sys, '--system', copy, '--out', join(dir, 'b')]),
    ).toBe(2);

    // Exports of two centers in one run.
    const other = join(dir, 'OTHER_daily-register_2026-12-01.csv');
    await writeFile(other, systemCsv([{ number: 'S-9', arrival: '15:00', departure: '16:00' }]));
    expect(
      await main([...oneDay, '--system', sys, '--system', other, '--out', join(dir, 'c')]),
    ).toBe(2);
  });

  it("TC-PIL-001 another center's paper rows are left out; a mixed book needs --center", async () => {
    dir = await mkdtemp(join(tmpdir(), 'bkl-pilot-'));
    await writeFile(
      join(dir, 'paper.csv'),
      paperCsv([
        { number: 'S-1', arrival: '15:00', departure: '16:00' },
        { number: 'S-7', arrival: '15:00', departure: '16:00', center: 'OTHER' },
      ]),
    );
    const named = join(dir, 'demo_daily-register_2026-12-01.csv');
    const renamed = join(dir, 'export.csv');
    const rows = systemCsv([{ number: 'S-1', arrival: '15:00', departure: '16:00' }]);
    await writeFile(named, rows);
    await writeFile(renamed, rows);
    const out: string[] = [];
    vi.spyOn(console, 'log').mockImplementation((s: string) => void out.push(s));
    vi.spyOn(console, 'error').mockImplementation((s: string) => void out.push(s));
    const paperArg = ['--paper', join(dir, 'paper.csv')];
    expect(await main([...paperArg, '--system', named, '--out', join(dir, 'a')])).toBe(0);
    expect(JSON.parse(out[0]!)).toMatchObject({ paperVisits: 1, mismatches: 0 });
    out.length = 0;
    expect(await main([...paperArg, '--system', renamed, '--out', join(dir, 'b')])).toBe(2);
    expect(out.join('\n')).toContain('--center');
    out.length = 0;
    expect(
      await main([...paperArg, '--system', renamed, '--center', 'DEMO', '--out', join(dir, 'c')]),
    ).toBe(0);
  });

  it('TC-PIL-001 input problems exit 2; bad options exit 2', async () => {
    dir = await mkdtemp(join(tmpdir(), 'bkl-pilot-'));
    await writeFile(join(dir, 'paper.csv'), 'date,name\n2026-12-01,x\n');
    await writeFile(join(dir, 'system.csv'), systemCsv([]));
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const args = ['--paper', join(dir, 'paper.csv'), '--system', join(dir, 'system.csv')];
    expect(await main([...args, '--out', join(dir, 'o')])).toBe(2);
    expect(await main([...args, '--tolerance-min', 'ten'])).toBe(2);
    expect(await main(['--paper', join(dir, 'paper.csv')])).toBe(2);
    expect(await main([...args, '--bogus'])).toBe(2);
    expect(await main([...args, '--date', '2026-13-01'])).toBe(2);
  });
});
