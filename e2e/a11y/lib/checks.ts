import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, type TestInfo } from '@playwright/test';
import { A11Y_FINDINGS_DIR } from '../fixtures/stack.ts';

/**
 * WCAG 2.2 AA check harness (WP-G5 / WP-D9; TEST-010, NFR-080, NFR-085, NFR-086; DOC-042 §4-5).
 *
 * Per screen state it runs:
 *  - axe-core (@axe-core/playwright) with the WCAG 2.0/2.1/2.2 A and AA tags (TC-ACC-001, ACC-S01,
 *    including target-size 2.5.8 for TC-ACC-004 and color-contrast 1.4.3 for TC-ACC-005);
 *  - keyboard-only traversal with Tab: every stop has a visible focus indicator (2.4.7), is not
 *    entirely hidden by sticky content (2.4.11), focus never gets stuck (2.1.2), Shift+Tab goes
 *    back (TC-ACC-002, TC-ACC-003);
 *  - structure: <html lang> matches the UI language, Bengali text inside lang="bn" (3.1.1, 3.1.2,
 *    TC-ACC-008), one main landmark, heading levels without skips (1.3.1, 2.4.6);
 *  - reflow at the widths that 200% and 400% zoom of a 1280 px window give (640 and 320 CSS px):
 *    no horizontal page scroll (1.4.10) and no clipped or truncated text, with Bangla text listed
 *    separately (1.4.4, NFR-086, LOC-02/LOC-03);
 *  - Bangla conjunct shaping of the page font (DOC-052 §7: 'ক্ষ' must be narrower than its parts).
 *
 * Every result is written to e2e/test-results/a11y-findings/<test>.json for the report
 * (docs/qa/accessibility-report.md) and attached to the Playwright result.
 */

export const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] as const;

export interface AxeIssue {
  rule: string;
  impact: string | null;
  help: string;
  wcag: boolean;
  targets: string[];
}

export interface FocusStop {
  index: number;
  tag: string;
  type: string | null;
  /** Hidden behind an open NON-modal panel (role=dialog, aria-modal=false). */
  coveredByNonModal: boolean;
  role: string | null;
  name: string;
  indicator: boolean;
  /** Share of probe points (centre and four inset corners) where the element is on top. */
  visibleShare: number;
  inViewport: boolean;
}

export interface KeyboardResult {
  stops: FocusStop[];
  trappedAt: string | null;
  shiftTabReturns: boolean | null;
  /**
   * For a stop hidden behind a non-modal panel: Escape closed the panel and revealed the focused
   * control without moving focus (the WCAG 2.4.11 'dismiss without moving focus' route). Null when
   * no stop was covered.
   */
  escapeRevealsCovered: boolean | null;
}

export interface StructureResult {
  htmlLang: string;
  mains: number;
  h1: number;
  headingOutline: string[];
  headingSkips: string[];
  /** Interface text (outside <main>) in Bengali script without lang="bn": a 3.1.2 failure. */
  bengaliWithoutLangBn: string[];
  /** Content in <main> (mostly user-entered names: 3.1.2 proper-name exception), advisory. */
  bengaliContentWithoutLangBn: string[];
}

export interface ReflowResult {
  width: number;
  height: number;
  horizontalOverflowPx: number;
  clipped: string[];
  truncated: string[];
}

export interface ShapingResult {
  fontFamily: string;
  conjunctWidth: number;
  partsWidth: number;
  shaped: boolean;
}

export interface ScreenFindings {
  screen: string;
  lang: string;
  url: string;
  axe: AxeIssue[];
  keyboard: KeyboardResult | null;
  structure: StructureResult;
  reflow: ReflowResult[];
  shaping: ShapingResult | null;
}

/** A defect that cannot be fixed inside this work package's ownership, reported with a location. */
export interface KnownDefect {
  rule: string;
  screen: RegExp;
  target: RegExp;
  location: string;
  reason: string;
}

/**
 * Defects found by this harness that sit outside the a11y work package's ownership. Each entry
 * names the owning file; the suite still FAILS on any other violation. Keep this list short and
 * re-check it on every run (docs/qa/accessibility-report.md lists the same items).
 */
