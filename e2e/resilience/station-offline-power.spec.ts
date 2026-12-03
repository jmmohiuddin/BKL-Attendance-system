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

/** Called (once per armed trial) when the station starts its outbox write; see installWriteHook. */
let onOutboxWrite: (() => void) | null = null;

async function launch(dir: string): Promise<{ context: BrowserContext; page: Page }> {
  const context = await chromium.launchPersistentContext(dir, {
    baseURL: stack.edgeUrl,
    serviceWorkers: 'block',
    viewport: { width: 1280, height: 800 },
    locale: 'en-GB',
    timezoneId: 'Asia/Dhaka',
  });
  await installWriteHook(context);
  const page = context.pages()[0] ?? (await context.newPage());
  return { context, page };
}

/**
 * Test hook for "power cut during the write" (TC-RES-005 names a test hook). When armed in the page
 * (`__bklHoldWrites = true`), the next IndexedDB `add` to the outbox reports to the test at once, and
 * the `complete` event of readwrite transactions on the outbox reaches the app only after
 * WRITE_HOLD_MS. The cut therefore always lands after the station started its write and before it
 * learned the write committed, i.e. before any confirmation could be shown. Whether the browser had
 * already committed the record when it was killed varies; both are allowed (kept-unconfirmed or
 * lost-unconfirmed), never confirmed-and-lost. Unarmed (the default after every relaunch), nothing is
 * delayed.
 */
const WRITE_HOLD_MS = 3000;
const DURING_WRITE = 30;
const AFTER_CONFIRM = 20;

