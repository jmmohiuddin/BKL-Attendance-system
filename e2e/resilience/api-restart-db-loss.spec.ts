import { expect, test } from '@playwright/test';
import { postScans, uuidV7, type ScanEnvelope } from '../../tools/testdata/src/api-load.ts';
import { dropScratchDatabase, startStack, type Stack } from './stack.ts';

/**
 * Server-side resilience (WP-G4, DOC-044; TEST-006 supporting): the API process crashes in the middle
 * of a station sync batch, PostgreSQL becomes unreachable and comes back, and the station clock is
 * wrong. Real processes and sockets: the API is SIGKILLed, the database link is cut at TCP level.
 * Results are attached as annotations and summarised in docs/qa/resilience-report.md.
 */

let stack: Stack;
let sequence = Math.floor(Date.now() / 1000) * 10;

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  test.setTimeout(240_000);
  stack = await startStack({ studentsPerCenter: 60 });
});

test.afterAll(async () => {
  await stack?.stop();
  await dropScratchDatabase();
});

function station(centerIndex = 0) {
  const c = stack.secrets.centers[centerIndex]!;
  return { center: c, device: c.devices[0]! };
}

function env(
  st: ReturnType<typeof station>,
  value: string,
  at: Date,
  offline = false,
): ScanEnvelope {
  return {
    event_id: uuidV7(at.getTime()),
    station_id: st.device.deviceId,
    occurred_at: at.toISOString(),
    sequence: sequence++,
    value,
    ...(offline ? { offline: true } : {}),
  };
}

const scan = (
  st: ReturnType<typeof station>,
  body: ScanEnvelope | { batch: ScanEnvelope[] },
  key: string,
) => postScans((u, i) => fetch(u, i), stack.edgeUrl, st.device.token, body, key);

async function rawCount(ids: string[]): Promise<number> {
  const r = await stack.db.query<{ n: number }>(
    'SELECT count(*)::int AS n FROM raw_scan_event WHERE scan_id = ANY($1::uuid[])',
    [ids],
  );
  return r.rows[0]!.n;
}

test('TC-RES-003 TC-RES-017 FR-099 NFR-013 API crash mid-batch: the replayed sync records every scan exactly once', async () => {
  test.setTimeout(300_000);
  const st = station(0);
  const codes = st.center.codes.map((c) => c.value);
  const iterations = 5;
  const perIteration = 11;
  const log: Array<Record<string, unknown>> = [];
  // Every scan of an iteration (arrival, repeat, departure 40 min later) must fall on ONE attendance
  // day: the day closes at local midnight (BR-ATT-015, day_close_local 00:00 Asia/Dhaka), and a
  // departure scan after the close is the next day's arrival. Start 3 h ago, but never before the
  // start of today; skip when today has not been long enough yet.
  const now = Date.now();
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(now);
  const dayStart = Date.parse(`${today}T00:00:00+06:00`);
  const base = Math.max(now - 3 * 3600_000, dayStart + 60_000);
  const lastScan = base + (iterations - 1) * 60_000 + 40 * 60_000 + perIteration * 1000;
  test.skip(
    lastScan > now - 60_000,
    'too close to the start of the attendance day (Asia/Dhaka midnight) for 40-minute visits',
  );
  for (let it = 0; it < iterations; it++) {
    const children = codes.slice(it * perIteration, (it + 1) * perIteration);
    const t0 = base + it * 60_000;
    const batch: ScanEnvelope[] = [];
    // Queued in capture order: arrivals, a repeat inside the guard, departures 40 min later.
    children.forEach((v, i) => batch.push(env(st, v, new Date(t0 + i * 1000), true)));
    children.forEach((v, i) => batch.push(env(st, v, new Date(t0 + 30_000 + i * 1000), true)));
    children.forEach((v, i) => batch.push(env(st, v, new Date(t0 + 40 * 60_000 + i * 1000), true)));
    const ids = batch.map((e) => e.event_id);
    const key = uuidV7();

    const inFlight = scan(st, { batch }, key);
    // 5-300 ms: before, during and after the envelopes' transactions commit.
    const killAfterMs = 5 + Math.floor(Math.random() * 300);
    await new Promise((r) => setTimeout(r, killAfterMs));
    await stack.api.kill('SIGKILL');
    const first = await inFlight;
    const committedBeforeReplay = await rawCount(ids);
    await stack.api.start();

    // The station's sync engine resends the same batch with the same keys and event ids.
    const replay = await scan(st, { batch }, key);
    expect(replay.status, replay.error).toBe(200);
    expect(replay.outcomes).toHaveLength(batch.length);
    if (first.status === 200) expect(replay.outcomes).toEqual(first.outcomes);
    const tally: Record<string, number> = {};
    for (const o of replay.outcomes) tally[o] = (tally[o] ?? 0) + 1;
    expect(tally, JSON.stringify(replay.outcomes)).toEqual({
      arrival: perIteration,
      ignored_repeat: perIteration,
      departure: perIteration,
    });

    // Exactly once in the ledger, one session per child, one arrival and one departure event each.
    expect(await rawCount(ids)).toBe(batch.length);
    const events = await stack.db.query<{ type: string; n: number }>(
      `SELECT type, count(*)::int AS n FROM attendance_event
        WHERE scan_id = ANY($1::uuid[]) AND status = 'effective' GROUP BY type ORDER BY type`,
      [ids],
    );
    expect(events.rows).toEqual([
      { type: 'arrival', n: perIteration },
      { type: 'departure', n: perIteration },
    ]);
    const sessions = await stack.db.query<{ student_id: string; n: number }>(
      `SELECT s.student_id, count(*)::int AS n FROM attendance_session s
        WHERE s.student_id IN (SELECT student_id FROM raw_scan_event WHERE scan_id = ANY($1::uuid[]))
          AND s.state <> 'voided'
        GROUP BY s.student_id`,
      [ids],
    );
    expect(sessions.rows).toHaveLength(perIteration);
    expect(sessions.rows.every((r) => r.n === 1)).toBe(true);
    log.push({
      iteration: it + 1,
      killAfterMs,
      firstAttempt: first.status === 200 ? 'answered' : `failed (${first.error ?? first.status})`,
      committedBeforeReplay,
      batch: batch.length,
    });
  }
  test.info().annotations.push({ type: 'kill-log', description: JSON.stringify(log) });
});