export const KNOWN_DEFECTS: readonly KnownDefect[] = [];

function isKnown(screen: string, issue: AxeIssue, target: string): KnownDefect | undefined {
  return KNOWN_DEFECTS.find(
    (d) => d.rule === issue.rule && d.screen.test(screen) && d.target.test(target),
  );
}

export async function runAxe(page: Page): Promise<AxeIssue[]> {
  const result = await new AxeBuilder({ page }).withTags([...WCAG_TAGS, 'best-practice']).analyze();
  return result.violations.map((v) => ({
    rule: v.id,
    impact: v.impact ?? null,
    help: v.help,
    wcag: v.tags.some((t) => (WCAG_TAGS as readonly string[]).includes(t)),
    targets: v.nodes.map((n) => n.target.map(String).join(' ')),
  }));
}

/** Tab through the page from the top (at most `max` stops) and describe every focus stop. */
export async function keyboardTraversal(page: Page, max = 120): Promise<KeyboardResult> {
  // Start from the top of the document: focus a temporary, non-tabbable element placed first in
  // <body> (a plain blur() keeps the browser's sequential-focus starting point where it was).
  await page.evaluate(() => {
    document
      .querySelectorAll('[data-a11y-stop]')
      .forEach((e) => e.removeAttribute('data-a11y-stop'));
    const start = document.createElement('span');
    start.id = 'a11y-traversal-start';
    start.tabIndex = -1;
    document.body.prepend(start);
    start.focus();
    window.scrollTo(0, 0);
  });
  const stops: FocusStop[] = [];
  let trappedAt: string | null = null;
  let repeats = 0;
  let previous: number | null = null;
  for (let i = 0; i < max; i++) {
    await page.keyboard.press('Tab');
    await page.evaluate(settleFocus);
    const stop = await page.evaluate(describeFocus, stops.length + 1);
    if (!stop) break; // focus left the document: the cycle is complete
    if (stops.length > 0 && stop.index === stops[0]!.index) break; // wrapped around
    if (stop.index === previous) {
      repeats += 1;
      // Date/time inputs have several segments that each take a Tab stop.
      const segments =
        stop.tag === 'input' && /^(date|time|datetime-local|month|week)$/.test(stop.type ?? '');
      if (repeats >= (segments ? 6 : 3)) {
        trappedAt = `${stop.tag}${stop.role ? `[role=${stop.role}]` : ''} "${stop.name}"`;
        break;
      }
      continue;
    }
    repeats = 0;
    previous = stop.index;
    if (!stops.some((s) => s.index === stop.index)) stops.push(stop);
  }
  await page.evaluate(() => document.getElementById('a11y-traversal-start')?.remove());
  let shiftTabReturns: boolean | null = null;
  if (stops.length >= 2) {
    // Shift+Tab from the second stop must land on the first (2.4.3 focus order, no trap).
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.locator(`[data-a11y-stop="${stops[1]!.index}"]`).focus();
    await page.keyboard.press('Shift+Tab');
    shiftTabReturns = await page.evaluate(
      (first) => document.activeElement?.getAttribute('data-a11y-stop') === String(first),
      stops[0]!.index,
    );
  }
  let escapeRevealsCovered: boolean | null = null;
  const covered = stops.find((x) => x.coveredByNonModal);
  if (covered) {
    const target = page.locator(`[data-a11y-stop="${covered.index}"]`);
    await target.focus();
    await page.keyboard.press('Escape');
    await page.evaluate(settleFocus);
    escapeRevealsCovered = await page.evaluate((index) => {
      const el = document.querySelector(`[data-a11y-stop="${index}"]`);
      if (!el || document.activeElement !== el) return false;
      if (document.querySelector('[role="dialog"][aria-modal="false"]')) return false;
      const r = el.getBoundingClientRect();
      const hit = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2);
      return !!hit && (hit === el || el.contains(hit) || hit.contains(el));
    }, covered.index);
  }
  return { stops, trappedAt, shiftTabReturns, escapeRevealsCovered };
}

