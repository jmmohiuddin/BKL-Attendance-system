import { cpus, totalmem } from 'node:os';
import { Worker } from 'node:worker_threads';
import { Db } from '../../../apps/api/src/core/db/pool.ts';
import { scopeFor, withTransaction } from '../../../apps/api/src/core/db/tx.ts';
import { SettingsService } from '../../../apps/api/src/core/settings/service.ts';
import { sweepCenter } from '../../../apps/api/src/modules/attendance/day-close.ts';
import {
  lastClosedDay,
  runIntegrityChecks,
} from '../../../apps/api/src/modules/attendance/reconciliation.ts';
import { loadCenterConfig } from '../../../apps/api/src/modules/attendance/repo.ts';
import type { RunSecrets } from '../../testdata/src/generate.ts';
import { summarise, uuidV7, type LatencySummary } from '../../testdata/src/api-load.ts';
import { startLockSampler, type LockProfile } from './lock-sampler.ts';
import { type ApiProcess, type PerfRun, processStats } from './run-env.ts';
import type { PlannedScan, ScanSample } from './scan-worker.ts';
import { account, readSecrets } from './setup.ts';
import type { SseResult, Subscriber } from './sse-worker.ts';
import { signIn, sleep, type StaffClient } from './staff.ts';
import { credentialLookups, historyReads } from './scenarios-nfr.ts';

/**
 * Performance scenarios (DOC-039 §6; WP-G3). Every scenario drives the BUILT API through its public
 * HTTP contract and returns raw-derived numbers; thresholds are the provisional DOC-039 §4 values.
 *
 *  burst     PERF-02 (H-2): 20 arrivals per center, all centers, spread over a window   NFR-001/003
 *  sync      offline queue: one station syncs 1,000 queued scans (10 x 100), then five
 *            stations sync 1,000 each at once                                             NFR-003, FR-098
 *  stress    PERF-08 (H-5): every center opens at once (all arrivals in one instant), then
 *            a ramp of scan rates to find the knee (DOC-039 §8)                           NFR-001/003/066
 *  reads     PERF-03/05/06: Today, present list, daily register, 12-month history search,
 *            credential lookup and monthly summary per center, sequential and concurrent  NFR-003/005/008/009
 *  soak      NFR-010 / PERF-09 shortened: 30 scans/s for N minutes with 630 open dashboards
 *            (SSE), scan-to-screen delay, memory, descriptors and DB connections           NFR-006/010/063
 *  dayclose  day close + integrity checks for every center, as the per-center job runs it  FR-054
 *  history   TC-PERF-005: 12-month history (first and next page), search by code and by name,
 *            `--rounds` x every center, sequential (scenarios-nfr.ts)                     NFR-003/008
 *  lookup    POST /credentials/lookup against 50,000 credentials: found / unknown / invalid,
 *            sequential and every center lead at once (scenarios-nfr.ts)                  NFR-005
 */

export const SCENARIO_NAMES = [
  'burst',
  'sync',
  'stress',
  'reads',
  'soak',
  'dayclose',
  'history',
  'lookup',
] as const;
export type ScenarioName = (typeof SCENARIO_NAMES)[number];

export interface ScenarioContext {
  run: PerfRun;
  api: ApiProcess;
  log: (m: string) => void;
  soakMinutes: number;
  rate: number;
  dashboards: number;
  /** Rounds over every center for the `history` scenario and lookups per center for `lookup`. */
  rounds?: number;
}

export interface ScenarioResult {
  scenario: ScenarioName;
  startedAt: string;
  machine: { cpus: number; cpuModel: string; memoryGb: number; node: string };
  summary: Record<string, unknown>;
  detail: Record<string, unknown>;
}

const SCAN_WORKERS = 2;
const SSE_WORKERS = 2;

function machine(): ScenarioResult['machine'] {
  const c = cpus();
  return {
    cpus: c.length,
    cpuModel: c[0]?.model ?? 'unknown',
    memoryGb: Math.round(totalmem() / 2 ** 30),
    node: process.version,
  };
}

