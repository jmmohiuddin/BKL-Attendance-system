import {
  OUTCOME_FAMILY,
  SCAN_OUTCOMES,
  type HeartbeatBody,
  type ScanBatch,
  type ScanEnvelope,
} from '@bkl/contracts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StationController } from '../core/controller.ts';
import { stationConfigFromSettings, scanValidatorOf } from '../core/config.ts';
import { hashPin } from '../core/staffPin.ts';
import { createRosterHasher } from '../roster/rosterHash.ts';
import { MemoryStationStore } from '../testing/memoryStore.ts';
import {
  answerStaffAuth,
  CENTER_ID,
  json,
  outboxRecord,
  problem,
  scanResult,
  staffAuthServer,
  staffMe,
  STATION_ID,
  STUDENT_ID,
  type StaffAuthServer,
} from '../testing/fixtures.ts';

// Captured before fake timers are installed: lets real async work (WebCrypto) run between steps.
const realSetTimeout = globalThis.setTimeout;
const SALT = btoa('center-roster-salt-01');
const START = Date.parse('2026-12-03T04:00:00.000Z'); // 10:00 Asia/Dhaka

interface Server {
  online: boolean;
  scans: ScanEnvelope[];
  heartbeats: HeartbeatBody[];
  calls: { url: string; init: RequestInit | undefined }[];
  scanAnswer: (e: ScanEnvelope) => Response;
  heartbeatAnswer: () => Response;
  settings: Record<string, unknown>;
  /** Staff sign-in endpoints (FR-012). */
  auth: StaffAuthServer;
}

function makeServer(): Server & { fetch: typeof fetch } {
  const server: Server = {
    online: true,
    scans: [],
    heartbeats: [],
    calls: [],
    settings: {},
    auth: staffAuthServer(),
    scanAnswer: (e) => json(scanResult(e.event_id)),
    heartbeatAnswer: () =>
      json({
        server_time: new Date(Date.now()).toISOString(),
        clock_offset_s: 2,
        config_version: 1,
        roster_version: 1,
        settings: server.settings,
      }),
  };
  const fetchImpl: typeof fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    server.calls.push({ url, init });
    if (!server.online) throw new TypeError('Failed to fetch');
    const authAnswer = answerStaffAuth(server.auth, url, init);
    if (authAnswer) return authAnswer;
    if (url.endsWith('/api/v1/scans')) {
      const body = JSON.parse(init?.body as string) as ScanEnvelope | ScanBatch;
      if ('batch' in body) {
        server.scans.push(...body.batch);
        return json({ results: body.batch.map((e) => scanResult(e.event_id)) });
      }
      server.scans.push(body);
      return server.scanAnswer(body);
    }
    if (url.endsWith('/devices/enrolment/redeem')) {
      return json({
        device_id: STATION_ID,
        center_id: CENTER_ID,
        label: 'Front door',
        credential: 'device-credential-rotated-0002',
      });
    }
    if (url.includes('/heartbeat')) {
      server.heartbeats.push(JSON.parse(init?.body as string) as HeartbeatBody);
      return server.heartbeatAnswer();
    }
    if (url.includes('/roster')) {
      const hasher = await createRosterHasher(SALT, 's1');
      return json({
        version: 1,
        center_id: CENTER_ID,
        full: true,
        hash_salt_id: 's1',
        hash_salt: SALT,
        items: [
          {
            value_hash: await hasher.hash('BKL-0042'),
            student_id: STUDENT_ID,
            short_display_name: 'Rafi',
            status: 'active',
            symbol: 'mango',
          },
        ],
      });
    }
    return problem(404, 'not-found');
  };
  return Object.assign(server, { fetch: fetchImpl });
}

async function enrolledStore(): Promise<MemoryStationStore> {
  const store = new MemoryStationStore();
  store.meta.identity = {
    deviceId: STATION_ID,
    centerId: CENTER_ID,
    label: 'Front door',
    credential: 'device-credential-secret-0001',
    enrolledAt: '2026-12-01T04:00:00.000Z',
  };
  store.meta.staffPin = await hashPin('482913', 1000);
  return store;
}

/** Advance fake time in small steps, letting real async work (WebCrypto) finish in between. */
async function flush(ms = 50, step = 10) {
  for (let t = 0; t < ms; t += step) {
    await vi.advanceTimersByTimeAsync(step);
    await new Promise<void>((r) => realSetTimeout(r, 4));
  }
}

/**
 * Advance fake time in small steps until `done()` holds (or `maxMs` of fake time pass). Robust under
 * machine load: real async work (WebCrypto hashing, IndexedDB-like stores) gets real time between
 * steps however long it takes, instead of a fixed fake-time budget racing it.
 */
async function flushUntil(done: () => boolean, maxMs = 2000, step = 10) {
  for (let t = 0; t < maxMs && !done(); t += step) {
    await vi.advanceTimersByTimeAsync(step);
    await new Promise<void>((r) => realSetTimeout(r, 4));
  }
}

const sound = { play: vi.fn(), unlock: vi.fn() };

function makeController(
  store: MemoryStationStore,
  server: ReturnType<typeof makeServer>,
  fetchImpl: typeof fetch = server.fetch,
  mono: () => number = () => Date.now(),
) {
  return new StationController({
    openStore: async () => store,
    fetchImpl,
    sound,
    win: window,
    serial: null,
    storageManager: {
      persisted: async () => true,
      estimate: async () => ({ usage: 1_000_000, quota: 2_000_000_000 }),
    },
    isOnline: () => server.online,
    mono,
    userAgent: 'test-agent',
  });
}

let controller: StationController | null = null;

/** FR-012: staff sign in at the station with their own account (no PIN). */
async function signInStaff(
  c: StationController,
  server: ReturnType<typeof makeServer>,
  me = staffMe(),
) {
  server.auth.accounts.set('teacher.one', { password: 'correct horse battery', me });
  return c.staffSignIn('teacher.one', 'correct horse battery');
}

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'],
  });
  vi.setSystemTime(START);
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  sound.play.mockClear();
});

afterEach(() => {
  controller?.dispose();
  controller = null;
  vi.useRealTimers();
});