/** Runs in the page: let focus-triggered transitions (e.g. the skip link sliding in) finish. */
async function settleFocus(): Promise<void> {
  const el = document.activeElement;
  const running = el ? el.getAnimations() : [];
  await Promise.race([
    Promise.all(running.map((a) => a.finished.catch(() => undefined))),
    new Promise((r) => setTimeout(r, 300)),
  ]);
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
}

/** Runs in the page: describe document.activeElement (tags it with data-a11y-stop). */
function describeFocus(nextIndex: number): FocusStop | null {
  const el = document.activeElement as HTMLElement | null;
  if (!el || el === document.body || el === document.documentElement) return null;
  let id = el.getAttribute('data-a11y-stop');
  if (!id) {
    id = String(nextIndex);
    el.setAttribute('data-a11y-stop', id);
  }
  const ring = (node: Element) => {
    const cs = getComputedStyle(node);
    const outline = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 1;
    const shadow = cs.boxShadow !== '' && cs.boxShadow !== 'none';
    return outline || shadow;
  };
  let indicator = ring(el);
  // A visually hidden native control (styled radio/checkbox) shows its ring on its label.
  const rect = el.getBoundingClientRect();
  if (!indicator && (rect.width <= 2 || rect.height <= 2)) {
    const label =
      el.closest('label') ?? (el.id ? document.querySelector(`label[for="${el.id}"]`) : null);
    if (label) {
      indicator = ring(label) || [...label.querySelectorAll('*')].some((c) => ring(c));
    }
  }
  const target = rect.width <= 2 || rect.height <= 2 ? (el.closest('label') ?? el) : el;
  const r = target.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const inViewport = r.bottom > 0 && r.right > 0 && r.top < vh && r.left < vw;
  const inset = (a: number, b: number) => Math.min(4, Math.max(0, (b - a) / 4));
  // Sample the part of the element inside the viewport: a tall focusable region (a tab panel)
  // can have its centre and bottom off screen while its visible middle is perfectly usable.
  const c = {
    left: Math.max(r.left, 0),
    top: Math.max(r.top, 0),
    right: Math.min(r.right, vw),
    bottom: Math.min(r.bottom, vh),
  };
  const points: Array<[number, number]> = [
    [(c.left + c.right) / 2, (c.top + c.bottom) / 2],
    [c.left + inset(c.left, c.right), c.top + inset(c.top, c.bottom)],
    [c.right - inset(c.left, c.right), c.top + inset(c.top, c.bottom)],
    [c.left + inset(c.left, c.right), c.bottom - inset(c.top, c.bottom)],
    [c.right - inset(c.left, c.right), c.bottom - inset(c.top, c.bottom)],
  ];
  let onTop = 0;
  let coveredByNonModal = false;
  for (const [x, y] of points) {
    if (x < 0 || y < 0 || x >= vw || y >= vh) continue;
    const hit = document.elementFromPoint(x, y);
    if (hit && (hit === target || target.contains(hit) || hit.contains(target))) onTop += 1;
    else if (hit?.closest('[role="dialog"][aria-modal="false"]')) coveredByNonModal = true;
  }
  const name = (
    el.getAttribute('aria-label') ??
    (el as HTMLInputElement).labels?.[0]?.textContent ??
    el.textContent ??
    ''
  )
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);
  return {
    index: Number(id),
    tag: el.tagName.toLowerCase(),
    type: el.getAttribute('type'),
    coveredByNonModal: onTop === 0 && coveredByNonModal,
    role: el.getAttribute('role'),
    name,
    indicator,
    visibleShare: onTop / points.length,
    inViewport,
  };
}