test('TC-RES-016 FR-099 NFR-014 a single online scan retried across an API restart is recorded once', async () => {
  const st = station(1);
  const value = st.center.codes[10]!.value;
  const e = env(st, value, new Date());
  const inFlight = scan(st, e, e.event_id);
  await stack.api.kill('SIGKILL');
  await inFlight;
  await stack.api.start();
  // Ten retries (sync retried "10 times"): every answer is the same recorded outcome.
  const answers = [];
  for (let i = 0; i < 10; i++) answers.push(await scan(st, e, e.event_id));
  expect(answers.every((a) => a.status === 200)).toBe(true);
  expect(new Set(answers.map((a) => a.outcomes[0])).size).toBe(1);
  expect(await rawCount([e.event_id])).toBe(1);
});

test('TC-INT-003 NFR-013 database link refused: 5xx problem without an outcome, recovery without an API restart', async () => {
  const st = station(1);
  const value = st.center.codes[0]!.value;
  const pid = stack.api.child!.pid;
  stack.pg.cut('refuse');
  const e = env(st, value, new Date());
  const t0 = performance.now();
  const down = await scan(st, e, e.event_id);
  const downMs = Math.round(performance.now() - t0);
  const ready = await fetch(`${stack.edgeUrl}/ready`);
  test.info().annotations.push({
    type: 'db-refused',
    description: JSON.stringify({
      status: down.status,
      title: down.error,
      ms: downMs,
      ready: ready.status,
    }),
  });
  expect(down.status).toBeGreaterThanOrEqual(500);
  expect(down.outcomes).toEqual([]);
  expect(ready.status).toBe(503);

  stack.pg.restore();
  // The pool reconnects by itself: same process, the queued scan is accepted on the next try.
  await expect
    .poll(async () => (await fetch(`${stack.edgeUrl}/ready`)).status, { timeout: 15_000 })
    .toBe(200);
  const up = await scan(st, e, e.event_id);
  expect(up.status, up.error).toBe(200);
  expect(up.outcomes).toEqual(['arrival']);
  expect(stack.api.child!.pid).toBe(pid);
  expect(await rawCount([e.event_id])).toBe(1);
});