describe('Station controller (WP-D1/D2/D3)', () => {
  it('boots to Ready, sends a heartbeat with honest telemetry and caches the roster', async () => {
    const store = await enrolledStore();
    const server = makeServer();
    controller = makeController(store, server);
    await controller.boot();
    await flush(200);
    const s = controller.getSnapshot();
    expect(s.phase).toBe('running');
    expect(s.screen.id).toBe('S1');
    expect(s.clockOffsetS).toBe(2);
    expect(s.roster?.size).toBe(1);
    const hb = server.heartbeats[0]!;
    expect(hb).toMatchObject({
      scanner_mode: 'keyboard_wedge',
      readiness: 'unknown',
      persistence_granted: true,
      queue_depth: 0,
    });
    expect(hb.device_time).toBe(new Date(START).toISOString());
  });

  it('TC-CHD-004 / FR-031: an online arrival shows You are in, then returns to Ready', async () => {
    const store = await enrolledStore();
    const server = makeServer();
    controller = makeController(store, server);
    await controller.boot();
    await flush(200);
    controller.handleFrame('BKL-0042', 40);
    await flush(100);
    expect(controller.getSnapshot().screen.id).toBe('S3');
    expect(sound.play).toHaveBeenCalledWith('youre_in', expect.any(Number));
    expect(server.scans).toHaveLength(1);
    expect(server.scans[0]).toMatchObject({
      station_id: STATION_ID,
      value: 'BKL-0042',
      sequence: 1,
    });
    await flush(3200, 100);
    expect(controller.getSnapshot().screen.id).toBe('S1');
  });

  it('FR-032 / TC-CHD-012: the short name shows only when the center chose short_name', async () => {
    const store = await enrolledStore();
    store.meta.settings = { confirmation_mode: 'short_name' };
    const server = makeServer();
    server.settings = { confirmation_mode: 'short_name' };
    server.scanAnswer = (e) =>
      json({ ...scanResult(e.event_id), display: { family: 'youre_in', short_name: 'Rafi' } });
    controller = makeController(store, server);
    await controller.boot();
    await flush(200);
    controller.handleFrame('BKL-0042');
    // Wait for the confirmation itself (the S3 screen with the server answer), not a fixed 100 ms.
    await flushUntil(
      () => controller!.getSnapshot().screen.id === 'S3' && server.scans.length === 1,
    );
    expect(controller.getSnapshot().screen).toMatchObject({ id: 'S3', shortName: 'Rafi' });
  });

  it('TC-OFF-001 / NFR-002: offline, the scan is saved on the station and confirmed provisionally', async () => {
    const store = await enrolledStore();
    const server = makeServer();
    controller = makeController(store, server);
    await controller.boot();
    await flush(200); // roster cached while online
    server.online = false;
    controller.handleFrame('BKL-0042');
    await flush(100);
    const s = controller.getSnapshot();
    expect(s.screen).toMatchObject({ id: 'S3', provisional: true });
    expect(s.queue.pending).toBe(1);
    const rec = [...store.events.values()][0]!;
    expect(rec).toMatchObject({ provisional_outcome: 'arrival', state: 'pending' });
    // Back online: the queue is sent with the original event ID (FR-099).
    server.online = true;
    window.dispatchEvent(new Event('online'));
    await flush(300);
    expect(server.scans.some((e) => e.event_id === rec.event_id && e.offline === true)).toBe(true);
    expect(store.events.get(rec.event_id)?.state).toBe('sent');
  });

  it('TC-DUP-003 / BR-ATT-016: a repeat read within 2 s is suppressed and logged, not shown again', async () => {
    const store = await enrolledStore();
    const server = makeServer();
    controller = makeController(store, server);
    await controller.boot();
    await flush(200);
    controller.handleFrame('BKL-0042');
    await flush(50);
    controller.handleFrame('BKL-0042');
    await flush(2500, 100);
    const records = [...store.events.values()];
    expect(records.filter((r) => r.provisional_outcome === 'suppressed')).toHaveLength(1);
    expect(sound.play).toHaveBeenCalledTimes(1);
    expect(server.scans.filter((e) => e.provisional_outcome === 'suppressed')).toHaveLength(1);
  });

  it('TC-CHD-006 / FR-011: the same unknown code twice in 60 s -> Assistance required and staff alerted', async () => {
    const store = await enrolledStore();
    const server = makeServer();
    server.scanAnswer = (e) => json(scanResult(e.event_id, 'unknown'));
    controller = makeController(store, server);
    await controller.boot();
    await flush(200);
    controller.handleFrame('ZZZ-9999');
    await flush(100);
    expect(controller.getSnapshot().screen.id).toBe('S6');
    await flush(7100, 100);
    controller.handleFrame('ZZZ-9999');
    await flush(600, 50);
    expect(controller.getSnapshot().screen.id).toBe('S10');
    const alerted = server.heartbeats.find((h) =>
      h.station_events?.some((e) => e.type === 'assistance_required'),
    );
    expect(alerted).toBeDefined();
    expect(JSON.stringify(alerted)).not.toContain('ZZZ-9999');
  });

  it('FR-007: a second, different code waits until the first result has shown for 1 s', async () => {
    const store = await enrolledStore();
    const server = makeServer();
    controller = makeController(store, server);
    await controller.boot();
    await flush(200);
    controller.handleFrame('BKL-0042');
    controller.handleFrame('BKL-0043');
    await flush(100);
    expect(server.scans.map((e) => e.value)).toEqual(['BKL-0042']);
    await flush(1100, 50);
    expect(server.scans.map((e) => e.value)).toEqual(['BKL-0042', 'BKL-0043']);
    expect(server.scans[1]!.sequence).toBe(2);
  });

  it('FR-081: a test-card scan marks readiness verified and is reported in the heartbeat', async () => {
    const store = await enrolledStore();
    const server = makeServer();
    server.scanAnswer = (e) =>
      json({ ...scanResult(e.event_id, 'ignored_repeat'), readiness_check: true });
    controller = makeController(store, server);
    await controller.boot();
    await flush(200);
    controller.handleFrame('TEST-CARD');
    // The hashing and send path runs on real microtasks/crypto; under a loaded
    // full run it can need more than one 100 ms flush, so wait (bounded).
    for (let i = 0; i < 20 && controller.getSnapshot().readiness.level !== 'verified'; i++) {
      await flush(100);
    }
    const s = controller.getSnapshot();
    expect(s.readiness.level).toBe('verified');
    expect(s.readiness.verifiedAt).not.toBeNull();
    expect(controller.heartbeatBody().verified_at).toBe(
      new Date(s.readiness.verifiedAt!).toISOString(),
    );
  });

  it('TC-CHD-011 / TC-RES-001 / TC-RES-002: restart keeps the queue, the sequence and today’s presence', async () => {
    const store = await enrolledStore();
    const hasher = await createRosterHasher(SALT, 's1');
    store.meta.rosterMeta = {
      version: 1,
      centerId: CENTER_ID,
      hashSaltId: 's1',
      hashSaltB64: SALT,
      fetchedAt: new Date(START).toISOString(),
      fullFetchedAt: new Date(START).toISOString(),
    };
    store.roster.set(await hasher.hash('BKL-0042'), {
      value_hash: await hasher.hash('BKL-0042'),
      student_id: STUDENT_ID,
      short_display_name: 'Rafi',
      status: 'active',
    });
    const arrivedAt = START - 3 * 3_600_000;
    await store.addEvent(
      outboxRecord({ at: arrivedAt, sequence: 41, offline: true, provisional_outcome: 'arrival' }),
    );
    store.meta.lastAliveAt = new Date(START - 60_000).toISOString();
    const server = makeServer();
    server.online = false;
    controller = makeController(store, server);
    await controller.boot();
    await flush(100);
    let s = controller.getSnapshot();
    expect(s.queue.pending).toBe(1);
    expect(s.presentCount).toBe(1);
    expect(store.meta.pendingEvents.some((e) => e.type === 'restarted')).toBe(true);
    // Same child scans again after the restart: departure, with the next sequence number.
    controller.handleFrame('BKL-0042');
    await flush(100);
    s = controller.getSnapshot();
    expect(s.screen.id).toBe('S4');
    const newest = [...store.events.values()].find((r) => r.sequence === 42);
    expect(newest?.provisional_outcome).toBe('departure');
  });

  it('401: the station rests (S8) and asks staff to set it up again; the scan stays queued', async () => {
    const store = await enrolledStore();
    const server = makeServer();
    server.heartbeatAnswer = () => problem(401, 'unauthenticated', { code: 'device_revoked' });
    controller = makeController(store, server);
    await controller.boot();
    await flush(200);
    const s = controller.getSnapshot();
    expect(s.needsEnrolment).toBe(true);
    expect(s.screen.id).toBe('S8');
  });

  it('FR-078: staff pair the station again with a new code; the queued scans are kept and sent', async () => {
    const store = await enrolledStore();
    const server = makeServer();
    let revoked = true;
    server.heartbeatAnswer = () =>
      revoked
        ? problem(401, 'unauthenticated', { code: 'device_revoked' })
        : json({
            server_time: new Date(Date.now()).toISOString(),
            clock_offset_s: 0,
            config_version: 1,
            roster_version: 1,
            settings: {},
          });
    const realScanAnswer = server.scanAnswer;
    server.scanAnswer = (e) => (revoked ? problem(401, 'unauthenticated') : realScanAnswer(e));
    controller = makeController(store, server);
    await controller.boot();
    await flush(200);
    expect(controller.getSnapshot().needsEnrolment).toBe(true);
    await store.addEvent(outboxRecord({ at: START - 60_000, sequence: 1 }));
    revoked = false;
    expect(await signInStaff(controller, server)).toEqual({ kind: 'ok' });
    expect(await controller.rePair('1234-5678-9012')).toEqual({ ok: true });
    await flush(300);
    expect(controller.getSnapshot().needsEnrolment).toBe(false);
    expect(store.meta.identity?.credential).toBe('device-credential-rotated-0002');
    expect([...store.events.values()][0]?.state).toBe('sent');
  });

  it('TC-CHD-010 / FR-012: no cookies or staff session; device bearer only; credential not in localStorage', async () => {
    const store = await enrolledStore();
    const server = makeServer();
    controller = makeController(store, server);
    await controller.boot();
    await flush(200);
    controller.handleFrame('BKL-0042');
    await flush(100);
    expect(server.calls.length).toBeGreaterThan(0);
    // The only same-origin calls are the start-up check for a staff sign-in left open (FR-012).
    const authCalls = server.calls.filter((c) => c.url.includes('/api/v1/auth/'));
    expect(authCalls.map((c) => c.url)).toEqual(['/api/v1/auth/me']);
    for (const call of authCalls) {
      expect((call.init?.headers as Record<string, string>).Authorization).toBeUndefined();
    }
    for (const call of server.calls.filter((c) => !c.url.includes('/api/v1/auth/'))) {
      expect(call.init?.credentials).toBe('omit');
      expect((call.init?.headers as Record<string, string>).Authorization).toBe(
        'Bearer device-credential-secret-0001',
      );
    }
    expect(document.cookie).toBe('');
    for (let i = 0; i < localStorage.length; i++) {
      expect(localStorage.getItem(localStorage.key(i)!)).not.toContain('device-credential');
    }
    expect(controller.diagnosticsText()).not.toContain('device-credential');
    expect(controller.diagnosticsText()).not.toContain('BKL-0042');
  });

  it('FR-012 staff mode: staff sign-in required, scans become a masked scanner test and are not sent', async () => {
    const store = await enrolledStore();
    const server = makeServer();
    controller = makeController(store, server);
    await controller.boot();
    await flush(200);
    server.auth.accounts.set('teacher.one', { password: 'right', me: staffMe() });
    expect(await controller.staffSignIn('teacher.one', 'wrong')).toEqual({ kind: 'invalid' });
    expect(controller.getSnapshot().staffMode).toBe(false);
    expect(await signInStaff(controller, server)).toEqual({ kind: 'ok' });
    expect(controller.getSnapshot().screen.id).toBe('S11');
    controller.handleFrame('BKL-0042', 60);
    await flush(50);
    const s = controller.getSnapshot();
    expect(s.lastStaffTest).toMatchObject({ length: 8, valid: true, masked: '•••••042' });
    expect(server.scans).toHaveLength(0);
    // Auto-exit after 2 minutes without staff interaction, and the staff member is signed out.
    await flush(121_000, 1000);
    expect(controller.getSnapshot().staffMode).toBe(false);
    expect(server.auth.signOuts).toEqual(['csrf-token-of-staff-0001']);
  });

  it('FR-003: an invalid identifier is sent raw for the server log and shows Ask your teacher', async () => {
    const store = await enrolledStore();
    const server = makeServer();
    server.scanAnswer = (e) => json(scanResult(e.event_id, 'unknown'));
    controller = makeController(store, server);
    await controller.boot();
    await flush(200);
    const cfg = stationConfigFromSettings({});
    expect(scanValidatorOf(cfg)('a!').ok).toBe(false);
    controller.handleFrame('a!');
    await flush(100);
    expect(controller.getSnapshot().screen.id).toBe('S7');
  });

  it('FR-035 / FR-008: after a restart a scan the child was told was Not saved does not count as present', async () => {
    const store = await enrolledStore();
    const hasher = await createRosterHasher(SALT, 's1');
    const valueHash = await hasher.hash('BKL-0042');
    store.meta.rosterMeta = {
      version: 1,
      centerId: CENTER_ID,
      hashSaltId: 's1',
      hashSaltB64: SALT,
      fetchedAt: new Date(START).toISOString(),
      fullFetchedAt: new Date(START).toISOString(),
    };
    store.roster.set(valueHash, {
      value_hash: valueHash,
      student_id: STUDENT_ID,
      short_display_name: 'Rafi',
      status: 'active',
    });
    await store.addEvent(
      outboxRecord({
        at: START - 3 * 3_600_000,
        sequence: 7,
        provisional_outcome: 'arrival',
        state: 'rejected',
        last_error: 'shown_not_saved',
      }),
    );
    const server = makeServer();
    server.online = false;
    controller = makeController(store, server);
    await controller.boot();
    await flush(100);
    expect(controller.getSnapshot().presentCount).toBe(0);
    controller.handleFrame('BKL-0042');
    await flush(100);
    expect(controller.getSnapshot().screen.id).toBe('S3');
    expect([...store.events.values()].find((r) => r.sequence === 8)?.provisional_outcome).toBe(
      'arrival',
    );
  });

  it('TC-OFF-003 / NFR-031: an unsent scan older than 30 min while online raises the alert', async () => {
    const store = await enrolledStore();
    await store.addEvent(outboxRecord({ at: START - 31 * 60_000, sequence: 1, offline: true }));
    const server = makeServer();
    const fetchOk = server.fetch;
    server.fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (url.endsWith('/api/v1/scans')) return problem(503, 'service-unavailable');
      return fetchOk(input, init);
    };
    controller = makeController(store, server);
    await controller.boot();
    await flush(300);
    const s = controller.getSnapshot();
    expect(s.notConnected).toBe(false);
    expect(s.queue.pending).toBe(1);
    expect(s.unsentAlert).toBe(true);
    expect(server.heartbeats.at(-1)?.oldest_queued_at).toBe(
      new Date(START - 31 * 60_000).toISOString(),
    );
  });

  it('heartbeat: events raised while a heartbeat is out, or beyond the 50-event cap, are not lost', async () => {
    const store = await enrolledStore();
    store.meta.pendingEvents = Array.from({ length: 50 }, (_, i) => ({
      type: 'restarted' as const,
      at: new Date(START - (50 - i) * 1000).toISOString(),
      detail: { n: i },
    }));
    const server = makeServer();
    controller = makeController(store, server);
    const internals = controller as unknown as {
      addStationEvent(type: string, detail?: Record<string, unknown>): void;
      sink: { onPartial(reason: string, length: number): void };
    };
    const okAnswer = server.heartbeatAnswer;
    let raiseDuringRequest = true;
    server.heartbeatAnswer = () => {
      if (raiseDuringRequest) {
        raiseDuringRequest = false;
        internals.addStationEvent('focus_lost', { late: true });
      }
      return okAnswer();
    };
    internals.sink.onPartial('timeout', 3);
    await controller.boot();
    await flush(200);
    const first = server.heartbeats[0]!;
    expect(first.station_events).toHaveLength(50);
    // Oldest queued first; the synthesized partial-frame report fills the last slot.
    expect(first.station_events?.[0]?.detail).toEqual({ n: 0 });
    expect(first.station_events?.[48]?.detail).toEqual({ n: 48 });
    expect(first.station_events?.[49]?.type).toBe('partial_frame');
    // The event left out by the cap and the one raised during the request are still queued.
    const left = store.meta.pendingEvents.map((e) => e.detail);
    expect(left).toContainEqual({ n: 49 });
    expect(left).toContainEqual({ late: true });
    await controller.heartbeat();
    const second = server.heartbeats.at(-1)!;
    expect(second.station_events?.map((e) => e.detail)).toEqual(
      expect.arrayContaining([{ n: 49 }, { late: true }]),
    );
  });

  it('DATA-023: de-enrolment is refused when more scans wait than staff confirmed losing', async () => {
    const store = await enrolledStore();
    const server = makeServer();
    server.online = false;
    controller = makeController(store, server);
    await controller.boot();
    await flush(100);
    controller.handleFrame('ZZZ-0001');
    await flush(100);
    expect(controller.getSnapshot().queue.pending).toBe(1);
    expect(await controller.deEnrol(0)).toEqual({ ok: false, pending: 1 });
    expect(store.meta.identity).not.toBeNull();
    expect(await controller.deEnrol(1)).toEqual({ ok: true, pending: 0 });
    expect(store.meta.identity).toBeNull();
    expect(store.events.size).toBe(0);
    expect(controller.getSnapshot().phase).toBe('enrol');
  });

  it('TC-CHD-005 / UX-004 / FR-006: indicator only after 1 s; no server answer in 3 s -> local confirm', async () => {
    const store = await enrolledStore();
    const server = makeServer();
    const fetchOk = server.fetch;
    server.fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (url.endsWith('/api/v1/scans') && !(init?.body as string).includes('"batch"')) {
        await new Promise((r) => setTimeout(r, 10_000));
      }
      return fetchOk(input, init);
    };
    controller = makeController(store, server);
    await controller.boot();
    await flush(200);
    controller.handleFrame('BKL-0042');
    await flush(500);
    expect(controller.getSnapshot().screen.id).toBe('S1');
    expect(controller.getSnapshot().processingVisible).toBe(false);
    await flush(700);
    expect(controller.getSnapshot().screen.id).toBe('S2');
    expect(controller.getSnapshot().processingVisible).toBe(true);
    await flush(2000);
    const s = controller.getSnapshot();
    expect(s.screen).toMatchObject({ id: 'S3', provisional: true });
    expect(s.processingVisible).toBe(false);
    expect(store.events.size).toBe(1);
  });

  it('FR-009: lost focus reports "input not ready" and is sent once in the heartbeat', async () => {
    const store = await enrolledStore();
    const server = makeServer();
    const hasFocus = vi.spyOn(document, 'hasFocus');
    controller = makeController(store, server);
    await controller.boot();
    await flush(200);
    hasFocus.mockReturnValue(false);
    window.dispatchEvent(new Event('blur'));
    await flush(600);
    expect(controller.getSnapshot().readiness.level).toBe('input_not_ready');
    await controller.heartbeat();
    const hb = server.heartbeats.at(-1)!;
    expect(hb.readiness).toBe('not_ready');
    expect(hb.station_events?.some((e) => e.type === 'focus_lost')).toBe(true);
    hasFocus.mockReturnValue(true);
    await flush(600);
    expect(controller.getSnapshot().readiness.level).not.toBe('input_not_ready');
    await controller.heartbeat();
    expect(server.heartbeats.at(-1)?.station_events?.some((e) => e.type === 'focus_lost')).not.toBe(
      true,
    );
  });

  describe('FR-009 / TC-HW-010 focus guard: focus is taken back within 1 s', () => {
    it('FR-009 TC-HW-010 focus lost without any event: window.focus() is called within 1000 ms and readiness recovers', async () => {
      const store = await enrolledStore();
      const server = makeServer();
      const hasFocus = vi.spyOn(document, 'hasFocus');
      const focus = vi.spyOn(window, 'focus').mockImplementation(() => undefined);
      controller = makeController(store, server);
      await controller.boot();
      await flush(200);
      expect(controller.getSnapshot().readiness.level).not.toBe('input_not_ready');
      focus.mockClear();
      // A pop-up stole focus and no 'blur' reached the page: only the periodic guard notices.
      hasFocus.mockReturnValue(false);
      await vi.advanceTimersByTimeAsync(1000);
      expect(focus).toHaveBeenCalled();
      expect(controller.getSnapshot().readiness.level).toBe('input_not_ready');
      // The guard keeps trying while focus is still lost (every focusGuardMs, at least once a second).
      const before = focus.mock.calls.length;
      await vi.advanceTimersByTimeAsync(1000);
      expect(focus.mock.calls.length).toBeGreaterThan(before);
      // Focus comes back: readiness recovers and the next heartbeat reports the input as focused.
      hasFocus.mockReturnValue(true);
      window.dispatchEvent(new Event('focus'));
      await flush(50);
      expect(controller.getSnapshot().readiness.level).not.toBe('input_not_ready');
      await controller.heartbeat();
      const hb = server.heartbeats.at(-1)!;
      expect(hb.readiness).not.toBe('not_ready');
      // No more attempts once focus is back.
      focus.mockClear();
      await vi.advanceTimersByTimeAsync(1000);
      expect(focus).not.toHaveBeenCalled();
    });

    it('FR-009 TC-HW-010 a blur takes focus back at once, well inside 1 s', async () => {
      const store = await enrolledStore();
      const server = makeServer();
      const hasFocus = vi.spyOn(document, 'hasFocus');
      const focus = vi.spyOn(window, 'focus').mockImplementation(() => undefined);
      controller = makeController(store, server);
      await controller.boot();
      await flush(200);
      focus.mockClear();
      hasFocus.mockReturnValue(false);
      window.dispatchEvent(new Event('blur'));
      expect(focus).toHaveBeenCalledTimes(1);
    });

    it('FR-009 a hidden page counts as focus lost and is taken back', async () => {
      const store = await enrolledStore();
      const server = makeServer();
      const focus = vi.spyOn(window, 'focus').mockImplementation(() => undefined);
      const visibility = vi.spyOn(document, 'visibilityState', 'get');
      controller = makeController(store, server);
      await controller.boot();
      await flush(200);
      focus.mockClear();
      visibility.mockReturnValue('hidden');
      await vi.advanceTimersByTimeAsync(1000);
      expect(focus).toHaveBeenCalled();
      expect(controller.getSnapshot().readiness.level).toBe('input_not_ready');
      visibility.mockRestore();
    });

    it('FR-009 FR-012 staff mode open (not assisting): the guard does not pull focus from the staff form', async () => {
      const store = await enrolledStore();
      const server = makeServer();
      const hasFocus = vi.spyOn(document, 'hasFocus');
      const focus = vi.spyOn(window, 'focus').mockImplementation(() => undefined);
      controller = makeController(store, server);
      await controller.boot();
      await flush(200);
      expect(await signInStaff(controller, server)).toEqual({ kind: 'ok' });
      expect(controller.getSnapshot().staffMode).toBe(true);
      focus.mockClear();
      hasFocus.mockReturnValue(false);
      window.dispatchEvent(new Event('blur'));
      await vi.advanceTimersByTimeAsync(1000);
      expect(focus).not.toHaveBeenCalled();
      // UX-024: while staff help a student scan, the child screen is back and the guard is active.
      controller.startAssisting();
      await vi.advanceTimersByTimeAsync(1000);
      expect(focus).toHaveBeenCalled();
    });

    it('FR-009 IMP-020 Web Serial scanner: no focus is needed, so the guard never calls window.focus()', async () => {
      const store = await enrolledStore();
      store.meta.scanner = { mode: 'web_serial', baudRate: 9600 };
      const server = makeServer();
      const hasFocus = vi.spyOn(document, 'hasFocus');
      const focus = vi.spyOn(window, 'focus').mockImplementation(() => undefined);
      controller = makeController(store, server);
      await controller.boot();
      await flush(200);
      focus.mockClear();
      hasFocus.mockReturnValue(false);
      window.dispatchEvent(new Event('blur'));
      await vi.advanceTimersByTimeAsync(1000);
      expect(focus).not.toHaveBeenCalled();
      expect(controller.getSnapshot().readiness.level).not.toBe('input_not_ready');
    });
  });

  it('UX-001 S12: Ready dims after 5 minutes without a scan and a scan still works', async () => {
    const store = await enrolledStore();
    const server = makeServer();
    controller = makeController(store, server);
    await controller.boot();
    await flush(200);
    await flush(5 * 60_000 + 1000, 1000);
    expect(controller.getSnapshot().screen.id).toBe('S12');
    controller.handleFrame('BKL-0042');
    await flush(100);
    expect(controller.getSnapshot().screen.id).toBe('S3');
  });
});

