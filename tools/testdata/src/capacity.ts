import { Db } from '../../../apps/api/src/core/db/pool.ts';
import {
  scopeFor,
  SYSTEM_SCOPE,
  withTransaction,
  type Tx,
} from '../../../apps/api/src/core/db/tx.ts';
import {
  LATENCY_SQL,
  ONLINE_SCAN_FILTER,
  STATION_OFFSET_JOIN,
} from '../../../apps/api/src/modules/ops/latency.ts';
import { summarise, type LatencySummary } from './api-load.ts';
import { assertSafeTarget } from './safety.ts';

/**
 * WP-E1 capacity review evidence (NFR-005, NFR-008, NFR-066, DATA-011): runs the API's hot queries
 * against a generated data set as the application role (`bkl_app`, RLS on, one center in scope, as a
 * station or center user would), with EXPLAIN (ANALYZE, BUFFERS) for the plan and repeated execution
 * for p50/p95 timings, plus table/index sizes for the growth projection.
 *
 * The SQL below mirrors the statements in apps/api/src/modules/attendance (ingestion.ts, repo.ts,
 * sessions.ts, day-close.ts, reconciliation.ts) and students/service.ts; when those change, update
 * the copy here and re-run (docs/qa/db-capacity-review.md §Re-running).
 */

export interface HotQuery {
  id: string;
  title: string;
  requirement: string;
  /** Target for p95 in ms (provisional NFR thresholds, DOC-039 §4). */
  targetP95Ms: number;
  sql: string;
  params: (s: Sample) => unknown[];
  /** Needs a writable transaction (SELECT … FOR UPDATE). */
  locking?: boolean;
  /** Runs across all centers (ops/metrics paths use the system scope), not in one center's scope. */
  allCenters?: boolean;
}

export interface Sample {
  centerId: string;
  deviceId: string;
  studentId: string;
  valueHash: Buffer;
  busiestDate: string;
  dayStart: Date;
  dayEnd: Date;
  monthStart: string;
  monthEnd: string;
  yearAgo: string;
  today: string;
  nameTerm: string;
}

const SESSION_COLUMNS = `s.session_id, s.student_id, s.center_id, s.business_date, s.arrival_event_id,
  s.departure_event_id, s.arrival_time, s.departure_time, s.state, s.flags, s.duration_seconds, s.gaps,
  s.last_reentry_at, s.departure_unknown, s.state_before_void, s.enrollment_ids, s.version, s.created_at,
  s.updated_at`;
const VIEW_SELECT = `SELECT ${SESSION_COLUMNS}, st.display_name, st.short_display_name,
         ae.source AS arrival_source, de.source AS departure_source
    FROM attendance_session s
    JOIN student st ON st.student_id = s.student_id
    JOIN attendance_event ae ON ae.attendance_event_id = s.arrival_event_id
    LEFT JOIN attendance_event de ON de.attendance_event_id = s.departure_event_id`;

