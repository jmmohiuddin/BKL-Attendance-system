import { execFileSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, expect, test, type BrowserContext, type Page } from '@playwright/test';
import { bn } from '../../packages/contracts/src/i18n/bn.ts';
import { account } from '../../tools/perf/src/setup.ts';
import { signIn } from '../../tools/perf/src/staff.ts';
import { dropScratchDatabase, RES_DIR, startStack, type Stack } from './stack.ts';

/**
 * Station resilience against the REAL API (WP-G4, DOC-044; TEST-006, NFR-013, NFR-024, FR-096..FR-099):
 * the kiosk PWA (production build, served by the stack's edge) is enrolled through the API, loses its
 * network (every /api request aborted at the browser), is restarted with scans in its queue (page
 * reload and full browser kill with the same profile) and syncs when the network returns.
 *
 * "Power cut" here is a SIGKILL of the whole Chromium process tree with a persistent profile: the
 * browser gets no chance to flush or unload. The operating system's page cache survives (a real power
 * cut also loses it), so the hardware bench (TC-RES-004..006 on HIL) remains required; see
 * docs/qa/resilience-report.md.
 */

const PIN = '482913';
let stack: Stack;

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  test.setTimeout(240_000);
  stack = await startStack({ studentsPerCenter: 60 });
});

test.afterAll(async () => {
  await stack?.stop();
  await dropScratchDatabase();
});

async function launch(dir: string): Promise<{ context: BrowserContext; page: Page }> {
  const context = await chromium.launchPersistentContext(dir, {
    baseURL: stack.edgeUrl,
    serviceWorkers: 'block',
    viewport: { width: 1280, height: 800 },
    locale: 'en-GB',
    timezoneId: 'Asia/Dhaka',
  });
  const page = context.pages()[0] ?? (await context.newPage());
  return { context, page };
}

/** SIGKILL the Chromium main process of a persistent profile (no unload, no flush). */
async function powerCut(context: BrowserContext, dir: string): Promise<void> {
  const ps = execFileSync('ps', ['-eo', 'pid=,args='], { encoding: 'utf8' });
  const main = ps
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.includes(`--user-data-dir=${dir}`) && !l.includes('--type='))
    .map((l) => Number(l.split(/\s+/)[0]));
  expect(main.length).toBeGreaterThan(0);
  for (const pid of main) {
    try {
      process.kill(pid, 'SIGKILL');
    } catch {
      // already gone
    }
  }
  await context.close().catch(() => undefined);
}

async function pairingCode(centerId: string): Promise<string> {
  const hq = await signIn(stack.edgeUrl, account(stack.secrets, 'hq_admin'));
  const r = await hq.post('/api/v1/devices/enrolment', {
    center_id: centerId,
    label: `Resilience ${Date.now().toString(36).slice(-6)}`,
  });
  expect(r.status).toBe(201);
  return (r.body as { pairing_code: string }).pairing_code;
}

async function enrol(page: Page, centerId: string): Promise<void> {
  const code = await pairingCode(centerId);
  await page.goto('/station/');
  await expect(page.getByRole('heading', { name: bn['stn.enrol.title'] })).toBeVisible();
  await page.getByLabel(bn['stn.enrol.code']).fill(code);
  await page.getByLabel(bn['stn.enrol.pin']).fill(PIN);
  await page.getByLabel(bn['stn.enrol.pin_again']).fill(PIN);
  await page.getByRole('button', { name: bn['stn.enrol.submit'] }).click();
  await ready(page);
}

async function ready(page: Page): Promise<void> {
  await expect(page.locator('main[data-screen="S1"], main[data-screen="S12"]')).toBeVisible({
    timeout: 20_000,
  });
}

/** Keyboard-wedge scanner: a fast burst of characters ending with Enter. */
async function scan(page: Page, value: string): Promise<void> {
  await page.keyboard.type(value, { delay: 3 });
  await page.keyboard.press('Enter');
}

const CONFIRMED = 'main[data-screen="S3"], main[data-screen="S4"], main[data-screen="S5"]';

async function goOffline(context: BrowserContext): Promise<void> {
  await context.route('**/api/**', (route) => route.abort('internetdisconnected'));
}

async function goOnline(context: BrowserContext, page: Page): Promise<void> {
  await context.unrouteAll({ behavior: 'ignoreErrors' });
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
}

interface OutboxRow {
  event_id: string;
  value: string;
  state: string;
  offline: boolean;
}

