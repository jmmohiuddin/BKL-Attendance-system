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

/** True when Escape on `target` is handled by another widget than the non-modal `container`. */
function escapeOwnedElsewhere(target: EventTarget | null, container: HTMLElement): boolean {
  if (!(target instanceof Element)) return false;
  const owner = target.closest(
    '[role="dialog"],[role="alertdialog"],[role="menu"],[role="listbox"],[aria-expanded="true"]',
  );
  if (owner && owner !== container) return true;
  if (target instanceof HTMLInputElement && target.type === 'search' && target.value !== '') {
    return true;
  }
  return target instanceof HTMLSelectElement;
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
    // Non-modal panels (trap: false) can cover part of the page while keyboard focus moves on to
    // the page behind them. Escape then still closes the panel and focus STAYS where the user put
    // it, so a focused control hidden by the panel can be revealed without moving focus
    // (WCAG 2.4.11 Focus Not Obscured; WP-D9 a11y audit).
    const onDocumentKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing || !onEscapeRef.current) return;
      if (container.contains(document.activeElement)) return; // handled by onKeyDown
      // Escape that belongs to another control is not meant for this panel: another dialog or an
      // open menu / listbox, or a search field Escape clears (would discard the panel's edits).
      if (escapeOwnedElsewhere(e.target, container)) return;
      onEscapeRef.current();
    };
    if (!trap) document.addEventListener('keydown', onDocumentKeyDown);
    return () => {
      container.removeEventListener('keydown', onKeyDown);
      if (!trap) document.removeEventListener('keydown', onDocumentKeyDown);
      if (inertApp) setAppInert(false);
      // Return focus to the opener only when focus was still in the closing container (or lost);
      // never pull it away from a control the user moved to outside a non-modal panel.
      const active = document.activeElement;
      const focusLeftContainer =
        active instanceof HTMLElement &&
        active !== document.body &&
        !container.contains(active) &&
        document.contains(active);
      if (focusLeftContainer && !trap) return;
      if (previouslyFocused && document.contains(previouslyFocused)) previouslyFocused.focus();
    };
    // initialFocus is a ref object (stable identity); containerRef likewise.
  }, [active, trap, inertApp]);
}
