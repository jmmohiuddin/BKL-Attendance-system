import { describe, expect, it, vi } from 'vitest';
import {
  SerialFramer,
  WebSerialCapture,
  type SerialLike,
  type SerialPortLike,
} from '../capture/webSerial.ts';
import { backoffDelayMs, retryAfterDelayMs } from '../core/backoff.ts';
import {
  DEFAULT_STATION_CONFIG,
  frameConfigOf,
  languagesOf,
  ROSTER_REFRESH_MAX_S,
  stationConfigFromSettings,
} from '../core/config.ts';
import { buildDiagnostics } from '../core/diagnostics.ts';
import { readinessOf, type ReadinessInput } from '../core/readiness.ts';
import { displayMsFor, mayShowName, screenForOutcome } from '../core/screens.ts';
import { TONES, toneDurationMs, type SoundFamily } from '../core/sound.ts';
import { hashPin, isValidPinFormat, PIN_MAX_ATTEMPTS, verifyPin } from '../core/staffPin.ts';
import { createUuidV7Generator, uuidV7Timestamp, UUID_V7_RE } from '../core/uuid.ts';
import { classifyStatus } from '../api/stationApi.ts';
import { createRosterHasher } from '../roster/rosterHash.ts';
import { requestPersistence, usagePercent } from '../storage/persistence.ts';

describe('UUIDv7 event IDs (FR-004, BR-ATT-017)', () => {
  it('FR-004: ids are RFC 9562 v7, carry the capture time and sort by time', () => {
    const gen = createUuidV7Generator();
    const t = Date.parse('2026-12-03T08:00:00.000Z');
    const a = gen(t);
    const b = gen(t + 1);
    expect(a).toMatch(UUID_V7_RE);
    expect(uuidV7Timestamp(a)).toBe(t);
    expect(a < b).toBe(true);
  });

  it('FR-004: ids stay unique and monotonic inside one millisecond and when the clock steps back', () => {
    const gen = createUuidV7Generator();
    const t = Date.parse('2026-12-03T08:00:00.000Z');
    const ids = Array.from({ length: 5000 }, () => gen(t));
    ids.push(gen(t - 10_000));
    expect(new Set(ids).size).toBe(ids.length);
    const sorted = [...ids].sort();
    expect(sorted).toEqual(ids);
  });
});

describe('Station configuration from heartbeat settings (FR-003, DOC-016 §11)', () => {
  it('uses provisional defaults and falls back per key on invalid values', () => {
    const c = stationConfigFromSettings({
      debounce_ms: -5,
      volume: 40,
      confirmation_mode: 'bogus',
    });
    expect(c.debounceMs).toBe(DEFAULT_STATION_CONFIG.debounceMs);
    expect(c.volume).toBe(40);
    expect(c.confirmationMode).toBe(DEFAULT_STATION_CONFIG.confirmationMode);
    expect(c.timeZone).toBe('Asia/Dhaka');
  });

  it('FR-002: frame config uses Enter, the frame timeout and a bounded frame length', () => {
    const c = stationConfigFromSettings({ scanner_frame_timeout_ms: 80 });
    const f = frameConfigOf(c);
    expect(f.terminators).toContain('Enter');
    expect(f.interKeyTimeoutMs).toBe(80);
    expect(f.maxFrameLength).toBeLessThanOrEqual(64);
  });

  it('FR-097: the roster is refreshed at least every 15 minutes, whatever roster_refresh_s says', () => {
    expect(stationConfigFromSettings({ roster_refresh_s: 3600 }).rosterRefreshS).toBe(
      ROSTER_REFRESH_MAX_S,
    );
    expect(stationConfigFromSettings({ roster_refresh_s: 300 }).rosterRefreshS).toBe(300);
    expect(ROSTER_REFRESH_MAX_S).toBe(900);
  });

  it('NFR-031: the unsent-scan alert defaults to 30 min and follows unsent_alert_min if sent', () => {
    expect(DEFAULT_STATION_CONFIG.unsentAlertMs).toBe(30 * 60_000);
    expect(stationConfigFromSettings({ unsent_alert_min: 45 }).unsentAlertMs).toBe(45 * 60_000);
  });

  it('FR-107: language order decides the line order', () => {
    expect(languagesOf('bn,en')).toEqual(['bn', 'en']);
    expect(languagesOf('en')).toEqual(['en']);
  });
});