// --- plan building ------------------------------------------------------------------------------

type Station = PerfRun['stations'][number];

class Sequences {
  private readonly next = new Map<string, number>();
  take(deviceId: string): number {
    // Contiguous per station across scenarios of one process (day-close reconciliation reads gaps).
    const n = this.next.get(deviceId) ?? Math.floor(Date.now() / 1000) * 10;
    this.next.set(deviceId, n + 1);
    return n;
  }
}
const sequences = new Sequences();

/** A queued offline scan captured at `at` (event id generated at capture, as the station does). */
function offlineScan(station: Station, value: string, at: Date) {
  return {
    event_id: uuidV7(at.getTime()),
    station_id: station.deviceId,
    occurred_at: at.toISOString(),
    sequence: sequences.take(station.deviceId),
    value,
    offline: true,
  };
}

/**
 * An online scan planned for `atMs` after the start: its occurred_at and its UUIDv7 event id carry the
 * planned send instant (the dashboards derive scan-to-screen delay from the event id).
 */
function onlineScan(station: Station, value: string, startEpochMs: number, atMs: number) {
  const at = new Date(startEpochMs + atMs);
  const e = {
    event_id: uuidV7(at.getTime()),
    station_id: station.deviceId,
    occurred_at: at.toISOString(),
    sequence: sequences.take(station.deviceId),
    value,
  };
  const p: PlannedScan = {
    atMs,
    token: station.token,
    idempotencyKey: e.event_id,
    centerId: station.centerId,
    body: JSON.stringify(e),
  };
  return p;
}

function codesOf(secrets: RunSecrets, centerId: string): string[] {
  return secrets.centers.find((c) => c.centerId === centerId)?.codes.map((c) => c.value) ?? [];
}

function runScanWorkers(
  apiUrl: string,
  plan: PlannedScan[],
  startEpochMs: number,
  workers = SCAN_WORKERS,
): Promise<ScanSample[]> {
  // Split by station so each station's scans (and its sequence numbers) stay in one worker.
  const parts: PlannedScan[][] = Array.from({ length: workers }, () => []);
  const stationIndex = new Map<string, number>();
  for (const p of plan) {
    let i = stationIndex.get(p.token);
    if (i === undefined) {
      i = stationIndex.size % workers;
      stationIndex.set(p.token, i);
    }
    parts[i]!.push(p);
  }
  return Promise.all(
    parts
      .filter((p) => p.length > 0)
      .map(
        (part) =>
          new Promise<ScanSample[]>((resolve, reject) => {
            const w = new Worker(new URL('./scan-worker.ts', import.meta.url), {
              workerData: {
                apiUrl,
                startEpochMs,
                plan: part.sort((a, b) => a.atMs - b.atMs),
              },
            });
            w.once('message', (m: { samples: ScanSample[] }) => {
              resolve(m.samples);
              void w.terminate();
            });
            w.once('error', reject);
          }),
      ),
  ).then((all) => all.flat());
}

function scanSummary(samples: ScanSample[]) {
  const outcomes: Record<string, number> = {};
  let errors = 0;
  for (const s of samples) {
    if (s.error) {
      errors++;
      outcomes[`error:${s.status}:${s.error}`] =
        (outcomes[`error:${s.status}:${s.error}`] ?? 0) + 1;
    }
    for (const o of s.outcomes) outcomes[o] = (outcomes[o] ?? 0) + 1;
  }
  const latency = summarise(samples.map((s) => s.latencyMs));
  const lag = summarise(samples.map((s) => Math.max(0, s.lagMs)));
  return {
    requests: samples.length,
    errors,
    errorRatePct: samples.length ? Math.round((errors / samples.length) * 10000) / 100 : 0,
    latency,
    generatorLag: { p95: lag.p95, max: lag.max },
    nfr003: { p95Ok: latency.p95 <= 200, p99Ok: latency.p99 <= 500 },
    outcomes,
  };
}

// --- sessions -----------------------------------------------------------------------------------

interface Sessions {
  leads: Map<string, StaffClient>;
  tech: StaffClient;
}
let sessionsCache: Sessions | null = null;

