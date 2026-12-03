import { createHash } from 'node:crypto';
import { parseCsv } from '../../rtm/src/csv.ts';

/**
 * Pilot reconciliation of the paper register against the system (WP-G7; TEST-015, OPS-028,
 * TC-PIL-001, TC-PIL-002, BIZ-001, BIZ-011; DOC-026 §8-9 'daily 5-minute end-of-day check, weekly
 * review, month-end student-by-student reconciliation'; target 'zero unexplained mismatches').
 *
 * Inputs
 *  - The parallel paper record, transcribed with the template in
 *    docs/qa/uat/pilot-paper-register-template.csv (one row per child visit).
 *  - The system's Daily Register export (CSV, schema `export.v1`: UTF-8 with BOM, local HH:MM
 *    times, formula-neutralised text) for each day being reconciled.
 *
 * Matching is per business date and student (student number; the name only when the paper row
 * has no number). Several visits of one child on one day are paired by nearest arrival time.
 * Voided system visits never count as attendance. Time tolerances are PROVISIONAL until BKL sets
 * them after the pilot baseline (OQ-044).
 *
 * Pure functions only; the command line is in cli.ts.
 */

export const SYSTEM_SCHEMA = 'export.v1';

export const PAPER_COLUMNS = [
  'center_code',
  'date',
  'student_number',
  'student_name',
  'arrival',
  'departure',
  'initials',
  'note',
] as const;

export const SYSTEM_COLUMNS = [
  'schema_version',
  'date',
  'student_name',
  'student_number',
  'arrival',
  'departure',
  'duration_minutes',
  'status',
  'source',
  'flags',
  'corrections',
  'session_id',
  'student_id',
] as const;

export type MismatchType =
  | 'missing_in_system' // on paper, no system visit: the child may have been missed
  | 'missing_on_paper' // system visit, nothing on paper: wrong code / sibling's worksheet?
  | 'voided_in_system' // on paper, but the system visit was voided by a correction
  | 'arrival_time_differs'
  | 'departure_time_differs'
  | 'departure_missing_in_system' // paper has a departure, the system visit is open/incomplete
  | 'departure_missing_on_paper'
  | 'duplicate_paper_row';

export const MISMATCH_LABEL: Readonly<Record<MismatchType, string>> = {
  missing_in_system: 'On paper, not in the system',
  missing_on_paper: 'In the system, not on paper',
  voided_in_system: 'On paper, but the system visit was voided',
  arrival_time_differs: 'Arrival time differs',
  departure_time_differs: 'Departure time differs',
  departure_missing_in_system: 'Departure on paper, visit still open/incomplete in the system',
  departure_missing_on_paper: 'Departure in the system, none on paper',
  duplicate_paper_row: 'Same child twice on paper with overlapping times',
};

export interface PaperVisit {
  line: number;
  centerCode: string;
  date: string;
  studentNumber: string;
  studentName: string;
  arrival: number | null; // minutes after local midnight
  departure: number | null;
  initials: string;
  note: string;
}

export interface SystemVisit {
  line: number;
  file: string;
  date: string;
  studentNumber: string;
  studentName: string;
  arrival: number | null;
  departure: number | null;
  status: string;
  source: string;
  flags: string;
  sessionId: string;
}

export interface InputProblem {
  source: string;
  line: number;
  message: string;
}

export interface Mismatch {
  id: string;
  date: string;
  type: MismatchType;
  studentNumber: string;
  studentName: string;
  paperArrival: string;
  paperDeparture: string;
  systemArrival: string;
  systemDeparture: string;
  systemStatus: string;
  sessionId: string;
  differenceMin: number | null;
  paperLine: number | null;
  explanation: string;
  resolvedBy: string;
  resolvedOn: string;
}

export interface ReconcileOptions {
  /** Arrival/departure difference that still counts as the same time (PROVISIONAL, OQ-044). */
  toleranceMin: number;
  /** A paper row and a system visit further apart than this are not the same visit. */
  pairingWindowMin: number;
  /** BKL may reduce the paper book to presence only during the pilot (DOC-026 §11). */
  presenceOnly: boolean;
  /**
   * Business dates the system exports cover even when they hold no visit (an export with only a
   * header: the scanner was down all day). Paper rows on these dates are reconciled, not skipped.
   */
  coveredDates?: readonly string[];
}

export const DEFAULT_OPTIONS: ReconcileOptions = {
  toleranceMin: 10,
  pairingWindowMin: 120,
  presenceOnly: false,
};