describe('FR-028 / BR-ATT-031 per-scan clock offset (KI-27)', () => {
  it('TC-TIM-002 FR-028 an online scan carries the last heartbeat offset (station minus server, s)', async () => {
    const store = await enrolledStore();
    const server = makeServer();
    controller = makeController(store, server);
    await controller.boot();
    await flush(200);
    expect(server.heartbeats.length).toBeGreaterThan(0);
    controller.handleFrame('BKL-0042');
    await flushUntil(() => server.scans.length === 1);
    expect(server.scans[0]!.clock_offset_s).toBe(2);
    expect([...store.events.values()][0]!.clock_offset_s).toBe(2);
  });

  it('TC-TIM-002 TC-RES-015 FR-028 BR-ATT-031 a clock set back while offline shows in the offset; occurred_at is never corrected', async () => {
    const store = await enrolledStore();
    const server = makeServer();
    // Monotonic clock independent of the wall clock: it keeps running when the wall clock is set back.
    let wallJumpMs = 0;
    controller = makeController(store, server, server.fetch, () => Date.now() - wallJumpMs);
    await controller.boot();
    await flush(200);
    server.online = false;
    window.dispatchEvent(new Event('offline'));
    // Someone sets the station clock back one hour (or the CMOS battery resets it).
    const HOUR = 3_600_000;
    wallJumpMs = -HOUR;
    vi.setSystemTime(Date.now() - HOUR);
    const capturedAt = Date.now();
    controller.handleFrame('BKL-0042');
    await flushUntil(() => store.events.size === 1);
    const rec = [...store.events.values()][0]!;
    expect(rec.occurred_at).toBe(new Date(capturedAt).toISOString());
    expect(rec.clock_offset_s).toBe(2 - 3600);
    // Back online: the queued scan is sent with the offset estimated at capture, not recomputed.
    server.online = true;
    window.dispatchEvent(new Event('online'));
    await flushUntil(() => server.scans.some((e) => e.event_id === rec.event_id), 3000);
    const sent = server.scans.find((e) => e.event_id === rec.event_id)!;
    expect(sent).toMatchObject({
      offline: true,
      occurred_at: rec.occurred_at,
      clock_offset_s: 2 - 3600,
    });
  });

  it('TC-TIM-002 FR-028 device sleep (monotonic clock paused) is not reported as a clock jump', async () => {
    const store = await enrolledStore();
    const server = makeServer();
    // The monotonic clock stops while the device sleeps; the wall clock keeps the real time.
    let sleptMs = 0;
    controller = makeController(store, server, server.fetch, () => Date.now() - sleptMs);
    await controller.boot();
    await flush(200);
    server.online = false;
    window.dispatchEvent(new Event('offline'));
    const EIGHT_HOURS = 8 * 3_600_000;
    sleptMs = EIGHT_HOURS;
    vi.setSystemTime(Date.now() + EIGHT_HOURS);
    controller.handleFrame('BKL-0042');
    await flushUntil(() => store.events.size === 1);
    expect([...store.events.values()][0]!.clock_offset_s).toBe(2);
  });

  it('TC-TIM-002 FR-028 no heartbeat since the station started: the offset is sent as null (unknown)', async () => {
    const store = await enrolledStore();
    const server = makeServer();
    server.heartbeatAnswer = () => problem(503, 'unavailable');
    controller = makeController(store, server);
    await controller.boot();
    await flush(200);
    controller.handleFrame('BKL-0042');
    await flushUntil(() => server.scans.length === 1);
    expect(server.scans[0]!.clock_offset_s).toBeNull();
  });
});

