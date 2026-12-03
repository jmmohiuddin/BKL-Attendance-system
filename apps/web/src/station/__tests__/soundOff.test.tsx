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

interface Step {
  readonly value: string;
  readonly answer: ScanOutcome | 'refused';
  readonly screen: string;
}

/** Scan value -> what the server answers (a 422 is a definitive refusal: "Not saved"). */
const SEQUENCE: readonly Step[] = [
  { value: 'BKL-0001', answer: 'arrival', screen: 'S3' },
  { value: 'BKL-0002', answer: 'ignored_repeat', screen: 'S5' },
  { value: 'ZZZ-0001', answer: 'unknown', screen: 'S6' },
  { value: 'BKL-0003', answer: 'departure', screen: 'S4' },
  { value: 'BKL-0004', answer: 'refused', screen: 'S9' },
];

/**
 * The remaining child result screens: S7 (invalid identifier, FR-003) and S10 (assistance
 * required, FR-011: the same unknown code twice within 60 s), whose attention tone repeats once
 * after 5 s while it is still shown (Track 13 INT-11). An arrival in between keeps the
 * consecutive-failure rule out of it.
 */
const ASSIST_SEQUENCE: readonly Step[] = [
  { value: 'a!', answer: 'unknown', screen: 'S7' },
  { value: 'BKL-0001', answer: 'arrival', screen: 'S3' },
  { value: 'ZZZ-0009', answer: 'unknown', screen: 'S6' },
  { value: 'ZZZ-0009', answer: 'unknown', screen: 'S10' },
];

/** Child-facing screen family each tone belongs to (sound.ts SoundFamily -> screens). */
const TONE_SCREENS: Readonly<Record<string, readonly string[]>> = {
  youre_in: ['S3'],
  goodbye: ['S4'],
  already_done: ['S5'],
  ask_teacher: ['S6', 'S7', 'S10'],
  not_saved: ['S9', 'S10'],
};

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

async function runAtVolume(volume: number, sequence: readonly Step[] = SEQUENCE) {
  const audio = audioRecorder();
  vi.stubGlobal('AudioContext', audio.ctor);
  const player = new WebAudioPlayer();
  const played: unknown[][] = [];
  /**
   * The controller's screen right after each tone was asked for (the result is set in the same
   * turn), and the rendered markup at that moment (React renders it a moment later, so the markup
   * is only meaningful for a tone that repeats while its screen is already on show).
   */
  const shownWithTone: { family: string; screen: string; html: string }[] = [];
  let ctl: StationController | null = null;
  let host: HTMLElement | null = null;
  const sound = {
    play: (family: Parameters<WebAudioPlayer['play']>[0], v: number) => {
      played.push([family, v]);
      player.play(family, v);
      queueMicrotask(() => {
        shownWithTone.push({
          family,
          screen: ctl?.getSnapshot().screen.id ?? '',
          html: host?.innerHTML ?? '',
        });
      });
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
      const step = sequence.find((s) => s.value === e.value);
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
    ctl = controller;
    return controller;
  };

  const view = render(
    <StationApp factory={factory} updatePort={idlePort} bootStore={noBootStore} />,
  );
  host = view.container;
  await advance(400);
  const c = controller as unknown as StationController;
  expect(c.getSnapshot().config.volume).toBe(volume);
  expect(c.getSnapshot().screen.id).toBe('S1');
  const ready = view.container.innerHTML;

  const results: { screen: string; html: string }[] = [];
  for (const step of sequence) {
    act(() => c.handleFrame(step.value));
    await advance(300);
    results.push({ screen: c.getSnapshot().screen.id, html: view.container.innerHTML });
    await advance(9000, 250);
  }
  // Let every held screen (S10 holds 30 s) time out: no tone may come after the result is gone.
  const playedWhileShown = played.length;
  await advance(35_000, 500);
  const endScreen = c.getSnapshot().screen.id;
  const playedAfter = played.length - playedWhileShown;
  view.unmount();
  vi.unstubAllGlobals();
  return {
    ready,
    results,
    played,
    shownWithTone,
    endScreen,
    playedAfter,
    audio: audio.log,
  };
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
    // Every tone was heard with its own result on screen, and none after the screens timed out.
    for (const run of [loud, silent]) {
      expect(run.shownWithTone).toHaveLength(run.played.length);
      for (const t of run.shownWithTone) {
        expect(TONE_SCREENS[t.family], `${t.family} on ${t.screen}`).toContain(t.screen);
      }
      expect(run.playedAfter).toBe(0);
    }
  });

  it('TC-CHD-007 NFR-084 FR-011 FR-003 invalid code (S7) and assistance required (S10): same screens at volume 0, the repeat tone only while S10 shows', async () => {
    const loud = await runAtVolume(70, ASSIST_SEQUENCE);
    vi.setSystemTime(START);
    resetStationBootForTests();
    const silent = await runAtVolume(0, ASSIST_SEQUENCE);

    expect(loud.results.map((r) => r.screen)).toEqual(ASSIST_SEQUENCE.map((s) => s.screen));
    expect(silent.results.map((r) => r.screen)).toEqual(ASSIST_SEQUENCE.map((s) => s.screen));
    for (let i = 0; i < ASSIST_SEQUENCE.length; i++) {
      expect(silent.results[i]!.html, ASSIST_SEQUENCE[i]!.screen).toBe(loud.results[i]!.html);
    }

    // One tone per result, plus the single S10 repeat after 5 s; identical requests at volume 0.
    const expected = ['ask_teacher', 'youre_in', 'ask_teacher', 'ask_teacher', 'ask_teacher'];
    expect(loud.played.map((p) => p[0])).toEqual(expected);
    expect(silent.played.map((p) => p[0])).toEqual(expected);
    const repeat = loud.shownWithTone.at(-1)!;
    expect(repeat.screen).toBe('S10');
    expect(repeat.html).toContain('data-screen="S10"');
    for (const run of [loud, silent]) {
      for (const t of run.shownWithTone) {
        expect(TONE_SCREENS[t.family], `${t.family} on ${t.screen}`).toContain(t.screen);
      }
      // S10 timed out back to Ready with no further sound.
      expect(run.playedAfter).toBe(0);
      expect(run.endScreen).toBe('S1');
    }
    expect(loud.audio.oscillators).toBeGreaterThanOrEqual(expected.length);
    expect(silent.audio).toEqual({ contexts: 0, oscillators: 0 });
  });
});