async function sessions(ctx: ScenarioContext, secrets: RunSecrets): Promise<Sessions> {
  if (sessionsCache) return sessionsCache;
  const leads = new Map<string, StaffClient>();
  for (const c of secrets.centers) {
    leads.set(c.centerId, await signIn(ctx.api.url, account(secrets, 'center_lead', c.code)));
  }
  const tech = await signIn(ctx.api.url, account(secrets, 'technical_admin'));
  sessionsCache = { leads, tech };
  ctx.log(`signed in ${leads.size} center leads and a technical administrator`);
  return sessionsCache;
}

/** Server-side request duration histogram for one route (from /api/v1/ops/metrics). */
async function serverHistogram(tech: StaffClient, route: string) {
  const r = await tech.get('/api/v1/ops/metrics');
  if (r.status !== 200 || typeof r.body !== 'string') return null;
  const buckets: Record<string, number> = {};
  let count = 0;
  let sum = 0;
  for (const line of r.body.split('\n')) {
    // The duration histogram is labelled by method and route only (no status class).
    if (!line.includes(`route="${route}"`) || !line.includes('method="POST"')) continue;
    const value = Number(line.slice(line.lastIndexOf(' ') + 1));
    const le = /le="([^"]+)"/.exec(line);
    if (line.startsWith('bkl_http_request_duration_seconds_bucket') && le) {
      buckets[le[1]!] = (buckets[le[1]!] ?? 0) + value;
    } else if (line.startsWith('bkl_http_request_duration_seconds_count')) count += value;
    else if (line.startsWith('bkl_http_request_duration_seconds_sum')) sum += value;
  }
  return { count, meanMs: count ? Math.round((sum / count) * 10000) / 10 : 0, buckets };
}

// --- scenarios ----------------------------------------------------------------------------------

async function burst(ctx: ScenarioContext, secrets: RunSecrets) {
  const windowMs = 120_000;
  const start = Date.now() + 2000;
  const plan: PlannedScan[] = [];
  for (const st of ctx.run.stations) {
    const codes = codesOf(secrets, st.centerId).slice(0, 20);
    for (const code of codes) {
      plan.push(onlineScan(st, code, start, Math.floor(Math.random() * windowMs)));
    }
  }
  const samples = await runScanWorkers(ctx.api.url, plan, start);
  const s = scanSummary(samples);
  return {
    summary: { centers: ctx.run.stations.length, windowS: windowMs / 1000, ...s },
    detail: {
      note: 'H-2 is 20 arrivals in 10 minutes per center; the window is compressed to 2 minutes (5x denser).',
    },
  };
}

