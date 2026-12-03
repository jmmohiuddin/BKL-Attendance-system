import { parseCsv } from '../../rtm/src/csv.ts';

/**
 * Peak interval between children and consecutive-children runs (WP-G7; NFR-072 'interval between
 * children at peak, median <= 5 s, validated by pilot video timing'; TC-HW-006 / DOC-043 Phase D
 * D2 '30 different test codes in a row: 30 correct outcomes, no merge or drop').
 *
 * Input: a timing sheet transcribed from the 30 fps video (docs/qa/uat/peak-interval-template.csv),
 * one row per child at the station:
 *
 *   run, child_seq, code_shown, outcome, note
 *
 *  - `run`: one continuous queue (a bench run of TC-HW-006 or one pilot peak);
 *  - `code_shown`: video time when the child's code entered the scan window, as seconds ('83.4'),
 *    'm:ss.s' ('1:23.4') or 'h:mm:ss.s';
 *  - `outcome`: what the child screen showed and whether it was the right child:
 *    ok | no_read | wrong_student | merged | dropped | rescan.
 *
 * The interval of a child is the time from the previous child's code_shown to this child's, so a
 * slow read, a rescan or a confused child all count, as the requirement means. Thresholds are
 * PROVISIONAL until BKL sets them after the pilot baseline (OQ-044); any wrong-student read is a
 * severity-1 defect whatever the timing (DOC-043, DOC-047).
 *
 * Pure functions only; the command line is in interval-cli.ts. The sheet holds no names.
 */

export const TIMING_COLUMNS = ['run', 'child_seq', 'code_shown', 'outcome'] as const;

export const OUTCOMES = ['ok', 'no_read', 'wrong_student', 'merged', 'dropped', 'rescan'] as const;
export type Outcome = (typeof OUTCOMES)[number];

export interface TimingRow {
  line: number;
  run: string;
  seq: number;
  shownAt: number; // seconds into the video
  outcome: Outcome;
}

export interface TimingProblem {
  line: number;
  message: string;
}

export interface IntervalThresholds {
  /** NFR-072 target for the median interval (PROVISIONAL, OQ-044). */
  medianMaxS: number;
  /** TC-HW-006 / DOC-043 D2 run length. */
  consecutiveChildren: number;
}

export const DEFAULT_THRESHOLDS: IntervalThresholds = { medianMaxS: 5, consecutiveChildren: 30 };

export interface RunResult {
  run: string;
  children: number;
  outcomes: Record<Outcome, number>;
  intervals: number;
  medianS: number | null;
  p90S: number | null;
  maxS: number | null;
  /** TC-HW-006: at least `consecutiveChildren` children and every outcome `ok`. */
  consecutivePass: boolean;
  /** NFR-072 for this run: median interval within the target. */
  medianPass: boolean | null;
}

export interface IntervalResult {
  runs: RunResult[];
  overall: {
    children: number;
    intervals: number;
    medianS: number | null;
    p90S: number | null;
    wrongStudent: number;
  };
  /** Severity-1 reads: the wrong child was recorded (DOC-043, DOC-047). */
  severityOne: number;
  verdict: { nfr072: boolean | null; tcHw006: boolean | null };
}

/** '83.4', '1:23.4', '0:01:23.4' (Bangla digits accepted) -> seconds. */
export function parseVideoTime(raw: string): number {
  const v = raw.replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d))).trim();
  const m = /^(?:(?:(\d+):)?(\d{1,2}):)?(\d+(?:\.\d+)?)$/.exec(v);
  if (!m) throw new Error(`not a video time (seconds or m:ss.s): "${raw}"`);
  const h = m[1] ? Number(m[1]) : 0;
  const min = m[2] ? Number(m[2]) : 0;
  const s = Number(m[3]);
  if (m[2] !== undefined && s >= 60) throw new Error(`seconds must be under 60: "${raw}"`);
  if (m[1] !== undefined && min >= 60) throw new Error(`minutes must be under 60: "${raw}"`);
  return h * 3600 + min * 60 + s;
}

