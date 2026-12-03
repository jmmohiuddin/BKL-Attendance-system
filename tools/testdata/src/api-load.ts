import { randomBytes } from 'node:crypto';
import type { RunSecrets } from './generate.ts';
import { Rng } from './rng.ts';
import { assertSafeTarget } from './safety.ts';

/**
 * Scans through the REAL API (station contract, INTEGRATION_CONTRACTS §5): device bearer token,
 * Idempotency-Key = event_id, UUIDv7 event ids, per-device sequence numbers.
 *
 *  - `scriptedDay` (DOC-035 D-2): a day of scans per center - earlier visits synced late as an offline
 *    batch (arrival, repeat inside the guard, departure), children still inside, unknown codes,
 *    revoked/inactive codes and a test-card readiness check - with the expected outcome of each.
 *  - `burst` (DOC-039 PERF-02 H-2, PERF-08 H-5): N arrivals per center within a window, all centers at
 *    once, measuring server latency (p50/p95/p99) against NFR-003 (p95 <= 200 ms, p99 <= 500 ms).
 */

export type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

export interface ScanEnvelope {
  event_id: string;
  station_id: string;
  occurred_at: string;
  sequence: number;
  value: string;
  offline?: boolean;
}

export function uuidV7(epochMs: number = Date.now()): string {
  const b = randomBytes(16);
  b.writeUIntBE(Math.floor(epochMs), 0, 6);
  b[6] = (b[6]! & 0x0f) | 0x70;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const h = b.toString('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** Contiguous per-device sequence numbers for one run (station counters start where they like). */
export class SequenceSource {
  private readonly next = new Map<string, number>();
  private readonly base: number;
  constructor(base: number = Math.floor(Date.now() / 1000) * 1000) {
    this.base = base;
  }
  take(deviceId: string): number {
    const n = this.next.get(deviceId) ?? this.base;
    this.next.set(deviceId, n + 1);
    return n;
  }
}

export interface ScanCallResult {
  status: number;
  latencyMs: number;
  outcomes: string[];
  error?: string;
}

export async function postScans(
  fetchImpl: FetchLike,
  apiUrl: string,
  token: string,
  body: ScanEnvelope | { batch: ScanEnvelope[] },
  idempotencyKey: string,
): Promise<ScanCallResult> {
  const t0 = performance.now();
  try {
    const res = await fetchImpl(`${apiUrl.replace(/\/+$/, '')}/api/v1/scans`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
        'idempotency-key': idempotencyKey,
      },
      body: JSON.stringify(body),
    });
    const text = await res.text();
    const latencyMs = performance.now() - t0;
    if (res.status !== 200) {
      // problem+json title only: never echo values or tokens.
      let title = `HTTP ${res.status}`;
      try {
        title = (JSON.parse(text) as { title?: string }).title ?? title;
      } catch {
        // non-JSON error body
      }
      return { status: res.status, latencyMs, outcomes: [], error: title };
    }
    const json = JSON.parse(text) as { outcome?: string; results?: Array<{ outcome: string }> };
    const outcomes = json.results ? json.results.map((r) => r.outcome) : [json.outcome ?? '?'];
    return { status: res.status, latencyMs, outcomes };
  } catch (err) {
    return {
      status: 0,
      latencyMs: performance.now() - t0,
      outcomes: [],
      error: err instanceof Error ? err.message : 'network error',
    };
  }
}

export interface LatencySummary {
  count: number;
  p50: number;
  p95: number;
  p99: number;
  max: number;
  mean: number;
}

export function percentile(sorted: readonly number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx]!;
}

export function summarise(latencies: readonly number[]): LatencySummary {
  const s = [...latencies].sort((a, b) => a - b);
  const r = (v: number) => Math.round(v * 10) / 10;
  return {
    count: s.length,
    p50: r(percentile(s, 50)),
    p95: r(percentile(s, 95)),
    p99: r(percentile(s, 99)),
    max: r(s[s.length - 1] ?? 0),
    mean: r(s.length ? s.reduce((a, b) => a + b, 0) / s.length : 0),
  };
}

function tally(results: readonly ScanCallResult[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const r of results) {
    if (r.error) out[`error:${r.error}`] = (out[`error:${r.error}`] ?? 0) + 1;
    for (const o of r.outcomes) out[o] = (out[o] ?? 0) + 1;
  }
  return out;
}

// --- scripted day (D-2) ---------------------------------------------------------------------------

export interface ScriptedDayOptions {
  apiUrl: string;
  secrets: RunSecrets;
  seed?: string;
  /** Visits per center synced as an offline batch (earlier the same business day). */
  visitsPerCenter?: number;
  /** Children who arrive now and stay (present list). */
  presentPerCenter?: number;
  now?: Date;
  /** Time zone of the centers' business day (day close at local midnight, BR-ATT-015). */
  timeZone?: string;
  fetchImpl?: FetchLike;
  env?: NodeJS.ProcessEnv;
}

