import { createHash } from 'node:crypto';
import {
  MONTHLY_SUMMARY_SCHEMA_VERSION,
  type AttendanceSummaryItem,
  type AttendanceSummaryResponse,
  type AttendanceSummaryRevision,
} from '@bkl/contracts';
import { monthlySummary, type SummarySession } from '@bkl/domain';
import type { AuditEntry } from '../../core/audit/writer.ts';
import { writeAudit } from '../../core/audit/writer.ts';
import type { Tx } from '../../core/db/tx.ts';
import { enqueueJob } from '../../core/jobs/queue.ts';
import { badRequest, notFound } from '../../core/errors/problem.ts';
import { page } from '../../core/http/pagination.ts';
import type { SettingsService } from '../../core/settings/service.ts';
import { localMonth } from '../../core/time/index.ts';
import { SESSION_COLUMNS, toSnapshot, type SessionRow } from '../attendance/repo.ts';
import { centerInfo, isUnresolvedRow, textCursor } from './common.ts';

/**
 * Monthly Student Summary (WP-C14; FR-088, FR-115, API-019, DATA-024, BR-ATT-036, BR-ATT-012).
 *
 * Per student and center month: attended days (BR-ATT-036; whether an Incomplete visit counts is the
 * global setting `summary_incomplete_counts_as_attended`, OQ-020), visits, total time of Closed
 * sessions (raw seconds summed then rounded down once, domain summary.ts) and unresolved visits.
 *
 * Figures are stored as numbered revisions (monthly_summary_run + monthly_summary). A revision is
 * written only when the figures differ from the previous one; readers and the sweep job detect late
 * changes through a cheap fingerprint of the month's sessions (count, sum of row versions, merged
 * records), so a late correction always yields a higher revision (DATA-024).
 *
 * The month is 'provisional' while unresolved visits remain or the month has not ended yet; otherwise
 * 'final' (FR-088, DOC-019 §9). Provisional export file names carry 'provisional'. The period lock
 * (BR-ATT-027) is reported separately as `period_state`.
 */

export const MONTHLY_SUMMARY_JOB = 'reporting.monthly_summary';
export type SummaryTrigger = 'schedule' | 'read' | 'manual' | 'export';

export function monthBounds(month: string): { first: string; last: string } {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { first: `${month}-01`, last: `${month}-${String(last).padStart(2, '0')}` };
}

interface RunRow {
  run_id: string;
  center_id: string;
  month: string;
  revision: number;
  generated_at: Date;
  source_fingerprint: string;
  content_sha256: Buffer;
  count_incomplete_as_attended: boolean;
  students: number;
  sessions: number;
  total_seconds: string | number;
  unresolved: number;
}

const RUN_COLUMNS = `run_id, center_id, month, revision, generated_at, source_fingerprint, content_sha256,
  count_incomplete_as_attended, students, sessions, total_seconds, unresolved`;

async function latestRun(tx: Tx, centerId: string, month: string): Promise<RunRow | null> {
  const { rows } = await tx.query<RunRow>(
    `SELECT ${RUN_COLUMNS} FROM monthly_summary_run WHERE center_id = $1 AND month = $2
      ORDER BY revision DESC LIMIT 1`,
    [centerId, month],
  );
  return rows[0] ?? null;
}

/** Fingerprint of the month's session data: any insert, update or merge changes it. */
export async function sourceFingerprint(tx: Tx, centerId: string, month: string): Promise<string> {
  const { first, last } = monthBounds(month);
  // `sv` follows the surviving record of merged students, so a later merge of the survivor itself
  // (A -> B, then B -> C, where B has no visit this month) still changes the fingerprint.
  const { rows } = await tx.query<{ n: number; v: string; m: number; sv: string; mx: Date | null }>(
    `SELECT count(*)::int AS n, coalesce(sum(s.version), 0)::text AS v,
            count(*) FILTER (WHERE st.merged_into IS NOT NULL)::int AS m,
            coalesce(sum(hashtext(bkl_student_survivor(s.student_id)::text))
                       FILTER (WHERE st.merged_into IS NOT NULL), 0)::text AS sv,
            max(s.updated_at) AS mx
       FROM attendance_session s JOIN student st ON st.student_id = s.student_id
      WHERE s.center_id = $1 AND s.business_date BETWEEN $2::date AND $3::date`,
    [centerId, first, last],
  );
  const r = rows[0]!;
  return `${r.n}:${r.v}:${r.m}:${r.sv}:${r.mx ? r.mx.getTime() : 0}`;
}