describe('FR-012 staff sign-in at the station (TC-CHD-010)', () => {
  it('TC-CHD-010 FR-012 a staff member with stations.status for this center opens staff mode; exit signs out', async () => {
    const store = await enrolledStore();
    const server = makeServer();
    controller = makeController(store, server);
    await controller.boot();
    await flush(200);
    expect(await signInStaff(controller, server)).toEqual({ kind: 'ok' });
    const s = controller.getSnapshot();
    expect(s.staffMode).toBe(true);
    expect(s.screen.id).toBe('S11');
    expect(s.staffUser).toEqual({ displayName: 'Nasrin Akter', canRemove: false });
    const signIn = server.calls.find((c) => c.url.endsWith('/auth/sign-in'))!;
    expect(signIn.init?.credentials).toBe('same-origin');
    expect((signIn.init?.headers as Record<string, string>).Authorization).toBeUndefined();
    controller.exitStaffMode();
    await flush(20);
    expect(controller.getSnapshot().staffMode).toBe(false);
    expect(controller.getSnapshot().staffUser).toBeNull();
    expect(server.auth.signOuts).toEqual(['csrf-token-of-staff-0001']);
    const signOut = server.calls.find((c) => c.url.endsWith('/auth/sign-out'))!;
    expect((signOut.init?.headers as Record<string, string>)['X-CSRF-Token']).toBe(
      'csrf-token-of-staff-0001',
    );
    // Nothing of the staff sign-in is stored on the station.
    expect(JSON.stringify(store.meta)).not.toContain('csrf-token-of-staff');
    expect(JSON.stringify(store.meta)).not.toContain('correct horse');
  });

  it('TC-CHD-010 FR-012 the 6-digit code is required when the account uses MFA; a wrong code keeps staff mode closed', async () => {
    const store = await enrolledStore();
    const server = makeServer();
    controller = makeController(store, server);
    await controller.boot();
    await flush(200);
    server.auth.accounts.set('lead.one', {
      password: 'pw',
      mfaCode: '123456',
      me: staffMe({
        mfa_state: 'verified',
        mfa_enrolled: true,
        mfa_required: true,
        roles: [{ role: 'center_lead', center_id: CENTER_ID }],
        permissions: ['stations.status', 'devices.revoke'],
        csrf_token: 'csrf-lead',
      }),
    });
    expect(await controller.staffSignIn('lead.one', 'pw')).toEqual({ kind: 'mfa' });
    expect(controller.getSnapshot().staffMode).toBe(false);
    expect(await controller.staffVerifyMfa('000000')).toEqual({ kind: 'invalid' });
    expect(controller.getSnapshot().staffMode).toBe(false);
    expect(await controller.staffVerifyMfa('123456')).toEqual({ kind: 'ok' });
    expect(controller.getSnapshot().staffUser).toEqual({
      displayName: 'Nasrin Akter',
      canRemove: true,
    });
    const verify = server.calls.find((c) => c.url.endsWith('/auth/mfa/verify'))!;
    expect((verify.init?.headers as Record<string, string>)['X-CSRF-Token']).toBe(
      'pending-lead.one',
    );
  });

  it('TC-CHD-010 FR-012 closing the dialog after the password step ends the half-open sign-in', async () => {
    const store = await enrolledStore();
    const server = makeServer();
    controller = makeController(store, server);
    await controller.boot();
    await flush(200);
    server.auth.accounts.set('lead.one', { password: 'pw', mfaCode: '123456', me: staffMe() });
    expect(await controller.staffSignIn('lead.one', 'pw')).toEqual({ kind: 'mfa' });
    controller.cancelStaffSignIn();
    await flush(20);
    expect(server.auth.signOuts).toEqual(['pending-lead.one']);
    expect(await controller.staffVerifyMfa('123456')).toEqual({ kind: 'invalid' });
  });

  it.each([
    ['no stations.status permission', staffMe({ permissions: ['today.view'] })],
    [
      'another center only',
      staffMe({
        centers: [
          {
            center_id: '0190a7c2-0000-7000-8000-00000000c099',
            center_code: 'CTG-01',
            name: 'Other',
            time_zone: 'Asia/Dhaka',
          },
        ],
      }),
    ],
  ])('TC-CHD-010 FR-012 %s: refused as not allowed and signed out at once', async (_label, me) => {
    const store = await enrolledStore();
    const server = makeServer();
    controller = makeController(store, server);
    await controller.boot();
    await flush(200);
    expect(await signInStaff(controller, server, me)).toEqual({ kind: 'not_allowed' });
    await flush(20);
    expect(controller.getSnapshot().staffMode).toBe(false);
    expect(server.auth.signOuts).toEqual(['csrf-token-of-staff-0001']);
  });

  it('TC-CHD-010 FR-012 an HQ-wide account (all centers) with stations.status may open staff mode', async () => {
    const store = await enrolledStore();
    const server = makeServer();
    controller = makeController(store, server);
    await controller.boot();
    await flush(200);
    const me = staffMe({
      centers: [],
      all_centers: true,
      roles: [{ role: 'hq_admin', center_id: null }],
    });
    expect(await signInStaff(controller, server, me)).toEqual({ kind: 'ok' });
  });

  it('TC-CHD-010 FR-012 an account that must set up MFA or change its password is sent to the staff app', async () => {
    const store = await enrolledStore();
    const server = makeServer();
    controller = makeController(store, server);
    await controller.boot();
    await flush(200);
    expect(await signInStaff(controller, server, staffMe({ must_change_password: true }))).toEqual({
      kind: 'password_change_needed',
    });
    expect(
      await signInStaff(controller, server, staffMe({ mfa_state: 'pending_enrolment' })),
    ).toEqual({ kind: 'mfa_setup_needed' });
    await flush(20);
    expect(controller.getSnapshot().staffMode).toBe(false);
    expect(server.auth.signOuts).toHaveLength(2);
  });

  it('TC-CHD-010 FR-012 locked account, offline server: staff mode stays closed with the reason', async () => {
    const store = await enrolledStore();
    const server = makeServer();
    controller = makeController(store, server);
    await controller.boot();
    await flush(200);
    server.auth.locked = true;
    expect(await signInStaff(controller, server)).toEqual({ kind: 'locked', retryAfterS: 300 });
    server.auth.locked = false;
    server.online = false;
    expect(await signInStaff(controller, server)).toEqual({ kind: 'network' });
    expect(controller.getSnapshot().staffMode).toBe(false);
  });

  it('TC-CHD-010 FR-012 a staff sign-in left in the browser by a restart is ended at start-up', async () => {
    const store = await enrolledStore();
    const server = makeServer();
    server.auth.lingering = staffMe({ csrf_token: 'csrf-left-over' });
    controller = makeController(store, server);
    await controller.boot();
    await flush(200);
    expect(server.auth.signOuts).toEqual(['csrf-left-over']);
    expect(controller.getSnapshot().staffMode).toBe(false);
  });

  it('TC-CHD-010 FR-012 de-enrolment ends the staff sign-in too', async () => {
    const store = await enrolledStore();
    const server = makeServer();
    controller = makeController(store, server);
    await controller.boot();
    await flush(200);
    await signInStaff(
      controller,
      server,
      staffMe({ permissions: ['stations.status', 'devices.revoke'] }),
    );
    expect((await controller.deEnrol(0)).ok).toBe(true);
    await flush(20);
    expect(server.auth.signOuts).toEqual(['csrf-token-of-staff-0001']);
    expect(controller.getSnapshot().staffMode).toBe(false);
  });
});