export async function structure(page: Page): Promise<StructureResult> {
  return page.evaluate(() => {
    const visible = (e: Element) => {
      const r = (e as HTMLElement).getBoundingClientRect();
      const cs = getComputedStyle(e);
      return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden';
    };
    const headings = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6,[role="heading"]')].filter(
      (h) => visible(h) || h.classList.contains('bkl-visually-hidden'),
    );
    const level = (h: Element) =>
      h.getAttribute('role') === 'heading'
        ? Number(h.getAttribute('aria-level') ?? 2)
        : Number(h.tagName.slice(1));
    const outline: string[] = [];
    const skips: string[] = [];
    let prev = 0;
    for (const h of headings) {
      const l = level(h);
      const text = (h.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 50);
      outline.push(`h${l} ${text}`);
      if (prev > 0 && l > prev + 1) skips.push(`h${prev} -> h${l} "${text}"`);
      prev = l;
    }
    const bengali = /[ঀ-৿]/;
    const withoutLang: string[] = [];
    const contentWithoutLang: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const text = n.textContent ?? '';
      if (!bengali.test(text)) continue;
      const host = n.parentElement;
      if (!host || !visible(host)) continue;
      const lang = host.closest('[lang]')?.getAttribute('lang') ?? '';
      if (lang.startsWith('bn') || lang === 'und') continue;
      const entry = `${host.tagName.toLowerCase()} "${text.trim().slice(0, 30)}"`;
      if (host.closest('main, [role="main"]')) contentWithoutLang.push(entry);
      else withoutLang.push(entry);
    }
    return {
      htmlLang: document.documentElement.lang,
      mains: [...document.querySelectorAll('main,[role="main"]')].filter(visible).length,
      h1: headings.filter((h) => level(h) === 1).length,
      headingOutline: outline,
      headingSkips: skips,
      bengaliWithoutLangBn: [...new Set(withoutLang)].slice(0, 20),
      bengaliContentWithoutLangBn: [...new Set(contentWithoutLang)].slice(0, 20),
    };
  });
}

/** Clipped / truncated text and horizontal page overflow at the current viewport. */
async function measureReflow(page: Page): Promise<Omit<ReflowResult, 'width' | 'height'>> {
  return page.evaluate(() => {
    const bengali = /[ঀ-৿]/;
    const doc = document.documentElement;
    const clipped: string[] = [];
    const truncated: string[] = [];
    const hiddenUtility = (e: Element) =>
      e.closest('.bkl-visually-hidden, .stn-visually-hidden, [aria-hidden="true"]') !== null;
    const seen = new Set<Element>();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const text = (n.textContent ?? '').trim();
      const el = n.parentElement;
      if (!text || !el || seen.has(el) || hiddenUtility(el)) continue;
      seen.add(el);
      const rect = el.getBoundingClientRect();
      if (rect.width <= 1 || rect.height <= 1) continue;
      const label = `${bengali.test(text) ? '[bn] ' : ''}${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? `.${el.className.split(/\s+/)[0]}` : ''} "${text.slice(0, 40)}"`;
      const cs = getComputedStyle(el);
      if (cs.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1) {
        // The full text is still offered when an ancestor (3 levels) names it in title/aria-label.
        let available = false;
        for (let a: Element | null = el, i = 0; a && i < 4; a = a.parentElement, i++) {
          const full = `${a.getAttribute('title') ?? ''} ${a.getAttribute('aria-label') ?? ''}`;
          if (full.includes(text)) available = true;
        }
        truncated.push(`${available ? '[full text in title/aria-label] ' : ''}${label}`);
        continue;
      }
      // Clipped by itself or by an ancestor that hides overflow (scroll containers are fine).
      for (let a: Element | null = el; a && a !== document.body; a = a.parentElement) {
        const s = getComputedStyle(a);
        const hidesX = s.overflowX === 'hidden' || s.overflowX === 'clip';
        const hidesY = s.overflowY === 'hidden' || s.overflowY === 'clip';
        if (!hidesX && !hidesY) continue;
        const ar = a.getBoundingClientRect();
        // Visually hidden for screen readers only (1x1 clip box): not a visual clipping defect.
        if (ar.width <= 1 || ar.height <= 1) {
          clipped.push('__sr_only__');
          break;
        }
        const outX = hidesX && (rect.right > ar.right + 1 || rect.left < ar.left - 1);
        const outY = hidesY && (rect.bottom > ar.bottom + 1 || rect.top < ar.top - 1);
        const selfX = a === el && hidesX && el.scrollWidth > el.clientWidth + 1;
        const selfY = a === el && hidesY && el.scrollHeight > el.clientHeight + 1;
        if (outX || outY || selfX || selfY) {
          clipped.push(label);
          break;
        }
      }
    }
    return {
      horizontalOverflowPx: Math.max(0, doc.scrollWidth - doc.clientWidth),
      clipped: clipped.filter((c) => c !== '__sr_only__').slice(0, 30),
      truncated: truncated.slice(0, 30),
    };
  });
}

