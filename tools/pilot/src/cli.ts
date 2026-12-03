import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import {
  DEFAULT_OPTIONS,
  duplicateSystemVisits,
  exportFileInfo,
  mismatchesCsv,
  parseDate,
  paperDatesWithoutExport,
  readExplanations,
  readPaper,
  readSystem,
  reconcile,
  sameCenter,
  summaryMarkdown,
  type InputProblem,
  type ReconcileOptions,
  type SystemVisit,
} from './reconcile.ts';

/* eslint-disable no-console -- command-line tool */

/**
 * Pilot reconciliation CLI (WP-G7; TEST-015, OPS-028, TC-PIL-001).
 *
 *   node tools/pilot/src/cli.ts --paper paper.csv --system DEMO_daily-register_2026-12-01.csv \
 *     [--system more.csv ...] [--explained earlier-mismatches.csv] [--out dir] \
 *     [--tolerance-min 10] [--presence-only] [--center CODE] [--date YYYY-MM-DD ...]
 *
 * Writes <out>/reconciliation-summary.md and <out>/mismatches.csv (student names: keep with the
 * pilot records). The terminal shows counts only, never names.
 * Exit 0: zero unexplained mismatches; 1: unexplained mismatches; 2: input problems.
 */

const USAGE = `Usage: node tools/pilot/src/cli.ts --paper <csv> --system <csv> [--system <csv> ...]
  --paper           transcribed paper register (docs/qa/uat/pilot-paper-register-template.csv)
  --system          Daily Register export(s) from the app (schema export.v1); one per day or a range
  --explained       an earlier mismatches.csv with the explanation column filled in
  --out             output directory (default ./pilot-reconciliation)
  --tolerance-min   minutes a time may differ and still agree (default ${DEFAULT_OPTIONS.toleranceMin}, provisional OQ-044)
  --pairing-window-min  max minutes between paper and system arrival for the same visit (default ${DEFAULT_OPTIONS.pairingWindowMin})
  --presence-only   compare presence only (paper book without times)
  --center          center code to reconcile (default: from the export file names)
  --date            a business date an export covers although it has no visit (repeatable; the
                    app's file name <CENTER>_daily-register_<YYYY-MM-DD>.csv already says it)
Every paper date needs its export: a paper day without one is an input problem, never skipped.
Exit 0: zero unexplained mismatches; 1: unexplained mismatches remain; 2: input problems.`;

function minutes(raw: string | undefined, fallback: number, name: string): number {
  if (raw === undefined) return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 0 || n > 720) throw new Error(`--${name} must be 0..720 minutes`);
  return n;
}

