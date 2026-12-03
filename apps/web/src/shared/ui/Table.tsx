import type { ReactNode } from 'react';
import { useT } from '../i18n/index.ts';
import { Button } from './Button.tsx';
import { cx } from './cx.ts';
import { Icon } from './Icon.tsx';
import { Skeleton } from './Spinner.tsx';

/**
 * Data table (DOC-010 §11, W11-W20): sticky header; sortable columns announced to screen readers
 * via aria-sort and button labels; name first, actions last; empty / loading / error states; on
 * phones (< 768 px) rows become cards, each cell labelled by its column header (CSS data-label).
 * Durations '- no data' vs zero is the cell renderer's job (format.formatDuration).
 */

export type SortDirection = 'ascending' | 'descending';
export interface SortState {
  key: string;
  direction: SortDirection;
}

export interface TableColumn<Row> {
  /** Stable column id; also the sort key when sortable. */
  key: string;
  header: string;
  cell: (row: Row) => ReactNode;
  sortable?: boolean;
  /** Header shown visually hidden (e.g. the Actions column on cards). */
  hideHeader?: boolean;
  align?: 'start' | 'end' | 'center';
  /** Marks the row header cell (normally the name column; first column by default). */
  isRowHeader?: boolean;
  width?: string;
}

export interface TableProps<Row> {
  /** Accessible table name (caption); visually hidden unless captionVisible. */
  caption: string;
  captionVisible?: boolean;
  columns: readonly TableColumn<Row>[];
  rows: readonly Row[];
  rowKey: (row: Row) => string;
  status?: 'ready' | 'loading' | 'error';
  /** Message for the error state; defaults to 'This list could not be loaded.' */
  errorText?: ReactNode;
  onRetry?: () => void;
  emptyText?: ReactNode;
  sort?: SortState | null;
  onSortChange?: (sort: SortState) => void;
  /** Highlight a row (selected) or briefly mark it updated. */
  rowState?: (row: Row) => 'selected' | 'updated' | 'stale' | undefined;
  onRowClick?: (row: Row) => void;
  /** Skeleton row count while loading. */
  loadingRows?: number;
  className?: string;
}

export function Table<Row>({
  caption,
  captionVisible = false,
  columns,
  rows,
  rowKey,
  status = 'ready',
  errorText,
  onRetry,
  emptyText,
  sort,
  onSortChange,
  rowState,
  onRowClick,
  loadingRows = 5,
  className,
}: TableProps<Row>) {
  const t = useT();
  const rowHeaderKey = columns.find((c) => c.isRowHeader)?.key ?? columns[0]?.key;

  const header = (
    <thead>
      <tr>
        {columns.map((col) => {
          const active = sort?.key === col.key;
          const ariaSort = col.sortable ? (active ? sort.direction : 'none') : undefined;
          return (
            <th
              key={col.key}
              scope="col"
              aria-sort={ariaSort}
              className={cx(`bkl-table__th--${col.align ?? 'start'}`)}
              style={col.width ? { width: col.width } : undefined}
            >
              {col.sortable && onSortChange ? (
                <button
                  type="button"
                  className="bkl-table__sort"
                  onClick={() =>
                    onSortChange({
                      key: col.key,
                      direction:
                        active && sort.direction === 'ascending' ? 'descending' : 'ascending',
                    })
                  }
                >
                  <span className={col.hideHeader ? 'bkl-visually-hidden' : undefined}>
                    {col.header}
                  </span>
                  <Icon
                    name={
                      active ? (sort.direction === 'ascending' ? 'sort-up' : 'sort-down') : 'sort'
                    }
                    size={16}
                  />
                  <span className="bkl-visually-hidden">
                    {active
                      ? `, ${t(sort.direction === 'ascending' ? 'table.sorted_ascending' : 'table.sorted_descending')}`
                      : `, ${t('table.sort_by', { column: col.header })}`}
                  </span>
                </button>
              ) : (
                <span className={col.hideHeader ? 'bkl-visually-hidden' : undefined}>
                  {col.header}
                </span>
              )}
            </th>
          );
        })}
      </tr>
    </thead>
  );

  let body: ReactNode;
  if (status === 'loading') {
    body = Array.from({ length: loadingRows }, (_, i) => (
      <tr key={`loading-${i}`} className="bkl-table__row--loading">
        {columns.map((col) => (
          <td key={col.key} data-label={col.header}>
            <Skeleton />
          </td>
        ))}
      </tr>
    ));
  } else if (status === 'error') {
    body = (
      <tr>
        <td colSpan={columns.length} className="bkl-table__state">
          <div className="bkl-table__state-inner" role="alert">
            <Icon name="alert-circle" />
            <span>{errorText ?? t('table.error')}</span>
            {onRetry ? (
              <Button variant="secondary" onClick={onRetry}>
                {t('common.retry')}
              </Button>
            ) : null}
          </div>
        </td>
      </tr>
    );
  } else if (rows.length === 0) {
    body = (
      <tr>
        <td colSpan={columns.length} className="bkl-table__state">
          <div className="bkl-table__state-inner">
            <Icon name="info" />
            <span>{emptyText ?? t('table.empty')}</span>
          </div>
        </td>
      </tr>
    );
  } else {
    body = rows.map((row) => {
      const state = rowState?.(row);
      return (
        <tr
          key={rowKey(row)}
          className={cx(state && `is-${state}`, onRowClick && 'is-clickable')}
          aria-current={state === 'selected' ? 'true' : undefined}
          onClick={onRowClick ? () => onRowClick(row) : undefined}
        >
          {columns.map((col) =>
            col.key === rowHeaderKey ? (
              <th
                key={col.key}
                scope="row"
                data-label={col.header}
                className={`bkl-table__td--${col.align ?? 'start'}`}
              >
                {col.cell(row)}
              </th>
            ) : (
              <td
                key={col.key}
                data-label={col.hideHeader ? undefined : col.header}
                className={`bkl-table__td--${col.align ?? 'start'}`}
              >
                {col.cell(row)}
              </td>
            ),
          )}
        </tr>
      );
    });
  }

  return (
    <div className={cx('bkl-table-wrap', className)}>
      <table className="bkl-table" aria-busy={status === 'loading' || undefined}>
        <caption className={captionVisible ? 'bkl-table__caption' : 'bkl-visually-hidden'}>
          {caption}
          {status === 'loading' ? (
            <span className="bkl-visually-hidden"> - {t('table.loading')}</span>
          ) : null}
        </caption>
        {header}
        <tbody>{body}</tbody>
      </table>
    </div>
  );
}

/** Client-side comparator helper for already-loaded rows (server sorts large lists). */
export function sortRows<Row>(
  rows: readonly Row[],
  sort: SortState | null | undefined,
  accessor: (row: Row, key: string) => string | number | null | undefined,
  locale = 'en',
): Row[] {
  if (!sort) return [...rows];
  const collator = new Intl.Collator(locale, { numeric: true, sensitivity: 'base' });
  const dir = sort.direction === 'ascending' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const va = accessor(a, sort.key);
    const vb = accessor(b, sort.key);
    if (va === vb) return 0;
    if (va === null || va === undefined) return 1; // missing values last
    if (vb === null || vb === undefined) return -1;
    if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir;
    return collator.compare(String(va), String(vb)) * dir;
  });
}