/** 100% at 1280x800, then 200% (640x400 CSS px) and 400% (320x640 CSS px) of a 1280 px window. */
export const REFLOW_VIEWPORTS = [
  { width: 1280, height: 800 },
  { width: 640, height: 400 },
  { width: 320, height: 640 },
] as const;

export async function reflow(
  page: Page,
  settle: () => Promise<void>,
  viewports: ReadonlyArray<{ width: number; height: number }> = REFLOW_VIEWPORTS,
): Promise<ReflowResult[]> {
  const original = page.viewportSize();
  const out: ReflowResult[] = [];
  for (const vp of viewports) {
    await page.setViewportSize(vp);
    await settle();
    out.push({ ...vp, ...(await measureReflow(page)) });
  }
  if (original) await page.setViewportSize(original);
  await settle();
  return out;
}

export async function banglaShaping(page: Page): Promise<ShapingResult> {
  return page.evaluate(async () => {
    await document.fonts.ready;
    const fontFamily = getComputedStyle(document.body).fontFamily;
    const ctx = document.createElement('canvas').getContext('2d')!;
    ctx.font = `32px ${fontFamily}`;
    const w = (s: string) => ctx.measureText(s).width;
    const conjunctWidth = w('ক্ষ');
    const partsWidth = w('ক') + w('্') + w('ষ');
    return {
      fontFamily,
      conjunctWidth: Math.round(conjunctWidth * 10) / 10,
      partsWidth: Math.round(partsWidth * 10) / 10,
      shaped: conjunctWidth < partsWidth - 0.5,
    };
  });
}

export interface AuditOptions {
  screen: string;
  lang: string;
  keyboard?: boolean;
  reflow?: boolean;
  requireH1?: boolean;
  /** Waits until the screen is stable again (after a viewport change). */
  settle?: () => Promise<void>;
}

/** Wait until loading indicators are gone and fonts are ready. */
export async function settleStaff(page: Page): Promise<void> {
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: 15_000 });
  await expect(page.locator('.bkl-spinner')).toHaveCount(0, { timeout: 15_000 });
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

export async function auditScreen(
  page: Page,
  testInfo: TestInfo,
  opts: AuditOptions,
): Promise<ScreenFindings> {
  const settle = opts.settle ?? (() => settleStaff(page));
  await settle();
  const findings: ScreenFindings = {
    screen: opts.screen,
    lang: opts.lang,
    url: new URL(page.url()).pathname,
    axe: await runAxe(page),
    structure: await structure(page),
    shaping: opts.lang === 'bn' ? await banglaShaping(page) : null,
    keyboard: null,
    reflow: [],
  };
  if (opts.reflow !== false) findings.reflow = await reflow(page, settle);
  if (opts.keyboard !== false) findings.keyboard = await keyboardTraversal(page);
  await record(testInfo, findings);
  assertConformant(findings, opts, testInfo);
  return findings;
}

/**
 * Audit of a short-lived screen (station result families last about 3-8 s): axe, structure and
 * reflow at the CURRENT viewport only, no keyboard traversal and no viewport changes.
 */
export async function auditTransient(
  page: Page,
  testInfo: TestInfo,
  opts: { screen: string; lang: string; axe?: boolean },
): Promise<ScreenFindings> {
  const vp = page.viewportSize() ?? { width: 0, height: 0 };
  const [axe, struct, flow] = [
    opts.axe === false ? [] : await runAxe(page),
    await structure(page),
    await measureReflow(page),
  ];
  const findings: ScreenFindings = {
    screen: opts.screen,
    lang: opts.lang,
    url: new URL(page.url()).pathname,
    axe,
    structure: struct,
    shaping: null,
    keyboard: null,
    reflow: [{ ...vp, ...flow }],
  };
  await record(testInfo, findings);
  assertConformant(findings, { screen: opts.screen, lang: opts.lang, requireH1: false }, testInfo);
  return findings;
}

