import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { DEFAULT_THRESHOLDS, analyseIntervals, readTimingSheet } from './interval.ts';

/**
 * Peak interval / consecutive-children check (WP-G7; NFR-072, TC-HW-006, DOC-043 D2).
 *
 *   node tools/pilot/src/interval-cli.ts --sheet timing.csv [--median-max-s 5] [--children 30]
 *
 * Prints per-run and pooled results as JSON (no names: the sheet holds none).
 * Exit 0: every verdict that could be judged passed and no wrong-student read;
 * 1: a verdict failed or a wrong-student read (severity 1) was recorded; 2: input problems.
 */

const USAGE = `Usage: node tools/pilot/src/interval-cli.ts --sheet <csv> [--median-max-s 5] [--children 30]
  --sheet          timing sheet from the video (docs/qa/uat/peak-interval-template.csv)
  --median-max-s   NFR-072 median interval target in seconds (default ${DEFAULT_THRESHOLDS.medianMaxS}, provisional OQ-044)
  --children       TC-HW-006 run length (default ${DEFAULT_THRESHOLDS.consecutiveChildren})
Exit 0: pass; 1: a verdict failed or a wrong-student read; 2: input problems.`;

export async function main(argv: string[]): Promise<number> {
  let values;
  try {
    ({ values } = parseArgs({
      args: argv,
      options: {
        sheet: { type: 'string' },
        'median-max-s': { type: 'string' },
        children: { type: 'string' },
        help: { type: 'boolean', default: false },
      },
    }));
  } catch (e) {
    console.error(`${(e as Error).message}\n${USAGE}`);
    return 2;
  }
  if (values.help) {
    console.log(USAGE);
    return 0;
  }
  if (!values.sheet) {
    console.error(USAGE);
    return 2;
  }
  const medianMaxS = Number(values['median-max-s'] ?? DEFAULT_THRESHOLDS.medianMaxS);
  const children = Number(values.children ?? DEFAULT_THRESHOLDS.consecutiveChildren);
  if (!(medianMaxS > 0 && medianMaxS <= 600) || !Number.isInteger(children) || children < 2) {
    console.error(`--median-max-s must be 0-600 s and --children a whole number >= 2\n${USAGE}`);
    return 2;
  }
  const { rows, problems } = readTimingSheet(await readFile(resolve(values.sheet), 'utf8'));
  for (const p of problems) console.error(`line ${p.line}: ${p.message}`);
  if (problems.length > 0) return 2;
  const result = analyseIntervals(rows, { medianMaxS, consecutiveChildren: children });
  console.log(JSON.stringify({ thresholds: { medianMaxS, children }, ...result }, null, 2));
  const failed = result.verdict.nfr072 === false || result.verdict.tcHw006 === false;
  return failed || result.severityOne > 0 ? 1 : 0;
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
