import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useT } from '../i18n/index.ts';
import { Button, IconButton } from './Button.tsx';
import { cx } from './cx.ts';
import { Icon } from './Icon.tsx';

/**
 * Toasts and polite announcements (DOC-010 §14, UX-022, WCAG 4.1.3):
 *  - Toast: confirmation of a save, optional Undo for 10 s; never steals focus; announced through
 *    a polite live region.
 *  - announce(): polite live-region text for live events (new arrival …) without any pop-up
 *    (UX-015).
 */
export const UNDO_WINDOW_MS = 10_000;

export interface ToastOptions {
  message: string;
  tone?: 'success' | 'info' | 'attention' | 'danger';
  /** Offers an Undo button for `durationMs` (default 10 s); resolves when undone. */
  undo?: () => void | Promise<void>;
  undoLabel?: string;
  durationMs?: number;
}

interface ToastItem extends Required<Pick<ToastOptions, 'message' | 'tone' | 'durationMs'>> {
  id: number;
  undo: (() => void | Promise<void>) | undefined;
  undoLabel: string | undefined;
  createdAt: number;
}

interface ToastContextValue {
  show: (options: ToastOptions) => number;
  dismiss: (id: number) => void;
  announce: (message: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [announcement, setAnnouncement] = useState('');
  const nextId = useRef(1);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: number) => {
    const timer = timers.current.get(id);
    if (timer) clearTimeout(timer);
    timers.current.delete(id);
    setToasts((list) => list.filter((t) => t.id !== id));
  }, []);

  const show = useCallback(
    (options: ToastOptions) => {
      const id = nextId.current++;
      const durationMs = options.durationMs ?? (options.undo ? UNDO_WINDOW_MS : 6_000);
      const item: ToastItem = {
        id,
        message: options.message,
        tone: options.tone ?? 'success',
        durationMs,
        undo: options.undo,
        undoLabel: options.undoLabel,
        createdAt: Date.now(),
      };
      setToasts((list) => [...list.slice(-3), item]);
      timers.current.set(
        id,
        setTimeout(() => dismiss(id), durationMs),
      );
      return id;
    },
    [dismiss],
  );

  const announce = useCallback((message: string) => {
    // Clear then set so repeating the same text is announced again.
    setAnnouncement('');
    setTimeout(() => setAnnouncement(message), 50);
  }, []);

  useEffect(() => {
    const map = timers.current;
    return () => {
      for (const timer of map.values()) clearTimeout(timer);
      map.clear();
    };
  }, []);

  const value = useMemo(() => ({ show, dismiss, announce }), [show, dismiss, announce]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <LiveRegion message={announcement} />
      <ToastViewport toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}

/** Polite announcer for live events (no visual output). */
export function useAnnounce(): (message: string) => void {
  return useToast().announce;
}

/** Visually hidden polite live region. */
export function LiveRegion({
  message,
  politeness = 'polite',
}: {
  message: string;
  politeness?: 'polite' | 'assertive';
}) {
  return (
    <div
      className="bkl-visually-hidden"
      role={politeness === 'assertive' ? 'alert' : 'status'}
      aria-live={politeness}
      aria-atomic="true"
    >
      {message}
    </div>
  );
}

function ToastViewport({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: number) => void;
}) {
  const t = useT();
  return (
    <section className="bkl-toasts" aria-label={t('toast.region')}>
      <div role="status" aria-live="polite" aria-atomic="false" className="bkl-toasts__list">
        {toasts.map((toast) => (
          <ToastView key={toast.id} toast={toast} onDismiss={onDismiss} />
        ))}
      </div>
    </section>
  );
}

function ToastView({ toast, onDismiss }: { toast: ToastItem; onDismiss: (id: number) => void }) {
  const t = useT();
  const { show } = useToast();
  const [busy, setBusy] = useState(false);
  const [remaining, setRemaining] = useState(Math.ceil(toast.durationMs / 1000));

  useEffect(() => {
    if (!toast.undo) return undefined;
    const interval = setInterval(() => {
      const left = Math.max(0, Math.ceil((toast.createdAt + toast.durationMs - Date.now()) / 1000));
      setRemaining(left);
    }, 1000);
    return () => clearInterval(interval);
  }, [toast]);

  return (
    <div className={cx('bkl-toast', `bkl-toast--${toast.tone}`)}>
      <Icon
        name={toast.tone === 'success' ? 'check' : toast.tone === 'info' ? 'info' : 'warning'}
      />
      <p className="bkl-toast__message">{toast.message}</p>
      {toast.undo ? (
        <Button
          variant="row"
          busy={busy}
          onClick={() => {
            const undo = toast.undo;
            if (!undo) return;
            setBusy(true);
            Promise.resolve()
              .then(undo)
              .then(() => {
                onDismiss(toast.id);
                show({ message: t('toast.undone'), tone: 'info' });
              })
              .catch(() => {
                setBusy(false);
              });
          }}
        >
          {toast.undoLabel ?? t('toast.undo_seconds', { seconds: remaining })}
        </Button>
      ) : null}
      <IconButton icon="close" label={t('toast.dismiss')} onClick={() => onDismiss(toast.id)} />
    </div>
  );
}
