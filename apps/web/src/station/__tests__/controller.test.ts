import type { HeartbeatBody, ScanBatch, ScanEnvelope } from '@bkl/contracts';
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

const sound = { play: vi.fn(), unlock: vi.fn() };

function makeController(store: MemoryStationStore, server: ReturnType<typeof makeServer>) {
  return new StationController({
    openStore: async () => store,
    fetchImpl: server.fetch,
    sound,
    win: window,
    serial: null,
    storageManager: {
      persisted: async () => true,
      estimate: async () => ({ usage: 1_000_000, quota: 2_000_000_000 }),
    },
    isOnline: () => server.online,
    mono: () => Date.now(),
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
    await flush(100);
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