interface ComputedItem {
  studentId: string;
  attendedDays: number;
  sessions: number;
  totalSeconds: number;
  totalMinutes: number;
  unresolved: number;
  excludedFromTotals: number;
  provisional: boolean;
}

/** Compute the month's figures per (merge-resolved) student with the domain rules. */
export async function computeMonth(
  tx: Tx,
  centerId: string,
  month: string,
  countIncompleteAsAttended: boolean,
): Promise<ComputedItem[]> {
  const { first, last } = monthBounds(month);
  const { rows } = await tx.query<SessionRow & { subject_id: string }>(
    `SELECT ${SESSION_COLUMNS},
            CASE WHEN st.merged_into IS NULL THEN s.student_id ELSE bkl_student_survivor(s.student_id) END AS subject_id
       FROM attendance_session s JOIN student st ON st.student_id = s.student_id
      WHERE s.center_id = $1 AND s.business_date BETWEEN $2::date AND $3::date`,
    [centerId, first, last],
  );
  const bySubject = new Map<string, Array<SessionRow & { subject_id: string }>>();
  for (const r of rows) {
    const list = bySubject.get(r.subject_id) ?? [];
    list.push(r);
    bySubject.set(r.subject_id, list);
  }
  const items: ComputedItem[] = [];
  for (const [studentId, list] of bySubject) {
    if (!list.some((r) => r.state !== 'voided')) continue;
    const snapshots: SummarySession[] = list.map((r) => toSnapshot(r));
    const m = monthlySummary(snapshots, month, { countIncompleteAsAttended });
    const unresolved = list.filter(isUnresolvedRow).length;
    items.push({
      studentId,
      attendedDays: m.attendedDays,
      sessions: m.sessions,
      totalSeconds: m.totalSeconds,
      totalMinutes: m.totalMinutes,
      unresolved,
      excludedFromTotals: m.excludedFromTotals,
      provisional: unresolved > 0,
    });
  }
  items.sort((a, b) => (a.studentId < b.studentId ? -1 : a.studentId > b.studentId ? 1 : 0));
  return items;
}

function contentHash(items: readonly ComputedItem[], countIncomplete: boolean): Buffer {
  const canonical = JSON.stringify({
    schema: MONTHLY_SUMMARY_SCHEMA_VERSION,
    count_incomplete: countIncomplete,
    items: items.map((i) => [
      i.studentId,
      i.attendedDays,
      i.sessions,
      i.totalSeconds,
      i.unresolved,
      i.excludedFromTotals,
    ]),
  });
  return createHash('sha256').update(canonical, 'utf8').digest();
}

export interface RegenerateOptions {
  trigger: SummaryTrigger;
  actor: Pick<AuditEntry, 'actorType' | 'actorId' | 'ipOrDevice' | 'requestId'>;
  /** Re-compute even when the fingerprint says nothing changed (manual regeneration). */
  force?: boolean;
}

export interface RegenerateResult {
  run: RunRow;
  changed: boolean;
}

/**
 * Bring the stored summary of a center month up to date. Serialised per center month with a
 * transaction-scoped advisory lock, so concurrent readers / jobs never write the same revision twice.
 */
