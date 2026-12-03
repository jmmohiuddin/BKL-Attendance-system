import { parentPort, workerData } from 'node:worker_threads';

/**
 * Scan load worker (worker_threads): sends a precomputed plan of station scans OPEN-LOOP - every scan
 * leaves at its scheduled time whether or not earlier ones have answered - so a slow server shows up
 * as latency instead of a lower request rate (no coordinated omission). Uses the real station contract
 * (POST /api/v1/scans, device bearer credential, Idempotency-Key = event_id or batch id).
 */

export interface PlannedScan {
  /** Send time, ms after the plan start. */
  atMs: number;
  token: string;
  idempotencyKey: string;
  centerId: string;
  /** JSON body (single envelope or {batch}). */
  body: string;
  /** Batch requests are sent one after another per station (as the station's sync does). */
  sequential?: boolean;
}

export interface ScanSample {
  atMs: number;
  centerId: string;
  latencyMs: number;
  status: number;
  /** Lateness of the send against its schedule (load generator saturation check). */
  lagMs: number;
  outcomes: string[];
  error?: string;
}

interface Input {
  apiUrl: string;
  startEpochMs: number;
  plan: PlannedScan[];
}

const input = workerData as Input;

async function send(p: PlannedScan, startPerf: number): Promise<ScanSample> {
  const due = startPerf + p.atMs;
  const t0 = performance.now();
  try {
    const res = await fetch(`${input.apiUrl}/api/v1/scans`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${p.token}`,
        'content-type': 'application/json',
        'idempotency-key': p.idempotencyKey,
      },
      body: p.body,
    });
    const text = await res.text();
    const latencyMs = performance.now() - t0;
    let outcomes: string[] = [];
    let error: string | undefined;
    try {
      const j = JSON.parse(text) as {
        outcome?: string;
        results?: Array<{ outcome: string }>;
        title?: string;
      };
      if (res.status === 200) {
        outcomes = j.results ? j.results.map((r) => r.outcome) : [j.outcome ?? '?'];
      } else error = j.title ?? `HTTP ${res.status}`;
    } catch {
      error = `HTTP ${res.status}`;
    }
    return {
      atMs: p.atMs,
      centerId: p.centerId,
      latencyMs,
      status: res.status,
      lagMs: t0 - due,
      outcomes,
      ...(error ? { error } : {}),
    };
  } catch (err) {
    return {
      atMs: p.atMs,
      centerId: p.centerId,
      latencyMs: performance.now() - t0,
      status: 0,
      lagMs: t0 - due,
      outcomes: [],
      error: err instanceof Error ? err.message : 'network error',
    };
  }
}

async function main(): Promise<void> {
  // Align every worker on the same wall-clock start.
  const wait = input.startEpochMs - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  const startPerf = performance.now();
  const samples: ScanSample[] = [];
  const inflight: Array<Promise<void>> = [];
  const chains = new Map<string, Promise<void>>();
  for (const p of input.plan) {
    const delay = startPerf + p.atMs - performance.now();
    if (delay > 1) await new Promise((r) => setTimeout(r, delay));
    if (p.sequential) {
      const prev = chains.get(p.token) ?? Promise.resolve();
      const next = prev.then(async () => {
        samples.push(await send(p, startPerf));
      });
      chains.set(p.token, next);
      inflight.push(next);
    } else {
      inflight.push(send(p, startPerf).then((s) => void samples.push(s)));
    }
  }
  await Promise.all(inflight);
  parentPort!.postMessage({ samples });
}

void main();