export interface ScriptedDayReport {
  centers: number;
  requests: number;
  expected: Record<string, number>;
  actual: Record<string, number>;
  mismatches: Array<{ center: string; expected: string; actual: string }>;
  latency: LatencySummary;
}

/** Earliest offline arrival of the scripted day, in minutes before the visits' clock. */
const VISIT_LOOKBACK_MIN = 240;

/** Start (UTC instant) of the local calendar day containing `at` in `timeZone`. */
export function localDayStart(at: Date, timeZone: string): Date {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(at);
  const n = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  const localMs = Date.UTC(
    n('year'),
    n('month') - 1,
    n('day'),
    n('hour'),
    n('minute'),
    n('second'),
  );
  const offsetMs = localMs - Math.floor(at.getTime() / 1000) * 1000;
  return new Date(Date.UTC(n('year'), n('month') - 1, n('day')) - offsetMs);
}

/**
 * Clock the scripted day's offline visits are placed against (TC-TEST-006). Visits lie up to
 * VISIT_LOOKBACK_MIN minutes before it and must all fall on ONE business day: a departure after the
 * local day close is the next day's arrival. Normally that is `now`; early in the local day (about
 * 00:00-04:01 Asia/Dhaka) there is not enough of today behind `now`, so the visits are placed on the
 * previous business day, ending one minute before its close (synced late, as a station that was
 * offline overnight would).
 */
export function scriptedVisitClock(now: Date, timeZone = 'Asia/Dhaka'): Date {
  const dayStart = localDayStart(now, timeZone).getTime();
  const earliest = now.getTime() - (VISIT_LOOKBACK_MIN + 1) * 60_000;
  return earliest >= dayStart ? now : new Date(dayStart - 60_000);
}

export async function scriptedDay(opts: ScriptedDayOptions): Promise<ScriptedDayReport> {
  assertSafeTarget({ apiUrl: opts.apiUrl }, opts.env);
  const fetchImpl = opts.fetchImpl ?? fetch;
  const now = opts.now ?? new Date();
  const visitClock = scriptedVisitClock(now, opts.timeZone);
  const rng = new Rng(opts.seed ?? 'scripted-day', now.toISOString().slice(0, 10));
  const seq = new SequenceSource();
  const expected: Record<string, number> = {};
  const actual: Record<string, number> = {};
  const mismatches: ScriptedDayReport['mismatches'] = [];
  const latencies: number[] = [];
  let requests = 0;
  const expect = (center: string, want: string[], got: ScanCallResult) => {
    requests++;
    latencies.push(got.latencyMs);
    for (const w of want) expected[w] = (expected[w] ?? 0) + 1;
    const outs = got.error ? [`error:${got.error}`] : got.outcomes;
    for (const o of outs) actual[o] = (actual[o] ?? 0) + 1;
    want.forEach((w, i) => {
      if (outs[i] !== w) mismatches.push({ center, expected: w, actual: outs[i] ?? 'none' });
    });
  };

  for (const c of opts.secrets.centers) {
    const device = c.devices[0];
    if (!device) continue;
    const codes = [...c.codes];
    const visits = Math.min(opts.visitsPerCenter ?? 10, Math.max(0, codes.length - 2));
    const present = Math.min(opts.presentPerCenter ?? 2, Math.max(0, codes.length - visits));
    const env = (value: string, at: Date, offline = false): ScanEnvelope => ({
      event_id: uuidV7(at.getTime()),
      station_id: device.deviceId,
      occurred_at: at.toISOString(),
      sequence: seq.take(device.deviceId),
      value,
      ...(offline ? { offline: true } : {}),
    });

    // Earlier visits of one business day, synced late in capture order (offline queue, FR-098).
    const batch: ScanEnvelope[] = [];
    const want: string[] = [];
    const scans: Array<{ at: Date; value: string; want: string }> = [];
    for (let i = 0; i < visits; i++) {
      const code = codes[i]!;
      const arrival = new Date(visitClock.getTime() - rng.int(130, VISIT_LOOKBACK_MIN) * 60_000);
      const departure = new Date(arrival.getTime() + rng.int(30, 60) * 60_000);
      scans.push({ at: arrival, value: code.value, want: 'arrival' });
      if (i % 3 === 0) {
        scans.push({
          at: new Date(arrival.getTime() + rng.int(5, 200) * 1000),
          value: code.value,
          want: 'ignored_repeat',
        });
      }
      scans.push({ at: departure, value: code.value, want: 'departure' });
    }
    scans.sort((a, b) => a.at.getTime() - b.at.getTime());
    for (const s of scans) {
      batch.push(env(s.value, s.at, true));
      want.push(s.want);
    }
    for (let start = 0; start < batch.length; start += 100) {
      const chunk = batch.slice(start, start + 100);
      expect(
        c.code,
        want.slice(start, start + 100),
        await postScans(fetchImpl, opts.apiUrl, device.token, { batch: chunk }, uuidV7()),
      );
    }

    // Online: arrivals now (children inside), unknown codes, rejected codes, test card.
    for (let i = 0; i < present; i++) {
      const e = env(codes[visits + i]!.value, new Date());
      expect(
        c.code,
        ['arrival'],
        await postScans(fetchImpl, opts.apiUrl, device.token, e, e.event_id),
      );
    }
    for (let i = 0; i < 2; i++) {
      const e = env(`XQ${randomBytes(5).toString('hex').toUpperCase()}`, new Date());
      expect(
        c.code,
        ['unknown'],
        await postScans(fetchImpl, opts.apiUrl, device.token, e, e.event_id),
      );
    }
    for (const r of c.rejectCodes) {
      const e = env(r.value, new Date());
      expect(
        c.code,
        [r.expect],
        await postScans(fetchImpl, opts.apiUrl, device.token, e, e.event_id),
      );
    }
    const card = env(c.testCard, new Date());
    expect(
      c.code,
      ['ignored_repeat'],
      await postScans(fetchImpl, opts.apiUrl, device.token, card, card.event_id),
    );
  }
  return {
    centers: opts.secrets.centers.length,
    requests,
    expected,
    actual,
    mismatches,
    latency: summarise(latencies),
  };
}