async function sync(ctx: ScenarioContext, secrets: RunSecrets) {
  /** 1,000 queued offline scans of one station, in capture order: visits of the last 4 hours. */
  const queue = (st: Station) => {
    const codes = codesOf(secrets, st.centerId).slice(120);
    const now = Date.now();
    const scans: Array<{ at: number; value: string }> = [];
    for (let cycle = 0; cycle < 4 && scans.length < 1000; cycle++) {
      for (const [i, code] of codes.entries()) {
        const arrival = now - 4 * 3600_000 + cycle * 55 * 60_000 + i * 7_000;
        scans.push({ at: arrival, value: code });
        if (i % 3 === 0) scans.push({ at: arrival + 40_000, value: code });
        scans.push({ at: arrival + 35 * 60_000, value: code });
      }
    }
    scans.sort((a, b) => a.at - b.at);
    return scans
      .slice(0, 1000)
      .filter((s) => s.at < now - 60_000)
      .map((s) => offlineScan(st, s.value, new Date(s.at)));
  };
  const batches = (st: Station, startAtMs: number) => {
    const q = queue(st);
    const out: PlannedScan[] = [];
    for (let i = 0; i < q.length; i += 100) {
      const id = uuidV7();
      out.push({
        atMs: startAtMs,
        token: st.token,
        idempotencyKey: id,
        centerId: st.centerId,
        body: JSON.stringify({ batch: q.slice(i, i + 100) }),
        sequential: true,
      });
    }
    return { plan: out, scans: q.length };
  };
  // One station, 1,000 scans.
  const one = batches(ctx.run.stations[0]!, 0);
  let start = Date.now() + 1000;
  const t0 = performance.now();
  const single = await runScanWorkers(ctx.api.url, one.plan, start, 1);
  const singleWall = performance.now() - t0;
  // Five stations of five other centers at the same time.
  const five = ctx.run.stations.slice(1, 6).map((st) => batches(st, 0));
  start = Date.now() + 1000;
  const t1 = performance.now();
  const multi = await runScanWorkers(
    ctx.api.url,
    five.flatMap((f) => f.plan),
    start,
  );
  const multiWall = performance.now() - t1;
  const perScan = (samples: ScanSample[]) =>
    Math.round(
      (samples.reduce((a, s) => a + s.latencyMs, 0) /
        Math.max(
          1,
          samples.reduce((a, s) => a + s.outcomes.length, 0),
        )) *
        10,
    ) / 10;
  return {
    summary: {
      single: {
        scans: one.scans,
        batches: single.length,
        totalS: Math.round(singleWall / 100) / 10,
        msPerScan: perScan(single),
        ...scanSummary(single),
      },
      fiveStations: {
        scans: five.reduce((a, f) => a + f.scans, 0),
        batches: multi.length,
        totalS: Math.round(multiWall / 100) / 10,
        msPerScan: perScan(multi),
        ...scanSummary(multi),
      },
    },
    detail: {
      note: 'Batch latency = one POST /scans with 100 envelopes (late scans rebuild the day from the ledger).',
    },
  };
}

async function stress(ctx: ScenarioContext, secrets: RunSecrets) {
  // PERF-08: every center's 20 arrivals in the same instant.
  const start = Date.now() + 2000;
  const plan: PlannedScan[] = [];
  for (const st of ctx.run.stations) {
    for (const code of codesOf(secrets, st.centerId).slice(20, 40)) {
      plan.push(onlineScan(st, code, start, 0));
    }
  }
  // F-3: sample lock waits and wait events of the scratch database during every stress step.
  let sampler = startLockSampler(ctx.run.databaseUrl);
  const instant = scanSummary(await runScanWorkers(ctx.api.url, plan, start));
  const instantLocks = await sampler.stop();
  ctx.log(
    `instant: p95 ${instant.latency.p95} ms; open tx age p95 ${instantLocks.openTransactionAgeMs.p95} ms; mean backends ${JSON.stringify(instantLocks.meanBackends)}`,
  );
  // Ramp (DOC-039 §8): increasing rates for 30 s each until p95 > 1 s or errors > 5 %.
  const steps: Array<Record<string, unknown>> = [];
  let knee: number | null = null;
  let codeCursor = 40;
  for (const rate of [30, 60, 120, 200]) {
    const stepStart = Date.now() + 1000;
    const p: PlannedScan[] = [];
    const n = rate * 30;
    for (let i = 0; i < n; i++) {
      const st = ctx.run.stations[i % ctx.run.stations.length]!;
      const codes = codesOf(secrets, st.centerId);
      const code = codes[40 + ((codeCursor + Math.floor(i / ctx.run.stations.length)) % 80)]!;
      p.push(onlineScan(st, code, stepStart, Math.floor((i * 1000) / rate)));
    }
    codeCursor += Math.ceil(n / ctx.run.stations.length);
    sampler = startLockSampler(ctx.run.databaseUrl);
    const s = scanSummary(await runScanWorkers(ctx.api.url, p, stepStart));
    const locks: LockProfile = await sampler.stop();
    const achieved = Math.round((s.requests / 30) * 10) / 10;
    steps.push({ targetPerS: rate, achievedPerS: achieved, ...s, locks });
    ctx.log(`ramp ${rate}/s: p95 ${s.latency.p95} ms, p99 ${s.latency.p99} ms, errors ${s.errors}`);
    ctx.log(
      `ramp ${rate}/s: open tx age p95 ${locks.openTransactionAgeMs.p95} ms; mean backends ${JSON.stringify(locks.meanBackends)}`,
    );
    if (s.latency.p95 > 1000 || s.errorRatePct > 5) {
      knee = rate;
      break;
    }
  }
  const metrics = await serverHistogram((await sessions(ctx, secrets)).tech, '/api/v1/scans');
  return {
    summary: {
      instant: { scans: plan.length, ...instant, locks: instantLocks },
      ramp: steps.map((s) => ({
        targetPerS: s.targetPerS,
        achievedPerS: s.achievedPerS,
        latency: s.latency,
        errorRatePct: s.errorRatePct,
        locks: s.locks,
      })),
      kneePerS: knee,
    },
    detail: { ramp: steps, serverScanHistogram: metrics },
  };
}

