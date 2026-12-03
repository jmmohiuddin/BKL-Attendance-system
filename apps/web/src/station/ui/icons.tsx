import type { ScreenFamily } from '../core/screens.ts';

/**
 * Literal station icons (DOC-010 §5, UX-004): one shape per family so meaning never depends on
 * colour alone (WCAG 1.4.1). Decorative for assistive technology - the text carries the meaning.
 */
export function FamilyIcon({ family }: { family: ScreenFamily }) {
  return (
    <svg
      className="stn-icon"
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
  switch (family) {
    case 'youre_in':
      // Tick in a circle.
      return (
        <>
          <circle cx="48" cy="48" r="40" {...stroke} />
          <path d="M30 49 L43 62 L67 36" {...stroke} />
        </>
      );
    case 'goodbye':
      // Arrow leaving through a door.
      return (
        <>
          <path d="M40 16 H20 V80 H40" {...stroke} />
          <path d="M36 48 H80 M64 32 L80 48 L64 64" {...stroke} />
        </>
      );
    case 'already_done':
      // Double tick: it was already recorded.
      return (
        <>
          <path d="M10 50 L26 66 L54 34" {...stroke} />
          <path d="M44 62 L48 66 L86 28" {...stroke} />
        </>
      );
    case 'ask_teacher':
      // A raised hand: go to an adult.
      return (
        <>
          <path
            d="M34 84 C24 74 22 64 22 52 V44 M34 48 V18 M46 46 V12 M58 46 V16 M70 52 V28 M70 52 C70 72 64 80 56 84"
            {...stroke}
          />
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
