import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { vi } from 'vitest';
import type { StationSnapshot } from '../core/controller.ts';
import { DEFAULT_STATION_CONFIG } from '../core/config.ts';
import type { StationUpdater, UpdateView } from '../core/update.ts';

/**
 * Test-only helpers shared by the station QA evidence tests (NFR-082, NFR-084, UX-007, NFR-002).
 * Nothing here is used by product code.
 */

/** Reads a source file of apps/web whether the tests run from the package or the repo root. */
export function webSource(relative: string): string {
  const candidates = [
    resolve(process.cwd(), relative),
    resolve(process.cwd(), 'apps/web', relative),
  ];
  const found = candidates.find((p) => existsSync(p));
  if (!found) throw new Error(`not found: ${relative}`);
  return readFileSync(found, 'utf8');
}

/** The stylesheets the station page loads (StationApp.tsx imports exactly these three). */
export const STATION_STYLESHEETS = [
  'src/shared/ui/tokens.css',
  'src/shared/ui/base.css',
  'src/station/ui/station.css',
] as const;

/** Adds the station stylesheets to the jsdom document; returns a function that removes them. */
export function installStationStyles(): () => void {
  const added = STATION_STYLESHEETS.map((path) => {
    const el = document.createElement('style');
    el.setAttribute('data-source', path);
    el.textContent = webSource(path);
    document.head.appendChild(el);
    return el;
  });
  return () => {
    for (const el of added) el.remove();
  };
}

/** Removes CSS comments. */
export function stripComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

/** Body of the first top-level `selector { ... }` block (not inside an at-rule). */
function topLevelBlock(css: string, selector: string): string {
  const text = stripComments(css);
  let depth = 0;
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '{') {
      if (depth === 0 && text.slice(start, i).trim() === selector) {
        const end = text.indexOf('}', i);
        return text.slice(i + 1, end);
      }
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) start = i + 1;
    } else if (ch === ';' && depth === 0) {
      start = i + 1;
    }
  }
  return '';
}

/** Custom properties declared on the top-level `:root` rule of tokens.css (no media queries). */
export function rootTokens(): Map<string, string> {
  const body = topLevelBlock(webSource('src/shared/ui/tokens.css'), ':root');
  const tokens = new Map<string, string>();
  for (const m of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) tokens.set(m[1]!, m[2]!.trim());
  return tokens;
}

/** Browser default root font size: base.css keeps `html { font-size: 100% }` (WCAG 1.4.4). */
export const ROOT_FONT_PX = 16;

/**
 * Resolves `var(--token)` against the root tokens and converts px / rem to CSS px. Returns null for
 * values that are not a fixed length (auto, %, calc, none).
 */
export function lengthPx(value: string, tokens: Map<string, string>): number | null {
  let v = value.trim();
  for (let guard = 0; guard < 10 && v.includes('var('); guard++) {
    v = v.replace(/var\((--[\w-]+)(?:\s*,\s*([^)]+))?\)/g, (_, name: string, fallback?: string) => {
      return tokens.get(name) ?? fallback ?? '';
    });
  }
  v = v.replace(/\/\*.*?\*\//g, '').trim();
  const m = /^(-?\d*\.?\d+)(px|rem)$/.exec(v);
  if (!m) return null;
  const n = Number(m[1]);
  return m[2] === 'rem' ? n * ROOT_FONT_PX : n;
}

export function snapshot(overrides: Partial<StationSnapshot> = {}): StationSnapshot {
  return {
    phase: 'running',
    screen: { id: 'S11', shortName: null, provisional: false, seq: 1 },
    processingVisible: false,
    staffMode: true,
    identity: { deviceId: 'd', centerId: 'c', label: 'Front door' },
    config: DEFAULT_STATION_CONFIG,
    configReceivedAt: null,
    scanner: { mode: 'keyboard_wedge', baudRate: 9600 },
    serialSupported: false,
    readiness: {
      level: 'receiving',
      wire: 'ready',
      verified: false,
      lastScanAt: null,
      verifiedAt: null,
    },
    queue: { pending: 0, oldestPendingAt: null, sentKept: 0, rejected: 0 },
    storage: { persisted: true, usage: 1, quota: 2_000_000_000, suspectedPrivateMode: false },
    storageOk: true,
    storageWarning: 'none',
    online: true,
    lastHeartbeatOkAt: '2026-12-03T04:00:00.000Z',
    notConnected: false,
    clockOffsetS: 0,
    needsEnrolment: false,
    unsentAlert: false,
    roster: null,
    partialFrames: 0,
    outcomes: [],
    lastStaffTest: null,
    staffUser: { displayName: 'Nasrin Akter', canRemove: true },
    assisting: false,
    presentCount: 0,
    version: { current: '0.1.0', minSupported: '0.1.0', outdated: false },
    ...overrides,
  };
}

export function fakeController() {
  return {
    staffTouch: vi.fn(),
    exitStaffMode: vi.fn(),
    startAssisting: vi.fn(),
    stopAssisting: vi.fn(),
    syncNow: vi.fn(),
    resendKept: vi.fn(async () => 0),
    refreshRoster: vi.fn(async () => undefined),
    diagnosticsText: vi.fn(() => 'diag'),
    deEnrol: vi.fn(async () => ({ ok: true, pending: 0 })),
    setScanner: vi.fn(async () => undefined),
    chooseSerialPort: vi.fn(async () => false),
    rePair: vi.fn(async () => ({ ok: true })),
  };
}

export function fakeUpdater(view: Partial<UpdateView>): StationUpdater {
  const full: UpdateView = {
    supported: true,
    updateReady: false,
    required: false,
    applying: false,
    decision: { kind: 'none' },
    ...view,
  };
  return {
    subscribe: () => () => undefined,
    getView: () => full,
    staffUpdate: vi.fn(async () => ({ kind: 'none' }) as const),
    checkNow: vi.fn(async () => undefined),
  } as unknown as StationUpdater;
}
