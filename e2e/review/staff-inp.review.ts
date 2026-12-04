import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { JRN_DIR } from '../journeys/support/env.ts';
import { center, en, expect, signInUi, test } from '../journeys/support/fixtures.ts';

/**
 * NFR-007 staff screen responsiveness: Interaction to Next Paint p75 <= 200 ms (TC-NFR-003,
 * TC-PERF-003; DOC-039). Measured in Chromium with the Event Timing API (the same source the
 * web-vitals INP metric uses: PerformanceEventTiming entries grouped by interactionId, the longest
 * entry of each interaction is its latency) while the CPU is slowed down through the Chrome DevTools
 * Protocol (Emulation.setCPUThrottlingRate) to stand in for the slowest supported center PC.
 *
 * Key staff interactions on the real staff app and API (synthetic data), each repeated ROUNDS times
 * as a Center Lead: open Today, Students, History, Reports and Corrections from the navigation; type
 * in the student search; open a student; open and close the Add student panel; switch the History
 * tabs; show the Daily register. Interactions faster than the Event Timing threshold (16 ms) report
 * no entry and are counted as 16 ms (an upper bound).
 *
 * Settings: INP_CPU_RATE (default 4, i.e. 4x slower than this machine), INP_ROUNDS (default 5).
 * Result: <JRN_DIR>/inp.json with every interaction, p75 per interaction kind and overall.
 */

const CPU_RATE = Number(process.env.INP_CPU_RATE ?? '4');
const ROUNDS = Number(process.env.INP_ROUNDS ?? '5');
const TARGET_P75_MS = 200;

interface Sample {
  kind: string;
  round: number;
  latencyMs: number;
  measured: boolean;
}

declare global {
  interface Window {
    __bklInp?: { entries: Array<{ id: number; duration: number; name: string }> };
  }
}

/** Start collecting Event Timing entries in the page (survives SPA navigation; not reloads). */
async function observe(page: Page): Promise<void> {
  await page.evaluate(() => {
    if (window.__bklInp) return;
    const store = { entries: [] as Array<{ id: number; duration: number; name: string }> };
    window.__bklInp = store;
    new PerformanceObserver((list) => {
      // interactionId is in the Event Timing spec but not yet in the TypeScript DOM library.
      for (const e of list.getEntries() as Array<
        PerformanceEventTiming & { interactionId?: number }
      >) {
        if (e.interactionId)
          store.entries.push({ id: e.interactionId, duration: e.duration, name: e.name });
      }
    }).observe({ type: 'event', buffered: true, durationThreshold: 16 } as PerformanceObserverInit);
  });
}

/** Run one interaction and return its latency (longest entry among the new interaction ids). */
async function measure(
  page: Page,
  action: () => Promise<void>,
): Promise<{ ms: number; measured: boolean }> {
  const before = await page.evaluate(() => window.__bklInp?.entries.length ?? 0);
  await action();
  // Event Timing entries are delivered after the next paint; two frames and a short pause.
  await page.evaluate(
    () =>
      new Promise<void>((r) =>
        requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 150))),
      ),
  );
  const fresh = await page.evaluate((from) => window.__bklInp?.entries.slice(from) ?? [], before);
  if (fresh.length === 0) return { ms: 16, measured: false };
  const byId = new Map<number, number>();
  for (const e of fresh) byId.set(e.id, Math.max(byId.get(e.id) ?? 0, e.duration));
  return { ms: Math.max(...byId.values()), measured: true };
}

function percentile(values: number[], p: number): number {
  const s = [...values].sort((a, b) => a - b);
  if (s.length === 0) return 0;
  const i = Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1);
  return s[Math.max(0, i)]!;
}