export const HOT_QUERIES: readonly HotQuery[] = [
  {
    id: 'Q01',
    title: 'Scan: credential lookup by value hash (bkl_scan_credential_facts body)',
    requirement: 'NFR-005, NFR-004',
    targetP95Ms: 50,
    sql: `SELECT c.credential_id, c.status,
         (SELECT ca.student_id FROM credential_assignment ca
           WHERE ca.credential_id = c.credential_id
           ORDER BY (ca.valid_from <= now() AND (ca.valid_to IS NULL OR ca.valid_to > now())) DESC,
                    ca.valid_from DESC LIMIT 1)
    FROM scan_credential c WHERE c.value_hash = $1`,
    params: (s) => [s.valueHash],
  },
  {
    id: 'Q02',
    title: 'Scan: student facts (bkl_scan_student_facts body)',
    requirement: 'NFR-005, NFR-004',
    targetP95Ms: 50,
    sql: `SELECT s.status,
         EXISTS (SELECT 1 FROM student_center_assignment a
                  WHERE a.student_id = s.student_id AND a.center_id = $2
                    AND a.valid_from <= $3 AND (a.valid_to IS NULL OR a.valid_to > $3)),
         coalesce((SELECT array_agg(e.enrollment_id ORDER BY e.enrollment_id)
                     FROM program_enrollment e
                    WHERE e.student_id = s.student_id AND e.center_id = $2
                      AND e.start_date <= $3 AND (e.end_date IS NULL OR e.end_date >= $3)
                      AND (e.status = 'active' OR e.end_date IS NOT NULL)), '{}'::uuid[]),
         s.consent_reference IS NOT NULL
    FROM student s WHERE s.student_id = $1`,
    params: (s) => [s.studentId, s.centerId, s.today],
  },
  {
    id: 'Q03',
    title: 'Scan: lock the Open session of the student (ingestion lockedSessions)',
    requirement: 'NFR-004, DATA-011',
    targetP95Ms: 50,
    locking: true,
    sql: `SELECT ${SESSION_COLUMNS} FROM attendance_session s
      WHERE s.student_id = $1 AND s.center_id = $2 AND (s.state = 'open')
      ORDER BY s.arrival_time DESC LIMIT 1 FOR UPDATE`,
    params: (s) => [s.studentId, s.centerId],
  },
  {
    id: 'Q04',
    title: 'Scan: lock the last Closed session of the student (P2 checked-out-today)',
    requirement: 'NFR-004',
    targetP95Ms: 50,
    locking: true,
    sql: `SELECT ${SESSION_COLUMNS} FROM attendance_session s
      WHERE s.student_id = $1 AND s.center_id = $2 AND (s.state = 'closed')
      ORDER BY s.departure_time DESC, s.session_id DESC LIMIT 1 FOR UPDATE`,
    params: (s) => [s.studentId, s.centerId],
  },
  {
    id: 'Q05',
    title: "Scan: today's visit count of the student",
    requirement: 'NFR-004',
    targetP95Ms: 50,
    sql: `SELECT count(*)::int AS n FROM attendance_session
            WHERE student_id = $1 AND center_id = $2 AND business_date = $3 AND state <> 'voided'`,
    params: (s) => [s.studentId, s.centerId, s.busiestDate],
  },
  {
    id: 'Q06',
    title: 'Scan: later scan exists (out-of-order detection, BR-ATT-032)',
    requirement: 'NFR-004',
    targetP95Ms: 50,
    sql: `SELECT 1 FROM raw_scan_event
      WHERE student_id = $1 AND center_id = $2 AND occurred_at > $3 AND occurred_at < $4
        AND outcome IN ('arrival', 'departure', 'ignored_repeat', 'checked_out_today')
      LIMIT 1`,
    params: (s) => [s.studentId, s.centerId, s.dayStart, s.dayEnd],
  },
  {
    id: 'Q07',
    title: 'Present list (Open sessions of today, arrival order)',
    requirement: 'NFR-003, FR-037',
    targetP95Ms: 200,
    sql: `${VIEW_SELECT}
      WHERE s.center_id = $1 AND s.state = 'open' AND s.business_date = $2
      ORDER BY s.arrival_time, s.session_id`,
    params: (s) => [s.centerId, s.today],
  },
  {
    id: 'Q08',
    title: 'Sessions of a center on its busiest day (first page of 51)',
    requirement: 'NFR-003, FR-018',
    targetP95Ms: 200,
    sql: `${VIEW_SELECT} WHERE s.center_id = $1 AND s.business_date = $2
      ORDER BY s.arrival_time, s.session_id LIMIT 51`,
    params: (s) => [s.centerId, s.busiestDate],
  },
  {
    id: 'Q09',
    title: 'Raw scan log of a center for one day (first page of 51)',
    requirement: 'NFR-003, FR-013',
    targetP95Ms: 200,
    sql: `SELECT r.scan_id, r.device_id, r.occurred_at, r.received_at, r.sequence, r.outcome, r.reason,
            r.value_masked, r.student_id, st.short_display_name, r.offline, r.provisional_outcome, r.flags,
            (SELECT x.new_outcome FROM scan_reinterpretation x WHERE x.scan_id = r.scan_id
              ORDER BY x.created_at DESC, x.reinterpretation_id DESC LIMIT 1) AS reinterpreted_as
       FROM raw_scan_event r LEFT JOIN student st ON st.student_id = r.student_id
      WHERE r.center_id = $1 AND r.occurred_at >= $2 AND r.occurred_at < $3
      ORDER BY r.occurred_at, r.scan_id LIMIT 51`,
    params: (s) => [s.centerId, s.dayStart, s.dayEnd],
  },
  {
    id: 'Q10',
    title: 'Unresolved visits queue (needs review, oldest first)',
    requirement: 'NFR-003, FR-056',
    targetP95Ms: 200,
    sql: `${VIEW_SELECT}
      WHERE s.center_id = $1 AND s.state <> 'voided' AND 'needs_review' = ANY (s.flags)
      ORDER BY s.arrival_time, s.session_id LIMIT 51`,
    params: (s) => [s.centerId],
  },
  {
    id: 'Q11',
    title: 'Student history: 12 months of sessions of one student',
    requirement: 'NFR-008, TC-STF-004',
    targetP95Ms: 2000,
    sql: `${VIEW_SELECT}
      WHERE s.student_id = $1 AND s.center_id = $2 AND s.business_date >= $3 AND s.business_date <= $4
      ORDER BY s.arrival_time, s.session_id`,
    params: (s) => [s.studentId, s.centerId, s.yearAgo, s.today],
  },
  {
    id: 'Q12',
    title: 'Monthly attendance of one center (report input, all sessions of a month)',
    requirement: 'NFR-009',
    targetP95Ms: 10000,
    sql: `SELECT s.student_id, count(*) FILTER (WHERE s.state <> 'voided') AS visits,
            sum(s.duration_seconds) FILTER (WHERE s.state = 'closed') AS seconds,
            count(*) FILTER (WHERE s.state = 'incomplete') AS incomplete
       FROM attendance_session s
      WHERE s.center_id = $1 AND s.business_date >= $2 AND s.business_date <= $3
      GROUP BY s.student_id`,
    params: (s) => [s.centerId, s.monthStart, s.monthEnd],
  },
  {
    id: 'Q13',
    title: 'Student search by name fragment in one center (register search)',
    requirement: 'NFR-005, TC-STF-003, UX-013',
    targetP95Ms: 1000,
    sql: `SELECT s.student_id, s.display_name, s.display_name_alt, s.short_display_name, s.student_number,
         s.status, ha.center_id AS home_center_id
    FROM student s
    LEFT JOIN LATERAL (
      SELECT a.center_id, a.valid_from FROM student_center_assignment a
       WHERE a.student_id = s.student_id AND a.valid_to IS NULL
       ORDER BY a.valid_from DESC LIMIT 1
    ) ha ON true
   WHERE EXISTS (SELECT 1 FROM student_center_assignment a
                  WHERE a.student_id = s.student_id AND a.center_id = ANY($1::uuid[]) AND a.valid_to IS NULL)
     AND s.status <> 'merged'
     AND (s.display_name ILIKE $2 OR s.display_name_alt ILIKE $2 OR s.short_display_name ILIKE $2
          OR s.student_number = $3)
   ORDER BY s.display_name, s.student_id LIMIT 51`,
    params: (s) => [[s.centerId], `%${s.nameTerm}%`, s.nameTerm],
  },
  {
    id: 'Q14',
    title: 'Day close sweep: Open sessions of a center',
    requirement: 'FR-054, NFR-066',
    targetP95Ms: 200,
    sql: `SELECT session_id, student_id FROM attendance_session
            WHERE center_id = $1 AND state = 'open' ORDER BY arrival_time, session_id`,
    params: (s) => [s.centerId],
  },
  {
    id: 'Q15',
    title: 'Daily station reconciliation: scans of one device and day (OPS-021)',
    requirement: 'OPS-021, NFR-029',
    targetP95Ms: 1000,
    sql: `SELECT device_id, count(*)::int, min(sequence), max(sequence), count(*) FILTER (WHERE offline)
       FROM raw_scan_event
      WHERE center_id = $1 AND occurred_at >= $2 AND occurred_at < $3
      GROUP BY device_id`,
    params: (s) => [s.centerId, s.dayStart, s.dayEnd],
  },
  {
    id: 'Q16',
    title: 'Audit viewer: latest audit entries of a center',
    requirement: 'FR-102, NFR-003',
    targetP95Ms: 200,
    sql: `SELECT audit_id, seq, actor_type, action, object_type, object_id, occurred_at
       FROM audit_event WHERE center_id = $1 AND occurred_at >= $2
      ORDER BY occurred_at DESC LIMIT 51`,
    params: (s) => [s.centerId, s.dayStart],
  },
  {
    id: 'Q17',
    title: 'Raw scans of one student over 12 months (evidence beside corrections)',
    requirement: 'NFR-008, TC-STF-004',
    targetP95Ms: 2000,
    sql: `SELECT scan_id, occurred_at, outcome, reason, value_masked FROM raw_scan_event
      WHERE student_id = $1 AND center_id = $2 AND occurred_at >= $3::date::timestamptz
      ORDER BY occurred_at`,
    params: (s) => [s.studentId, s.centerId, s.yearAgo],
  },
  {
    id: 'Q18',
    title: 'Ops metrics: capture-to-record latency of the last 24 hours (every scrape)',
    requirement: 'NFR-066, NFR-003',
    targetP95Ms: 200,
    allCenters: true,
    sql: `WITH l AS (
         SELECT r.center_id, ${LATENCY_SQL} AS lat_ms
           FROM raw_scan_event r ${STATION_OFFSET_JOIN}
          WHERE r.recorded_at > now() - interval '24 hours' AND ${ONLINE_SCAN_FILTER}
       )
       SELECT c.center_code, count(*)::int AS n,
              percentile_cont(0.95) WITHIN GROUP (ORDER BY lat_ms) AS p95
         FROM l JOIN center c ON c.center_id = l.center_id
        GROUP BY c.center_code ORDER BY c.center_code`,
    params: () => [],
  },
  {
    id: 'Q19',
    title: 'Ops status/metrics: undelivered outbox count (no consumer yet, API-016)',
    requirement: 'NFR-066',
    targetP95Ms: 200,
    allCenters: true,
    sql: `SELECT count(*)::int AS undelivered, min(created_at) AS oldest FROM outbox WHERE delivered_at IS NULL`,
    params: () => [],
  },
  {
    // reporting/history.ts listHistory without a student filter (WP-G3 follow-up, migration 0180).
    id: 'Q20',
    title: 'History: newest page of one center over 12 months (key-first top-N)',
    requirement: 'NFR-003, NFR-008, TC-PERF-005',
    targetP95Ms: 200,
    sql: `SELECT h.* FROM (SELECT unnest($1::uuid[]) AS center_id) sc
      CROSS JOIN LATERAL (
        SELECT s.session_id FROM attendance_session s
         WHERE s.business_date BETWEEN $2::date AND $3::date AND s.center_id = sc.center_id
         ORDER BY s.arrival_time DESC, s.session_id DESC LIMIT 51) k
      CROSS JOIN LATERAL (${VIEW_SELECT} WHERE s.session_id = k.session_id) h
      ORDER BY h.arrival_time DESC, h.session_id DESC LIMIT 51`,
    params: (s) => [[s.centerId], s.yearAgo, s.today],
  },
  {
    // reporting/history.ts listHistory with q = a worksheet code (students resolved first).
    id: 'Q21',
    title: 'History: search by worksheet code over 12 months of one center',
    requirement: 'NFR-003, NFR-008, TC-PERF-005, TC-STF-003',
    targetP95Ms: 200,
    sql: `SELECT * FROM (${VIEW_SELECT}
       WHERE s.business_date BETWEEN $1::date AND $2::date
         AND s.student_id IN (
           SELECT m.student_id FROM student m WHERE m.display_name ILIKE $3
           UNION SELECT m.student_id FROM student m WHERE m.display_name_alt ILIKE $3
           UNION SELECT m.student_id FROM student m WHERE m.short_display_name ILIKE $3
           UNION SELECT m.student_id FROM student m WHERE m.student_number = $4
           UNION SELECT ca.student_id FROM scan_credential c
                   JOIN credential_assignment ca ON ca.credential_id = c.credential_id
                  WHERE c.value_hash = ANY ($5::bytea[]) AND ca.center_id = ANY ($6::uuid[]))
         AND s.center_id = ANY ($6::uuid[])) h
      ORDER BY h.arrival_time DESC, h.session_id DESC LIMIT 51`,
    // The code itself is not stored; a term that matches no name stands in for it.
    params: (s) => [s.yearAgo, s.today, '%#code#%', '#code#', [s.valueHash], [s.centerId]],
  },
];

