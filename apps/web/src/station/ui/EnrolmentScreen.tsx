import { translate, type Locale, type MessageKey } from '@bkl/contracts';
import { useId, useMemo, useState, type FormEvent } from 'react';
import type { EnrolResult } from '../core/controller.ts';
import { isValidPinFormat } from '../core/staffPin.ts';
import { createBurstGuard } from './burstGuard.ts';

/**
 * Device enrolment (FR-078, IMP-007, DATA-023, WP-D3): the station is set up once with the one-time
 * pairing code a Center Lead created in the staff app, plus a station staff PIN that later opens
 * staff mode. The device credential returned by the server is stored only in IndexedDB.
 */

export const ENROL_ERROR_KEYS: Readonly<
  Record<Exclude<EnrolResult, { ok: true }>['reason'], MessageKey>
> = {
  invalid_code: 'stn.enrol.err.invalid_code',
  pin_format: 'stn.enrol.err.pin_format',
  network: 'err.network',
  rate_limited: 'err.rate-limited',
  server: 'err.server-error',
  storage: 'stn.enrol.err.storage',
};

export interface EnrolmentScreenProps {
  readonly locale: Locale;
  readonly onEnrol: (code: string, pin: string) => Promise<EnrolResult>;
}

export function EnrolmentScreen({ locale, onEnrol }: EnrolmentScreenProps) {
  const t = (key: MessageKey) => translate(locale, key);
  const [code, setCode] = useState('');
  const [pin, setPin] = useState('');
  const [pin2, setPin2] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const ids = { code: useId(), pin: useId(), pin2: useId(), hint: useId(), err: useId() };
  const guard = useMemo(
    () =>
      createBurstGuard(() => {
        // A scanned code landed in a field: discard it, it is not a pairing code or PIN.
        setCode('');
        setPin('');
        setPin2('');
      }),
    [],
  );

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (!isValidPinFormat(pin)) {
      setError('stn.enrol.err.pin_format');
      return;
    }
    if (pin !== pin2) {
      setError('stn.enrol.err.pin_mismatch');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await onEnrol(code, pin);
      if (!result.ok) setError(ENROL_ERROR_KEYS[result.reason]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="stn-panel-page" lang={locale}>
      <form
        className="stn-panel stn-enrol"
        onSubmit={(e) => void submit(e)}
        aria-describedby={error ? ids.err : undefined}
        noValidate
      >
        <h1>{t('stn.enrol.title')}</h1>
        <p>{t('stn.enrol.intro')}</p>
        <label htmlFor={ids.code}>{t('stn.enrol.code')}</label>
        <input
          id={ids.code}
          name="pairing_code"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          onKeyDown={(e) => guard.onKeyDown(e)}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          inputMode="text"
          maxLength={32}
          required
        />
        <label htmlFor={ids.pin}>{t('stn.enrol.pin')}</label>
        <input
          id={ids.pin}
          name="pin"
          type="password"
          inputMode="numeric"
          autoComplete="new-password"
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
          onKeyDown={(e) => guard.onKeyDown(e)}
          aria-describedby={ids.hint}
          maxLength={12}
          required
        />
        <label htmlFor={ids.pin2}>{t('stn.enrol.pin_again')}</label>
        <input
          id={ids.pin2}
          name="pin_again"
          type="password"
          inputMode="numeric"
          autoComplete="new-password"
          value={pin2}
          onChange={(e) => setPin2(e.target.value.replace(/\D/g, ''))}
          onKeyDown={(e) => guard.onKeyDown(e)}
          maxLength={12}
          required
        />
        <p id={ids.hint} className="stn-hint">
          {t('stn.enrol.pin_hint')}
        </p>
        {error ? (
          <p id={ids.err} className="stn-error" role="alert">
            {t(error)}
          </p>
        ) : null}
        <button type="submit" className="stn-button stn-button-primary" disabled={busy}>
          {busy ? t('stn.enrol.working') : t('stn.enrol.submit')}
        </button>
      </form>
    </main>
  );
}
