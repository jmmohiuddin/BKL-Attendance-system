import { translate, type Locale } from '@bkl/contracts';
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import type { PinResult } from '../core/controller.ts';
import { createBurstGuard } from './burstGuard.ts';
import { formatTime } from './format.ts';

/**
 * Staff PIN prompt for staff mode S11 (FR-012, Track 13 INT-12). Opened by the hidden corner
 * long-press or the Ctrl+Alt+Shift+S chord. Five wrong PINs lock it for five minutes. Closes by
 * itself after a minute without input so a child never finds it open.
 */

const AUTO_CLOSE_MS = 60_000;

export interface PinDialogProps {
  readonly locale: Locale;
  readonly timeZone: string;
  readonly lockedUntil: string | null;
  readonly onSubmit: (pin: string) => Promise<PinResult>;
  readonly onClose: () => void;
}

export function PinDialog({ locale, timeZone, lockedUntil, onSubmit, onClose }: PinDialogProps) {
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<PinResult | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const inputId = useId();
  const guard = useMemo(() => createBurstGuard(() => setPin('')), []);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const t = setTimeout(onClose, AUTO_CLOSE_MS);
    return () => clearTimeout(t);
  }, [pin, onClose]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || pin.length === 0) return;
    setBusy(true);
    try {
      const result = await onSubmit(pin);
      setPin('');
      setMessage(result === 'ok' ? null : result);
    } finally {
      setBusy(false);
    }
  };

  const t = (key: Parameters<typeof translate>[1], params?: Record<string, string>) =>
    translate(locale, key, params);
  const locked =
    message === 'locked' || (lockedUntil !== null && Date.parse(lockedUntil) > Date.now());

  return (
    <div className="stn-backdrop">
      <div
        className="stn-panel stn-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        lang={locale}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose();
        }}
      >
        <form onSubmit={(e) => void submit(e)} noValidate>
          <h2 id={titleId}>{t('stn.pin.title')}</h2>
          <label htmlFor={inputId}>{t('stn.pin.label')}</label>
          <input
            ref={inputRef}
            id={inputId}
            type="password"
            inputMode="numeric"
            autoComplete="off"
            value={pin}
            maxLength={12}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
            onKeyDown={(e) => guard.onKeyDown(e)}
            disabled={locked}
          />
          {message === 'wrong' ? (
            <p className="stn-error" role="alert">
              {t('stn.pin.wrong')}
            </p>
          ) : null}
          {locked ? (
            <p className="stn-error" role="alert">
              {t('stn.pin.locked', { time: formatTime(lockedUntil, locale, timeZone) })}
            </p>
          ) : null}
          {message === 'no_pin' ? (
            <p className="stn-error" role="alert">
              {t('stn.pin.not_set')}
            </p>
          ) : null}
          <div className="stn-actions">
            <button
              type="submit"
              className="stn-button stn-button-primary"
              disabled={busy || locked}
            >
              {t('stn.pin.submit')}
            </button>
            <button type="button" className="stn-button" onClick={onClose}>
              {t('common.cancel')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