async function pickSample(db: Db): Promise<Sample> {
  return withTransaction(
    db,
    SYSTEM_SCOPE,
    async (tx) => {
      const c = await tx.query<{ center_id: string; business_date: string; n: number }>(
        `SELECT center_id, business_date, count(*)::int AS n FROM attendance_session
          GROUP BY center_id, business_date ORDER BY n DESC, center_id LIMIT 1`,
      );
      const top = c.rows[0];
      if (!top) throw new Error('no attendance history in the target database (generate first)');
      // The student with the most sessions at that center: worst case for per-student scans.
      const st = await tx.query<{ student_id: string }>(
        `SELECT student_id FROM attendance_session WHERE center_id = $1
          GROUP BY student_id ORDER BY count(*) DESC, student_id LIMIT 1`,
        [top.center_id],
      );
      const studentId = st.rows[0]!.student_id;
      const cred = await tx.query<{ value_hash: Buffer }>(
        `SELECT c.value_hash FROM credential_assignment ca JOIN scan_credential c USING (credential_id)
          WHERE ca.student_id = $1 ORDER BY ca.valid_from DESC LIMIT 1`,
        [studentId],
      );
      const dev = await tx.query<{ device_id: string }>(
        `SELECT device_id FROM device WHERE center_id = $1 ORDER BY device_id LIMIT 1`,
        [top.center_id],
      );
      const name = await tx.query<{ term: string }>(
        `SELECT left(split_part(display_name_alt, ' ', 1), 4) AS term FROM student WHERE student_id = $1`,
        [studentId],
      );
      const bounds = await tx.query<{ start: Date; end: Date; today: string; last: string }>(
        `SELECT ($1::date::timestamp AT TIME ZONE 'Asia/Dhaka') AS start,
                (($1::date + 1)::timestamp AT TIME ZONE 'Asia/Dhaka') AS end,
                (now() AT TIME ZONE 'Asia/Dhaka')::date::text AS today,
                (SELECT max(business_date)::text FROM attendance_session) AS last`,
        [top.business_date],
      );
      const b = bounds.rows[0]!;
      const last = b.last;
      const monthStart = `${top.business_date.slice(0, 7)}-01`;
      const monthEndD = new Date(`${monthStart}T00:00:00Z`);
      monthEndD.setUTCMonth(monthEndD.getUTCMonth() + 1);
      monthEndD.setUTCDate(0);
      const yearAgoD = new Date(`${last}T00:00:00Z`);
      yearAgoD.setUTCFullYear(yearAgoD.getUTCFullYear() - 1);
      return {
        centerId: top.center_id,
        deviceId: dev.rows[0]!.device_id,
        studentId,
        valueHash: cred.rows[0]!.value_hash,
        busiestDate: top.business_date,
        dayStart: b.start,
        dayEnd: b.end,
        monthStart,
        monthEnd: monthEndD.toISOString().slice(0, 10),
        yearAgo: yearAgoD.toISOString().slice(0, 10),
        today: b.today,
        nameTerm: name.rows[0]?.term || 'Rah',
      };
    },
    { readOnly: true },
  );
}

