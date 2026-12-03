import type { DisplayFamily } from '@bkl/contracts';

/**
 * Result sounds (FR-031, UX-002, UX-006, DOC-010 §18, NFR-084).
 *
 * Short synthesised tones (no audio files, so the station also sounds offline): rising two-note
 * chime for "You're in", falling for "Goodbye", one soft tone for "Already done", a low two-tone for
 * "Ask your teacher" and "Not saved". Every sound is under 1 s, volume is the center setting
 * (0 = silent) and sound always comes with the visual result, never alone. No speech, no names.
 */

export type SoundFamily = DisplayFamily | 'not_saved';

export interface Note {
  readonly hz: number;
  readonly ms: number;
}

/** Note sequences per family; total duration < 1000 ms (UX-006), chimes < 600 ms (UX-002). */
export const TONES: Readonly<Record<SoundFamily, readonly Note[]>> = Object.freeze({
  youre_in: [
    { hz: 659.25, ms: 180 },
    { hz: 880, ms: 240 },
  ],
  goodbye: [
    { hz: 880, ms: 180 },
    { hz: 659.25, ms: 240 },
  ],
  already_done: [{ hz: 587.33, ms: 220 }],
  ask_teacher: [
    { hz: 392, ms: 260 },
    { hz: 329.63, ms: 320 },
  ],
  not_saved: [
    { hz: 392, ms: 260 },
    { hz: 329.63, ms: 320 },
  ],
});

export function toneDurationMs(family: SoundFamily): number {
  return TONES[family].reduce((sum, n) => sum + n.ms, 0);
}

export interface SoundPlayer {
  play(family: SoundFamily, volume: number): void;
  /** Resume the audio context inside a user gesture (keyboard scans count as one). */
  unlock(): void;
}

type AudioContextCtor = new () => AudioContext;

function audioContextCtor(): AudioContextCtor | null {
  const g = globalThis as unknown as {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  return g.AudioContext ?? g.webkitAudioContext ?? null;
}

export class WebAudioPlayer implements SoundPlayer {
  private ctx: AudioContext | null = null;

  private context(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const Ctor = audioContextCtor();
    if (!Ctor) return null;
    try {
      this.ctx = new Ctor();
    } catch {
      this.ctx = null;
    }
    return this.ctx;
  }

  unlock(): void {
    const ctx = this.context();
    if (ctx && ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
  }

  play(family: SoundFamily, volume: number): void {
    if (!(volume > 0)) return;
    const ctx = this.context();
    if (!ctx) return;
    if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
    const peak = Math.min(1, volume / 100) * 0.35;
    let t = ctx.currentTime + 0.01;
    for (const note of TONES[family]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(note.hz, t);
      const end = t + note.ms / 1000;
      // Soft attack and release: no clicks, nothing startling (UX-007 calm feedback).
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(peak, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(end + 0.01);
      t = end;
    }
  }
}

/** Used when the browser has no Web Audio: the station is fully usable without sound (UX-006). */
export const SILENT_PLAYER: SoundPlayer = { play: () => undefined, unlock: () => undefined };
