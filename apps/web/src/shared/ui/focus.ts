import { useEffect, useRef, type RefObject } from 'react';

const FOCUSABLE = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'iframe',
  '[tabindex]:not([tabindex="-1"])',
  '[contenteditable="true"]',
].join(',');

export function focusableWithin(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) => !el.hasAttribute('inert') && el.getAttribute('aria-hidden') !== 'true',
  );
}

let inertCount = 0;
/** Make the app root inert while a modal is open so assistive tech and Tab stay in the modal. */
function setAppInert(on: boolean): void {
  const root = typeof document !== 'undefined' ? document.getElementById('root') : null;
  if (!root) return;
  inertCount = Math.max(0, inertCount + (on ? 1 : -1));
  if (inertCount > 0) root.setAttribute('inert', '');
  else root.removeAttribute('inert');
}

export interface FocusTrapOptions {
  /** Element to focus first; defaults to the first focusable element, then the container. */
  initialFocus?: RefObject<HTMLElement | null> | undefined;
  /** Trap Tab inside the container (modal). */
  trap?: boolean;
  /** Mark the app root inert (modal portals only). */
  inertApp?: boolean;
  onEscape?: (() => void) | undefined;
}

/**
 * Move focus into a container when it opens, keep Tab inside it (modal), close on Escape, and
 * return focus to the element that opened it (WCAG 2.4.3, 2.1.2 no trap outside modals).
 */
export function useFocusTrap(
  containerRef: RefObject<HTMLElement | null>,
  active: boolean,
  { initialFocus, trap = true, inertApp = false, onEscape }: FocusTrapOptions = {},
): void {
  const onEscapeRef = useRef(onEscape);
  onEscapeRef.current = onEscape;

  useEffect(() => {
    if (!active) return undefined;
    const container = containerRef.current;
    if (!container) return undefined;
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (inertApp) setAppInert(true);

    const target = initialFocus?.current ?? focusableWithin(container)[0] ?? container;
    target.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && onEscapeRef.current) {
        e.stopPropagation();
        onEscapeRef.current();
        return;
      }
      if (!trap || e.key !== 'Tab') return;
      const items = focusableWithin(container);
      if (items.length === 0) {
        e.preventDefault();
        container.focus();
        return;
      }
      const first = items[0]!;
      const last = items[items.length - 1]!;
      const current = document.activeElement;
      if (e.shiftKey && (current === first || !container.contains(current))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (current === last || !container.contains(current))) {
        e.preventDefault();
        first.focus();
      }
    };
    container.addEventListener('keydown', onKeyDown);
    return () => {
      container.removeEventListener('keydown', onKeyDown);
      if (inertApp) setAppInert(false);
      if (previouslyFocused && document.contains(previouslyFocused)) previouslyFocused.focus();
    };
    // initialFocus is a ref object (stable identity); containerRef likewise.
  }, [active, trap, inertApp]);
}