async function outbox(page: Page): Promise<OutboxRow[]> {
  return page.evaluate(
    () =>
      new Promise<OutboxRow[]>((resolve, reject) => {
        const open = indexedDB.open('bkl-station');
        open.onerror = () => reject(new Error('idb open failed'));
        open.onsuccess = () => {
          const db = open.result;
          const all = db.transaction('outbox').objectStore('outbox').getAll();
          all.onsuccess = () => {
            resolve(
              (all.result as OutboxRow[]).map((r) => ({
                event_id: r.event_id,
                value: r.value,
                state: r.state,
                offline: r.offline,
              })),
            );
            db.close();
          };
          all.onerror = () => reject(new Error('idb read failed'));
        };
      }),
  );
}

async function serverScans(
  eventIds: string[],
): Promise<Map<string, { outcome: string; offline: boolean }>> {
  const r = await stack.db.query<{ scan_id: string; outcome: string; offline: boolean }>(
    'SELECT scan_id, outcome, offline FROM raw_scan_event WHERE scan_id = ANY($1::uuid[])',
    [eventIds],
  );
  return new Map(r.rows.map((x) => [x.scan_id, { outcome: x.outcome, offline: x.offline }]));
}

test('TC-OFF-001 TC-RES-007 TC-INT-007 TC-E2E-007 FR-096 FR-099 NFR-030: offline scans are confirmed from the queue, survive a restart and sync once', async () => {
  test.setTimeout(180_000);
  const dir = await mkdtemp(join(RES_DIR, 'profile-'));
  const center = stack.secrets.centers[1]!;
  let { context, page } = await launch(dir);
  try {
    await enrol(page, center.centerId);
    await page.waitForTimeout(1500); // roster cached for offline resolution

    await goOffline(context);
    const first = center.codes.slice(0, 5).map((c) => c.value);
    for (const v of first) {
      await scan(page, v);
      await expect(page.locator(CONFIRMED)).toBeVisible();
      await expect(
        page.getByRole('img', { name: bn['stn.indicator.saved_on_station'] }),
      ).toBeVisible();
      await ready(page);
    }
    // Station restart with the queue still waiting (TC-CHD-011, FR-008): reload while offline.
    await page.reload();
    await ready(page);
    const afterReload = await outbox(page);
    expect(afterReload.filter((r) => first.includes(r.value))).toHaveLength(5);
    // Browser restart (TC-RES-002): close and reopen the same profile, still offline.
    await context.close();
    ({ context, page } = await launch(dir));
    await goOffline(context);
    await page.goto('/station/');
    await ready(page);
    const second = center.codes.slice(5, 7).map((c) => c.value);
    for (const v of second) {
      await scan(page, v);
      await expect(page.locator(CONFIRMED)).toBeVisible();
      await ready(page);
    }
    const queued = await outbox(page);
    expect(queued).toHaveLength(7);
    expect(await serverScans(queued.map((q) => q.event_id))).toHaveProperty('size', 0);

    // Network back: everything reaches the server once, marked as captured offline (late sync).
    await goOnline(context, page);
    await expect
      .poll(async () => (await serverScans(queued.map((q) => q.event_id))).size, {
        timeout: 60_000,
      })
      .toBe(7);
    const recorded = await serverScans(queued.map((q) => q.event_id));
    expect([...recorded.values()].every((r) => r.outcome === 'arrival' && r.offline)).toBe(true);
    await expect(page.getByRole('img', { name: bn['stn.indicator.saved_on_station'] })).toHaveCount(
      0,
      {
        timeout: 30_000,
      },
    );
    const after = await stack.db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM attendance_session s
        WHERE s.center_id = $1 AND s.state = 'open'`,
      [center.centerId],
    );
    expect(after.rows[0]!.n).toBeGreaterThanOrEqual(7);
  } finally {
    await context.close().catch(() => undefined);
    await rm(dir, { recursive: true, force: true });
  }
});

test('TC-RES-016 TC-RES-017 FR-099 NFR-014 a sync whose answer is lost after the server committed is resent and recorded once', async () => {
  test.setTimeout(180_000);
  const dir = await mkdtemp(join(RES_DIR, 'profile-'));
  const center = stack.secrets.centers[1]!;
  const { context, page } = await launch(dir);
  try {
    await enrol(page, center.centerId);
    await page.waitForTimeout(1500);
    await goOffline(context);
    const values = center.codes.slice(10, 16).map((c) => c.value);
    for (const v of values) {
      await scan(page, v);
      await expect(page.locator(CONFIRMED)).toBeVisible();
      await ready(page);
    }
    const queued = await outbox(page);
    // The first sync attempts reach the server, but the answer is lost on the way back (the
    // connection drops after the commit) - three times in a row.
    let dropped = 0;
    await context.unrouteAll({ behavior: 'ignoreErrors' });
    await context.route('**/api/v1/scans', async (route) => {
      if (dropped < 3) {
        dropped++;
        await route.fetch();
        return route.abort('connectionreset');
      }
      return route.continue();
    });
    // After the offline period the engine's backoff can already be at its 60 s cap; an `online`
    // event (as the browser fires when the link returns) starts a pass at once, so the test nudges
    // instead of waiting out each backoff step. The resend itself is the engine's own.
    const nudge = () => page.evaluate(() => window.dispatchEvent(new Event('online')));
    await expect
      .poll(
        async () => {
          await nudge();
          return dropped;
        },
        { timeout: 120_000, intervals: [2_000] },
      )
      .toBe(3);
    await expect
      .poll(
        async () => {
          await nudge();
          return (await outbox(page)).filter((r) => r.state === 'pending').length;
        },
        { timeout: 120_000, intervals: [2_000] },
      )
      .toBe(0);
    const recorded = await serverScans(queued.map((q) => q.event_id));
    expect(recorded.size).toBe(6);
    const sessions = await stack.db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM raw_scan_event WHERE scan_id = ANY($1::uuid[])`,
      [queued.map((q) => q.event_id)],
    );
    expect(sessions.rows[0]!.n).toBe(6);
  } finally {
    await context.close().catch(() => undefined);
    await rm(dir, { recursive: true, force: true });
  }
});