describe('Screen mapping and timings (UX-001, FR-031, FR-032)', () => {
  it('maps outcomes to S3/S4/S5/S6/S7 families', () => {
    expect(screenForOutcome('arrival', true)).toBe('S3');
    expect(screenForOutcome('departure', true)).toBe('S4');
    expect(screenForOutcome('ignored_repeat', true)).toBe('S5');
    expect(screenForOutcome('unknown', true)).toBe('S6');
    expect(screenForOutcome('unknown', false)).toBe('S7');
    expect(screenForOutcome('revoked', true)).toBe('S6');
  });

  it('FR-032 / SEC-003: a name is only ever allowed on arrival and departure', () => {
    expect(mayShowName('S3')).toBe(true);
    expect(mayShowName('S4')).toBe(true);
    for (const s of ['S5', 'S6', 'S7', 'S9', 'S10'] as const) expect(mayShowName(s)).toBe(false);
  });

  it('UX-001: success about 3 s, ask-teacher 6-8 s, not saved 8 s, assistance 30 s', () => {
    const c = DEFAULT_STATION_CONFIG;
    expect(displayMsFor('S3', c)).toBe(c.confirmationDisplayMs);
    expect(displayMsFor('S6', c)).toBeGreaterThanOrEqual(6000);
    expect(displayMsFor('S6', c)).toBeLessThanOrEqual(8000);
    expect(displayMsFor('S9', c)).toBe(8000);
    expect(displayMsFor('S10', c)).toBe(30_000);
    expect(displayMsFor('S1', c)).toBeNull();
  });
});

describe('Feedback sound (TC-CHD-007, UX-006)', () => {
  it('TC-CHD-007: every tone is shorter than 1 s', () => {
    for (const family of Object.keys(TONES) as SoundFamily[]) {
      expect(toneDurationMs(family)).toBeLessThan(1000);
    }
  });
});

describe('Honest readiness (FR-080, FR-081, BR-ATT-020, TC-STF-006)', () => {
  const now = Date.parse('2026-12-03T05:00:00.000Z');
  const base: ReadinessInput = {
    mode: 'keyboard_wedge',
    now,
    timeZone: 'Asia/Dhaka',
    focused: true,
    serialConnected: null,
    lastScanAt: null,
    verifiedAt: null,
    runStartedAt: now - 3_600_000,
    lastConnectAt: null,
    verifiedWindowMs: 240 * 60_000,
    recentFailures: 0,
    recentResults: 0,
  };

  it('TC-STF-006: keyboard mode never reports connected; it reports last scan received', () => {
    expect(readinessOf(base)).toMatchObject({ level: 'unknown', wire: 'unknown' });
    const r = readinessOf({ ...base, lastScanAt: now - 1000 });
    expect(r.level).toBe('receiving');
    expect(r.wire).toBe('ready');
    expect(r.level).not.toBe('connected');
  });

  it('FR-009: lost focus is "scan input not ready"', () => {
    expect(readinessOf({ ...base, focused: false, lastScanAt: now })).toMatchObject({
      level: 'input_not_ready',
      wire: 'not_ready',
    });
  });

  it('FR-081: a test card verifies until the window ends, the station restarts or reconnects', () => {
    const v = { ...base, lastScanAt: now - 10_000, verifiedAt: now - 10_000 };
    expect(readinessOf(v).level).toBe('verified');
    expect(readinessOf({ ...v, verifiedWindowMs: 5000 }).level).toBe('receiving');
    expect(readinessOf({ ...v, runStartedAt: now - 5000 }).level).toBe('receiving');
    expect(readinessOf({ ...v, lastConnectAt: now - 5000 }).level).toBe('receiving');
  });

  it('FR-080: rising unknown input is degraded; Web Serial reports connected / not detected', () => {
    expect(readinessOf({ ...base, recentFailures: 3, recentResults: 5 }).wire).toBe('degraded');
    expect(readinessOf({ ...base, mode: 'web_serial', serialConnected: false }).wire).toBe(
      'not_detected',
    );
    expect(readinessOf({ ...base, mode: 'web_serial', serialConnected: true }).level).toBe(
      'connected',
    );
  });
});

describe('Diagnostics (OPS-020, TC-NFR-042, TC-OPS-017)', () => {
  it('TC-NFR-042: copy diagnostics has version, persistence and queue but no names, values or credential', () => {
    const text = buildDiagnostics({
      generatedAt: '2026-12-03T05:00:00.000Z',
      deviceId: '0190a7c2-0000-7000-8000-000000000001',
      centerId: '0190a7c2-0000-7000-8000-000000000002',
      userAgent: 'Chrome/130',
      online: false,
      scanner: { mode: 'keyboard_wedge', baudRate: 9600 },
      webSerialSupported: true,
      readiness: {
        level: 'receiving',
        wire: 'ready',
        verified: false,
        lastScanAt: 1,
        verifiedAt: null,
      },
      storage: {
        persisted: true,
        usage: 1_048_576,
        quota: 10_485_760,
        suspectedPrivateMode: false,
      },
      queue: { pending: 3, oldestPendingAt: '2026-12-03T04:00:00.000Z', sentKept: 10, rejected: 0 },
      rosterVersion: 4,
      rosterSize: 120,
      rosterFetchedAt: null,
      clockOffsetS: 2,
      lastHeartbeatOkAt: null,
      configReceivedAt: null,
      partialFrames: 1,
      outcomes: [
        {
          at: '2026-12-03T04:59:00.000Z',
          outcome: 'arrival',
          family: 'youre_in',
          saved: 'station',
          provisional: true,
          readinessCheck: false,
        },
      ],
    });
    expect(text).toContain('App version');
    expect(text).toContain('Persistent storage: granted');
    expect(text).toContain('Queue - waiting to send: 3');
    expect(text).toContain('arrival');
    expect(text).not.toMatch(/credential|Bearer|short_name|value/i);
  });
});