// --- burst (H-2 / H-5) ----------------------------------------------------------------------------

export interface BurstOptions {
  apiUrl: string;
  secrets: RunSecrets;
  /** Centers taking part (default all). H-5 = 50 centers opening together. */
  centers?: number;
  /** Arrivals per center (H-2: 20). */
  arrivalsPerCenter?: number;
  /** Spread of the arrivals in seconds (H-2: 600). 0 = all at once (stress). */
  windowS?: number;
  /** Skip the first N codes of each center (codes already used today by an earlier run). */
  codeOffset?: number;
  seed?: string;
  fetchImpl?: FetchLike;
  env?: NodeJS.ProcessEnv;
}

export interface BurstReport {
  centers: number;
  requests: number;
  wallClockS: number;
  throughputPerS: number;
  outcomes: Record<string, number>;
  latency: LatencySummary;
  /** NFR-003 API response p95 <= 200 ms, p99 <= 500 ms (provisional, DOC-039 §4). */
  nfr003: { p95Ok: boolean; p99Ok: boolean };
}

export async function burst(opts: BurstOptions): Promise<BurstReport> {
  assertSafeTarget({ apiUrl: opts.apiUrl }, opts.env);
  const fetchImpl = opts.fetchImpl ?? fetch;
  const rng = new Rng(opts.seed ?? 'burst', String(Date.now()));
  const seq = new SequenceSource();
  const perCenter = opts.arrivalsPerCenter ?? 20;
  const windowMs = (opts.windowS ?? 600) * 1000;
  const offset = opts.codeOffset ?? 0;
  const centers = opts.secrets.centers.slice(0, opts.centers ?? opts.secrets.centers.length);
  const t0 = performance.now();
  const tasks: Array<Promise<ScanCallResult>> = [];
  for (const c of centers) {
    const codes = c.codes.slice(offset, offset + perCenter);
    codes.forEach((code, i) => {
      const device = c.devices[i % c.devices.length]!;
      const delay = windowMs > 0 ? rng.int(0, windowMs) : 0;
      tasks.push(
        new Promise<ScanCallResult>((resolve) => {
          setTimeout(() => {
            const e: ScanEnvelope = {
              event_id: uuidV7(),
              station_id: device.deviceId,
              occurred_at: new Date().toISOString(),
              sequence: seq.take(device.deviceId),
              value: code.value,
            };
            void postScans(fetchImpl, opts.apiUrl, device.token, e, e.event_id).then(resolve);
          }, delay);
        }),
      );
    });
  }
  const results = await Promise.all(tasks);
  const wallClockS = (performance.now() - t0) / 1000;
  const latency = summarise(results.map((r) => r.latencyMs));
  return {
    centers: centers.length,
    requests: results.length,
    wallClockS: Math.round(wallClockS * 100) / 100,
    throughputPerS: Math.round((results.length / Math.max(wallClockS, 0.001)) * 10) / 10,
    outcomes: tally(results),
    latency,
    nfr003: { p95Ok: latency.p95 <= 200, p99Ok: latency.p99 <= 500 },
  };
}
