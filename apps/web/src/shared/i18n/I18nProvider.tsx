import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  DEFAULT_LOCALE,
  LOCALES,
  translate,
  type Locale,
  type MessageKey,
  type MessageParams,
} from '@bkl/contracts';
import { PREF_LOCALE, readPreference, writePreference } from '../storage/index.ts';

/**
 * Staff UI language (FR-106): Bangla or English, switchable at sign-in and in the header,
 * remembered per user (server) and per browser (before sign-in). Sets <html lang> so screen
 * readers and fonts pick the right script (UX-027, ACC-S08).
 */
export type TFunction = (key: MessageKey, params?: MessageParams) => string;

interface I18nContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: TFunction;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}

/** Initial language: remembered browser choice, else Bangla (DEC-029 Bangla first). */
export function initialLocale(): Locale {
  const stored = readPreference(PREF_LOCALE);
  return isLocale(stored) ? stored : DEFAULT_LOCALE;
}

export function applyDocumentLocale(locale: Locale): void {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = locale;
  document.documentElement.dataset['locale'] = locale;
}

export function I18nProvider({ children, initial }: { children: ReactNode; initial?: Locale }) {
  const [locale, setLocaleState] = useState<Locale>(() => initial ?? initialLocale());

  useEffect(() => {
    applyDocumentLocale(locale);
    document.title = translate(locale, 'app.staff_title');
  }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    writePreference(PREF_LOCALE, next);
    setLocaleState(next);
  }, []);

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      setLocale,
      t: (key, params) => translate(locale, key, params),
    }),
    [locale, setLocale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside <I18nProvider>');
  return ctx;
}

/** Translation function for the active staff language. */
export function useT(): TFunction {
  return useI18n().t;
}

export function useLocale(): Locale {
  return useI18n().locale;
}
