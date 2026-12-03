import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { cx } from './cx.ts';

/**
 * Tabs (WAI-ARIA Authoring Practices): roving tabindex, Left/Right/Home/End move and activate.
 * Controlled: the parent keeps the selected id (and may mirror it in the URL).
 */
export interface TabItem {
  id: string;
  label: ReactNode;
  panel: ReactNode;
  disabled?: boolean;
}

export interface TabsProps {
  label: string;
  items: readonly TabItem[];
  selectedId: string;
  onSelect: (id: string) => void;
  className?: string;
}

export function Tabs({ label, items, selectedId, onSelect, className }: TabsProps) {
  const baseId = useId();
  const refs = useRef(new Map<string, HTMLButtonElement>());
  const enabled = items.filter((i) => !i.disabled);

  const move = (e: KeyboardEvent<HTMLButtonElement>, currentId: string) => {
    const index = enabled.findIndex((i) => i.id === currentId);
    let target: TabItem | undefined;
    if (e.key === 'ArrowRight') target = enabled[(index + 1) % enabled.length];
    else if (e.key === 'ArrowLeft') target = enabled[(index - 1 + enabled.length) % enabled.length];
    else if (e.key === 'Home') target = enabled[0];
    else if (e.key === 'End') target = enabled[enabled.length - 1];
    if (!target) return;
    e.preventDefault();
    onSelect(target.id);
    refs.current.get(target.id)?.focus();
  };

  const selected = items.find((i) => i.id === selectedId) ?? enabled[0];

  return (
    <div className={cx('bkl-tabs', className)}>
      <div role="tablist" aria-label={label} className="bkl-tabs__list">
        {items.map((item) => {
          const isSelected = item.id === selected?.id;
          return (
            <button
              key={item.id}
              ref={(el) => {
                if (el) refs.current.set(item.id, el);
                else refs.current.delete(item.id);
              }}
              type="button"
              role="tab"
              id={`${baseId}-tab-${item.id}`}
              aria-selected={isSelected}
              aria-controls={`${baseId}-panel-${item.id}`}
              tabIndex={isSelected ? 0 : -1}
              disabled={item.disabled}
              className={cx('bkl-tabs__tab', isSelected && 'is-selected')}
              onClick={() => onSelect(item.id)}
              onKeyDown={(e) => move(e, item.id)}
            >
              {item.label}
            </button>
          );
        })}
      </div>
      {selected ? (
        <div
          role="tabpanel"
          id={`${baseId}-panel-${selected.id}`}
          aria-labelledby={`${baseId}-tab-${selected.id}`}
          tabIndex={0}
          className="bkl-tabs__panel"
        >
          {selected.panel}
        </div>
      ) : null}
    </div>
  );
}