/** Local business date (YYYY-MM-DD) in Asia/Dhaka, the pilot time zone. */
export function dhakaDate(at: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(at);
}

async function reads(ctx: ScenarioContext, secrets: RunSecrets) {
  const { leads } = await sessions(ctx, secrets);
  // Business dates are Asia/Dhaka dates (UTC+6): a UTC date is the previous business day for the
  // last six hours of every UTC day, which would leave today out of the 12-month history window.
  const today = dhakaDate(new Date());
  const yearAgo = dhakaDate(new Date(Date.now() - 364 * 86_400_000));
  const lastMonth = (() => {
    const [y, m] = today.split('-').map(Number) as [number, number];
    return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
  })();
  const endpoints: Record<string, (c: string, code: string) => [string, string, unknown?]> = {
    today: (c) => ['GET', `/api/v1/centers/${c}/today`],
    present: (c) => ['GET', `/api/v1/centers/${c}/present`],
    daily_register: (c) => ['GET', `/api/v1/reports/daily-register?center_id=${c}`],
    history_12m: (c) => [
      'GET',
      `/api/v1/history/sessions?center_id=${c}&from=${yearAgo}&to=${today}&limit=50`,
    ],
    history_search_code: (c, code) => [
      'GET',
      `/api/v1/history/sessions?center_id=${c}&from=${yearAgo}&to=${today}&q=${encodeURIComponent(code)}`,
    ],
    credential_lookup: (c, code) => [
      'POST',
      '/api/v1/credentials/lookup',
      { center_id: c, value: code },
    ],
    monthly_summary: (c) => [
      'GET',
      `/api/v1/attendance-summaries?center_id=${c}&month=${lastMonth}&limit=200`,
    ],
  };
  const timings: Record<string, number[]> = {};
  const statuses: Record<string, Record<string, number>> = {};
  const record = (name: string, status: number, ms: number) => {
    (timings[name] ??= []).push(ms);
    const st = (statuses[name] ??= {});
    st[String(status)] = (st[String(status)] ?? 0) + 1;
  };
  // Sequential: 3 rounds over every center (one staff member at a time).
  for (let round = 0; round < 3; round++) {
    for (const c of secrets.centers) {
      const lead = leads.get(c.centerId)!;
      const code = c.codes[(round * 37) % c.codes.length]!.value;
      for (const [name, fn] of Object.entries(endpoints)) {
        const [method, path, body] = fn(c.centerId, code);
        const r = method === 'GET' ? await lead.get(path) : await lead.post(path, body);
        record(name, r.status, r.ms);
      }
    }
  }
  // Concurrent: PERF-03 - three staff screens per center refresh Today and the present list at once.
  const concurrent: number[] = [];
  const concStatus: Record<string, number> = {};
  await Promise.all(
    secrets.centers.flatMap((c) =>
      [0, 1, 2].flatMap(() =>
        ['today', 'present'].map(async (name) => {
          const [, path] = endpoints[name]!(c.centerId, '');
          const r = await leads.get(c.centerId)!.get(path);
          concurrent.push(r.ms);
          concStatus[String(r.status)] = (concStatus[String(r.status)] ?? 0) + 1;
        }),
      ),
    ),
  );
  const out: Record<string, LatencySummary & { statuses: Record<string, number> }> = {};
  for (const [name, list] of Object.entries(timings)) {
    out[name] = { ...summarise(list), statuses: statuses[name]! };
  }
  return {
    summary: {
      sequential: out,
      concurrentTodayPresent: { ...summarise(concurrent), statuses: concStatus },
    },
    detail: { month: lastMonth, historyFrom: yearAgo },
  };
}