test('TC-RES-005 TC-RES-006 TEST-006 NFR-013 NFR-024 power cut during the write and within 1 s after confirmation (20 times each): zero confirmed-but-missing', async () => {
  test.setTimeout(600_000);
  const dir = await mkdtemp(join(RES_DIR, 'profile-'));
  const center = stack.secrets.centers[0]!;
  let { context, page } = await launch(dir);
  const trials: Array<{
    kind: 'during_write' | 'after_confirm';
    value: string;
    confirmed: boolean;
    delayMs: number;
  }> = [];
  try {
    await enrol(page, center.centerId);
    await page.waitForTimeout(1500);
    for (let i = 0; i < 40; i++) {
      const kind = i < 20 ? 'during_write' : 'after_confirm';
      const value = center.codes[i]!.value;
      await goOffline(context);
      await ready(page);
      let confirmed = false;
      let delayMs: number;
      if (kind === 'during_write') {
        // Cut 0-60 ms after the Enter key: inside the strict IndexedDB write and its commit.
        delayMs = Math.floor(Math.random() * 60);
        await scan(page, value);
        const deadline = Date.now() + delayMs;
        while (Date.now() < deadline) {
          if (
            await page
              .locator(CONFIRMED)
              .isVisible()
              .catch(() => false)
          )
            confirmed = true;
        }
        confirmed ||= await page
          .locator(CONFIRMED)
          .isVisible()
          .catch(() => false);
      } else {
        // Cut within 1 s after the child saw the confirmation.
        delayMs = Math.floor(Math.random() * 1000);
        await scan(page, value);
        await expect(page.locator(CONFIRMED)).toBeVisible();
        confirmed = true;
        await page.waitForTimeout(delayMs);
      }
      await powerCut(context, dir);
      trials.push({ kind, value, confirmed, delayMs });
      ({ context, page } = await launch(dir));
      await page.goto('/station/');
      await ready(page);
      // After the restart the queue holds every confirmed scan (state rebuilt, FR-008).
      const q = await outbox(page);
      for (const t of trials.filter((x) => x.confirmed)) {
        expect(
          q.some((r) => r.value === t.value),
          `trial ${t.kind} ${t.delayMs} ms`,
        ).toBe(true);
      }
    }
    // Power back with network: the queue syncs and the server holds every confirmed scan once.
    await goOnline(context, page);
    const q = await outbox(page);
    await expect
      .poll(async () => (await serverScans(q.map((r) => r.event_id))).size, { timeout: 120_000 })
      .toBe(q.length);
    const byValue = new Map<string, number>();
    for (const r of q) byValue.set(r.value, (byValue.get(r.value) ?? 0) + 1);
    const missing = trials.filter((t) => t.confirmed && !byValue.has(t.value));
    const duplicated = [...byValue.values()].filter((n) => n > 1).length;
    test.info().annotations.push({
      type: 'power-cut',
      description: JSON.stringify({
        trials: trials.length,
        duringWrite: {
          total: 20,
          confirmedBeforeCut: trials.filter((t) => t.kind === 'during_write' && t.confirmed).length,
          keptUnconfirmed: trials.filter(
            (t) => t.kind === 'during_write' && !t.confirmed && byValue.has(t.value),
          ).length,
        },
        afterConfirm: {
          total: 20,
          confirmed: trials.filter((t) => t.kind === 'after_confirm').length,
        },
        recordedOnServer: q.length,
        confirmedButMissing: missing.length,
        duplicated,
      }),
    });
    expect(missing).toEqual([]);
    expect(duplicated).toBe(0);
    const raw = await stack.db.query<{ n: number }>(
      'SELECT count(*)::int AS n FROM raw_scan_event WHERE scan_id = ANY($1::uuid[])',
      [q.map((r) => r.event_id)],
    );
    expect(raw.rows[0]!.n).toBe(q.length);
  } finally {
    await context.close().catch(() => undefined);
    await rm(dir, { recursive: true, force: true });
  }
});