async function installWriteHook(context: BrowserContext): Promise<void> {
  await context.exposeBinding('__bklOutboxWrite', () => {
    const cb = onOutboxWrite;
    onOutboxWrite = null;
    cb?.();
  });
  await context.addInitScript((holdMs: number) => {
    const w = window as unknown as { __bklHoldWrites?: boolean; __bklOutboxWrite?: () => void };
    const held = new WeakSet<IDBTransaction>();
    const storeProto = IDBObjectStore.prototype;
    const nativeAdd = Object.getOwnPropertyDescriptor(storeProto, 'add')!.value as (
      this: IDBObjectStore,
      value: unknown,
      key?: IDBValidKey,
    ) => IDBRequest<IDBValidKey>;
    Object.defineProperty(storeProto, 'add', {
      configurable: true,
      writable: true,
      value: function add(this: IDBObjectStore, value: unknown, key?: IDBValidKey) {
        if (w.__bklHoldWrites && this.name === 'outbox') {
          w.__bklHoldWrites = false;
          held.add(this.transaction);
          w.__bklOutboxWrite?.();
        }
        return key === undefined ? nativeAdd.call(this, value) : nativeAdd.call(this, value, key);
      },
    });
    const txProto = IDBTransaction.prototype;
    const nativeListen = Object.getOwnPropertyDescriptor(txProto, 'addEventListener')?.value as
      EventTarget['addEventListener'] | undefined;
    const listen = (nativeListen ??
      Object.getOwnPropertyDescriptor(EventTarget.prototype, 'addEventListener')!
        .value) as EventTarget['addEventListener'];
    Object.defineProperty(txProto, 'addEventListener', {
      configurable: true,
      writable: true,
      value: function addEventListener(
        this: IDBTransaction,
        type: string,
        listener: EventListenerOrEventListenerObject | null,
        options?: boolean | AddEventListenerOptions,
      ) {
        const onOutbox =
          this.mode === 'readwrite' && Array.from(this.objectStoreNames).includes('outbox');
        if (type !== 'complete' || listener === null || !onOutbox) {
          listen.call(this, type, listener, options);
          return;
        }
        const tx = { target: this, listener };
        const delayed = (ev: Event) => {
          const run = () => {
            if (typeof tx.listener === 'function') tx.listener.call(tx.target, ev);
            else tx.listener.handleEvent(ev);
          };
          if (held.has(tx.target)) setTimeout(run, holdMs);
          else run();
        };
        listen.call(this, type, delayed, options);
      },
    });
  }, WRITE_HOLD_MS);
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

test('TC-RES-005 TC-RES-006 TEST-006 NFR-013 NFR-024 power cut during the write (30 times) and within 1 s after confirmation (20 times): zero confirmed-but-missing', async () => {
  // TEST-006 asks at least 20 of each; NFR-013 asks at least 50 fault-injection trials in total.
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
    for (let i = 0; i < DURING_WRITE + AFTER_CONFIRM; i++) {
      const kind = i < DURING_WRITE ? 'during_write' : 'after_confirm';
      const value = center.codes[i]!.value;
      await goOffline(context);
      await ready(page);
      let confirmed = false;
      let delayMs: number;
      if (kind === 'during_write') {
        // Armed write hook: the cut lands 0-150 ms after the station issued its outbox write, while
        // the commit acknowledgement is still held back from the app (no confirmation possible).
        const started = new Promise<void>((resolve) => (onOutboxWrite = resolve));
        await page.evaluate(() => {
          (window as unknown as { __bklHoldWrites: boolean }).__bklHoldWrites = true;
        });
        await scan(page, value);
        let timer: NodeJS.Timeout | undefined;
        await Promise.race([
          started,
          new Promise<never>((_, reject) => {
            timer = setTimeout(
              () => reject(new Error(`trial ${i}: the station did not start an outbox write`)),
              10_000,
            );
          }),
        ]).finally(() => clearTimeout(timer));
        delayMs = Math.floor(Math.random() * 150);
        await new Promise((r) => setTimeout(r, delayMs));
        confirmed = await page
          .locator(CONFIRMED)
          .isVisible()
          .catch(() => false);
        // The hook guarantees the cut is inside the write: a visible confirmation here would mean
        // the station confirmed before its strict write completed (BR-ATT-018 violated).
        expect(confirmed, `during-write trial ${i}: confirmation before commit`).toBe(false);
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
          total: DURING_WRITE,
          cutBeforeConfirmation: trials.filter((t) => t.kind === 'during_write' && !t.confirmed)
            .length,
          keptUnconfirmed: trials.filter(
            (t) => t.kind === 'during_write' && !t.confirmed && byValue.has(t.value),
          ).length,
        },
        afterConfirm: {
          total: AFTER_CONFIRM,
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
    const w = window as unknown as {
      __bklTiming: { enter: number[]; result: number[]; screens: string[] };
    };
    w.__bklTiming = { enter: [], result: [], screens: [] };
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Enter') w.__bklTiming.enter.push(performance.now());
      },
      true,
    );
    let last = '';
    // The document element may not exist yet when init scripts run: observe the document node.
    new MutationObserver(() => {
      const screen = document.querySelector('main[data-screen]')?.getAttribute('data-screen') ?? '';
      if (screen !== last && ['S3', 'S4', 'S5', 'S6', 'S9'].includes(screen)) {
        w.__bklTiming.result.push(performance.now());
        w.__bklTiming.screens.push(screen);
      }
      last = screen;
    }).observe(document, {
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
        const w = window as unknown as {
          __bklTiming: { enter: number[]; result: number[]; screens: string[] };
        };
        w.__bklTiming.enter = [];
        w.__bklTiming.result = [];
        w.__bklTiming.screens = [];
      });
      for (const [i, v] of values.entries()) {
        await scan(page, v);
        // The probe records every result screen as it appears; a short confirmation can be gone
        // before a locator poll sees it on a loaded machine, so wait on the probe instead.
        await page.waitForFunction(
          (n) =>
            (window as unknown as { __bklTiming: { result: number[] } }).__bklTiming.result
              .length >= n,
          i + 1,
          { timeout: 10_000 },
        );
        await ready(page);
      }
      const t = await page.evaluate(
        () =>
          (
            window as unknown as {
              __bklTiming: { enter: number[]; result: number[]; screens: string[] };
            }
          ).__bklTiming,
      );
      expect(t.enter).toHaveLength(values.length);
      expect(t.result).toHaveLength(values.length);
      // Every result was a confirmation (S3 arrival, S4 departure, S5 repeat), never an error screen.
      expect(t.screens.filter((x) => !['S3', 'S4', 'S5'].includes(x))).toEqual([]);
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
