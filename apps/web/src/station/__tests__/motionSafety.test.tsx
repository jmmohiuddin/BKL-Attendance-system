import { render } from '@testing-library/react';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SCREEN_FAMILY, type ScreenId } from '../core/screens.ts';
import { AssistBar } from '../ui/AssistBar.tsx';
import { ChildScreen } from '../ui/ChildScreen.tsx';
import { EnrolmentScreen } from '../ui/EnrolmentScreen.tsx';
import { StaffPanel } from '../ui/StaffPanel.tsx';
import {
  fakeController,
  fakeUpdater,
  installStationStyles,
  rootTokens,
  snapshot,
  stripComments,
  webSource,
} from './evidenceKit.ts';

/**
 * UX-007 motion safety (TC-CHD-007), measured on rendered station markup.
 *
 * The real station stylesheets are added to the jsdom document and every element of every station
 * screen (child screens S0-S12, with name, personal symbol and "saved on station" mark; the staff
 * panel; enrolment; the assist bar) is checked through jsdom's cascade:
 *  - inventory: only the result card entrance (one fade/scale, once) and the processing spinner
 *    (a slow rotation) animate; nothing transitions, nothing blinks;
 *  - flashing: no animation changes brightness more than 3 times per second (WCAG 2.3.1);
 *  - reduced motion: jsdom does not evaluate media queries, so the test applies the stylesheets'
 *    own `@media (prefers-reduced-motion: reduce)` rules as the browser would when the user asks
 *    for reduced motion, and every animated element then has its animation switched off.
 * The Playwright run (e2e/station.pw.ts) checks the same in Chromium with emulated reduced motion.
 */

const REDUCED = 'prefers-reduced-motion: reduce';
const ALL_SCREENS = Object.keys(SCREEN_FAMILY) as ScreenId[];

let removeStyles: () => void = () => undefined;
beforeAll(() => {
  removeStyles = installStationStyles();
});
afterAll(() => removeStyles());

function animationOf(el: Element): string {
  return getComputedStyle(el).getPropertyValue('animation').trim();
}

function transitionOf(el: Element): string {
  return getComputedStyle(el).getPropertyValue('transition').trim();
}

const isActive = (value: string) => value !== '' && value !== 'none';

/** Renders every station view and returns the containers (still mounted). */
function renderAllStationViews(): HTMLElement[] {
  const containers: HTMLElement[] = [];
  for (const id of ALL_SCREENS) {
    containers.push(
      render(
        <ChildScreen
          screen={id}
          seq={1}
          shortName="Rafi"
          symbol="kite"
          languageOrder="bn,en"
          savedOnStation
          staffNote="note"
        />,
      ).container,
    );
  }
  containers.push(
    render(
      <StaffPanel
        snapshot={snapshot({ serialSupported: true })}
        controller={fakeController() as never}
        locale="en"
        updater={fakeUpdater({ updateReady: true })}
      />,
    ).container,
    render(<EnrolmentScreen locale="en" onEnrol={async () => ({ ok: true })} />).container,
    render(
      <AssistBar
        locale="en"
        controller={{ stopAssisting: () => undefined, staffTouch: () => undefined }}
      />,
    ).container,
  );
  return containers;
}

function allElements(containers: HTMLElement[]): Element[] {
  return containers.flatMap((c) => [...c.querySelectorAll('*')]);
}

/** Class of an animated element, for the inventory (SVG className is an SVGAnimatedString). */
function classOf(el: Element): string {
  return (el.getAttribute('class') ?? '').trim();
}

/** The rules inside every `@media (prefers-reduced-motion: reduce)` block of the loaded sheets. */
function reducedMotionRules(): string[] {
  const rules: string[] = [];
  for (const sheet of [...document.styleSheets]) {
    for (const rule of [...sheet.cssRules]) {
      if (rule instanceof CSSMediaRule && rule.media.mediaText.includes(REDUCED)) {
        for (const inner of [...rule.cssRules]) rules.push(inner.cssText);
      }
    }
  }
  return rules;
}

