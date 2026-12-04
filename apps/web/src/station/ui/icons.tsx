import type { ScreenFamily } from '../core/screens.ts';

/**
 * The pictogram drawn for each family (DOC-010 §5 status semantics, §15 "station icons are literal
 * pictures"). Exposed as `data-icon` so tests and the child-usability rounds (DOC-041, UX-030) can
 * check which picture a screen shows without parsing SVG paths.
 *
 * The arrival, departure, already-done and ask-teacher pictures are Nimikh's provisional drawings
 * of the DOC-010 §5 descriptions; they still need review by Bangladeshi educators and the first
 * child-usability round (DOC-010 §15, UX-030; docs/product/decision-log.md section C, station pictograms).
 */
export const FAMILY_ICON: Readonly<Record<ScreenFamily, string>> = {
  youre_in: 'door-with-tick',
  goodbye: 'door-with-waving-hand',
  already_done: 'tick-with-clock-badge',
  ask_teacher: 'teacher-figure',
  not_saved: 'information-mark',
  ready: 'scan-frame',
  processing: 'spinner',
  resting: 'hourglass',
  staff: 'padlock',
};

/**
 * Literal station icons (DOC-010 §5, UX-002, UX-003, UX-004): one picture per family so meaning
 * never depends on colour alone (WCAG 1.4.1) or on reading (UX-030). Single colour (currentColor,
 * the family colour). Decorative for assistive technology - the text carries the meaning.
 */
export function FamilyIcon({ family }: { family: ScreenFamily }) {
  return (
    <svg
      className="stn-icon"
      data-icon={FAMILY_ICON[family]}
      viewBox="0 0 96 96"
      width="96"
      height="96"
      aria-hidden="true"
      focusable="false"
    >
      {iconPaths(family)}
    </svg>
  );
}

function iconPaths(family: ScreenFamily) {
  const stroke = {
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  // Pictures with more detail use a slightly thinner line so they stay readable at 5 rem.
  const fine = { ...stroke, strokeWidth: 6 };
  switch (family) {
    case 'youre_in':
      // Door with tick (DOC-010 §5 "Arrival recorded"): an open doorway, floor line, and a big tick.
      return (
        <>
          <path d="M6 86 H90" {...fine} />
          <path d="M12 86 V12 H44 V86" {...fine} />
          <circle cx="36" cy="50" r="3.5" fill="currentColor" />
          <path d="M54 58 L66 70 L88 42" {...stroke} />
        </>
      );
    case 'goodbye':
      // Door with waving hand (DOC-010 §5 "Departure recorded"): the doorway, and an open hand
      // raised to wave, with two motion lines.
      return (
        <>
          <path d="M6 86 H44" {...fine} />
          <path d="M10 86 V12 H40 V86" {...fine} />
          <circle cx="33" cy="50" r="3.5" fill="currentColor" />
          <path
            d="M58 50 V28 M66 46 V20 M74 46 V22 M82 52 V34 M58 50 V62 C58 78 82 80 84 64 L84 56 M58 62 L50 54"
            {...fine}
          />
          <path d="M50 18 C46 24 46 30 50 36 M88 12 C92 16 93 22 91 26" {...fine} />
        </>
      );
    case 'already_done':
      // Tick in circle with clock badge (DOC-010 §5 "Already done"): it was recorded earlier.
      return (
        <>
          <circle cx="38" cy="38" r="30" {...fine} />
          <path d="M24 39 L34 49 L52 29" {...stroke} />
          <circle cx="72" cy="72" r="18" {...fine} />
          <path d="M72 62 V72 H80" {...fine} />
        </>
      );
    case 'ask_teacher':
      // Teacher figure (DOC-010 §5 "Ask your teacher"): an adult standing at a board, pointing.
      return (
        <>
          <rect x="50" y="10" width="38" height="30" rx="3" {...fine} />
          <circle cx="26" cy="22" r="9" {...fine} />
          <path d="M26 34 V62 M26 62 L16 86 M26 62 L36 86" {...fine} />
          <path d="M26 42 L50 32 M26 42 L14 58" {...fine} />
        </>
      );
    case 'not_saved':
      // Information mark in a circle (amber, never red - UX-009).
      return (
        <>
          <circle cx="48" cy="48" r="40" {...stroke} />
          <path d="M48 44 V68" {...stroke} />
          <circle cx="48" cy="28" r="5" fill="currentColor" />
        </>
      );
    case 'ready':
      // Scan frame.
      return (
        <>
          <path d="M14 32 V14 H32 M64 14 H82 V32 M82 64 V82 H64 M32 82 H14 V64" {...stroke} />
          <path d="M28 48 H68" {...stroke} />
        </>
      );
    case 'processing':
      return <circle className="stn-spinner" cx="48" cy="48" r="36" {...stroke} />;
    case 'resting':
      // Hourglass: please wait.
      return (
        <>
          <path d="M24 12 H72 M24 84 H72" {...stroke} />
          <path d="M30 12 C30 36 66 36 66 48 C66 60 30 60 30 84" {...stroke} />
          <path d="M66 12 C66 36 30 36 30 48 C30 60 66 60 66 84" {...stroke} />
        </>
      );
    case 'staff':
      // Padlock: staff only.
      return (
        <>
          <rect x="18" y="42" width="60" height="44" rx="6" {...stroke} />
          <path d="M30 42 V30 C30 18 66 18 66 30 V42" {...stroke} />
        </>
      );
  }
}