interface Dashboards {
  ready: Promise<{ connected: number; dropped: number }>;
  stop(): Promise<SseResult>;
}

function startDashboards(apiUrl: string, subs: Subscriber[]): Dashboards {
  const parts: Subscriber[][] = Array.from({ length: SSE_WORKERS }, () => []);
  subs.forEach((s, i) => parts[i % SSE_WORKERS]!.push(s));
  const workers = parts.map(
    (part) =>
      new Worker(new URL('./sse-worker.ts', import.meta.url), {
        workerData: { apiUrl, subscribers: part },
      }),
  );
  const ready = Promise.all(
    workers.map(
      (w) =>
        new Promise<{ connected: number; dropped: number }>((resolve) => {
          w.once('message', (m: { connected: number; dropped: number }) => resolve(m));
        }),
    ),
  ).then((r) => ({
    connected: r.reduce((a, x) => a + x.connected, 0),
    dropped: r.reduce((a, x) => a + x.dropped, 0),
  }));
  return {
    ready,
    stop: async () => {
      const results = await Promise.all(
        workers.map(
          (w) =>
            new Promise<SseResult>((resolve) => {
              w.on('message', (m: { type: string; result?: SseResult }) => {
                if (m.type === 'result') {
                  resolve(m.result!);
                  void w.terminate();
                }
              });
              w.postMessage({ type: 'stop' });
            }),
        ),
      );
      const dropReasons: Record<string, number> = {};
      for (const r of results) {
        for (const [k, v] of Object.entries(r.dropReasons))
          dropReasons[k] = (dropReasons[k] ?? 0) + v;
      }
      const total = results.reduce((a, r) => a + r.delays.length, 0);
      const delays = new Float64Array(total);
      let o = 0;
      for (const r of results) {
        delays.set(r.delays, o);
        o += r.delays.length;
      }
      // Subscriber order is restored from the round-robin split.
      const received: number[] = new Array<number>(subs.length).fill(0);
      results.forEach((r, w) => r.received.forEach((n, j) => (received[j * SSE_WORKERS + w] = n)));
      return {
        connected: results.reduce((a, r) => a + r.connected, 0),
        dropped: results.reduce((a, r) => a + r.dropped, 0),
        dropReasons,
        heartbeats: results.reduce((a, r) => a + r.heartbeats, 0),
        received,
        delays,
      };
    },
  };
}