describe('Staff PIN (FR-012, Track 13 staff mode)', () => {
  it('accepts 6-12 digits only', () => {
    expect(isValidPinFormat('123456')).toBe(true);
    expect(isValidPinFormat('12345')).toBe(false);
    expect(isValidPinFormat('12345a')).toBe(false);
  });

  it('verifies the PBKDF2 hash and locks after repeated failures', async () => {
    let record = await hashPin('482913', 1000);
    expect(JSON.stringify(record)).not.toContain('482913');
    const now = Date.now();
    expect((await verifyPin(record, '482913', now)).ok).toBe(true);
    for (let i = 0; i < PIN_MAX_ATTEMPTS; i++) {
      const r = await verifyPin(record, '000000', now);
      expect(r.ok).toBe(false);
      record = r.record;
    }
    const locked = await verifyPin(record, '482913', now);
    expect(locked.ok).toBe(false);
  });
});

describe('Web Serial framing (TC-HW-022, HW-017)', () => {
  it('TC-HW-022: splits CR/LF frames and discards a stale partial', () => {
    const frames: string[] = [];
    const partials: number[] = [];
    const f = new SerialFramer({
      onFrame: (raw) => frames.push(raw),
      onPartial: (_r, n) => partials.push(n),
    });
    f.push('ABC1', 0);
    f.push('23\r\n', 10);
    f.push('XY', 20);
    f.expire(2000);
    f.push('Q9Z8\n', 2010);
    expect(frames).toEqual(['ABC123', 'Q9Z8']);
    expect(partials).toEqual([2]);
  });

  it('TC-RES-011 / FR-080: true connect and disconnect; restarting keeps one expiry timer', async () => {
    vi.useFakeTimers();
    try {
      const port = Object.assign(new EventTarget(), {
        readable: null,
        open: vi.fn(async () => undefined),
        close: vi.fn(async () => undefined),
      }) as unknown as SerialPortLike;
      const serial = Object.assign(new EventTarget(), {
        getPorts: vi.fn(async () => [port]),
        requestPort: vi.fn(async () => port),
      }) as unknown as SerialLike;
      const status: string[] = [];
      const capture = new WebSerialCapture(
        serial,
        () => 9600,
        { onFrame: () => undefined, onPartial: () => undefined },
        {
          onConnected: () => status.push('connected'),
          onDisconnected: (reason) => status.push(reason),
        },
      );
      await capture.start();
      expect(capture.connected).toBe(true);
      const disconnect = new Event('disconnect');
      Object.defineProperty(disconnect, 'target', { value: port });
      capture['onDisconnect'](disconnect);
      expect(status).toEqual(['connected', 'unplugged']);
      // A connect event without a port target runs start() again.
      await capture.start();
      expect(vi.getTimerCount()).toBe(1);
      expect(status.at(-1)).toBe('connected');
      await capture.stop();
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('Retry policy (FR-099, API-004)', () => {
  it('classifies statuses: 401 auth, 429 wait, 409/5xx retry, 422 mismatch conflict, 400 reject', () => {
    expect(classifyStatus(401, 'unauthenticated')).toBe('auth');
    expect(classifyStatus(429, 'rate-limited')).toBe('rate_limited');
    expect(classifyStatus(409, 'idempotency-in-progress')).toBe('retry');
    expect(classifyStatus(503, 'service-unavailable')).toBe('retry');
    expect(classifyStatus(422, 'idempotency-key-mismatch')).toBe('conflict');
    expect(classifyStatus(400, 'validation-failed')).toBe('reject');
  });

  it('backs off exponentially with a ceiling and honours Retry-After', () => {
    const d1 = backoffDelayMs(1, 2000, 60_000, () => 0.5);
    const d6 = backoffDelayMs(6, 2000, 60_000, () => 0.5);
    expect(d1).toBeLessThan(d6);
    expect(backoffDelayMs(20, 2000, 60_000, () => 1)).toBeLessThanOrEqual(60_000);
    expect(retryAfterDelayMs(7, 2000, 60_000)).toBe(7000);
  });
});

describe('Roster hash and storage health (FR-097, NFR-091)', () => {
  it('FR-097: HMAC-SHA-256 with the roster salt, hex encoded and deterministic', async () => {
    const h = await createRosterHasher(btoa('roster-salt-0001'), 's1');
    const a = await h.hash('ABC123');
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(await h.hash('ABC123')).toBe(a);
    expect(await h.hash('ABC124')).not.toBe(a);
  });

  it('NFR-091: asks for persistence and flags a small private-window quota', async () => {
    const health = await requestPersistence({
      persisted: async () => false,
      persist: async () => true,
      estimate: async () => ({ usage: 10, quota: 50 * 1024 * 1024 }),
    });
    expect(health.persisted).toBe(true);
    expect(health.suspectedPrivateMode).toBe(true);
    expect(usagePercent({ ...health, usage: 25 * 1024 * 1024 })).toBe(50);
  });
});