export function readTimingSheet(text: string): { rows: TimingRow[]; problems: TimingProblem[] } {
  const table = parseCsv(text);
  const header = (table[0] ?? []).map((h) => h.trim().toLowerCase());
  const missing = TIMING_COLUMNS.filter((c) => !header.includes(c));
  if (missing.length > 0) {
    return { rows: [], problems: [{ line: 1, message: `missing columns: ${missing.join(', ')}` }] };
  }
  const col = (r: string[], c: string) => (r[header.indexOf(c)] ?? '').trim();
  const rows: TimingRow[] = [];
  const problems: TimingProblem[] = [];
  const seen = new Set<string>();
  table.slice(1).forEach((r, i) => {
    const line = i + 2;
    if (r.every((c) => c.trim() === '')) return;
    try {
      const run = col(r, 'run');
      if (!run) throw new Error('run is required');
      const seq = Number(col(r, 'child_seq'));
      if (!Number.isInteger(seq) || seq < 1) throw new Error('child_seq must be 1, 2, 3, ...');
      const key = `${run}|${seq}`;
      if (seen.has(key)) throw new Error(`child_seq ${seq} appears twice in run "${run}"`);
      seen.add(key);
      const outcome = col(r, 'outcome').toLowerCase();
      if (!(OUTCOMES as readonly string[]).includes(outcome)) {
        throw new Error(`outcome must be one of ${OUTCOMES.join(', ')}`);
      }
      rows.push({
        line,
        run,
        seq,
        shownAt: parseVideoTime(col(r, 'code_shown')),
        outcome: outcome as Outcome,
      });
    } catch (e) {
      problems.push({ line, message: (e as Error).message });
    }
  });
  // Times must rise with child_seq inside a run (a transcription slip otherwise skews the median).
  const byRun = new Map<string, TimingRow[]>();
  for (const row of rows) byRun.set(row.run, [...(byRun.get(row.run) ?? []), row]);
  for (const list of byRun.values()) {
    list.sort((a, b) => a.seq - b.seq);
    for (let i = 1; i < list.length; i++) {
      if (list[i]!.shownAt <= list[i - 1]!.shownAt) {
        problems.push({
          line: list[i]!.line,
          message: `code_shown is not after child ${list[i - 1]!.seq} in run "${list[i]!.run}"`,
        });
      }
    }
  }
  return { rows, problems };
}

/** Quantile by the nearest-rank method on sorted values (q in (0, 1]). */
export function quantile(sorted: readonly number[], q: number): number | null {
  if (sorted.length === 0) return null;
  if (q === 0.5) {
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
  }
  return sorted[Math.min(sorted.length - 1, Math.ceil(q * sorted.length) - 1)]!;
}

const round1 = (x: number | null) => (x === null ? null : Math.round(x * 10) / 10);

export function analyseIntervals(
  rows: readonly TimingRow[],
  thresholds: IntervalThresholds = DEFAULT_THRESHOLDS,
): IntervalResult {
  const byRun = new Map<string, TimingRow[]>();
  for (const row of rows) byRun.set(row.run, [...(byRun.get(row.run) ?? []), row]);
  const all: number[] = [];
  const runs: RunResult[] = [...byRun.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([run, list]) => {
      const sorted = [...list].sort((a, b) => a.seq - b.seq);
      const gaps: number[] = [];
      for (let i = 1; i < sorted.length; i++)
        gaps.push(sorted[i]!.shownAt - sorted[i - 1]!.shownAt);
      all.push(...gaps);
      gaps.sort((a, b) => a - b);
      const outcomes = Object.fromEntries(OUTCOMES.map((o) => [o, 0])) as Record<Outcome, number>;
      for (const r of sorted) outcomes[r.outcome] += 1;
      const median = quantile(gaps, 0.5);
      return {
        run,
        children: sorted.length,
        outcomes,
        intervals: gaps.length,
        medianS: round1(median),
        p90S: round1(quantile(gaps, 0.9)),
        maxS: round1(gaps.length ? gaps[gaps.length - 1]! : null),
        consecutivePass:
          sorted.length >= thresholds.consecutiveChildren && outcomes.ok === sorted.length,
        medianPass: median === null ? null : median <= thresholds.medianMaxS,
      };
    });
  all.sort((a, b) => a - b);
  const median = quantile(all, 0.5);
  const wrongStudent = runs.reduce((n, r) => n + r.outcomes.wrong_student, 0);
  const longRuns = runs.filter((r) => r.children >= thresholds.consecutiveChildren);
  return {
    runs,
    overall: {
      children: runs.reduce((n, r) => n + r.children, 0),
      intervals: all.length,
      medianS: round1(median),
      p90S: round1(quantile(all, 0.9)),
      wrongStudent,
    },
    severityOne: wrongStudent,
    verdict: {
      // Pooled over every peak timed: the requirement is one median for the pilot.
      nfr072: median === null ? null : median <= thresholds.medianMaxS,
      // At least one full-length run, and every full-length run clean.
      tcHw006: longRuns.length === 0 ? null : longRuns.every((r) => r.consecutivePass),
    },
  };
}
