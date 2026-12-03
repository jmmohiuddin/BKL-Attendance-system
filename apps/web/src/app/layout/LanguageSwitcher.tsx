import { LOCALES, type Locale } from '@bkl/contracts';
import { useI18n } from '../../shared/i18n/index.ts';
import { cx } from '../../shared/ui/index.ts';

const LABEL_KEY = { bn: 'shell.language_bn', en: 'shell.language_en' } as const;

/**
 * Language switch (FR-106): at sign-in and in the header. Each option is written in its own
 * language and marked with its lang attribute so screen readers pronounce it correctly.
 */
export function LanguageSwitcher({
  onChange,
  compact = false,
}: {
  onChange: (locale: Locale) => void;
  compact?: boolean;
}) {
  const { locale, t } = useI18n();
  return (
    <div
      role="group"
      aria-label={t('shell.language_label')}
      className={cx('bkl-lang', compact && 'bkl-lang--compact')}
    >
      {LOCALES.map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          className={cx('bkl-lang__option', l === locale && 'is-selected')}
          aria-pressed={l === locale}
          onClick={() => {
            if (l !== locale) onChange(l);
          }}
        >
          {t(LABEL_KEY[l])}
        </button>
      ))}
    </div>
  );
}