test('API-002 DOC-039 §8 database unreachable is answered 503 service-unavailable with Retry-After', async () => {
  // DOC-039 §8 expects 429/503 under overload or outage so stations back off. Connection-level pg
  // errors (ECONNREFUSED, "Connection terminated", connect timeout) carry no SQLSTATE; since the
  // foundation fix (core/errors: database unavailability -> 503 with Retry-After) they are answered
  // 503 service-unavailable instead of 500 (resilience-report.md finding R-1, closed).
  const st = station(1);
  stack.pg.cut('refuse');
  try {
    const e = env(st, st.center.codes[20]!.value, new Date());
    const res = await fetch(`${stack.edgeUrl}/api/v1/scans`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${st.device.token}`,
        'content-type': 'application/json',
        'idempotency-key': e.event_id,
      },
      body: JSON.stringify(e),
    });
    expect(res.status).toBe(503);
    expect(res.headers.get('retry-after')).toMatch(/^\d+$/);
    expect(res.headers.get('content-type') ?? '').toContain('application/problem+json');
    const problem = (await res.json()) as { type?: string; status?: number };
    expect(problem.status).toBe(503);
  } finally {
    stack.pg.restore();
    await expect
      .poll(async () => (await fetch(`${stack.edgeUrl}/ready`)).status, { timeout: 15_000 })
      .toBe(200);
  }
});

test('TC-INT-003 NFR-013 database link black-holed: the scan fails within the pool timeout and recovers', async () => {
  test.setTimeout(120_000);
  const st = station(1);
  const value = st.center.codes[1]!.value;
  const pid = stack.api.child!.pid;
  stack.pg.cut('blackhole');
  const e = env(st, value, new Date());
  const t0 = performance.now();
  const down = await scan(st, e, e.event_id);
  const downMs = Math.round(performance.now() - t0);
  test.info().annotations.push({
    type: 'db-blackhole',
    description: JSON.stringify({ status: down.status, title: down.error, ms: downMs }),
  });
  expect(down.status).toBeGreaterThanOrEqual(500);
  expect(down.outcomes).toEqual([]);
  // Bounded by the pool's connection timeout (10 s) plus the request itself; never "recorded".
  expect(downMs).toBeLessThan(35_000);
  stack.pg.restore();
  await expect
    .poll(async () => (await fetch(`${stack.edgeUrl}/ready`)).status, { timeout: 20_000 })
    .toBe(200);
  const up = await scan(st, e, e.event_id);
  expect(up.status, up.error).toBe(200);
  expect(up.outcomes).toEqual(['arrival']);
  expect(stack.api.child!.pid).toBe(pid);
  expect(await rawCount([e.event_id])).toBe(1);
});

test('BR-ATT-031 BR-ATT-032 FR-008 a station clock 10 minutes fast is measured by the heartbeat and its scans are flagged', async () => {
  const st = station(1);
  const skewMs = 10 * 60_000;
  const hb = await fetch(`${stack.edgeUrl}/api/v1/devices/${st.device.deviceId}/heartbeat`, {
    method: 'POST',
    headers: { authorization: `Bearer ${st.device.token}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      app_version: 'resilience-test',
      queue_depth: 0,
      persistence_granted: true,
      scanner_mode: 'keyboard_wedge',
      readiness: 'ready',
      device_time: new Date(Date.now() + skewMs).toISOString(),
    }),
  });
  expect(hb.status).toBe(200);
  const offset = ((await hb.json()) as { clock_offset_s: number }).clock_offset_s;
  expect(Math.abs(offset - skewMs / 1000)).toBeLessThan(5);

  // Online scan stamped with the fast clock: flagged for review, never silently trusted.
  const fast = env(st, st.center.codes[2]!.value, new Date(Date.now() + skewMs));
  const r = await scan(st, fast, fast.event_id);
  expect(r.status, r.error).toBe(200);
  expect(r.outcomes).toEqual(['arrival']);
  const flagged = await stack.db.query<{ flags: string[]; clock_offset_s: number | null }>(
    `SELECT s.flags, e.clock_offset_s FROM raw_scan_event e
       JOIN attendance_session s ON s.arrival_event_id = e.attendance_event_id
      WHERE e.scan_id = $1`,
    [fast.event_id],
  );
  expect(flagged.rows[0]!.flags).toEqual(expect.arrayContaining(['clock_offset', 'needs_review']));

  // A queued offline scan captured "in the future" of the server clock is flagged as well.
  const future = env(st, st.center.codes[3]!.value, new Date(Date.now() + skewMs), true);
  const r2 = await scan(st, { batch: [future] }, uuidV7());
  expect(r2.status, r2.error).toBe(200);
  const f2 = await stack.db.query<{ flags: string[] }>(
    `SELECT s.flags FROM raw_scan_event e
       JOIN attendance_session s ON s.arrival_event_id = e.attendance_event_id
      WHERE e.scan_id = $1`,
    [future.event_id],
  );
  expect(f2.rows[0]!.flags).toEqual(expect.arrayContaining(['clock_offset', 'late_sync']));

  // Back within tolerance (BR-ATT-031, 60 s default): no clock flag.
  const hb2 = await fetch(`${stack.edgeUrl}/api/v1/devices/${st.device.deviceId}/heartbeat`, {
    method: 'POST',
    headers: { authorization: `Bearer ${st.device.token}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      app_version: 'resilience-test',
      queue_depth: 0,
      persistence_granted: true,
      scanner_mode: 'keyboard_wedge',
      readiness: 'ready',
      device_time: new Date().toISOString(),
    }),
  });
  expect(hb2.status).toBe(200);
  const ok = env(st, st.center.codes[4]!.value, new Date());
  const r3 = await scan(st, ok, ok.event_id);
  expect(r3.outcomes).toEqual(['arrival']);
  const f3 = await stack.db.query<{ flags: string[] }>(
    `SELECT s.flags FROM raw_scan_event e
       JOIN attendance_session s ON s.arrival_event_id = e.attendance_event_id
      WHERE e.scan_id = $1`,
    [ok.event_id],
  );
  expect(f3.rows[0]!.flags).not.toContain('clock_offset');
});