export interface DaySummary {
  date: string;
  paperVisits: number;
  systemVisits: number;
  voidedSystemVisits: number;
  unresolvedSystemVisits: number;
  matched: number;
  mismatches: number;
  unexplained: number;
}

export interface ReconcileResult {
  dates: string[];
  days: DaySummary[];
  mismatches: Mismatch[];
  totals: {
    paperVisits: number;
    systemVisits: number;
    matched: number;
    mismatches: number;
    unexplained: number;
    /** Visits present in both records / visits in either record (1.0 = full agreement). */
    matchRate: number;
  };
  byType: Array<{ type: MismatchType; count: number }>;
}

// ------------------------------------------------------------------------------------------------
// Normalisation

const BANGLA_DIGITS = '০১২৩৪৫৬৭৮৯';

export function latinDigits(value: string): string {
  return value.replace(/[০-৯]/g, (d) => String(BANGLA_DIGITS.indexOf(d)));
}

/** Undo the export's spreadsheet-formula neutralisation (a leading ' before = + - @). */
export function unneutralise(value: string): string {
  return /^'[\s 　]*[=+\-@＝＋－＠\t\r\n]/u.test(value) ? value.slice(1) : value;
}

export function normaliseName(value: string): string {
  return unneutralise(value)
    .normalize('NFC')
    .toLowerCase()
    .replace(/[.।]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normaliseNumber(value: string): string {
  return latinDigits(unneutralise(value)).toUpperCase().replace(/\s+/g, '');
}

/**
 * Time of day in minutes: '16:35', '4:35 PM', '4.35 pm', '৪:৩৫ PM', '0435'. Empty -> null.
 * Throws on anything else (the row is reported, never guessed).
 */
export function parseTime(raw: string): number | null {
  const v = latinDigits(raw).trim().toUpperCase().replace(/\s+/g, ' ');
  if (v === '' || v === '-') return null;
  const m = /^(\d{1,2})(?:[:.](\d{2})|(\d{2}))?(?: ?(AM|PM|A\.M\.|P\.M\.))?$/.exec(v);
  if (!m) throw new Error(`not a time of day: "${raw}"`);
  let h = Number(m[1]);
  const min = Number(m[2] ?? m[3] ?? '0');
  const period = m[4]?.replace(/\./g, '');
  if (min > 59) throw new Error(`not a time of day: "${raw}"`);
  if (period) {
    if (h < 1 || h > 12) throw new Error(`not a 12-hour time: "${raw}"`);
    if (period === 'AM' && h === 12) h = 0;
    if (period === 'PM' && h !== 12) h += 12;
  } else if (h > 23) {
    throw new Error(`not a time of day: "${raw}"`);
  }
  return h * 60 + min;
}

export function formatTime(minutes: number | null): string {
  if (minutes === null) return '';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

/** 'YYYY-MM-DD' or 'DD/MM/YYYY' (day first, as written in Bangladesh) -> 'YYYY-MM-DD'. */
export function parseDate(raw: string): string {
  const v = latinDigits(raw).trim();
  let y: number;
  let mo: number;
  let d: number;
  let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (m) {
    [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  } else {
    m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(v);
    if (!m) throw new Error(`not a date (use YYYY-MM-DD or DD/MM/YYYY): "${raw}"`);
    [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  }
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) {
    throw new Error(`not a calendar date: "${raw}"`);
  }
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

// ------------------------------------------------------------------------------------------------
// Reading

function table(
  text: string,
  source: string,
  required: readonly string[],
  problems: InputProblem[],
) {
  const rows = parseCsv(text);
  const header = (rows[0] ?? []).map((h) => h.trim().toLowerCase());
  const missing = required.filter((c) => !header.includes(c));
  if (missing.length > 0) {
    problems.push({ source, line: 1, message: `missing columns: ${missing.join(', ')}` });
    return [];
  }
  return rows.slice(1).map((r, i) => ({
    line: i + 2,
    get: (c: string) => (r[header.indexOf(c)] ?? '').trim(),
    blank: r.every((cell) => cell.trim() === ''),
  }));
}

export function readPaper(
  text: string,
  source: string,
): { visits: PaperVisit[]; problems: InputProblem[] } {
  const problems: InputProblem[] = [];
  const visits: PaperVisit[] = [];
  for (const row of table(text, source, PAPER_COLUMNS.slice(0, 6), problems)) {
    if (row.blank) continue;
    try {
      const number = normaliseNumber(row.get('student_number'));
      const name = row.get('student_name');
      if (!number && !name) throw new Error('student_number or student_name is required');
      const arrival = parseTime(row.get('arrival'));
      const departure = parseTime(row.get('departure'));
      if (arrival !== null && departure !== null && departure < arrival) {
        throw new Error('departure is before arrival');
      }
      visits.push({
        line: row.line,
        centerCode: row.get('center_code'),
        date: parseDate(row.get('date')),
        studentNumber: number,
        studentName: name,
        arrival,
        departure,
        initials: row.get('initials'),
        note: row.get('note'),
      });
    } catch (e) {
      problems.push({ source, line: row.line, message: (e as Error).message });
    }
  }
  return { visits, problems };
}

export function readSystem(
  text: string,
  source: string,
): { visits: SystemVisit[]; problems: InputProblem[] } {
  const problems: InputProblem[] = [];
  const visits: SystemVisit[] = [];
  for (const row of table(text, source, SYSTEM_COLUMNS, problems)) {
    if (row.blank) continue;
    try {
      const schema = row.get('schema_version');
      if (schema !== SYSTEM_SCHEMA) {
        throw new Error(`unsupported export schema "${schema}" (expected ${SYSTEM_SCHEMA})`);
      }
      visits.push({
        line: row.line,
        file: source,
        date: parseDate(row.get('date')),
        studentNumber: normaliseNumber(row.get('student_number')),
        studentName: unneutralise(row.get('student_name')),
        arrival: parseTime(row.get('arrival')),
        departure: parseTime(row.get('departure')),
        status: row.get('status'),
        source: row.get('source'),
        flags: row.get('flags'),
        sessionId: row.get('session_id'),
      });
    } catch (e) {
      problems.push({ source, line: row.line, message: (e as Error).message });
    }
  }
  return { visits, problems };
}

// ------------------------------------------------------------------------------------------------
// Reconciliation

export function mismatchId(
  m: Pick<
    Mismatch,
    'date' | 'type' | 'studentNumber' | 'studentName' | 'paperArrival' | 'sessionId'
  >,
): string {
  const key = [
    m.date,
    m.type,
    m.studentNumber || normaliseName(m.studentName),
    m.paperArrival,
    m.sessionId,
  ].join('|');
  return createHash('sha256').update(key).digest('hex').slice(0, 12);
}

interface Group {
  key: string;
  paper: PaperVisit[];
  system: SystemVisit[];
}

/**
 * Group per date and child. System rows are keyed by student number; a paper row without a number
 * joins the group whose system name matches (normalised), else stays alone.
 */
function groups(paper: PaperVisit[], system: SystemVisit[]): Group[] {
  const map = new Map<string, Group>();
  const get = (key: string) => {
    let g = map.get(key);
    if (!g) {
      g = { key, paper: [], system: [] };
      map.set(key, g);
    }
    return g;
  };
  const nameIndex = new Map<string, string>();
  for (const s of system) {
    const key = `${s.date}|${s.studentNumber || `name:${normaliseName(s.studentName)}`}`;
    get(key).system.push(s);
    nameIndex.set(`${s.date}|${normaliseName(s.studentName)}`, key);
  }
  for (const p of paper) {
    const key = p.studentNumber
      ? `${p.date}|${p.studentNumber}`
      : (nameIndex.get(`${p.date}|${normaliseName(p.studentName)}`) ??
        `${p.date}|name:${normaliseName(p.studentName)}`);
    get(key).paper.push(p);
  }
  return [...map.values()];
}

const UNRESOLVED = new Set(['open', 'incomplete']);

export function reconcile(
  paperIn: PaperVisit[],
  systemIn: SystemVisit[],
  options: Partial<ReconcileOptions> = {},
  explained: ReadonlyMap<
    string,
    { explanation: string; resolvedBy: string; resolvedOn: string }
  > = new Map(),
): ReconcileResult {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const dates = [...new Set([...systemIn.map((s) => s.date), ...(opts.coveredDates ?? [])])].sort();
  const dateSet = new Set(dates);
  const paper = paperIn.filter((p) => dateSet.has(p.date));
  const mismatches: Mismatch[] = [];
  const matchedPerDate = new Map<string, number>();
  // Distinct visits seen in either record: paired visits once, unpaired ones from each side.
  let visitsInEither = 0;

  const add = (
    type: MismatchType,
    date: string,
    p: PaperVisit | null,
    s: SystemVisit | null,
    differenceMin: number | null = null,
  ) => {
    const base = {
      date,
      type,
      studentNumber: p?.studentNumber || s?.studentNumber || '',
      studentName: s?.studentName || p?.studentName || '',
      paperArrival: formatTime(p?.arrival ?? null),
      paperDeparture: formatTime(p?.departure ?? null),
      systemArrival: formatTime(s?.arrival ?? null),
      systemDeparture: formatTime(s?.departure ?? null),
      systemStatus: s?.status ?? '',
      sessionId: s?.sessionId ?? '',
      differenceMin,
      paperLine: p?.line ?? null,
    };
    const id = mismatchId(base);
    const note = explained.get(id);
    mismatches.push({
      ...base,
      id,
      explanation: note?.explanation ?? '',
      resolvedBy: note?.resolvedBy ?? '',
      resolvedOn: note?.resolvedOn ?? '',
    });
  };

  for (const g of groups(paper, systemIn)) {
    const date = g.key.slice(0, 10);
    const live = g.system.filter((s) => s.status !== 'voided');
    const voided = g.system.filter((s) => s.status === 'voided');
    const paperRows = [...g.paper].sort((a, b) => (a.arrival ?? -1) - (b.arrival ?? -1));

    // Same child twice on paper with overlapping times: one of the rows is likely a copy error.
    for (let i = 1; i < paperRows.length; i++) {
      const a = paperRows[i - 1]!;
      const b = paperRows[i]!;
      const overlap =
        a.arrival !== null &&
        b.arrival !== null &&
        (a.departure === null || b.arrival < a.departure);
      if (overlap) add('duplicate_paper_row', date, b, null);
    }

    // Pair paper rows with live system visits by nearest arrival inside the pairing window.
    const free = new Set(live);
    const pairs: Array<[PaperVisit, SystemVisit]> = [];
    const unpairedPaper: PaperVisit[] = [];
    for (const p of paperRows) {
      let best: SystemVisit | null = null;
      let bestDiff = Infinity;
      for (const s of free) {
        const diff = p.arrival === null || s.arrival === null ? 0 : Math.abs(p.arrival - s.arrival);
        if (diff < bestDiff) {
          best = s;
          bestDiff = diff;
        }
      }
      if (best && bestDiff <= opts.pairingWindowMin) {
        free.delete(best);
        pairs.push([p, best]);
      } else {
        unpairedPaper.push(p);
      }
    }

    for (const p of unpairedPaper) {
      add(voided.length > 0 ? 'voided_in_system' : 'missing_in_system', date, p, voided[0] ?? null);
    }
    for (const s of free) add('missing_on_paper', date, null, s);
    visitsInEither += pairs.length + unpairedPaper.length + free.size;

    let matched = 0;
    for (const [p, s] of pairs) {
      let ok = true;
      if (!opts.presenceOnly) {
        if (p.arrival !== null && s.arrival !== null) {
          const diff = s.arrival - p.arrival;
          if (Math.abs(diff) > opts.toleranceMin) {
            add('arrival_time_differs', date, p, s, diff);
            ok = false;
          }
        }
        if (p.departure !== null && s.departure !== null) {
          const diff = s.departure - p.departure;
          if (Math.abs(diff) > opts.toleranceMin) {
            add('departure_time_differs', date, p, s, diff);
            ok = false;
          }
        } else if (p.departure !== null && s.departure === null) {
          add('departure_missing_in_system', date, p, s);
          ok = false;
        } else if (p.departure === null && s.departure !== null) {
          add('departure_missing_on_paper', date, p, s);
          ok = false;
        }
      }
      if (ok) matched += 1;
    }
    matchedPerDate.set(date, (matchedPerDate.get(date) ?? 0) + matched);
  }

  const days: DaySummary[] = dates.map((date) => {
    const sys = systemIn.filter((s) => s.date === date);
    const mm = mismatches.filter((m) => m.date === date);
    return {
      date,
      paperVisits: paper.filter((p) => p.date === date).length,
      systemVisits: sys.filter((s) => s.status !== 'voided').length,
      voidedSystemVisits: sys.filter((s) => s.status === 'voided').length,
      unresolvedSystemVisits: sys.filter((s) => UNRESOLVED.has(s.status)).length,
      matched: matchedPerDate.get(date) ?? 0,
      mismatches: mm.length,
      unexplained: mm.filter((m) => m.explanation.trim() === '').length,
    };
  });
  const sum = (f: (d: DaySummary) => number) => days.reduce((a, d) => a + f(d), 0);
  const matched = sum((d) => d.matched);
  const counts = new Map<MismatchType, number>();
  for (const m of mismatches) counts.set(m.type, (counts.get(m.type) ?? 0) + 1);
  mismatches.sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      a.type.localeCompare(b.type) ||
      a.studentNumber.localeCompare(b.studentNumber),
  );
  return {
    dates,
    days,
    mismatches,
    totals: {
      paperVisits: sum((d) => d.paperVisits),
      systemVisits: sum((d) => d.systemVisits),
      matched,
      mismatches: mismatches.length,
      unexplained: sum((d) => d.unexplained),
      matchRate: visitsInEither === 0 ? 1 : matched / visitsInEither,
    },
    byType: [...counts.entries()]
      .map(([type, count]) => ({ type, count }))
      .sort((a, b) => b.count - a.count),
  };
}

/** Paper dates outside the system files: reconciled only once their export is supplied. */
export function paperDatesWithoutExport(
  paper: PaperVisit[],
  system: SystemVisit[],
  coveredDates: readonly string[] = [],
): string[] {
  const have = new Set([...system.map((s) => s.date), ...coveredDates]);
  return [...new Set(paper.map((p) => p.date).filter((d) => !have.has(d)))].sort();
}

/**
 * Center code and business date from the app's export file name
 * (`<CENTER>_daily-register_<YYYY-MM-DD>[_provisional].csv`, apps/api reporting/exports.ts).
 * Returns nulls for a renamed file.
 */
export function exportFileInfo(fileName: string): {
  centerCode: string | null;
  date: string | null;
} {
  const m = /^(.+)_daily-register_(\d{4}-\d{2}-\d{2})(?:_provisional)?\.csv$/i.exec(fileName);
  if (!m) return { centerCode: null, date: null };
  try {
    return { centerCode: m[1]!, date: parseDate(m[2]!) };
  } catch {
    return { centerCode: m[1]!, date: null };
  }
}

/** Center codes compared the way the export file name writes them (case-insensitive). */
export function sameCenter(a: string, b: string): boolean {
  const norm = (v: string) =>
    v
      .trim()
      .replace(/[^A-Za-z0-9._-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .toUpperCase();
  return norm(a) === norm(b);
}

/** System visits listed more than once (the same export supplied twice would double-count). */
export function duplicateSystemVisits(system: SystemVisit[]): InputProblem[] {
  const seen = new Map<string, SystemVisit>();
  const problems: InputProblem[] = [];
  for (const s of system) {
    if (!s.sessionId) continue;
    const first = seen.get(s.sessionId);
    if (first) {
      problems.push({
        source: s.file,
        line: s.line,
        message: `visit ${s.sessionId} is also in ${first.file} line ${first.line}; supply each export once`,
      });
    } else {
      seen.set(s.sessionId, s);
    }
  }
  return problems;
}

// ------------------------------------------------------------------------------------------------
// Output

const FORMULA_LEAD = /^[\s 　]*[=+\-@＝＋－＠]|^[\t\r\n]/u;

function csvCell(value: string | number | null): string {
  if (value === null) return '';
  if (typeof value === 'number') return String(value);
  const text = FORMULA_LEAD.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export const MISMATCH_CSV_COLUMNS = [
  'mismatch_id',
  'date',
  'type',
  'student_number',
  'student_name',
  'paper_arrival',
  'paper_departure',
  'system_arrival',
  'system_departure',
  'system_status',
  'difference_min',
  'system_session_id',
  'paper_line',
  'explanation',
  'resolved_by',
  'resolved_on',
] as const;

/** Mismatch list for the pilot log (UTF-8 with BOM so Bangla names open intact in Excel). */
export function mismatchesCsv(mismatches: Mismatch[]): string {
  const lines = [MISMATCH_CSV_COLUMNS.join(',')];
  for (const m of mismatches) {
    lines.push(
      [
        m.id,
        m.date,
        m.type,
        m.studentNumber,
        m.studentName,
        m.paperArrival,
        m.paperDeparture,
        m.systemArrival,
        m.systemDeparture,
        m.systemStatus,
        m.differenceMin,
        m.sessionId,
        m.paperLine,
        m.explanation,
        m.resolvedBy,
        m.resolvedOn,
      ]
        .map(csvCell)
        .join(','),
    );
  }
  return `﻿${lines.join('\r\n')}\r\n`;
}

/** Explanations filled in on an earlier mismatch list, keyed by mismatch_id. */
export function readExplanations(
  text: string,
): Map<string, { explanation: string; resolvedBy: string; resolvedOn: string }> {
  const rows = parseCsv(text);
  const header = (rows[0] ?? []).map((h) => h.trim());
  const col = (n: string) => header.indexOf(n);
  const out = new Map<string, { explanation: string; resolvedBy: string; resolvedOn: string }>();
  for (const r of rows.slice(1)) {
    const id = (r[col('mismatch_id')] ?? '').trim();
    const explanation = unneutralise((r[col('explanation')] ?? '').trim());
    if (!id || !explanation) continue;
    out.set(id, {
      explanation,
      resolvedBy: unneutralise((r[col('resolved_by')] ?? '').trim()),
      resolvedOn: (r[col('resolved_on')] ?? '').trim(),
    });
  }
  return out;
}

export function summaryMarkdown(
  r: ReconcileResult,
  ctx: {
    paperFile: string;
    systemFiles: string[];
    options: ReconcileOptions;
    problems: InputProblem[];
    missingExports: string[];
    generatedAt: string;
  },
): string {
  const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
  const range = r.dates.length ? `${r.dates[0]} to ${r.dates[r.dates.length - 1]}` : '(no dates)';
  const verdict =
    ctx.problems.length > 0
      ? 'INPUT PROBLEMS - fix the files and run again'
      : r.totals.unexplained === 0
        ? 'Zero unexplained mismatches'
        : `${r.totals.unexplained} unexplained mismatch(es)`;
  return `# Pilot reconciliation: paper register vs system (${range})

Generated ${ctx.generatedAt} by \`node tools/pilot/src/cli.ts\` (TEST-015, OPS-028, TC-PIL-001).
Contains student names: store and share only as BKL's pilot data rules allow (DOC-026, DOC-017).

**Result: ${verdict}.** Match rate ${pct(r.totals.matchRate)} (${r.totals.matched} visits agree;
${r.totals.mismatches} mismatches). Pilot target: zero unexplained mismatches (DOC-026 §9).

| Setting | Value |
|---|---|
| Paper register | \`${ctx.paperFile}\` |
| System exports | ${ctx.systemFiles.map((f) => `\`${f}\``).join(', ')} |
| Time tolerance | ${ctx.options.toleranceMin} min (provisional, OQ-044) |
| Pairing window | ${ctx.options.pairingWindowMin} min |
| Presence only (times not compared) | ${ctx.options.presenceOnly ? 'yes' : 'no'} |

## Per day

| Date | Paper visits | System visits | Voided | Open / incomplete | Agree | Mismatches | Unexplained |
|---|---|---|---|---|---|---|---|
${r.days
  .map(
    (d) =>
      `| ${d.date} | ${d.paperVisits} | ${d.systemVisits} | ${d.voidedSystemVisits} | ${d.unresolvedSystemVisits} | ${d.matched} | ${d.mismatches} | ${d.unexplained} |`,
  )
  .join('\n')}

## Mismatches by type

| Type | Meaning | Count |
|---|---|---|
${r.byType.length ? r.byType.map((t) => `| \`${t.type}\` | ${MISMATCH_LABEL[t.type]} | ${t.count} |`).join('\n') : '| - | - | 0 |'}

## What to do with each mismatch

1. Open the mismatch list (CSV) next to the paper register.
2. Find the cause: missed scan, sibling's worksheet, scanner down (paper fallback), late sync,
   copying error on paper, child left without scanning out.
3. If the system is wrong, correct it in the app with the matching reason (UAT-02, UAT-03) - never
   edit the export. If the paper is wrong, note it on the paper copy.
4. Write the cause in \`explanation\`, your name in \`resolved_by\` and the date in \`resolved_on\`,
   then run the tool again with \`--explained <that file>\` until no mismatch is unexplained.

## Input problems

${ctx.problems.length ? ctx.problems.map((p) => `- ${p.source} line ${p.line}: ${p.message}`).join('\n') : '- none'}

Paper dates without a system export (not reconciled in this run): ${ctx.missingExports.length ? ctx.missingExports.join(', ') : 'none'}
`;
}