export async function ensureCurrent(
  tx: Tx,
  settings: SettingsService,
  centerId: string,
  month: string,
  opts: RegenerateOptions,
): Promise<RegenerateResult> {
  await tx.query(
    `SELECT pg_advisory_xact_lock(hashtext('bkl.monthly_summary:' || $1 || ':' || $2))`,
    [centerId, month],
  );
  const countIncomplete = (await settings.resolve(tx, centerId)).values
    .summary_incomplete_counts_as_attended;
  const fingerprint = await sourceFingerprint(tx, centerId, month);
  const latest = await latestRun(tx, centerId, month);
  const { rows: check } = await tx.query<{ fingerprint: string }>(
    `SELECT fingerprint FROM monthly_summary_check WHERE center_id = $1 AND month = $2`,
    [centerId, month],
  );
  if (
    latest &&
    !opts.force &&
    latest.count_incomplete_as_attended === countIncomplete &&
    (latest.source_fingerprint === fingerprint || check[0]?.fingerprint === fingerprint)
  ) {
    return { run: latest, changed: false };
  }
  const items = await computeMonth(tx, centerId, month, countIncomplete);
  const hash = contentHash(items, countIncomplete);
  await tx.query(
    `INSERT INTO monthly_summary_check (center_id, month, fingerprint, checked_at)
     VALUES ($1, $2, $3, now())
     ON CONFLICT (center_id, month) DO UPDATE SET fingerprint = EXCLUDED.fingerprint, checked_at = now()`,
    [centerId, month, fingerprint],
  );
  if (latest && latest.content_sha256.equals(hash)) return { run: latest, changed: false };

  const revision = (latest?.revision ?? 0) + 1;
  const totalSeconds = items.reduce((a, i) => a + i.totalSeconds, 0);
  const { rows } = await tx.query<RunRow>(
    `INSERT INTO monthly_summary_run (center_id, month, revision, source_fingerprint, content_sha256,
                                      count_incomplete_as_attended, students, sessions, total_seconds,
                                      unresolved, trigger, triggered_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
     RETURNING ${RUN_COLUMNS}`,
    [
      centerId,
      month,
      revision,
      fingerprint,
      hash,
      countIncomplete,
      items.length,
      items.reduce((a, i) => a + i.sessions, 0),
      totalSeconds,
      items.reduce((a, i) => a + i.unresolved, 0),
      opts.trigger,
      opts.actor.actorType === 'user' ? opts.actor.actorId : null,
    ],
  );
  const run = rows[0]!;
  if (items.length > 0) {
    await tx.query(
      `INSERT INTO monthly_summary (center_id, student_id, month, attended_days, sessions, total_minutes,
                                    unresolved, revision, generated_at, schema_version, run_id,
                                    total_seconds, excluded_from_totals, provisional)
       SELECT $1, x.student_id, $2, x.attended_days, x.sessions, x.total_minutes, x.unresolved, $3, $4,
              $5, $6, x.total_seconds, x.excluded, x.provisional
         FROM unnest($7::uuid[], $8::int[], $9::int[], $10::int[], $11::int[], $12::bigint[], $13::int[],
                     $14::boolean[])
           AS x (student_id, attended_days, sessions, total_minutes, unresolved, total_seconds, excluded,
                 provisional)`,
      [
        centerId,
        month,
        revision,
        run.generated_at,
        MONTHLY_SUMMARY_SCHEMA_VERSION,
        run.run_id,
        items.map((i) => i.studentId),
        items.map((i) => i.attendedDays),
        items.map((i) => i.sessions),
        items.map((i) => i.totalMinutes),
        items.map((i) => i.unresolved),
        items.map((i) => i.totalSeconds),
        items.map((i) => i.excludedFromTotals),
        items.map((i) => i.provisional),
      ],
    );
  }
  await writeAudit(tx, {
    ...opts.actor,
    action: 'monthly_summary.generated',
    objectType: 'monthly_summary',
    objectId: run.run_id,
    objectRef: `${month} r${revision}`,
    centerId,
    before: latest ? { revision: latest.revision } : null,
    after: {
      month,
      revision,
      trigger: opts.trigger,
      students: run.students,
      sessions: run.sessions,
      unresolved: run.unresolved,
      count_incomplete_as_attended: countIncomplete,
    },
  });
  return { run, changed: true };
}

