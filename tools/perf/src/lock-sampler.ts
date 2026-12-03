import { Db } from '../../../apps/api/src/core/db/pool.ts';

/**
 * Lock and wait-event profile of the scratch database while a scenario runs (WP-G3 finding F-3;
 * NFR-003, NFR-004). A separate owner connection samples `pg_stat_activity` and `pg_locks` every
 * `intervalMs` and counts, per sample, how many client backends of the scratch database were:
 *
 *  - waiting, by `wait_event_type:wait_event` (e.g. `Lock:advisory`, `Lock:transactionid`,
 *    `IO:WalSync`, `Client:ClientRead`), or running on the CPU (`active:cpu`);
 *  - waiting for an ungranted lock, by lock type and, for advisory locks, by lock key
 *    (`classid:objid`), which names the audit hash-chain lock when it is the one being queued on.
 *
 *  - the age of every open transaction (now - xact_start), a lower bound of how long scan transactions
 *    stay open inside the database (NFR-004 database commit time, without pg_stat_statements).
 *
 * "backend-samples" = sum over samples of backends in that state; dividing by the sample count gives
 * the mean number of backends in that state during the run. Only counts are kept (no query text, no
 * parameters), so nothing personal or secret leaves the database.
 */

export interface LockProfile {
  samples: number;
  intervalMs: number;
  durationMs: number;
  /** Mean client backends per state over the run, e.g. { 'Lock:advisory': 7.2, 'active:cpu': 1.1 }. */
  meanBackends: Record<string, number>;
  /** Peak client backends per state in one sample. */
  peakBackends: Record<string, number>;
  /** Mean ungranted lock requests by lock type (`advisory`, `transactionid`, `tuple`, ...). */
  meanWaitingByLockType: Record<string, number>;
  /** Ungranted advisory lock requests per advisory key, summed over samples (top 5). */
  advisoryKeys: Array<{ key: string; backendSamples: number; peak: number }>;
  /** Share of all waiting backend-samples that waited on an advisory lock (0..1). */
  advisoryShareOfLockWaits: number;
  /** Ages (ms) of open transactions over all samples: p50, p95, p99, max. */
  openTransactionAgeMs: { samples: number; p50: number; p95: number; p99: number; max: number };
}

export interface LockSampler {
  stop(): Promise<LockProfile>;
}

const round = (n: number) => Math.round(n * 100) / 100;

export function startLockSampler(databaseUrl: string, intervalMs = 25): LockSampler {
  const db = new Db({ connectionString: databaseUrl, appRole: null, max: 1 });
  const dbName = decodeURIComponent(new URL(databaseUrl).pathname.replace(/^\//, ''));
  const totals = new Map<string, number>();
  const peaks = new Map<string, number>();
  const lockTypes = new Map<string, number>();
  const advisory = new Map<string, { sum: number; peak: number }>();
  const ages: number[] = [];
  let samples = 0;
  let running = true;
  const started = Date.now();

  const bump = (m: Map<string, number>, k: string, v: number) => m.set(k, (m.get(k) ?? 0) + v);

  async function sampleOnce(): Promise<void> {
    const states = await db.query<{ state: string; n: number }>(
      `SELECT CASE
                WHEN wait_event_type IS NOT NULL THEN wait_event_type || ':' || wait_event
                WHEN state = 'active' THEN 'active:cpu'
                ELSE coalesce(state, 'unknown') END AS state,
              count(*)::int AS n
         FROM pg_stat_activity
        WHERE datname = $1 AND backend_type = 'client backend' AND pid <> pg_backend_pid()
        GROUP BY 1`,
      [dbName],
    );
    const locks = await db.query<{ locktype: string; key: string | null; n: number }>(
      `SELECT l.locktype,
              CASE WHEN l.locktype = 'advisory' THEN l.classid || ':' || l.objid END AS key,
              count(*)::int AS n
         FROM pg_locks l JOIN pg_database d ON d.oid = l.database
        WHERE NOT l.granted AND d.datname = $1
        GROUP BY 1, 2`,
      [dbName],
    );
    const open = await db.query<{ age_ms: number }>(
      `SELECT extract(epoch FROM clock_timestamp() - xact_start) * 1000 AS age_ms
         FROM pg_stat_activity
        WHERE datname = $1 AND backend_type = 'client backend' AND pid <> pg_backend_pid()
          AND xact_start IS NOT NULL`,
      [dbName],
    );
    for (const r of open.rows) ages.push(Number(r.age_ms));
    samples++;
    const seen = new Map<string, number>();
    for (const r of states.rows) bump(seen, r.state, r.n);
    for (const [k, v] of seen) {
      bump(totals, k, v);
      peaks.set(k, Math.max(peaks.get(k) ?? 0, v));
    }
    for (const r of locks.rows) {
      bump(lockTypes, r.locktype, r.n);
      if (r.key) {
        const a = advisory.get(r.key) ?? { sum: 0, peak: 0 };
        a.sum += r.n;
        a.peak = Math.max(a.peak, r.n);
        advisory.set(r.key, a);
      }
    }
  }

  const loop = (async () => {
    while (running) {
      const t0 = Date.now();
      try {
        await sampleOnce();
      } catch {
        // a failed sample is skipped; the profile reports how many samples it has
      }
      const wait = intervalMs - (Date.now() - t0);
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    }
  })();

  return {
    async stop(): Promise<LockProfile> {
      running = false;
      await loop;
      await db.close();
      const n = Math.max(samples, 1);
      const mean = (m: Map<string, number>) =>
        Object.fromEntries(
          [...m.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, round(v / n)]),
        );
      const sorted = [...ages].sort((a, b) => a - b);
      const q = (p: number) =>
        sorted.length
          ? round(sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))]!)
          : 0;
      const lockWaitTotal = [...lockTypes.values()].reduce((a, b) => a + b, 0);
      return {
        samples,
        intervalMs,
        durationMs: Date.now() - started,
        meanBackends: mean(totals),
        peakBackends: Object.fromEntries([...peaks.entries()].sort((a, b) => b[1] - a[1])),
        meanWaitingByLockType: mean(lockTypes),
        advisoryKeys: [...advisory.entries()]
          .sort((a, b) => b[1].sum - a[1].sum)
          .slice(0, 5)
          .map(([key, a]) => ({ key, backendSamples: a.sum, peak: a.peak })),
        advisoryShareOfLockWaits: lockWaitTotal
          ? round((lockTypes.get('advisory') ?? 0) / lockWaitTotal)
          : 0,
        openTransactionAgeMs: {
          samples: sorted.length,
          p50: q(0.5),
          p95: q(0.95),
          p99: q(0.99),
          max: sorted.length ? round(sorted[sorted.length - 1]!) : 0,
        },
      };
    },
  };
}