test('NFR-007 TC-NFR-003 TC-PERF-003 staff interactions INP p75 <= 200 ms with CPU throttling', async ({
  page,
}) => {
  test.setTimeout(600_000);
  const c = await center(0);
  await signInUi(page, 'center_lead', c.code);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_RATE });
  await observe(page);

  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  const go = async (label: string, heading: string) => {
    await nav.getByRole('link', { name: label, exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible({
      timeout: 30_000,
    });
  };
  const samples: Sample[] = [];
  const record = async (kind: string, round: number, action: () => Promise<void>) => {
    const r = await measure(page, action);
    samples.push({ kind, round, latencyMs: Math.round(r.ms), measured: r.measured });
  };

  for (let round = 1; round <= ROUNDS; round++) {
    await record('nav: Today', round, () => go(en['stf.nav.today'], en['stf.nav.today']));
    await record('nav: Students', round, () => go(en['stf.nav.students'], en['stf.nav.students']));
    const search = page
      .getByRole('searchbox', { name: en['stu.list.search'] })
      .or(page.getByRole('textbox', { name: en['stu.list.search'] }));
    await record('students: type in search', round, async () => {
      await search.first().fill('');
      await search.first().pressSequentially('Jo', { delay: 60 });
    });
    await record('students: clear search', round, () => search.first().fill(''));
    await record('students: open Add student panel', round, async () => {
      await page.getByRole('button', { name: en['stu.add.action'] }).click();
      await expect(page.getByRole('dialog', { name: en['stu.add.title'] })).toBeVisible();
    });
    await record('students: close panel (Escape)', round, async () => {
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog', { name: en['stu.add.title'] })).toBeHidden();
    });
    const firstStudent = page.getByRole('table').getByRole('link').first();
    await expect(firstStudent).toBeVisible({ timeout: 30_000 });
    await record('students: open a student', round, async () => {
      await firstStudent.click();
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    });
    await record('nav: History', round, () => go(en['stf.nav.history'], en['stf.nav.history']));
    for (const tab of ['hist.tab.corrections', 'hist.tab.activity', 'hist.tab.sessions'] as const) {
      await record(`history: tab ${en[tab]}`, round, async () => {
        await page.getByRole('tab', { name: en[tab] }).click();
        await expect(page.getByRole('tab', { name: en[tab] })).toHaveAttribute(
          'aria-selected',
          'true',
        );
      });
    }
    await record('nav: Corrections', round, () =>
      go(en['stf.nav.corrections'], en['stf.nav.corrections']),
    );
    await record('nav: Reports', round, () => go(en['stf.nav.reports'], en['stf.nav.reports']));
  }
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });

  const kinds = [...new Set(samples.map((s) => s.kind))];
  const perKind = kinds.map((kind) => {
    const v = samples.filter((s) => s.kind === kind).map((s) => s.latencyMs);
    return { kind, n: v.length, p75: percentile(v, 75), max: Math.max(...v) };
  });
  const all = samples.map((s) => s.latencyMs);
  const summary = {
    measuredAt: new Date().toISOString(),
    cpuThrottlingRate: CPU_RATE,
    rounds: ROUNDS,
    interactions: samples.length,
    withEventTimingEntry: samples.filter((s) => s.measured).length,
    p75Ms: percentile(all, 75),
    p98Ms: percentile(all, 98),
    maxMs: Math.max(...all),
    targetP75Ms: TARGET_P75_MS,
    perKind,
    samples,
  };
  await mkdir(JRN_DIR, { recursive: true });
  await writeFile(join(JRN_DIR, 'inp.json'), `${JSON.stringify(summary, null, 2)}\n`);
  process.stdout.write(
    `INP p75 ${summary.p75Ms} ms, p98 ${summary.p98Ms} ms, max ${summary.maxMs} ms over ${samples.length} interactions (CPU x${CPU_RATE})\n`,
  );
  for (const k of perKind)
    process.stdout.write(`  ${k.kind}: p75 ${k.p75} ms, max ${k.max} ms (n=${k.n})\n`);
  expect(summary.p75Ms, 'NFR-007 INP p75').toBeLessThanOrEqual(TARGET_P75_MS);
});