export async function main(argv: string[]): Promise<number> {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      options: {
        paper: { type: 'string' },
        system: { type: 'string', multiple: true },
        explained: { type: 'string' },
        out: { type: 'string' },
        'tolerance-min': { type: 'string' },
        'pairing-window-min': { type: 'string' },
        'presence-only': { type: 'boolean', default: false },
        center: { type: 'string' },
        date: { type: 'string', multiple: true },
        help: { type: 'boolean', default: false },
      },
    });
  } catch (e) {
    console.error(`${(e as Error).message}\n${USAGE}`);
    return 2;
  }
  const { values } = parsed;
  if (values.help) {
    console.log(USAGE);
    return 0;
  }
  if (!values.paper || !values.system?.length) {
    console.error(USAGE);
    return 2;
  }
  let options: ReconcileOptions;
  try {
    options = {
      toleranceMin: minutes(values['tolerance-min'], DEFAULT_OPTIONS.toleranceMin, 'tolerance-min'),
      pairingWindowMin: minutes(
        values['pairing-window-min'],
        DEFAULT_OPTIONS.pairingWindowMin,
        'pairing-window-min',
      ),
      presenceOnly: values['presence-only'] ?? false,
      coveredDates: (values.date ?? []).map((d) => parseDate(d)),
    };
  } catch (e) {
    console.error((e as Error).message);
    return 2;
  }

  const problems: InputProblem[] = [];
  const paperName = basename(values.paper);
  const paperRead = readPaper(await readFile(resolve(values.paper), 'utf8'), paperName);
  problems.push(...paperRead.problems);
  const system: SystemVisit[] = [];
  const coveredDates = new Set(options.coveredDates ?? []);
  const centers = new Set<string>(values.center ? [values.center] : []);
  for (const file of values.system) {
    const name = basename(file);
    const r = readSystem(await readFile(resolve(file), 'utf8'), name);
    problems.push(...r.problems);
    system.push(...r.visits);
    const info = exportFileInfo(name);
    if (info.date) coveredDates.add(info.date);
    if (info.centerCode && ![...centers].some((c) => sameCenter(c, info.centerCode!))) {
      centers.add(info.centerCode);
    }
    if (r.visits.length === 0 && r.problems.length === 0 && !info.date && !values.date?.length) {
      // A header-only export is a day with no visit at all; its date must be known, otherwise the
      // paper rows of that day would silently go unreconciled.
      problems.push({
        source: name,
        line: 1,
        message:
          'export has no visits and its date is unknown: keep the file name the app gave it or pass --date',
      });
    }
  }
  problems.push(...duplicateSystemVisits(system));
  if (centers.size > 1) {
    problems.push({
      source: values.system.map((f) => basename(f)).join(', '),
      line: 1,
      message: `exports from more than one center (${[...centers].join(', ')}): reconcile one center per run`,
    });
  }
  const center = centers.size === 1 ? [...centers][0]! : null;
  const paperCenters = new Set(paperRead.visits.map((p) => p.centerCode).filter((c) => c !== ''));
  if (!center && paperCenters.size > 1) {
    problems.push({
      source: paperName,
      line: 1,
      message: 'the paper register lists more than one center: pass --center',
    });
  }
  // Rows of another center's book are not this center's attendance (blank center = this center).
  const paper = {
    visits: center
      ? paperRead.visits.filter((p) => p.centerCode === '' || sameCenter(p.centerCode, center))
      : paperRead.visits,
  };
  options.coveredDates = [...coveredDates].sort();
  const explained = values.explained
    ? readExplanations(await readFile(resolve(values.explained), 'utf8'))
    : new Map();

  const result = reconcile(paper.visits, system, options, explained);
  const outDir = resolve(values.out ?? 'pilot-reconciliation');
  await mkdir(outDir, { recursive: true });
  const missingExports = paperDatesWithoutExport(paper.visits, system, options.coveredDates);
  for (const date of missingExports) {
    problems.push({
      source: paperName,
      line: 1,
      message: `paper has visits on ${date} but no system export for that day was supplied`,
    });
  }
  await writeFile(
    join(outDir, 'reconciliation-summary.md'),
    summaryMarkdown(result, {
      paperFile: paperName,
      systemFiles: values.system.map((f) => basename(f)),
      options,
      problems,
      missingExports,
      generatedAt: new Date().toISOString(),
    }),
  );
  await writeFile(join(outDir, 'mismatches.csv'), mismatchesCsv(result.mismatches));

  console.log(
    JSON.stringify(
      {
        dates: result.dates.length,
        paperVisits: result.totals.paperVisits,
        systemVisits: result.totals.systemVisits,
        matched: result.totals.matched,
        mismatches: result.totals.mismatches,
        unexplained: result.totals.unexplained,
        matchRate: Number(result.totals.matchRate.toFixed(4)),
        byType: Object.fromEntries(result.byType.map((t) => [t.type, t.count])),
        inputProblems: problems.length,
        paperDatesWithoutExport: missingExports,
        out: outDir,
      },
      null,
      2,
    ),
  );
  for (const p of problems) console.error(`${p.source} line ${p.line}: ${p.message}`);
  if (problems.length > 0) return 2;
  return result.totals.unexplained > 0 ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname)) {
  main(process.argv.slice(2)).then(
    (code) => {
      process.exitCode = code;
    },
    (err: unknown) => {
      console.error(err instanceof Error ? err.message : err);
      process.exitCode = 2;
    },
  );
}