async function record(testInfo: TestInfo, findings: ScreenFindings): Promise<void> {
  await mkdir(A11Y_FINDINGS_DIR, { recursive: true });
  const slug = `${findings.screen}-${findings.lang}`.replace(/[^a-z0-9-]+/gi, '_').toLowerCase();
  const body = JSON.stringify(findings, null, 2);
  await writeFile(join(A11Y_FINDINGS_DIR, `${slug}.json`), body);
  await testInfo.attach(`a11y-${slug}.json`, { body, contentType: 'application/json' });
}

/** Soft assertions: every failed check is reported, the test fails if any failed. */
export function assertConformant(f: ScreenFindings, opts: AuditOptions, testInfo: TestInfo): void {
  const where = `${f.screen} [${f.lang}]`;
  const unexpected: string[] = [];
  for (const issue of f.axe.filter((i) => i.wcag)) {
    for (const target of issue.targets) {
      const known = isKnown(f.screen, issue, target);
      if (known) {
        testInfo.annotations.push({
          type: 'known-defect',
          description: `${where} ${issue.rule} at ${target}: ${known.location} - ${known.reason}`,
        });
      } else {
        unexpected.push(`${issue.rule} (${issue.impact ?? '-'}) ${target}: ${issue.help}`);
      }
    }
  }
  expect.soft(unexpected, `${where}: axe WCAG A/AA violations (TC-ACC-001)`).toEqual([]);
  expect.soft(f.structure.htmlLang, `${where}: <html lang> (TC-ACC-008)`).toBe(opts.lang);
  expect
    .soft(f.structure.bengaliWithoutLangBn, `${where}: Bengali text outside lang="bn" (3.1.2)`)
    .toEqual([]);
  expect.soft(f.structure.mains, `${where}: exactly one main landmark`).toBe(1);
  if (opts.requireH1 !== false) {
    expect.soft(f.structure.h1, `${where}: one h1 (2.4.6)`).toBe(1);
    expect.soft(f.structure.headingSkips, `${where}: heading levels skipped (1.3.1)`).toEqual([]);
  }
  if (f.shaping) {
    expect
      .soft(f.shaping.shaped, `${where}: Bangla conjuncts shaped by the page font (LOC-02)`)
      .toBe(true);
  }
  for (const r of f.reflow) {
    const vp = `${r.width}x${r.height}`;
    expect.soft(r.horizontalOverflowPx, `${where} @${vp}: horizontal scroll (1.4.10)`).toBe(0);
    expect.soft(r.clipped, `${where} @${vp}: clipped text (1.4.4, NFR-086)`).toEqual([]);
    // LOC-03: nothing truncated at desktop width; at 200%/400% zoom an ellipsis is accepted only
    // when the full text is still exposed (title / accessible name).
    const badTruncation =
      r.width >= 1280 ? r.truncated : r.truncated.filter((t) => !t.startsWith('[full text'));
    expect.soft(badTruncation, `${where} @${vp}: truncated labels (LOC-03)`).toEqual([]);
  }
  if (f.keyboard) {
    const k = f.keyboard;
    expect.soft(k.trappedAt, `${where}: keyboard trap (2.1.2, TC-ACC-002)`).toBeNull();
    expect
      .soft(
        k.stops.filter((s) => !s.indicator).map((s) => `${s.tag} "${s.name}"`),
        `${where}: focus without visible indicator (2.4.7, TC-ACC-003)`,
      )
      .toEqual([]);
    expect
      .soft(
        k.stops
          .filter((s) => !s.inViewport || s.visibleShare === 0)
          .filter((s) => !(s.coveredByNonModal && k.escapeRevealsCovered === true))
          .map((s) => `${s.tag} "${s.name}"`),
        `${where}: focused element entirely hidden (2.4.11, TC-ACC-003)`,
      )
      .toEqual([]);
    if (k.shiftTabReturns !== null) {
      expect.soft(k.shiftTabReturns, `${where}: Shift+Tab returns to the previous stop`).toBe(true);
    }
  }
}
