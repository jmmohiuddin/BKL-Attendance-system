import { useFormat, useT } from '../i18n/index.ts';
import { Button } from './Button.tsx';

/**
 * Cursor pagination control (API-008): Previous / Next only (the cursor is opaque, there is no
 * total). Pair with `useCursorPagination` from shared/api.
 */
export interface PaginationProps {
  page: number;
  hasPrevious: boolean;
  hasNext: boolean;
  onPrevious: () => void;
  onNext: () => void;
  busy?: boolean;
}

export function Pagination({
  page,
  hasPrevious,
  hasNext,
  onPrevious,
  onNext,
  busy,
}: PaginationProps) {
  const t = useT();
  const f = useFormat();
  if (!hasPrevious && !hasNext) return null;
  return (
    <nav className="bkl-pagination" aria-label={t('pagination.label')}>
      <Button
        variant="secondary"
        icon="chevron-left"
        onClick={onPrevious}
        disabled={!hasPrevious || busy}
      >
        {t('pagination.previous')}
      </Button>
      <span className="bkl-pagination__page" aria-current="page">
        {t('pagination.page', { page: f.number(page) })}
      </span>
      <Button
        variant="secondary"
        icon="chevron-right"
        iconPosition="end"
        onClick={onNext}
        disabled={!hasNext || busy}
      >
        {t('pagination.next')}
      </Button>
    </nav>
  );
}