/** Holds the staff sign-in answers until `release()` (an answer still on its way). */
function gatedAuthFetch(server: ReturnType<typeof makeServer>) {
  let release: () => void = () => undefined;
  const gate = new Promise<void>((r) => {
    release = r;
  });
  const fetchImpl: typeof fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (url.endsWith('/auth/sign-in') || url.endsWith('/auth/mfa/verify')) await gate;
    return server.fetch(input, init);
  };
  return { fetchImpl, release: () => release() };
}

describe('FR-012 staff sign-in: reviewer fixes (races, per-center rights, shutdown)', () => {
  it('TC-CHD-010 FR-012 an answer arriving after the dialog closed never opens staff mode and is signed out', async () => {
    const store = await enrolledStore();
    const server = makeServer();
    const gated = gatedAuthFetch(server);
    controller = makeController(store, server, gated.fetchImpl);
    await controller.boot();
    await flush(200);
    server.auth.accounts.set('teacher.one', { password: 'pw', me: staffMe() });
    const pending = controller.staffSignIn('teacher.one', 'pw');
    // The dialog closes (Cancel, Escape or its own 1-minute close) while the request is on its way.
    controller.cancelStaffSignIn();
    gated.release();
    expect(await pending).toEqual({ kind: 'server' });
    await flush(20);
    expect(controller.getSnapshot().staffMode).toBe(false);
    expect(controller.getSnapshot().screen.id).not.toBe('S11');
    expect(server.auth.signOuts).toEqual(['csrf-token-of-staff-0001']);
  });

  it('TC-CHD-010 FR-012 a late "enter your code" answer after the dialog closed leaves no half-open session', async () => {
    const store = await enrolledStore();
    const server = makeServer();
    const gated = gatedAuthFetch(server);
    controller = makeController(store, server, gated.fetchImpl);
    await controller.boot();
    await flush(200);
    server.auth.accounts.set('lead.one', { password: 'pw', mfaCode: '123456', me: staffMe() });
    const pending = controller.staffSignIn('lead.one', 'pw');
    controller.cancelStaffSignIn();
    gated.release();
    expect(await pending).toEqual({ kind: 'server' });
    await flush(20);
    expect(server.auth.signOuts).toEqual(['pending-lead.one']);
    // The code step cannot be finished on the abandoned session.
    expect(await controller.staffVerifyMfa('123456')).toEqual({ kind: 'invalid' });
    expect(controller.getSnapshot().staffMode).toBe(false);
  });

  it('TC-CHD-010 FR-012 the code step closed while the code is being checked: staff mode stays closed', async () => {
    const store = await enrolledStore();
    const server = makeServer();
    const gated = gatedAuthFetch(server);
    controller = makeController(store, server, gated.fetchImpl);
    await controller.boot();
    await flush(200);
    server.auth.accounts.set('lead.one', {
      password: 'pw',
      mfaCode: '123456',
      me: staffMe({ csrf_token: 'csrf-lead' }),
    });
    const first = controller.staffSignIn('lead.one', 'pw');
    gated.release();
    expect(await first).toEqual({ kind: 'mfa' });
    // The dialog closes while the code check is on its way (answers arrive asynchronously).
    const verify = controller.staffVerifyMfa('123456');
    controller.cancelStaffSignIn();
    expect(await verify).toEqual({ kind: 'server' });
    await flush(20);
    expect(controller.getSnapshot().staffMode).toBe(false);
    // The pending session was ended on cancel and the verified one when its late answer arrived.
    expect(server.auth.signOuts).toEqual(['pending-lead.one', 'csrf-lead']);
  });

  it("TC-CHD-010 FR-012 SEC-020 rights are taken for this station's center, not from another center's role", async () => {
    const store = await enrolledStore();
    const server = makeServer();
    controller = makeController(store, server);
    await controller.boot();
    await flush(200);
    const OTHER = '0190a7c2-0000-7000-8000-00000000c099';
    const centers = [
      { center_id: CENTER_ID, center_code: 'DHK-01', name: 'Mirpur', time_zone: 'Asia/Dhaka' },
      { center_id: OTHER, center_code: 'CTG-01', name: 'Other', time_zone: 'Asia/Dhaka' },
    ];
    // Center Lead elsewhere (devices.revoke there), Center Staff here: no "Remove this station".
    const mixed = staffMe({
      roles: [
        { role: 'center_staff', center_id: CENTER_ID },
        { role: 'center_lead', center_id: OTHER },
      ],
      centers,
      permissions: ['centers.read', 'stations.status', 'devices.read', 'devices.revoke'],
    });
    expect(await signInStaff(controller, server, mixed)).toEqual({ kind: 'ok' });
    expect(controller.getSnapshot().staffUser).toEqual({
      displayName: 'Nasrin Akter',
      canRemove: false,
    });
    controller.exitStaffMode();
    await flush(20);
    // stations.status held only through a role at another center: not allowed here.
    const elsewhere = staffMe({
      roles: [
        { role: 'hq_viewer', center_id: CENTER_ID },
        { role: 'center_staff', center_id: OTHER },
      ],
      centers,
      permissions: ['centers.read', 'reports.aggregate', 'stations.status', 'today.view'],
    });
    expect(await signInStaff(controller, server, elsewhere)).toEqual({ kind: 'not_allowed' });
    await flush(20);
    expect(controller.getSnapshot().staffMode).toBe(false);
    // Center Lead here: may remove the station.
    const lead = staffMe({
      roles: [{ role: 'center_lead', center_id: CENTER_ID }],
      permissions: ['stations.status', 'devices.revoke'],
    });
    expect(await signInStaff(controller, server, lead)).toEqual({ kind: 'ok' });
    expect(controller.getSnapshot().staffUser?.canRemove).toBe(true);
  });

  it('TC-CHD-010 FR-012 a permission the server did not list is never assumed from the role table', async () => {
    const store = await enrolledStore();
    const server = makeServer();
    controller = makeController(store, server);
    await controller.boot();
    await flush(200);
    const me = staffMe({ permissions: ['centers.read', 'today.view'] });
    expect(await signInStaff(controller, server, me)).toEqual({ kind: 'not_allowed' });
  });

  it('TC-CHD-010 FR-012 closing the station screen signs the staff member out', async () => {
    const store = await enrolledStore();
    const server = makeServer();
    const c = makeController(store, server);
    await c.boot();
    await flush(200);
    expect(await signInStaff(c, server)).toEqual({ kind: 'ok' });
    c.dispose();
    await flush(20);
    expect(server.auth.signOuts).toEqual(['csrf-token-of-staff-0001']);
    const signOut = server.calls.find((x) => x.url.endsWith('/auth/sign-out'))!;
    expect(signOut.init?.keepalive).toBe(true);
  });

  it('TC-CHD-010 FR-012 a left-over staff session is ended when a station that started offline comes back online', async () => {
    const store = await enrolledStore();
    const server = makeServer();
    server.online = false;
    server.auth.lingering = staffMe({ csrf_token: 'csrf-left-over' });
    controller = makeController(store, server);
    await controller.boot();
    await flush(200);
    expect(server.auth.signOuts).toEqual([]);
    server.online = true;
    window.dispatchEvent(new Event('online'));
    await flush(200);
    expect(server.auth.signOuts).toEqual(['csrf-left-over']);
    // Once is enough: a later reconnection does not check again.
    window.dispatchEvent(new Event('online'));
    await flush(200);
    expect(server.calls.filter((x) => x.url.endsWith('/auth/me'))).toHaveLength(1);
  });

  it('TC-CHD-010 FR-012 the left-over check never ends the session of a sign-in made at this station', async () => {
    const store = await enrolledStore();
    const server = makeServer();
    server.online = false;
    controller = makeController(store, server);
    await controller.boot();
    await flush(200);
    server.online = true;
    expect(await signInStaff(controller, server)).toEqual({ kind: 'ok' });
    server.auth.lingering = staffMe();
    window.dispatchEvent(new Event('online'));
    await flush(200);
    expect(server.calls.filter((x) => x.url.endsWith('/auth/me'))).toHaveLength(0);
    expect(server.auth.signOuts).toEqual([]);
    expect(controller.getSnapshot().staffMode).toBe(true);
  });

  it('TC-CHD-010 FR-012 a second sign-in ends the first half-finished one', async () => {
    const store = await enrolledStore();
    const server = makeServer();
    controller = makeController(store, server);
    await controller.boot();
    await flush(200);
    server.auth.accounts.set('lead.one', { password: 'pw', mfaCode: '123456', me: staffMe() });
    expect(await controller.staffSignIn('lead.one', 'pw')).toEqual({ kind: 'mfa' });
    expect(await signInStaff(controller, server)).toEqual({ kind: 'ok' });
    await flush(20);
    expect(server.auth.signOuts).toEqual(['pending-lead.one']);
  });
});

