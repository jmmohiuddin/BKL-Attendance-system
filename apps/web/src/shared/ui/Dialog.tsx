import { useId, useRef, useState, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { useT } from '../i18n/index.ts';
import { Button, IconButton } from './Button.tsx';
import { cx } from './cx.ts';
import { useFocusTrap } from './focus.ts';

/**
 * Modal dialog (DOC-010 §13): reserved for confirming risky actions (void, move to another
 * student, deactivate a user, time shift over 60 min). Never used to announce live events
 * (UX-015). Focus is trapped inside, Escape closes, focus returns to the opener.
 */
export interface DialogProps {
  open: boolean;
  title: ReactNode;
  onClose: () => void;
  children?: ReactNode;
  footer?: ReactNode;
  /** Escape and the close button are disabled while true (e.g. during a save). */
  dismissible?: boolean;
  initialFocus?: RefObject<HTMLElement | null>;
  /** 'alertdialog' for confirmations that interrupt the user. */
  role?: 'dialog' | 'alertdialog';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function Dialog({
  open,
  title,
  onClose,
  children,
  footer,
  dismissible = true,
  initialFocus,
  role = 'dialog',
  size = 'md',
  className,
}: DialogProps) {
  const t = useT();
  const titleId = useId();
  const bodyId = useId();
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap(ref, open, {
    initialFocus,
    trap: true,
    inertApp: true,
    onEscape: dismissible ? onClose : undefined,
  });
  if (!open || typeof document === 'undefined') return null;
  return createPortal(
    <div className="bkl-overlay">
      <div className="bkl-overlay__backdrop" aria-hidden="true" />
      <div
        ref={ref}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={children ? bodyId : undefined}
        tabIndex={-1}
        className={cx('bkl-dialog', `bkl-dialog--${size}`, className)}
      >
        <div className="bkl-dialog__header">
          <h2 id={titleId} className="bkl-dialog__title">
            {title}
          </h2>
          {dismissible ? (
            <IconButton icon="close" label={t('dialog.close')} onClick={onClose} />
          ) : null}
        </div>
        {children ? (
          <div id={bodyId} className="bkl-dialog__body">
            {children}
          </div>
        ) : null}
        {footer ? <div className="bkl-dialog__footer">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}

export interface ConfirmDialogProps {
  open: boolean;
  title: ReactNode;
  /** What will happen, in plain words. */
  children?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  /** Destructive actions use the danger colour (DOC-010 §9). */
  tone?: 'default' | 'danger';
  /**
   * Runs the action; the dialog shows busy until it settles. Handle failures inside onConfirm and
   * pass the message as `errorText` (a rejection is caught so it never goes unhandled).
   */
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
  /** Error text shown inside the dialog if onConfirm throws. */
  errorText?: ReactNode;
}

/**
 * Confirmation for risky changes. Pair with `useToast().show({ undo })` after success to give the
 * 10-second undo of routine corrections (UX-022, DOC-010 §14).
 */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  cancelLabel,
  tone = 'default',
  onConfirm,
  onCancel,
  errorText,
}: ConfirmDialogProps) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);
  return (
    <Dialog
      open={open}
      title={title}
      role="alertdialog"
      size="sm"
      onClose={onCancel}
      dismissible={!busy}
      // Safer default focus for destructive actions: Cancel.
      initialFocus={tone === 'danger' ? cancelRef : undefined}
      footer={
        <>
          <Button ref={cancelRef} variant="secondary" onClick={onCancel} disabled={busy}>
            {cancelLabel ?? t('common.cancel')}
          </Button>
          <Button
            variant={tone === 'danger' ? 'danger' : 'primary'}
            busy={busy}
            onClick={() => {
              setBusy(true);
              Promise.resolve()
                .then(onConfirm)
                .catch(() => undefined)
                .finally(() => setBusy(false));
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      {children}
      {errorText ? (
        <p className="bkl-dialog__error" role="alert">
          {errorText}
        </p>
      ) : null}
    </Dialog>
  );
}

export interface SidePanelProps {
  open: boolean;
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  /** Close button and Escape disabled while saving. */
  dismissible?: boolean;
  initialFocus?: RefObject<HTMLElement | null>;
  className?: string;
}

/**
 * Side panel / drawer for edits (DOC-010 §7, §19): opens beside the list so the list stays
 * visible; full screen on phones. Not modal on wide screens (no backdrop, the list stays usable),
 * but focus moves into the panel and Escape closes it.
 */
export function SidePanel({
  open,
  title,
  onClose,
  children,
  footer,
  dismissible = true,
  initialFocus,
  className,
}: SidePanelProps) {
  const t = useT();
  const titleId = useId();
  const ref = useRef<HTMLElement>(null);
  useFocusTrap(ref, open, {
    initialFocus,
    trap: false,
    onEscape: dismissible ? onClose : undefined,
  });
  if (!open) return null;
  return (
    <aside
      ref={ref}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      tabIndex={-1}
      className={cx('bkl-side-panel', className)}
    >
      <div className="bkl-side-panel__header">
        <h2 id={titleId} className="bkl-side-panel__title">
          {title}
        </h2>
        {dismissible ? (
          <IconButton icon="close" label={t('panel.close')} onClick={onClose} />
        ) : null}
      </div>
      <div className="bkl-side-panel__body">{children}</div>
      {footer ? <div className="bkl-side-panel__footer">{footer}</div> : null}
    </aside>
  );
}

/** Alias: the design system calls it Drawer in the component list. */
export const Drawer = SidePanel;