export interface QueryEvidence {
  query: HotQuery;
  plan: string;
  timing: LatencySummary;
  pass: boolean;
}

export interface TableSize {
  table: string;
  rows: number;
  tableBytes: number;
  indexBytes: number;
  totalBytes: number;
}

export interface CapacityReport {
  sample: Omit<Sample, 'valueHash'>;
  queries: QueryEvidence[];
  tables: TableSize[];
  database: { bytes: number };
  /** Centers with status active (NFR-066 trigger: more than 100). */
  activeCenters: number;
  counts: {
    centers: number;
    students: number;
    credentials: number;
    rawScans: number;
    days: number;
  };
}

async function inScope<T>(
  db: Db,
  centerId: string | null,
  locking: boolean,
  fn: (tx: Tx) => Promise<T>,
) {
  const scope =
    centerId === null
      ? { ...SYSTEM_SCOPE, actor: 'system:capacity-review' }
      : scopeFor([centerId], 'system:capacity-review');
  // Locking queries run in a writable transaction that is rolled back by throwing a sentinel.
  if (!locking) {
    return withTransaction(db, scope, fn, {
      readOnly: true,
    });
  }
  const sentinel = new RollbackSentinel();
  let value: T | undefined;
  try {
    await withTransaction(db, scope, async (tx) => {
      value = await fn(tx);
      throw sentinel;
    });
  } catch (err) {
    if (err !== sentinel) throw err;
  }
  return value as T;
}