async function periodState(tx: Tx, centerId: string, month: string): Promise<'open' | 'locked'> {
  const { rows } = await tx.query<{ state: 'open' | 'locked' }>(
    `SELECT state FROM reporting_period WHERE center_id = $1 AND month = $2`,
    [centerId, month],
  );
  return rows[0]?.state ?? 'open';
}

interface SummaryRow {
  student_id: string;
  display_name: string;
  student_number: string | null;
  attended_days: number;
  sessions: number;
  total_minutes: number;
  total_seconds: string | number;
  unresolved: number;
  provisional: boolean;
}

function toItem(r: SummaryRow): AttendanceSummaryItem {
  return {
    student_id: r.student_id,
    display_name: r.display_name,
    student_number: r.student_number,
    attended_days: r.attended_days,
    sessions: r.sessions,
    total_minutes: r.total_minutes,
    total_seconds: Number(r.total_seconds),
    unresolved: r.unresolved,
    provisional: r.provisional,
  };
}

/**
 * Header (revision, status, totals) of a stored run. FR-088 / DOC-019 §9: a month is 'Provisional'
 * while unresolved visits remain; a month that has not ended yet at the center is provisional too
 * (visits are still being recorded). The period lock is reported separately (`period_state`).
 */
async function header(
  tx: Tx,
  run: RunRow,
  latestRevision: number,
  timeZone: string,
  now: Date,
): Promise<Omit<AttendanceSummaryResponse, 'items' | 'next_cursor' | 'program_id'>> {
  const period = await periodState(tx, run.center_id, run.month);
  const final = run.unresolved === 0 && run.month < localMonth(now, timeZone);
  return {
    schema_version: MONTHLY_SUMMARY_SCHEMA_VERSION,
    center_id: run.center_id,
    month: run.month,
    revision: run.revision,
    generated_at: run.generated_at.toISOString(),
    latest_revision: latestRevision,
    status: final ? 'final' : 'provisional',
    provisional: !final,
    period_state: period,
    count_incomplete_as_attended: run.count_incomplete_as_attended,
    totals: {
      students: run.students,
      sessions: run.sessions,
      total_minutes: Math.floor(Number(run.total_seconds) / 60),
      unresolved: run.unresolved,
    },
  };
}

export interface SummaryReadOptions {
  revision?: number | undefined;
  /** DOC-019 §12: only students enrolled in this program at the center during the month. */
  programId?: string | undefined;
  limit: number | null;
  cursor?: string | undefined;
  trigger: SummaryTrigger;
  actor: RegenerateOptions['actor'];
}

/**
 * GET /attendance-summaries: the current revision (regenerated first when the records changed) or a
 * requested older revision; items in name order (keyset on display name, student id).
 */