async function soak(ctx: ScenarioContext, secrets: RunSecrets) {
  const { leads } = await sessions(ctx, secrets);
  const stations = ctx.run.stations;
  // Dashboards spread over the centers (630 = 25 centers x ~25 screens: 10x the large scenario).
  const subs: Subscriber[] = [];
  for (let i = 0; i < ctx.dashboards; i++) {
    const st = stations[i % stations.length]!;
    subs.push({ centerId: st.centerId, cookie: leads.get(st.centerId)!.cookie });
  }
  const dash = startDashboards(ctx.api.url, subs);
  const opened = await dash.ready;
  ctx.log(`dashboards connected ${opened.connected}/${subs.length}`);

  const durationMs = ctx.soakMinutes * 60_000;
  const n = Math.floor((ctx.rate * durationMs) / 1000);
  const start = Date.now() + 3000;
  const plan: PlannedScan[] = [];
  const perCenterSent = new Map<string, number>();
  const cursor = new Map<string, number>();
  for (let i = 0; i < n; i++) {
    const st = stations[i % stations.length]!;
    const codes = codesOf(secrets, st.centerId);
    const k = cursor.get(st.centerId) ?? 0;
    cursor.set(st.centerId, k + 1);
    // 0.5 % unknown codes (DOC-039 §3), otherwise cycle through the center's children.
    const value =
      i % 200 === 199 ? `XQ${uuidV7().slice(-10).toUpperCase()}` : codes[k % codes.length]!;
    plan.push(onlineScan(st, value, start, Math.floor((i * 1000) / ctx.rate)));
    perCenterSent.set(st.centerId, (perCenterSent.get(st.centerId) ?? 0) + 1);
  }

  // Monitor: API memory/descriptors and DB connections every 10 s; keep staff sessions alive as the
  // Today screen's own REST refetches would (idle timeout, FR-074).
  const db = new Db({ connectionString: ctx.run.databaseUrl, appRole: null, max: 1 });
  const dbName = new URL(ctx.run.databaseUrl).pathname.slice(1);
  const monitor: Array<{ tS: number; rssMb: number; fds: number; dbConnections: number }> = [];
  let monitoring = true;
  const sample = async () => {
    // Every API process behind the balancer (startApiCluster), summed: the soak watches the whole
    // API tier for leaks, not only the first process.
    const all = await Promise.all((ctx.api.pids ?? [ctx.api.pid]).map((pid) => processStats(pid)));
    const p = all.reduce((a, b) => ({
      rssMb: Math.round((a.rssMb + b.rssMb) * 10) / 10,
      fds: a.fds + b.fds,
    }));
    const c = await db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = $1`,
      [dbName],
    );
    monitor.push({
      tS: Math.round((Date.now() - start) / 1000),
      rssMb: p.rssMb,
      fds: p.fds,
      dbConnections: c.rows[0]!.n,
    });
  };
  const monitorLoop = (async () => {
    let tick = 0;
    while (monitoring) {
      await sample().catch(() => undefined);
      if (tick++ % 6 === 5) {
        await Promise.all(
          [...leads.values()].map((l) => l.get('/api/v1/auth/me').catch(() => null)),
        );
      }
      await sleep(10_000);
    }
  })();

  const samples = await runScanWorkers(ctx.api.url, plan, start);
  await sleep(5000); // let the last events reach the dashboards
  const sse = await dash.stop();
  monitoring = false;
  await monitorLoop;
  await sample().catch(() => undefined);
  await db.close();

  // Expected scan events per subscriber = scans sent to its center that were recorded (2xx).
  const okPerCenter = new Map<string, number>();
  for (const s of samples) {
    if (s.status === 200) okPerCenter.set(s.centerId, (okPerCenter.get(s.centerId) ?? 0) + 1);
  }
  let expected = 0;
  let got = 0;
  let complete = 0;
  subs.forEach((s, i) => {
    const e = okPerCenter.get(s.centerId) ?? 0;
    expected += e;
    got += Math.min(e, sse.received[i] ?? 0);
    if ((sse.received[i] ?? 0) >= e) complete++;
  });
  const delays = summarise(Array.from(sse.delays));
  const perMinute: Array<Record<string, unknown>> = [];
  for (let m = 0; m < ctx.soakMinutes; m++) {
    const w = samples.filter((s) => s.atMs >= m * 60_000 && s.atMs < (m + 1) * 60_000);
    const l = summarise(w.map((s) => s.latencyMs));
    perMinute.push({
      minute: m + 1,
      requests: w.length,
      p50: l.p50,
      p95: l.p95,
      p99: l.p99,
      errors: w.filter((s) => s.error).length,
    });
  }
  const first = monitor[0];
  const last = monitor[monitor.length - 1];
  return {
    summary: {
      minutes: ctx.soakMinutes,
      targetRatePerS: ctx.rate,
      achievedRatePerS: Math.round((samples.length / (durationMs / 1000)) * 10) / 10,
      scans: scanSummary(samples),
      dashboards: {
        requested: subs.length,
        connected: sse.connected,
        dropped: sse.dropped,
        dropReasons: sse.dropReasons,
        scanEventsExpected: expected,
        scanEventsReceived: got,
        subscribersWithEveryEvent: complete,
        scanToScreenMs: delays,
        nfr006: { p95Ok: delays.p95 <= 5000, p99Ok: delays.p99 <= 10_000 },
      },
      resources: {
        rssMbStart: first?.rssMb,
        rssMbEnd: last?.rssMb,
        rssMbMax: Math.max(...monitor.map((m) => m.rssMb)),
        fdsStart: first?.fds,
        fdsEnd: last?.fds,
        dbConnectionsMax: Math.max(...monitor.map((m) => m.dbConnections)),
        dbConnectionsEnd: last?.dbConnections,
      },
    },
    detail: { perMinute, monitor },
  };
}

async function dayclose(ctx: ScenarioContext) {
  const db = new Db({ connectionString: ctx.run.databaseUrl, appRole: 'bkl_app', max: 4 });
  const settings = new SettingsService(db);
  try {
    const centers = ctx.run.stations.map((s) => s.centerId);
    // Row-level security hides sessions outside the transaction's center scope.
    const openSessions = await withTransaction(
      db,
      scopeFor(centers, 'system:attendance'),
      async (tx) =>
        (
          await tx.query<{ n: number }>(
            `SELECT count(*)::int AS n FROM attendance_session WHERE state = 'open'`,
          )
        ).rows[0]!.n,
    );
    // Evaluated as at the next local day: every session opened today is due (BR-ATT-015).
    const now = new Date(Date.now() + 24 * 3600_000);
    const perCenter: number[] = [];
    let closed = 0;
    const t0 = performance.now();
    for (const centerId of centers) {
      const c0 = performance.now();
      const r = await sweepCenter(db, settings, centerId, now, { flagLongStays: false });
      await withTransaction(db, scopeFor([centerId], 'system:attendance'), async (tx) => {
        const cfg = await loadCenterConfig(tx, settings, centerId);
        return runIntegrityChecks(tx, settings, centerId, lastClosedDay(cfg, now), now);
      });
      closed += r.dayClosed;
      perCenter.push(performance.now() - c0);
    }
    const totalMs = performance.now() - t0;
    return {
      summary: {
        centers: centers.length,
        openSessionsBefore: openSessions,
        dayClosed: closed,
        totalS: Math.round(totalMs / 100) / 10,
        perCenterMs: summarise(perCenter),
        msPerClosedSession: closed ? Math.round((totalMs / closed) * 10) / 10 : null,
      },
      detail: {
        note: 'Runs sweepCenter + runIntegrityChecks per center (the attendance.day_close job body) against the scratch DB while the API is up.',
      },
    };
  } finally {
    await db.close();
  }
}

export async function runScenario(
  name: ScenarioName,
  ctx: ScenarioContext,
): Promise<ScenarioResult> {
  const secrets = await readSecrets(ctx.run);
  const startedAt = new Date().toISOString();
  let r: { summary: Record<string, unknown>; detail: Record<string, unknown> };
  switch (name) {
    case 'burst':
      r = await burst(ctx, secrets);
      break;
    case 'sync':
      r = await sync(ctx, secrets);
      break;
    case 'stress':
      r = await stress(ctx, secrets);
      break;
    case 'reads':
      r = await reads(ctx, secrets);
      break;
    case 'soak':
      r = await soak(ctx, secrets);
      break;
    case 'dayclose':
      r = await dayclose(ctx);
      break;
    case 'history': {
      const { leads } = await sessions(ctx, secrets);
      const to = dhakaDate(new Date());
      const from = dhakaDate(new Date(Date.now() - 364 * 86_400_000));
      r = await historyReads(leads, secrets, { from, to }, ctx.rounds ?? 10);
      break;
    }
    case 'lookup': {
      const { leads, tech } = await sessions(ctx, secrets);
      const rounds = ctx.rounds ?? 20;
      r = await credentialLookups(leads, secrets, ctx.run.databaseUrl, rounds, rounds);
      r.summary.serverHistogram = await serverHistogram(tech, '/api/v1/credentials/lookup');
      break;
    }
  }
  return { scenario: name, startedAt, machine: machine(), ...r };
}
