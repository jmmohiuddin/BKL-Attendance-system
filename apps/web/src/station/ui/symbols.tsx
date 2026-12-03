import type { StudentSymbol } from '@bkl/contracts';
import type { ReactElement } from 'react';

/**
 * Personal symbol pictures for confirmation mode 'symbol' (FR-034, OQ-021, DOC-052 §11).
 *
 * One literal, everyday line picture per STUDENT_SYMBOLS code, drawn in the family colour on the
 * arrival / departure screen next to the family icon. The pictures are a confirmation cue only (a
 * symbol identifies nothing on its own) and are decorative for assistive technology: the result
 * words carry the meaning and no name is ever spoken (UX-006). PROVISIONAL artwork until reviewed
 * by Bangladeshi educators with the symbol list itself (DOC-052 §11).
 */

const S = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 6,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};
const F = { fill: 'currentColor' };

export const SYMBOL_PICTURES: Readonly<Record<StudentSymbol, ReactElement>> = {
  mango: (
    <>
      <path d="M30 30 C50 14 82 30 78 58 C74 82 44 88 28 72 C16 60 18 40 30 30 Z" {...S} />
      <path d="M50 22 C52 14 58 10 66 10 C64 18 58 22 50 22 Z" {...S} />
    </>
  ),
  jackfruit: (
    <>
      <ellipse cx="48" cy="54" rx="26" ry="32" {...S} />
      <path d="M48 22 V10" {...S} />
      {[
        [40, 40],
        [56, 40],
        [36, 56],
        [48, 54],
        [60, 56],
        [42, 70],
        [54, 70],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="3.5" {...F} />
      ))}
    </>
  ),
  banana: (
    <>
      <path d="M16 30 C20 66 50 84 82 70 C70 66 46 62 32 30 Z" {...S} />
      <path d="M16 30 L12 22" {...S} />
    </>
  ),
  pineapple: (
    <>
      <ellipse cx="48" cy="62" rx="22" ry="26" {...S} />
      <path d="M34 48 L62 76 M62 48 L34 76 M30 62 L48 44 L66 62" {...S} />
      <path d="M48 36 L40 12 M48 36 L48 8 M48 36 L56 12" {...S} />
    </>
  ),
  boat: (
    <>
      <path d="M12 60 H84 L72 78 H24 Z" {...S} />
      <path d="M48 60 V14" {...S} />
      <path d="M48 18 L74 52 H48" {...S} />
    </>
  ),
  fish: (
    <>
      <path d="M14 48 C28 26 60 26 72 48 C60 70 28 70 14 48 Z" {...S} />
      <path d="M72 48 L88 34 V62 Z" {...S} />
      <circle cx="30" cy="44" r="4" {...F} />
    </>
  ),
  water_lily: (
    <>
      <path d="M48 64 C36 52 36 34 48 22 C60 34 60 52 48 64 Z" {...S} />
      <path d="M48 64 C34 64 22 54 20 40 C34 40 44 50 48 64 Z" {...S} />
      <path d="M48 64 C62 64 74 54 76 40 C62 40 52 50 48 64 Z" {...S} />
      <path d="M14 76 C30 70 66 70 82 76" {...S} />
    </>
  ),
  sun: (
    <>
      <circle cx="48" cy="48" r="16" {...S} />
      <path
        d="M48 10 V20 M48 76 V86 M10 48 H20 M76 48 H86 M21 21 L28 28 M68 68 L75 75 M75 21 L68 28 M28 68 L21 75"
        {...S}
      />
    </>
  ),
  tree: (
    <>
      <circle cx="48" cy="38" r="26" {...S} />
      <path d="M48 58 V86 M36 86 H60" {...S} />
    </>
  ),
  leaf: (
    <>
      <path d="M18 78 C14 40 44 14 82 14 C82 52 56 82 18 78 Z" {...S} />
      <path d="M18 78 L62 34" {...S} />
    </>
  ),
  bird: (
    <>
      <path d="M18 56 C26 38 58 34 72 46 C64 66 34 72 18 56 Z" {...S} />
      <path d="M72 46 L86 42 L74 54" {...S} />
      <path d="M40 50 C44 38 56 30 62 32" {...S} />
      <circle cx="64" cy="44" r="3" {...F} />
    </>
  ),
  duck: (
    <>
      <path d="M14 58 C14 76 74 80 78 58 C70 62 54 60 50 52" {...S} />
      <circle cx="58" cy="34" r="12" {...S} />
      <path d="M70 34 L84 38 L70 42" {...S} />
      <path d="M14 58 C26 50 40 50 50 52" {...S} />
    </>
  ),
  butterfly: (
    <>
      <path d="M48 30 V74" {...S} />
      <path d="M46 46 C30 20 12 26 16 42 C18 54 34 54 46 50 Z" {...S} />
      <path d="M50 46 C66 20 84 26 80 42 C78 54 62 54 50 50 Z" {...S} />
      <path d="M46 54 C32 58 24 72 34 76 C42 78 46 66 46 58 Z" {...S} />
      <path d="M50 54 C64 58 72 72 62 76 C54 78 50 66 50 58 Z" {...S} />
    </>
  ),
  elephant: (
    <>
      <path
        d="M26 40 C26 26 52 22 66 30 C80 38 80 58 72 62 V80 H62 V66 H40 V80 H30 V62 C24 58 24 48 26 40 Z"
        {...S}
      />
      <path d="M26 44 C14 48 12 64 18 74" {...S} />
      <circle cx="36" cy="40" r="3" {...F} />
    </>
  ),
  rabbit: (
    <>
      <circle cx="48" cy="60" r="20" {...S} />
      <path d="M40 42 C34 28 34 14 40 10 C46 14 46 30 44 42" {...S} />
      <path d="M56 42 C62 28 62 14 56 10 C50 14 50 30 52 42" {...S} />
      <circle cx="41" cy="58" r="3" {...F} />
      <circle cx="55" cy="58" r="3" {...F} />
    </>
  ),
  cat: (
    <>
      <path d="M22 76 V36 L34 48 H62 L74 36 V76 Z" {...S} />
      <circle cx="38" cy="60" r="3" {...F} />
      <circle cx="58" cy="60" r="3" {...F} />
      <path d="M10 64 H28 M10 72 H28 M68 64 H86 M68 72 H86" {...S} />
    </>
  ),
  kite: (
    <>
      <path d="M48 8 L74 40 L48 70 L22 40 Z" {...S} />
      <path d="M48 8 V70 M22 40 H74" {...S} />
      <path d="M48 70 C40 78 56 82 48 90" {...S} />
    </>
  ),
  ball: (
    <>
      <circle cx="48" cy="48" r="34" {...S} />
      <path d="M22 26 C40 38 40 58 22 70 M74 26 C56 38 56 58 74 70" {...S} />
    </>
  ),
  umbrella: (
    <>
      <path d="M10 48 C14 20 82 20 86 48 Z" {...S} />
      <path d="M48 48 V78 C48 86 36 86 36 78" {...S} />
    </>
  ),
  house: (
    <>
      <path d="M14 46 L48 16 L82 46" {...S} />
      <path d="M24 40 V82 H72 V40" {...S} />
      <path d="M42 82 V60 H54 V82" {...S} />
    </>
  ),
};

export function SymbolPicture({ symbol }: { symbol: StudentSymbol }) {
  return (
    <svg
      className="stn-symbol"
      viewBox="0 0 96 96"
      width="96"
      height="96"
      aria-hidden="true"
      focusable="false"
      data-symbol={symbol}
    >
      {SYMBOL_PICTURES[symbol]}
    </svg>
  );
}