export async function readSummary(
  tx: Tx,
  settings: SettingsService,
  centerId: string,
  month: string,
  opts: SummaryReadOptions,
  now: Date = new Date(),
): Promise<AttendanceSummaryResponse> {
  const center = await centerInfo(tx, centerId);
  // A month that has not started has no records; refusing it also keeps reads from writing empty
  // revisions for arbitrary future months.
  assertNotFuture(month, center.timeZone, now);
  let run: RunRow;
  let latestRevision: number;
  if (opts.revision !== undefined) {
    const { rows } = await tx.query<RunRow>(
      `SELECT ${RUN_COLUMNS} FROM monthly_summary_run WHERE center_id = $1 AND month = $2 AND revision = $3`,
      [centerId, month, opts.revision],
    );
    if (!rows[0]) throw notFound('No such revision of this monthly summary');
    run = rows[0];
    latestRevision = (await latestRun(tx, centerId, month))!.revision;
  } else {
    run = (await ensureCurrent(tx, settings, centerId, month, opts)).run;
    latestRevision = run.revision;
  }
  // DOC-019 §12 program filter ($2-$5): enrolled in the program at the center at any time in the
  // month. With a filter the totals cover the filtered students only.
  const programId = opts.programId ?? null;
  const monthStart = `${month}-01`;
  const program = `($2::uuid IS NULL OR EXISTS (
      SELECT 1 FROM program_enrollment pe
       WHERE pe.student_id = m.student_id AND pe.center_id = $3::uuid AND pe.program_id = $2::uuid
         AND pe.start_date < ($4::date + interval '1 month')::date
         AND (pe.end_date IS NULL OR pe.end_date >= $4::date)))`;
  const params: unknown[] = [run.run_id, programId, centerId, monthStart];
  let after = '';
  const cursor = textCursor(opts.cursor);
  if (cursor) {
    params.push(String(cursor.k), cursor.id);
    after = `AND (st.display_name, m.student_id) > ($5, $6::uuid)`;
  }
  let limitSql = '';
  if (opts.limit !== null) {
    params.push(opts.limit + 1);
    limitSql = `LIMIT $${params.length}`;
  }
  const { rows } = await tx.query<SummaryRow>(
    `SELECT m.student_id, st.display_name, st.student_number, m.attended_days, m.sessions, m.total_minutes,
            m.total_seconds, m.unresolved, m.provisional
       FROM monthly_summary m JOIN student st ON st.student_id = m.student_id
      WHERE m.run_id = $1 AND ${program} ${after}
      ORDER BY st.display_name, m.student_id ${limitSql}`,
    params,
  );
  const head = await header(tx, run, latestRevision, center.timeZone, now);
  if (programId !== null) {
    const { rows: t } = await tx.query<{
      students: number;
      sessions: number;
      total_seconds: string;
      unresolved: number;
    }>(
      `SELECT count(*)::int AS students, coalesce(sum(m.sessions), 0)::int AS sessions,
              coalesce(sum(m.total_seconds), 0)::bigint AS total_seconds,
              coalesce(sum(m.unresolved), 0)::int AS unresolved
         FROM monthly_summary m WHERE m.run_id = $1 AND ${program}`,
      params.slice(0, 4),
    );
    const totals = t[0]!;
    head.totals = {
      students: totals.students,
      sessions: totals.sessions,
      // Raw seconds summed, then rounded down once (BR-ATT-012).
      total_minutes: Math.floor(Number(totals.total_seconds) / 60),
      unresolved: totals.unresolved,
    };
  }
  const p =
    opts.limit === null
      ? { items: rows, next_cursor: null }
      : page(rows, opts.limit, (r) => ({ k: r.display_name, id: r.student_id }));
  return {
    ...head,
    program_id: programId,
    items: p.items.map(toItem),
    next_cursor: p.next_cursor,
  };
}

/** POST /attendance-summaries/regeneration. */
export async function regenerate(
  tx: Tx,
  settings: SettingsService,
  centerId: string,
  month: string,
  actor: RegenerateOptions['actor'],
  now: Date = new Date(),
): Promise<AttendanceSummaryRevision> {
  const center = await centerInfo(tx, centerId);
  assertNotFuture(month, center.timeZone, now);
  const r = await ensureCurrent(tx, settings, centerId, month, {
    trigger: 'manual',
    actor,
    force: true,
  });
  return {
    schema_version: MONTHLY_SUMMARY_SCHEMA_VERSION,
    center_id: centerId,
    month,
    revision: r.run.revision,
    generated_at: r.run.generated_at.toISOString(),
    changed: r.changed,
    students: r.run.students,
    unresolved: r.run.unresolved,
  };
}

/** A month that has not started yet at the center has no records to summarise (400). */
export function assertNotFuture(month: string, timeZone: string, now: Date = new Date()): void {
  if (month > localMonth(now, timeZone)) {
    throw badRequest('The month has not started yet', [
      { path: 'month', message: 'month is in the future' },
    ]);
  }
}

/** Enqueue a regeneration of one center month (other modules may call this after late changes). */
export async function enqueueMonthlySummary(
  tx: Tx,
  centerId: string,
  month: string,
): Promise<number | null> {
  return enqueueJob(tx, {
    name: MONTHLY_SUMMARY_JOB,
    centerId,
    payload: { center_id: centerId, month },
  });
}
