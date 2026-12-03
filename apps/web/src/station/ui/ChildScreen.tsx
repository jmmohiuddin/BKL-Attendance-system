import { translate, type LanguageOrder, type MessageKey, type StudentSymbol } from '@bkl/contracts';
import type { CSSProperties } from 'react';
import { languagesOf } from '../core/config.ts';
import { SCREEN_FAMILY, mayShowName, type ScreenFamily, type ScreenId } from '../core/screens.ts';
import { FamilyIcon } from './icons.tsx';
import { SymbolPicture } from './symbols.tsx';

/**
 * Full-screen child feedback (FR-031..FR-035, UX-001..UX-009, DOC-010 §5, TC-CHD-001/002/008/012).
 *
 *  - One family per screen: colour + literal icon + 2-4 word text, Bangla first with English on the
 *    same screen (FR-107) in the configured language order.
 *  - The short display name appears only on arrival / departure and only when the center chose
 *    'short_name' confirmation (FR-032, SEC-003) - the controller passes null otherwise.
 *  - The personal symbol appears only on arrival / departure and only when the center chose
 *    'symbol' confirmation and the student has one (FR-034); decorative for screen readers.
 *  - Never red; never counts, codes or reasons on the child screen (UX-005, UX-009).
 *  - Each new result is announced once through a polite live region (WCAG 4.1.3).
 */

export const SCREEN_MESSAGE: Readonly<Record<ScreenId, MessageKey>> = {
  S0: 'stn.s0.wait',
  S1: 'stn.s1.ready',
  S2: 'stn.s2.checking',
  S3: 'stn.s3.arrival',
  S4: 'stn.s4.departure',
  S5: 'stn.s5.already',
  S6: 'stn.s6.ask',
  S7: 'stn.s6.ask',
  S8: 'stn.s8.resting',
  S9: 'stn.s9.notsaved',
  S10: 'stn.s6.ask',
  S11: 'stn.s11.staff',
  S12: 'stn.s1.ready',
};

/**
 * DOC-010 §5 colour tokens per family (foreground for the icon, background for the screen).
 * Attention families are amber; the danger red token is never used on the child screen (UX-009).
 */
export const FAMILY_COLOURS: Readonly<Record<ScreenFamily, { fg: string; bg: string }>> = {
  youre_in: { fg: '--color-arrival', bg: '--color-arrival-bg' },
  goodbye: { fg: '--color-departure', bg: '--color-departure-bg' },
  already_done: { fg: '--color-neutral-icon', bg: '--color-neutral-bg' },
  ask_teacher: { fg: '--color-attention', bg: '--color-attention-bg' },
  not_saved: { fg: '--color-attention', bg: '--color-attention-bg' },
  resting: { fg: '--color-neutral-icon', bg: '--color-neutral-bg' },
  ready: { fg: '--color-ink', bg: '--color-surface' },
  processing: { fg: '--color-ink', bg: '--color-surface' },
  staff: { fg: '--color-ink', bg: '--color-neutral-bg' },
};

/** S12 idle: Ready, dimmed (UX-001). */
const DIMMED = { fg: '--color-neutral-icon', bg: '--color-surface-sunken' };

export interface ChildScreenProps {
  readonly screen: ScreenId;
  readonly seq: number;
  readonly shortName: string | null;
  readonly languageOrder: LanguageOrder;
  /** Scans are waiting in the station queue: a small corner mark, never a number (UX-005). */
  readonly savedOnStation: boolean;
  /** Optional staff-facing footnote (e.g. storage failure on S8); never shown on result screens. */
  readonly staffNote?: string | null;
  /** FR-034: personal symbol ('symbol' confirmation mode); shown on arrival / departure only. */
  readonly symbol?: StudentSymbol | null;
}

export function ChildScreen({
  screen,
  seq,
  shortName,
  languageOrder,
  savedOnStation,
  staffNote = null,
  symbol = null,
}: ChildScreenProps) {
  const family = SCREEN_FAMILY[screen];
  const key = SCREEN_MESSAGE[screen];
  const locales = languagesOf(languageOrder);
  const name = mayShowName(screen) && shortName ? shortName : null;
  const picture = mayShowName(screen) && symbol ? symbol : null;
  const primary = locales[0] ?? 'bn';
  const colours = screen === 'S12' ? DIMMED : FAMILY_COLOURS[family];
  const style = {
    '--stn-fg': `var(${colours.fg})`,
    '--stn-bg': `var(${colours.bg})`,
  } as CSSProperties;
  // UX-006 "no speech of names": the live region announces the result words only, never the name.
  const announcement = locales.map((l) => translate(l, key)).join('. ');

  return (
    <main
      className="stn-screen"
      data-family={family}
      data-screen={screen}
      data-dimmed={screen === 'S12' ? 'true' : undefined}
      lang={primary}
      style={style}
    >
      <div className="stn-card" key={seq}>
        {picture ? (
          <div className="stn-symbol-row">
            <FamilyIcon family={family} />
            <SymbolPicture symbol={picture} />
          </div>
        ) : (
          <FamilyIcon family={family} />
        )}
        {name ? (
          <p className="stn-name" lang="und">
            {name}
          </p>
        ) : null}
        {locales.map((locale, i) => (
          <p
            key={locale}
            lang={locale}
            className={i === 0 ? 'stn-line stn-line-primary' : 'stn-line stn-line-secondary'}
            data-locale={locale}
          >
            {translate(locale, key)}
          </p>
        ))}
        {staffNote && (screen === 'S8' || screen === 'S0') ? (
          <p className="stn-staff-note">{staffNote}</p>
        ) : null}
      </div>
      {savedOnStation ? (
        <span
          className="stn-saved-mark"
          role="img"
          aria-label={translate(primary, 'stn.indicator.saved_on_station')}
          title={translate(primary, 'stn.indicator.saved_on_station')}
        />
      ) : null}
      <p className="stn-visually-hidden" role="status" aria-live="polite" aria-atomic="true">
        <span key={seq}>{announcement}</span>
      </p>
    </main>
  );
}
