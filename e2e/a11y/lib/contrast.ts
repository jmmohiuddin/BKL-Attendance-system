/**
 * WCAG 2.x contrast arithmetic (1.4.3 text, 1.4.11 non-text) for the design tokens in
 * apps/web/src/shared/ui/tokens.css (TC-ACC-005, DOC-010 §4, DOC-052 §7). Pure functions; no DOM.
 */

export interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const RGB = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:\s*[/,]\s*([\d.]+%?))?\s*\)$/i;

export function parseColour(value: string): Rgba {
  const v = value.trim();
  const hex = HEX.exec(v);
  if (hex) {
    const h = hex[1]!;
    const full =
      h.length === 3
        ? h
            .split('')
            .map((c) => c + c)
            .join('')
        : h;
    return {
      r: parseInt(full.slice(0, 2), 16),
      g: parseInt(full.slice(2, 4), 16),
      b: parseInt(full.slice(4, 6), 16),
      a: 1,
    };
  }
  const rgb = RGB.exec(v);
  if (rgb) {
    const alpha = rgb[4];
    const a =
      alpha === undefined
        ? 1
        : alpha.endsWith('%')
          ? Number(alpha.slice(0, -1)) / 100
          : Number(alpha);
    return { r: Number(rgb[1]), g: Number(rgb[2]), b: Number(rgb[3]), a };
  }
  throw new Error(`unsupported colour: ${value}`);
}

/** Source-over composite of a (possibly translucent) colour on an opaque background. */
export function composite(fg: Rgba, bg: Rgba): Rgba {
  const a = fg.a;
  return {
    r: Math.round(fg.r * a + bg.r * (1 - a)),
    g: Math.round(fg.g * a + bg.g * (1 - a)),
    b: Math.round(fg.b * a + bg.b * (1 - a)),
    a: 1,
  };
}

function channel(c: number): number {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(c: Rgba): number {
  return 0.2126 * channel(c.r) + 0.7152 * channel(c.g) + 0.0722 * channel(c.b);
}

/** Contrast ratio (1..21) of two colours; a translucent foreground is composited first. */
export function contrastRatio(fg: Rgba, bg: Rgba): number {
  const f = fg.a < 1 ? composite(fg, bg) : fg;
  const l1 = relativeLuminance(f);
  const l2 = relativeLuminance(bg);
  const [hi, lo] = l1 >= l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}

/** `--name: value;` declarations of the first `:root { … }` block (comments removed). */
export function parseRootTokens(css: string): Map<string, string> {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const root = /:root\s*\{([\s\S]*?)\n\}/.exec(clean);
  if (!root) throw new Error('no :root block');
  const tokens = new Map<string, string>();
  for (const m of root[1]!.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/gi)) {
    tokens.set(m[1]!, m[2]!.trim());
  }
  return tokens;
}

/** Resolve `var(--x)` chains to a literal value. */
export function resolveToken(tokens: Map<string, string>, value: string, depth = 0): string {
  if (depth > 10) throw new Error(`token cycle at ${value}`);
  const ref = /^var\((--[a-z0-9-]+)\)$/i.exec(value.trim());
  if (!ref) return value.trim();
  const next = tokens.get(ref[1]!);
  if (next === undefined) throw new Error(`unknown token ${ref[1]}`);
  return resolveToken(tokens, next, depth + 1);
}