describe('UX-024 assisted scanning at the station', () => {
  it('TC-UX-007 UX-024 a scan helped by staff is a normal scan sent with assisted: true; self-scans are not', async () => {
    const store = await enrolledStore();
    const server = makeServer();
    controller = makeController(store, server);
    await controller.boot();
    await flush(200);
    controller.handleFrame('BKL-0042');
    await flush(100);
    expect(server.scans.at(-1)).not.toHaveProperty('assisted');
    await flush(7000, 100);
    await signInStaff(controller, server);
    controller.startAssisting();
    expect(controller.getSnapshot()).toMatchObject({ staffMode: true, assisting: true });
    expect(controller.getSnapshot().screen.id).toBe('S1');
    controller.handleFrame('BKL-0042');
    await flush(100);
    // The same child feedback as a self-scan (never treated as a failure).
    expect(controller.getSnapshot().screen.id).toBe('S3');
    expect(server.scans).toHaveLength(2);
    expect(server.scans[1]).toMatchObject({ value: 'BKL-0042', assisted: true });
    // After the result the station is Ready for the next helped scan, still in staff mode.
    await flush(7000, 100);
    expect(controller.getSnapshot().screen.id).toBe('S1');
    expect(controller.getSnapshot().assisting).toBe(true);
    controller.stopAssisting();
    expect(controller.getSnapshot().screen.id).toBe('S11');
    // Back in the settings, a scan is a scanner test again: not sent.
    controller.handleFrame('BKL-0042', 40);
    await flush(50);
    expect(server.scans).toHaveLength(2);
    expect(controller.getSnapshot().lastStaffTest?.valid).toBe(true);
  });

  it('TC-UX-007 UX-024 an assisted scan saved offline keeps the flag when it is sent later', async () => {
    const store = await enrolledStore();
    const server = makeServer();
    controller = makeController(store, server);
    await controller.boot();
    await flush(200);
    await signInStaff(controller, server);
    controller.startAssisting();
    server.online = false;
    controller.handleFrame('BKL-0042');
    await flush(3500, 100);
    const saved = [...store.events.values()].at(-1)!;
    expect(saved).toMatchObject({ assisted: true, state: 'pending' });
    server.online = true;
    window.dispatchEvent(new Event('online'));
    await flush(3000, 100);
    const sent = server.scans.find((e) => e.event_id === saved.event_id);
    expect(sent).toMatchObject({ assisted: true, offline: true });
  });

  it('TC-UX-007 UX-024 FR-012 assisted scanning closes with staff mode after 2 minutes without use', async () => {
    const store = await enrolledStore();
    const server = makeServer();
    controller = makeController(store, server);
    await controller.boot();
    await flush(200);
    await signInStaff(controller, server);
    controller.startAssisting();
    await flush(121_000, 1000);
    expect(controller.getSnapshot()).toMatchObject({ staffMode: false, assisting: false });
    expect(server.auth.signOuts).toHaveLength(1);
    controller.handleFrame('BKL-0042');
    await flush(100);
    expect(server.scans.at(-1)).not.toHaveProperty('assisted');
  });
});

