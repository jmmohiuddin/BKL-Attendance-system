import type { Locale } from '../enums.ts';
import { PROBLEM_SLUGS, type ProblemSlug } from '../problems.ts';
import { bn } from './bn.ts';
import { en, type MessageKey } from './en.ts';

/**
 * Bilingual string catalogue (DOC-052 §12, FR-106, FR-107, IMP-014).
 *
 * - Staff web app: one active language, switchable at sign-in and in the header, remembered per
 *   user (FR-106).
 * - Station: Bangla first with English on the same screen, no toggle (FR-107); the station reads
 *   both catalogues directly via `translate('bn', key)` and `translate('en', key)`.
 */
export { bn, en };
export type { MessageKey };

/** Catalogue version (DOC-052 §12 "version"). Bump when keys are added, removed or reworded. */
export const CATALOGUE_VERSION = '2026-12-03.1';

export type Messages = Record<MessageKey, string>;

export const CATALOGUES: Readonly<Record<Locale, Messages>> = { bn, en };

/** Default UI language: Bangla first (DEC-029); per-center default is a configuration (OQ-022). */
export const DEFAULT_LOCALE: Locale = 'bn';

/**
 * Keys whose Bangla text is quoted from the research (DOC-052 §5-6, Track 3 / Track 13). Every
 * other Bangla string is a draft awaiting the native Bangla reviewer (DOC-052 §1, §13; LOC-04).
 */
export const BN_RESEARCH_QUOTED_KEYS: readonly MessageKey[] = [
  'stn.s1.ready',
  'stn.s4.departure',
  'stn.s5.already',
  'stn.s6.ask',
  'stn.s8.resting',
  'stn.s9.notsaved',
  'stf.term.checkin',
];

/** Catalogue review status per DOC-052 §12. */
export type CatalogueStatus = 'draft' | 'reviewed' | 'tested' | 'approved';

/** Bangla review status of a key: quoted research text is still 'draft' until native review. */
export function bnReviewNote(
  key: MessageKey,
): 'quoted_from_research' | 'draft_needs_native_review' {
  return BN_RESEARCH_QUOTED_KEYS.includes(key)
    ? 'quoted_from_research'
    : 'draft_needs_native_review';
}

export function isMessageKey(key: string): key is MessageKey {
  return Object.prototype.hasOwnProperty.call(en, key);
}

export type MessageParams = Readonly<Record<string, string | number>>;

const PLACEHOLDER_RE = /\{([a-zA-Z0-9_]+)\}/g;

/** Names of the {placeholders} used in a template, in order of appearance (deduplicated). */
export function placeholdersOf(template: string): string[] {
  const names = new Set<string>();
  for (const m of template.matchAll(PLACEHOLDER_RE)) {
    if (m[1] !== undefined) names.add(m[1]);
  }
  return [...names];
}

/**
 * Replace named placeholders. Missing parameters are left visible as `{name}` so a gap is noticed
 * in review rather than silently rendered as an empty string.
 */
export function interpolate(template: string, params?: MessageParams): string {
  if (!params) return template;
  return template.replace(PLACEHOLDER_RE, (whole, name: string) => {
    const v = params[name];
    return v === undefined ? whole : String(v);
  });
}

/** Translate a key in the given locale (falls back to English only if a catalogue is broken). */
export function translate(locale: Locale, key: MessageKey, params?: MessageParams): string {
  const template = CATALOGUES[locale][key] ?? en[key];
  return interpolate(template, params);
}

export type ProblemMessageKey = `err.${ProblemSlug}`;

/** Message key that explains a problem type to staff (UX-028). Unknown slugs map to err.unknown. */
export function problemMessageKey(slug: string): MessageKey {
  const key = `err.${slug}`;
  return (PROBLEM_SLUGS as readonly string[]).includes(slug) && isMessageKey(key)
    ? key
    : 'err.unknown';
}
