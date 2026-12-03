import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { REPO_ROOT } from '../fixtures/env.ts';
import { contrastRatio, parseColour, parseRootTokens, resolveToken } from './lib/contrast.ts';

/**
 * TC-ACC-005 / TC-CHD-007 / DOC-052 §7: contrast of the design-token pairs the UI actually uses,
 * computed from apps/web/src/shared/ui/tokens.css (text >= 4.5:1, icons, borders and focus rings
 * >= 3:1). A token change that breaks a pair fails here before any screen is rendered.
 */

type Pair = readonly [fg: string, bg: string, min: number, use: string];

const TEXT = 4.5;
const NON_TEXT = 3;

const PAIRS: readonly Pair[] = [
  ['--color-ink', '--color-surface', TEXT, 'body text'],
  ['--color-ink', '--color-neutral-bg', TEXT, 'text on neutral panels, station staff mode'],
  ['--color-ink', '--color-surface-sunken', TEXT, 'text on sunken areas'],
  ['--color-ink', '--color-selected-bg', TEXT, 'selected row / tab'],
  ['--color-ink', '--color-updated-bg', TEXT, 'just-updated row'],
  ['--color-ink', '--color-attention-bg', TEXT, 'warning banner text'],
  ['--color-ink', '--color-danger-bg', TEXT, 'error banner text'],
  ['--color-ink', '--color-arrival-bg', TEXT, 'arrival badge / station You are in text'],
  ['--color-ink', '--color-departure-bg', TEXT, 'departure badge / station Goodbye text'],
  ['--color-muted', '--color-surface', TEXT, 'secondary text'],
  ['--color-muted', '--color-surface-sunken', TEXT, 'secondary text on sunken areas'],
  ['--color-muted', '--color-neutral-bg', TEXT, 'secondary text on neutral panels'],
  ['--color-neutral-icon', '--color-surface', TEXT, 'neutral icon / text'],
  ['--color-arrival', '--color-surface', TEXT, 'arrival status text'],
  ['--color-arrival', '--color-arrival-bg', TEXT, 'station You are in (fg on family bg)'],
  ['--color-departure', '--color-surface', TEXT, 'departure status text'],
  ['--color-departure', '--color-departure-bg', TEXT, 'station Goodbye (fg on family bg)'],
  ['--color-attention', '--color-surface', TEXT, 'attention status text'],
  ['--color-attention', '--color-attention-bg', TEXT, 'station Ask your teacher (fg on bg)'],
  ['--color-danger', '--color-surface', TEXT, 'error text'],
  ['--color-danger', '--color-danger-bg', TEXT, 'error text in banner'],
  ['--color-neutral-icon', '--color-neutral-bg', TEXT, 'station Already done (fg on bg)'],
  ['--color-primary', '--color-surface', TEXT, 'links, secondary buttons'],
  ['--color-on-primary', '--color-primary', TEXT, 'primary button'],
  ['--color-on-primary', '--color-primary-hover', TEXT, 'primary button hover'],
  ['--color-on-primary', '--color-danger', TEXT, 'danger button'],
  ['--color-on-primary', '--color-ink', TEXT, 'toast, selected language option'],
  ['--color-border', '--color-surface', NON_TEXT, 'input and control borders (1.4.11)'],
  ['--color-border', '--color-surface-sunken', NON_TEXT, 'control borders on sunken areas'],
  ['--color-border', '--color-neutral-bg', NON_TEXT, 'control borders on neutral panels'],
  ['--color-focus', '--color-surface', NON_TEXT, 'focus ring (2.4.7, 2.4.13)'],
  ['--color-focus', '--color-surface-sunken', NON_TEXT, 'focus ring on sunken areas'],
  ['--color-focus', '--color-neutral-bg', NON_TEXT, 'focus ring on neutral panels'],
  ['--color-arrival', '--color-arrival-bg', NON_TEXT, 'station arrival icon'],
  ['--color-departure', '--color-departure-bg', NON_TEXT, 'station departure icon'],
  ['--color-attention', '--color-attention-bg', NON_TEXT, 'station attention icon'],
  ['--color-neutral-icon', '--color-neutral-bg', NON_TEXT, 'station resting / already icon'],
];

/** Literal colours used outside tokens.css (components.css / shell.css), checked the same way. */
const LITERALS: ReadonlyArray<readonly [fg: string, bg: string, min: number, use: string]> = [
  ['#ffffff', '#8f1515', TEXT, 'danger button hover (components.css)'],
];

test.describe('TC-ACC-005 design-token contrast', () => {
  test('TC-ACC-005 NFR-080 every token pair meets WCAG 1.4.3 / 1.4.11', async ({}, info) => {
    const css = await readFile(join(REPO_ROOT, 'apps/web/src/shared/ui/tokens.css'), 'utf8');
    const tokens = parseRootTokens(css);
    const results = PAIRS.map(([fg, bg, min, use]) => {
      const ratio = contrastRatio(
        parseColour(resolveToken(tokens, `var(${fg})`)),
        parseColour(resolveToken(tokens, `var(${bg})`)),
      );
      return { fg, bg, min, use, ratio: Math.round(ratio * 100) / 100 };
    });
    for (const [fg, bg, min, use] of LITERALS) {
      const ratio = contrastRatio(parseColour(fg), parseColour(bg));
      results.push({ fg, bg, min, use, ratio: Math.round(ratio * 100) / 100 });
    }
    await info.attach('token-contrast.json', {
      body: JSON.stringify(results, null, 2),
      contentType: 'application/json',
    });
    const failing = results.filter((r) => r.ratio < r.min);
    expect(failing).toEqual([]);
  });

  test('TC-ACC-005 contrast arithmetic matches the WCAG reference values', () => {
    expect(contrastRatio(parseColour('#000'), parseColour('#fff'))).toBeCloseTo(21, 5);
    expect(contrastRatio(parseColour('#777777'), parseColour('#ffffff'))).toBeCloseTo(4.48, 2);
    expect(contrastRatio(parseColour('rgb(0 0 0 / 0.5)'), parseColour('#ffffff'))).toBeGreaterThan(
      3.9,
    );
  });
});
