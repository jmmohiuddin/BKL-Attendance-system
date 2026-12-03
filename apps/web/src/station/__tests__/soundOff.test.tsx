import type { ScanEnvelope, ScanOutcome } from '@bkl/contracts';
import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import StationApp, { resetStationBootForTests } from '../StationApp.tsx';
import type { KeyValueStore } from '../core/bootGuard.ts';
import { StationController } from '../core/controller.ts';
import { WebAudioPlayer } from '../core/sound.ts';
import { hashPin } from '../core/staffPin.ts';
import type { UpdatePort } from '../core/update.ts';
import { MemoryStationStore } from '../testing/memoryStore.ts';
import { CENTER_ID, json, problem, scanResult, STATION_ID } from '../testing/fixtures.ts';

// The real registration imports the build-time `virtual:pwa-register` module (absent under test).
vi.mock('../../app/pwa.ts', () => ({
  applyStationUpdate: async () => undefined,
  checkForStationUpdate: async () => false,
  stationUpdateState: () => ({ supported: false, updateReady: false, lastCheckAt: null }),
  subscribeStationUpdate: () => () => undefined,
}));

/**
 * NFR-084 (TC-CHD-007): sound is always paired with visual feedback, and sound off changes nothing
 * a child sees. "Station test with sound off" at full-stack level: the real StationApp, the real
 * StationController and the real WebAudioPlayer (only the browser's AudioContext is replaced by a
 * recorder) run the same scan sequence at center volume 70 and at volume 0. Every result family
 * (You're in, Already done, Ask your teacher, Goodbye, Not saved) renders byte-identical markup in
 * both runs, every result shown at volume 70 played its tone, and volume 0 opens no audio at all.
 */

const realSetTimeout = globalThis.setTimeout;
const START = Date.parse('2026-12-03T04:00:00.000Z'); // 10:00 Asia/Dhaka

/** Scan value -> what the server answers (a 422 is a definitive refusal: "Not saved"). */
const SEQUENCE: readonly { value: string; answer: ScanOutcome | 'refused'; screen: string }[] = [
  { value: 'BKL-0001', answer: 'arrival', screen: 'S3' },
  { value: 'BKL-0002', answer: 'ignored_repeat', screen: 'S5' },
  { value: 'ZZZ-0001', answer: 'unknown', screen: 'S6' },
  { value: 'BKL-0003', answer: 'departure', screen: 'S4' },
  { value: 'BKL-0004', answer: 'refused', screen: 'S9' },
];

const idlePort: UpdatePort = {
  state: () => ({ supported: false, updateReady: false }),
  subscribe: () => () => undefined,
  check: async () => false,
  apply: async () => undefined,
};

const noBootStore: KeyValueStore | null = null;

/** Records what the WebAudioPlayer asks of the browser's audio API. */
function audioRecorder() {
  const log = { contexts: 0, oscillators: 0 };
  class FakeAudioContext {
    state = 'running';
    currentTime = 0;
    destination = {};
    constructor() {
      log.contexts += 1;
    }
    resume() {
      return Promise.resolve();
    }
    createOscillator() {
      log.oscillators += 1;
      return {
        type: 'sine',
        frequency: { setValueAtTime: () => undefined },
        connect: (n: unknown) => n,
        start: () => undefined,
        stop: () => undefined,
      };
    }
    createGain() {
      return {
        gain: {
          setValueAtTime: () => undefined,
          exponentialRampToValueAtTime: () => undefined,
        },
        connect: (n: unknown) => n,
      };
    }
  }
  return { log, ctor: FakeAudioContext };
}

async function advance(ms: number, step = 50) {
  for (let t = 0; t < ms; t += step) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(step);
      await new Promise<void>((r) => realSetTimeout(r, 2));
    });
  }
}