/** In-page probe: Enter keydown time and the time each result screen appears (page clock). */
async function installTimingProbe(context: BrowserContext): Promise<void> {
  await context.addInitScript(() => {
    const w = window as unknown as { __bklTiming: { enter: number[]; result: number[] } };
    w.__bklTiming = { enter: [], result: [] };
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Enter') w.__bklTiming.enter.push(performance.now());
      },
      true,
    );
    let last = '';
    new MutationObserver(() => {
      const screen = document.querySelector('main[data-screen]')?.getAttribute('data-screen') ?? '';
      if (screen !== last && ['S3', 'S4', 'S5', 'S6', 'S9'].includes(screen)) {
        w.__bklTiming.result.push(performance.now());
      }
      last = screen;
    }).observe(document.documentElement, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['data-screen'],
    });
  });
}

function percentiles(values: number[]): { p50: number; p95: number; p99: number; max: number } {
  const s = [...values].sort((a, b) => a - b);
  const at = (p: number) => s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)]!;
  const r = (v: number) => Math.round(v);
  return { p50: r(at(50)), p95: r(at(95)), p99: r(at(99)), max: r(s[s.length - 1]!) };
}

test('TC-PERF-001 NFR-001 NFR-002 30 consecutive scans at one station: capture to confirmation, online and from the queue', async () => {
  test.setTimeout(300_000);
  const dir = await mkdtemp(join(RES_DIR, 'profile-'));
  const center = stack.secrets.centers[1]!;
  const { context, page } = await launch(dir);
  await installTimingProbe(context);
  try {
    await enrol(page, center.centerId);
    await page.waitForTimeout(1500);
    const values = center.codes.slice(20, 50).map((c) => c.value);
    const measure = async (): Promise<number[]> => {
      await page.evaluate(() => {
        const w = window as unknown as { __bklTiming: { enter: number[]; result: number[] } };
        w.__bklTiming.enter = [];
        w.__bklTiming.result = [];
      });
      for (const v of values) {
        await scan(page, v);
        await expect(page.locator(CONFIRMED)).toBeVisible();
        await ready(page);
      }
      const t = await page.evaluate(
        () => (window as unknown as { __bklTiming: { enter: number[]; result: number[] } }).__bklTiming,
      );
      expect(t.enter).toHaveLength(values.length);
      expect(t.result).toHaveLength(values.length);
      return t.enter.map((e, i) => t.result[i]! - e);
    };
    const online = percentiles(await measure());
    await goOffline(context);
    // The first offline scan discovers the outage; the station then confirms from its queue.
    const offline = percentiles(await measure());
    test.info().annotations.push({
      type: 'confirmation-ms',
      description: JSON.stringify({ online, offline }),
    });
    // NFR-001 (online, server answer): p95 <= 1.0 s, p99 <= 2.0 s without the WAN leg (local stack).
    expect(online.p95).toBeLessThanOrEqual(1000);
    expect(online.p99).toBeLessThanOrEqual(2000);
    await goOnline(context, page);
  } finally {
    await context.close().catch(() => undefined);
    await rm(dir, { recursive: true, force: true });
  }
});