describe('NFR-071 every Ask-teacher state reaches staff', () => {
  const askTeacher = SCAN_OUTCOMES.filter((o) => OUTCOME_FAMILY[o] === 'ask_teacher');

  it('TC-CHD-007 NFR-071 the Ask-teacher outcome list is the one the alerts cover', () => {
    expect(askTeacher).toEqual([
      'unknown',
      'revoked',
      'inactive',
      'other_center',
      'checked_out_today',
      'error',
    ]);
  });

  it.each(askTeacher)(
    'TC-CHD-007 NFR-071 %s: the child sees Ask your teacher and the scan reaches the server, which raises the staff alert',
    async (outcome) => {
      const store = await enrolledStore();
      const server = makeServer();
      server.scanAnswer = (e) => json(scanResult(e.event_id, outcome));
      controller = makeController(store, server);
      await controller.boot();
      await flush(200);
      controller.handleFrame('BKL-0042');
      await flush(100);
      expect(['S6', 'S7']).toContain(controller.getSnapshot().screen.id);
      expect(server.scans).toHaveLength(1);
      expect([...store.events.values()][0]).toMatchObject({
        state: 'sent',
        server_outcome: outcome,
      });
    },
  );

  it('TC-CHD-007 NFR-071 offline Ask-teacher (code not on the station list) is queued and sent with its outcome', async () => {
    const store = await enrolledStore();
    const server = makeServer();
    server.scanAnswer = (e) => json(scanResult(e.event_id, 'unknown'));
    controller = makeController(store, server);
    await controller.boot();
    await flush(200);
    server.online = false;
    controller.handleFrame('ZZZ-9999');
    await flush(3500, 100);
    expect(['S6', 'S7']).toContain(controller.getSnapshot().screen.id);
    server.online = true;
    window.dispatchEvent(new Event('online'));
    await flush(3000, 100);
    expect(server.scans.at(-1)).toMatchObject({
      value: 'ZZZ-9999',
      offline: true,
      provisional_outcome: 'unknown',
    });
  });

  it('TC-CHD-007 NFR-071 NFR-084 Not saved alerts staff at once through an immediate heartbeat', async () => {
    const store = await enrolledStore();
    const server = makeServer();
    server.scanAnswer = () => problem(422, 'validation-failed');
    controller = makeController(store, server);
    await controller.boot();
    await flush(200);
    const before = server.heartbeats.length;
    controller.handleFrame('BKL-0042');
    await flush(1500, 100);
    expect(controller.getSnapshot().screen.id).toBe('S9');
    const urgent = server.heartbeats
      .slice(before)
      .find((h) => h.station_events?.some((e) => e.type === 'not_saved'));
    expect(urgent).toBeDefined();
  });
});

