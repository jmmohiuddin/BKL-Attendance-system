import { Db } from '../../../apps/api/src/core/db/pool.ts';
import { credentialValueHashCandidates } from '../../../apps/api/src/core/crypto/index.ts';
import { HISTORY_SELECT } from '../../../apps/api/src/modules/reporting/common.ts';
import { loadRun } from './run-env.ts';
import { readSecrets } from './setup.ts';
import { dhakaDate } from './scenarios.ts';

/* eslint-disable no-console -- command-line tool: plans go to the terminal */

/**
 * EXPLAIN (ANALYZE, BUFFERS) of the GET /history/sessions statements on the perf scratch database
 * (TC-PERF-005, NFR-003): the 12-month first page of one center and the search by worksheet code,
 * in the shape the API sent BEFORE the WP-G3 follow-up (one OR over the joined student row, global
 * sort of the range) and AFTER it (students resolved first; per-center keyset top-N). Each statement
 * runs as bkl_app inside a transaction scoped to the center, exactly like the API (RLS on), and is
 * executed `--repeat` times; the last execution's plan is printed with its timing.
 *
 *   node tools/perf/src/history-explain.ts [--center SYNPRF01] [--repeat 3] [--only before|after]
 */

const LIMIT = 51;

function args(argv: string[]) {
  const get = (k: string) => {
    const i = argv.indexOf(`--${k}`);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  return { center: get('center'), repeat: Number(get('repeat') ?? '3'), only: get('only') };
}

function statements(centerId: string, from: string, to: string, hashes: Buffer[], term: string) {
  const range = `s.business_date BETWEEN $1::date AND $2::date`;
  const like = `%${term}%`;
  return {
    before_history_12m: {
      sql: `SELECT * FROM (${HISTORY_SELECT} WHERE ${range} AND s.center_id = ANY ($3::uuid[])) h
             ORDER BY h.arrival_time DESC, h.session_id DESC LIMIT $4`,
      params: [from, to, [centerId], LIMIT],
    },
    after_history_12m: {
      sql: `SELECT h.* FROM (SELECT unnest($4::uuid[]) AS center_id) sc
              CROSS JOIN LATERAL (
                SELECT s.session_id FROM attendance_session s
                 WHERE ${range} AND s.center_id = sc.center_id
                 ORDER BY s.arrival_time DESC, s.session_id DESC LIMIT $3) k
              CROSS JOIN LATERAL (${HISTORY_SELECT} WHERE s.session_id = k.session_id) h
             ORDER BY h.arrival_time DESC, h.session_id DESC LIMIT $3`,
      params: [from, to, LIMIT, [centerId]],
    },
    before_search_code: {
      sql: `SELECT * FROM (${HISTORY_SELECT} WHERE ${range} AND s.center_id = ANY ($3::uuid[])
              AND (st.display_name ILIKE $4 OR st.display_name_alt ILIKE $4 OR st.short_display_name ILIKE $4
                   OR st.student_number = $5
                   OR EXISTS (SELECT 1 FROM credential_assignment ca
                                JOIN scan_credential c ON c.credential_id = ca.credential_id
                               WHERE ca.student_id = s.student_id AND c.value_hash = ANY ($6::bytea[])))) h
             ORDER BY h.arrival_time DESC, h.session_id DESC LIMIT $7`,
      params: [from, to, [centerId], like, term, hashes, LIMIT],
    },
    after_search_code: {
      sql: `SELECT * FROM (${HISTORY_SELECT} WHERE ${range}
              AND s.student_id IN (
                SELECT m.student_id FROM student m WHERE m.display_name ILIKE $3
                UNION SELECT m.student_id FROM student m WHERE m.display_name_alt ILIKE $3
                UNION SELECT m.student_id FROM student m WHERE m.short_display_name ILIKE $3
                UNION SELECT m.student_id FROM student m WHERE m.student_number = $4
                UNION SELECT ca.student_id FROM scan_credential c
                        JOIN credential_assignment ca ON ca.credential_id = c.credential_id
                       WHERE c.value_hash = ANY ($5::bytea[]) AND ca.center_id = ANY ($6::uuid[]))
              AND s.center_id = ANY ($6::uuid[])) h
             ORDER BY h.arrival_time DESC, h.session_id DESC LIMIT $7`,
      params: [from, to, like, term, hashes, [centerId], LIMIT],
    },
  };
}

async function main() {
  const a = args(process.argv.slice(2));
  const run = await loadRun();
  const secrets = await readSecrets(run);
  const center = secrets.centers.find((c) => c.code === (a.center ?? secrets.centers[0]!.code));
  if (!center) throw new Error('unknown center code');
  const to = dhakaDate(new Date());
  const from = dhakaDate(new Date(Date.now() - 364 * 86_400_000));
  const code = center.codes[11]!.value;
  const hashes = credentialValueHashCandidates(Buffer.from(run.credentialPepper, 'base64'), code);
  const db = new Db({ connectionString: run.databaseUrl, appRole: null, max: 1 });
  try {
    const all = statements(center.centerId, from, to, hashes, code);
    for (const [name, st] of Object.entries(all)) {
      if (a.only && !name.startsWith(a.only)) continue;
      let plan: string[] = [];
      const times: number[] = [];
      for (let i = 0; i < a.repeat; i++) {
        const client = await db.connect();
        try {
          await client.query('BEGIN READ ONLY');
          await client.query('SET LOCAL ROLE bkl_app');
          await client.query(
            `SELECT set_config('app.all_centers', 'off', true), set_config('app.center_ids', $1, true)`,
            [center.centerId],
          );
          const t0 = performance.now();
          const r = await client.query<{ 'QUERY PLAN': string }>(
            `EXPLAIN (ANALYZE, BUFFERS) ${st.sql}`,
            st.params,
          );
          times.push(performance.now() - t0);
          plan = r.rows.map((x) => x['QUERY PLAN']);
        } finally {
          await client.query('ROLLBACK');
          client.release();
        }
      }
      console.log(
        `\n=== ${name} (center ${center.code}, ${from}..${to}) round trips ms: ${times.map((t) => t.toFixed(1)).join(', ')}`,
      );
      console.log(plan.join('\n'));
    }
  } finally {
    await db.close();
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