async function runAtVolume(volume: number) {
  const audio = audioRecorder();
  vi.stubGlobal('AudioContext', audio.ctor);
  const player = new WebAudioPlayer();
  const played: unknown[][] = [];
  const sound = {
    play: (family: Parameters<WebAudioPlayer['play']>[0], v: number) => {
      played.push([family, v]);
      player.play(family, v);
    },
    unlock: () => player.unlock(),
  };

  const store = new MemoryStationStore();
  store.meta.identity = {
    deviceId: STATION_ID,
    centerId: CENTER_ID,
    label: 'Front door',
    credential: 'device-credential-secret-0001',
    enrolledAt: '2026-12-01T04:00:00.000Z',
  };
  store.meta.staffPin = await hashPin('482913', 1000);

  const fetchImpl: typeof fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (url.endsWith('/auth/me')) return new Response(null, { status: 401 });
    if (url.endsWith('/api/v1/scans')) {
      const e = JSON.parse(init?.body as string) as ScanEnvelope;
      const step = SEQUENCE.find((s) => s.value === e.value);
      if (!step || step.answer === 'refused') return problem(422, 'validation-failed');
      return json(scanResult(e.event_id, step.answer));
    }
    if (url.includes('/heartbeat')) {
      return json({
        server_time: new Date(Date.now()).toISOString(),
        clock_offset_s: 0,
        config_version: 1,
        roster_version: 1,
        settings: { volume },
      });
    }
    return problem(404, 'not-found');
  };

  let controller: StationController | null = null;
  const factory = () => {
    controller = new StationController({
      openStore: async () => store,
      fetchImpl,
      sound,
      win: window,
      serial: null,
      storageManager: {
        persisted: async () => true,
        estimate: async () => ({ usage: 1_000_000, quota: 2_000_000_000 }),
      },
      isOnline: () => true,
      mono: () => Date.now(),
      userAgent: 'test-agent',
    });
    return controller;
  };

  const view = render(
    <StationApp factory={factory} updatePort={idlePort} bootStore={noBootStore} />,
  );
  await advance(400);
  const c = controller as unknown as StationController;
  expect(c.getSnapshot().config.volume).toBe(volume);
  expect(c.getSnapshot().screen.id).toBe('S1');
  const ready = view.container.innerHTML;

  const results: { screen: string; html: string }[] = [];
  for (const step of SEQUENCE) {
    act(() => c.handleFrame(step.value));
    await advance(300);
    results.push({ screen: c.getSnapshot().screen.id, html: view.container.innerHTML });
    await advance(9000, 250);
  }
  view.unmount();
  vi.unstubAllGlobals();
  return { ready, results, played, audio: audio.log };
}

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'],
  });
  vi.setSystemTime(START);
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
});

afterEach(() => {
  resetStationBootForTests();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('NFR-084 sound off: identical visual feedback on the rendered station', () => {
  it('TC-CHD-007 NFR-084 FR-031 volume 0 renders byte-identical result screens for every family', async () => {
    const loud = await runAtVolume(70);
    vi.setSystemTime(START);
    resetStationBootForTests();
    const silent = await runAtVolume(0);

    expect(loud.results.map((r) => r.screen)).toEqual(SEQUENCE.map((s) => s.screen));
    expect(silent.results.map((r) => r.screen)).toEqual(SEQUENCE.map((s) => s.screen));
    expect(silent.ready).toBe(loud.ready);
    for (let i = 0; i < SEQUENCE.length; i++) {
      // Same icon, colour family, words in both languages and live-region announcement.
      expect(silent.results[i]!.html, SEQUENCE[i]!.screen).toBe(loud.results[i]!.html);
      expect(silent.results[i]!.html).toContain(`data-screen="${SEQUENCE[i]!.screen}"`);
    }
  });

  it('TC-CHD-007 NFR-084 UX-006 every result is paired with its tone at volume 70; volume 0 opens no audio', async () => {
    const loud = await runAtVolume(70);
    vi.setSystemTime(START);
    resetStationBootForTests();
    const silent = await runAtVolume(0);

    // Sound never comes alone: one play request per visual result, same families in the same order.
    const families = loud.played.map((p) => p[0]);
    expect(families.slice(0, SEQUENCE.length)).toEqual([
      'youre_in',
      'already_done',
      'ask_teacher',
      'goodbye',
      'not_saved',
    ]);
    expect(silent.played.map((p) => p[0])).toEqual(families);
    expect(loud.played.every((p) => p[1] === 70)).toBe(true);
    expect(silent.played.every((p) => p[1] === 0)).toBe(true);
    // The real player produced tones at volume 70 and touched no audio API at volume 0.
    expect(loud.audio.oscillators).toBeGreaterThanOrEqual(SEQUENCE.length);
    expect(silent.audio).toEqual({ contexts: 0, oscillators: 0 });
  });
});