describe('NFR-084 sound is always paired with visual feedback', () => {
  async function run(volume: number) {
    const store = await enrolledStore();
    const server = makeServer();
    server.settings = { volume };
    server.scanAnswer = (e) =>
      json(scanResult(e.event_id, e.value === 'BKL-0042' ? 'arrival' : 'unknown'));
    controller = makeController(store, server);
    sound.play.mockClear();
    await controller.boot();
    await flush(300);
    expect(controller.getSnapshot().config.volume).toBe(volume);
    const screens: string[] = [];
    controller.handleFrame('BKL-0042');
    await flush(100);
    screens.push(controller.getSnapshot().screen.id);
    await flush(7000, 100);
    controller.handleFrame('ZZZ-0001');
    await flush(100);
    screens.push(controller.getSnapshot().screen.id);
    await flush(8000, 100);
    screens.push(controller.getSnapshot().screen.id);
    const plays = sound.play.mock.calls.map((c) => c as unknown[]);
    controller.dispose();
    controller = null;
    return { screens, plays };
  }

  it('TC-CHD-007 NFR-084 FR-034 volume 0 shows exactly the same screens; only the sound is silent', async () => {
    const loud = await run(70);
    const silent = await run(0);
    expect(silent.screens).toEqual(loud.screens);
    expect(silent.screens).toEqual(['S3', 'S6', 'S1']);
    // Same families requested in the same order; at volume 0 the player is asked for silence.
    expect(silent.plays.map((c) => c[0])).toEqual(loud.plays.map((c) => c[0]));
    expect(loud.plays.every((c) => c[1] === 70)).toBe(true);
    expect(silent.plays.every((c) => c[1] === 0)).toBe(true);
  });
});

describe('FR-034 personal symbol confirmation (TC-CHD-012)', () => {
  it.each([
    ['symbol', 'boat'],
    ['generic', null],
    ['short_name', null],
  ] as const)(
    'TC-CHD-012 FR-034 mode %s: the server symbol is shown only in symbol mode',
    async (mode, expected) => {
      const store = await enrolledStore();
      const server = makeServer();
      server.settings = { confirmation_mode: mode };
      server.scanAnswer = (e) =>
        json({ ...scanResult(e.event_id), display: { family: 'youre_in', symbol: 'boat' } });
      controller = makeController(store, server);
      await controller.boot();
      await flush(300);
      controller.handleFrame('BKL-0042');
      await flushUntil(
        () => controller!.getSnapshot().screen.id === 'S3' && server.scans.length === 1,
      );
      expect(controller.getSnapshot().screen).toMatchObject({ id: 'S3', symbol: expected });
    },
  );

  it('TC-CHD-012 FR-034 offline, the symbol comes from the cached station list; never on Ask your teacher', async () => {
    const store = await enrolledStore();
    const server = makeServer();
    server.settings = { confirmation_mode: 'symbol' };
    controller = makeController(store, server);
    await controller.boot();
    await flush(300);
    server.online = false;
    controller.handleFrame('BKL-0042');
    await flush(200, 20);
    expect(controller.getSnapshot().screen).toMatchObject({
      id: 'S3',
      provisional: true,
      symbol: 'mango',
    });
    await flush(7000, 100);
    controller.handleFrame('ZZZ-0404');
    await flush(200, 20);
    expect(['S6', 'S7']).toContain(controller.getSnapshot().screen.id);
    expect(controller.getSnapshot().screen.symbol).toBeNull();
  });
});