/** The same rules as CSSOM style rules (keeps declaration priority, which cssText may drop). */
function reducedMotionStyleRules(): CSSStyleRule[] {
  const rules: CSSStyleRule[] = [];
  for (const sheet of [...document.styleSheets]) {
    for (const rule of [...sheet.cssRules]) {
      if (rule instanceof CSSMediaRule && rule.media.mediaText.includes(REDUCED)) {
        for (const inner of [...rule.cssRules]) {
          if (inner instanceof CSSStyleRule) rules.push(inner);
        }
      }
    }
  }
  return rules;
}

/** Applies the reduced-motion rules as the browser does when the user prefers reduced motion. */
function emulateReducedMotion(): () => void {
  const el = document.createElement('style');
  el.setAttribute('data-emulated', REDUCED);
  el.textContent = reducedMotionRules().join('\n');
  document.head.appendChild(el);
  return () => el.remove();
}

/** Keyframe blocks of station.css by name. */
function keyframes(): Map<string, string> {
  const css = stripComments(webSource('src/station/ui/station.css'));
  const out = new Map<string, string>();
  for (const m of css.matchAll(/@keyframes\s+([\w-]+)\s*\{/g)) {
    let depth = 0;
    const open = m.index + m[0].length - 1;
    for (let i = open; i < css.length; i++) {
      if (css[i] === '{') depth++;
      if (css[i] === '}' && --depth === 0) {
        out.set(m[1]!, css.slice(open + 1, i));
        break;
      }
    }
  }
  return out;
}

/** Parses `name duration timing [iterations]` of an animation shorthand. */
function parseAnimation(value: string, tokens: Map<string, string>) {
  const parts = value.split(/\s+/);
  const name = parts[0]!;
  const durationRaw = parts[1] ?? '0s';
  const resolved = durationRaw.startsWith('var(')
    ? (tokens.get(/var\((--[\w-]+)\)/.exec(durationRaw)?.[1] ?? '') ?? '0s')
    : durationRaw;
  const ms = resolved.endsWith('ms')
    ? Number(resolved.slice(0, -2))
    : resolved.endsWith('s')
      ? Number(resolved.slice(0, -1)) * 1000
      : Number.NaN;
  return { name, ms, infinite: parts.includes('infinite') };
}

describe('UX-007 motion safety on the rendered station screens', () => {
  it('TC-CHD-007 UX-007 inventory: only the result card entrance and the processing spinner animate', () => {
    const elements = allElements(renderAllStationViews());
    expect(elements.length).toBeGreaterThan(100);
    const animated = elements.filter((el) => isActive(animationOf(el)));
    const kinds = new Set(animated.map(classOf));
    expect([...kinds].sort()).toEqual(['stn-card', 'stn-spinner']);
    // Every child screen has its entrance; the spinner only appears on "Checking" (processing).
    expect(animated.filter((el) => classOf(el) === 'stn-card')).toHaveLength(ALL_SCREENS.length);
    const spinners = animated.filter((el) => classOf(el) === 'stn-spinner');
    const processingScreens = ALL_SCREENS.filter((id) => SCREEN_FAMILY[id] === 'processing');
    expect(spinners).toHaveLength(processingScreens.length);
    expect(processingScreens.length).toBeGreaterThan(0);
    // No transitions on any station element.
    expect(elements.filter((el) => isActive(transitionOf(el)))).toEqual([]);
  });

  it('TC-CHD-007 UX-007 no flashing: the entrance plays once under a second, the spinner only rotates', () => {
    const tokens = rootTokens();
    const frames = keyframes();
    const elements = allElements(renderAllStationViews());
    const values = new Set(elements.map(animationOf).filter((v) => isActive(v)));
    expect(values.size).toBe(2);
    for (const value of values) {
      const a = parseAnimation(value, tokens);
      expect(frames.has(a.name), `keyframes ${a.name}`).toBe(true);
      const body = frames.get(a.name) ?? '';
      const changesBrightness = /opacity|visibility|background|color|filter/.test(body);
      if (a.infinite) {
        // A repeating animation must not change brightness at all (no flashing, WCAG 2.3.1).
        expect(changesBrightness).toBe(false);
        expect(body).toMatch(/transform:\s*rotate/);
        expect(a.ms).toBeGreaterThanOrEqual(1000);
      } else {
        // A one-off entrance: at most one brightness change, finished in under a second.
        expect(a.ms).toBeGreaterThan(0);
        expect(a.ms).toBeLessThan(1000);
        expect(body.match(/opacity/g)?.length ?? 0).toBeLessThanOrEqual(2);
      }
    }
    // Calm, non-celebratory feedback: nothing named or shaped like a celebration.
    const css = stripComments(webSource('src/station/ui/station.css'));
    expect(css).not.toMatch(/confetti|blink|bounce|shake|pulse|flash|sparkle/i);
  });

  it('TC-CHD-007 UX-007 calm, non-celebratory child screens: no points, counts, streaks, emoji or mascot images', () => {
    for (const id of ALL_SCREENS) {
      const { container, unmount } = render(
        <ChildScreen
          screen={id}
          seq={1}
          shortName="Rafi"
          symbol="kite"
          languageOrder="bn,en"
          savedOnStation
          staffNote={null}
        />,
      );
      const text = container.textContent ?? '';
      // No numbers in either script (points, counts, streaks, ranks): UX-007, UX-005.
      expect(text, id).not.toMatch(/[0-9\u09E6-\u09EF]/);
      // No emoji or pictographs (party poppers, stars, trophies) and no raster mascots.
      expect(text, id).not.toMatch(/\p{Extended_Pictographic}/u);
      expect(container.querySelectorAll('img, video, canvas, audio'), id).toHaveLength(0);
      expect(text, id).not.toMatch(/streak|points|well done|great job|congrat|!{2,}/i);
      unmount();
    }
  });

  it('TC-CHD-007 UX-007 the stylesheets carry reduced-motion rules for the station', () => {
    const rules = reducedMotionRules();
    expect(rules.some((r) => r.includes('.stn-card') && r.includes('.stn-spinner'))).toBe(true);
    expect(rules.some((r) => r.startsWith(':root') && r.includes('--motion-medium'))).toBe(true);
  });

  it('TC-CHD-007 UX-007 with reduced motion every animated station element stops animating', () => {
    const elements = allElements(renderAllStationViews());
    const animatedBefore = elements.filter((el) => isActive(animationOf(el)));
    expect(animatedBefore.length).toBeGreaterThan(ALL_SCREENS.length - 1);
    const restore = emulateReducedMotion();
    try {
      const stillAnimated = elements.filter((el) => isActive(animationOf(el)));
      expect(stillAnimated.map(classOf)).toEqual([]);
      // Belt and braces from base.css: any animation or transition anywhere is cut to one 0.01 ms
      // run. jsdom does not report this rule's longhands in computed style, so read the rule.
      const universal = reducedMotionStyleRules().find((r) => r.selectorText.startsWith('*'));
      expect(universal).toBeDefined();
      for (const [prop, value] of [
        ['animation-iteration-count', '1'],
        ['animation-duration', '0.01ms'],
        ['transition-duration', '0.01ms'],
      ] as const) {
        expect(universal!.style.getPropertyValue(prop)).toBe(value);
        // jsdom's CSSOM drops the priority, so `!important` is read from the source.
        expect(stripComments(webSource('src/shared/ui/base.css'))).toMatch(
          new RegExp(`${prop}:\\s*${value.replace('.', '\\.')} !important`),
        );
      }
    } finally {
      restore();
    }
    // The default (no preference) is unchanged once the emulation is removed.
    expect(elements.filter((el) => isActive(animationOf(el))).length).toBe(animatedBefore.length);
  });

  it('TC-CHD-007 UX-007 with reduced motion the motion tokens are zero; otherwise the entrance is 200 ms', () => {
    const tokenRule = reducedMotionRules().find((r) => r.startsWith(':root'));
    expect(tokenRule).toMatch(/--motion-fast:\s*0ms/);
    expect(tokenRule).toMatch(/--motion-medium:\s*0ms/);
    expect(rootTokens().get('--motion-medium')).toBe('200ms');
  });
});