/** Thrown to roll a measurement transaction back (never escapes inScope). */
class RollbackSentinel extends Error {
  override readonly name = 'RollbackSentinel';
}

export async function capacityReport(opts: {
  databaseUrl: string;
  runs?: number;
  env?: NodeJS.ProcessEnv;
}): Promise<CapacityReport> {
  assertSafeTarget({ databaseUrl: opts.databaseUrl }, opts.env);
  const owner = new Db({ connectionString: opts.databaseUrl, appRole: null, max: 2 });
  const app = new Db({ connectionString: opts.databaseUrl, appRole: 'bkl_app', max: 2 });
  const runs = opts.runs ?? 30;
  try {
    const sample = await pickSample(owner);
    const queries: QueryEvidence[] = [];
    for (const q of HOT_QUERIES) {
      const params = q.params(sample);
      const plan = await inScope(
        app,
        q.allCenters ? null : sample.centerId,
        q.locking ?? false,
        async (tx) => {
          const r = await tx.query<{ 'QUERY PLAN': string }>(
            `EXPLAIN (ANALYZE, BUFFERS, COSTS OFF, SUMMARY ON) ${q.sql}`,
            params,
          );
          return r.rows.map((x) => x['QUERY PLAN']).join('\n');
        },
      );
      const times: number[] = [];
      await inScope(app, q.allCenters ? null : sample.centerId, q.locking ?? false, async (tx) => {
        for (let i = 0; i < runs; i++) {
          const t0 = performance.now();
          await tx.query(q.sql, params);
          times.push(performance.now() - t0);
        }
      });
      const timing = summarise(times);
      queries.push({ query: q, plan, timing, pass: timing.p95 <= q.targetP95Ms });
    }
    const tables = await owner.query<TableSize>(
      `SELECT c.relname AS table, c.reltuples::bigint AS rows,
              pg_table_size(c.oid) AS "tableBytes", pg_indexes_size(c.oid) AS "indexBytes",
              pg_total_relation_size(c.oid) AS "totalBytes"
         FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relkind = 'r'
        ORDER BY pg_total_relation_size(c.oid) DESC LIMIT 20`,
    );
    const dbSize = await owner.query<{ bytes: number }>(
      'SELECT pg_database_size(current_database()) AS bytes',
    );
    const counts = await owner.query<CapacityReport['counts']>(
      `SELECT (SELECT count(*)::int FROM center) AS centers,
              (SELECT count(*)::int FROM student) AS students,
              (SELECT count(*)::int FROM scan_credential) AS credentials,
              (SELECT count(*)::int FROM raw_scan_event) AS "rawScans",
              (SELECT count(DISTINCT business_date)::int FROM attendance_session) AS days`,
    );
    const active = await owner.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM center WHERE status = 'active'`,
    );
    const { valueHash: _v, ...printable } = sample;
    return {
      sample: printable,
      queries,
      tables: tables.rows.map((t) => ({
        ...t,
        rows: Number(t.rows),
        tableBytes: Number(t.tableBytes),
        indexBytes: Number(t.indexBytes),
        totalBytes: Number(t.totalBytes),
      })),
      database: { bytes: Number(dbSize.rows[0]!.bytes) },
      activeCenters: active.rows[0]!.n,
      counts: counts.rows[0]!,
    };
  } finally {
    await owner.close();
    await app.close();
  }
}

const mb = (b: number) => `${(b / 1_048_576).toFixed(1)} MB`;

export function capacityMarkdown(r: CapacityReport): string {
  const out: string[] = [];
  out.push(
    `Data set: ${r.counts.centers} centers, ${r.counts.students} students, ${r.counts.credentials} credentials, ` +
      `${r.counts.rawScans} raw scans over ${r.counts.days} attendance days; database ${mb(r.database.bytes)}.`,
    '',
    `Sample: center \`${r.sample.centerId}\`, busiest day ${r.sample.busiestDate}, student \`${r.sample.studentId}\` (most sessions), name term "${r.sample.nameTerm}".`,
    '',
    '| ID | Query | Requirement | p50 ms | p95 ms | p99 ms | Target p95 | Result |',
    '|---|---|---|---|---|---|---|---|',
  );
  for (const q of r.queries) {
    out.push(
      `| ${q.query.id} | ${q.query.title} | ${q.query.requirement} | ${q.timing.p50} | ${q.timing.p95} | ${q.timing.p99} | ${q.query.targetP95Ms} | ${q.pass ? 'pass' : 'FAIL'} |`,
    );
  }
  out.push('', '| Table | Rows (est.) | Table | Indexes | Total |', '|---|---|---|---|---|');
  for (const t of r.tables) {
    out.push(
      `| ${t.table} | ${t.rows} | ${mb(t.tableBytes)} | ${mb(t.indexBytes)} | ${mb(t.totalBytes)} |`,
    );
  }
  out.push('');
  for (const q of r.queries) {
    out.push(`#### ${q.query.id} ${q.query.title}`, '', '```text', q.plan, '```', '');
  }
  return out.join('\n');
}
