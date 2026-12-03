import { mfaCodeSchema, translate, type Locale, type MessageKey } from '@bkl/contracts';
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import type { StaffSignInResult } from '../core/controller.ts';
import { createBurstGuard } from './burstGuard.ts';

/**
 * Staff sign-in for station staff mode S11 (FR-012, TC-CHD-010, SEC-002). Opened by the hidden
 * corner long-press or the Ctrl+Alt+Shift+S chord. Staff sign in with their own staff account (and
 * the 6-digit code when their account uses one); the station never stores the password, the code
 * or the session. Closes by itself after a minute without input so a child never finds it open.
 *
 * Scanner bursts typed into these fields are dropped, never submitted (HW-017, FR-009).
 */

const AUTO_CLOSE_MS = 60_000;

export interface StaffSignInDialogProps {
  readonly locale: Locale;
  readonly onSignIn: (login: string, password: string) => Promise<StaffSignInResult>;
  readonly onVerify: (code: string) => Promise<StaffSignInResult>;
  readonly onClose: () => void;
}

type Problem = Exclude<StaffSignInResult['kind'], 'ok' | 'mfa'> | 'required' | 'code_format';

const PROBLEM_KEYS: Readonly<Record<Problem, MessageKey>> = {
  invalid: 'auth.error_invalid',
  locked: 'auth.error_locked',
  not_allowed: 'stn.signin.not_allowed',
  mfa_setup_needed: 'stn.signin.mfa_setup',
  password_change_needed: 'stn.signin.password_change',
  network: 'stn.signin.offline',
  server: 'stn.signin.failed',
  required: 'auth.error_required',
  code_format: 'auth.mfa_error_format',
};

export function StaffSignInDialog({ locale, onSignIn, onVerify, onClose }: StaffSignInDialogProps) {
  const [step, setStep] = useState<'password' | 'code'>('password');
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ kind: Problem; minutes: number | null } | null>(null);
  const firstRef = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const ids = { title: useId(), login: useId(), password: useId(), code: useId(), msg: useId() };
  const guard = useMemo(
    () =>
      createBurstGuard(() => {
        setLogin('');
        setPassword('');
        setCode('');
      }),
    [],
  );

  useEffect(() => {
    (step === 'password' ? firstRef : codeRef).current?.focus();
  }, [step]);

  useEffect(() => {
    const t = setTimeout(onClose, AUTO_CLOSE_MS);
    return () => clearTimeout(t);
  }, [login, password, code, step, onClose]);

  const t = (key: MessageKey, params?: Record<string, string | number>) =>
    translate(locale, key, params);

  const handle = (result: StaffSignInResult) => {
    switch (result.kind) {
      case 'ok':
        setProblem(null);
        return;
      case 'mfa':
        setPassword('');
        setProblem(null);
        setStep('code');
        return;
      case 'locked':
        setPassword('');
        setProblem({
          kind: 'locked',
          minutes:
            result.retryAfterS === null ? null : Math.max(1, Math.ceil(result.retryAfterS / 60)),
        });
        return;
      default:
        setPassword('');
        setCode('');
        setProblem({ kind: result.kind, minutes: null });
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (step === 'password') {
      if (login.trim() === '' || password === '') {
        setProblem({ kind: 'required', minutes: null });
        return;
      }
    } else if (!mfaCodeSchema.safeParse(code).success) {
      setProblem({ kind: 'code_format', minutes: null });
      return;
    }
    setBusy(true);
    try {
      handle(step === 'password' ? await onSignIn(login.trim(), password) : await onVerify(code));
    } finally {
      setBusy(false);
    }
  };

  const message =
    problem === null
      ? null
      : problem.kind === 'locked' && problem.minutes !== null
        ? t('auth.error_locked_minutes', { minutes: problem.minutes })
        : t(PROBLEM_KEYS[problem.kind]);

  return (
    <div className="stn-backdrop">
      <div
        className="stn-panel stn-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={ids.title}
        lang={locale}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose();
        }}
      >
        <form onSubmit={(e) => void submit(e)} noValidate>
          <h2 id={ids.title}>
            {step === 'password' ? t('stn.signin.title') : t('auth.mfa_title')}
          </h2>
          <p className="stn-hint">
            {step === 'password' ? t('stn.signin.intro') : t('auth.mfa_intro')}
          </p>
          {step === 'password' ? (
            <>
              <label htmlFor={ids.login}>{t('auth.login_label')}</label>
              <input
                ref={firstRef}
                id={ids.login}
                name="username"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={64}
                value={login}
                aria-describedby={message ? ids.msg : undefined}
                onChange={(e) => setLogin(e.target.value)}
                onKeyDown={(e) => guard.onKeyDown(e)}
              />
              <label htmlFor={ids.password}>{t('auth.password_label')}</label>
              <input
                id={ids.password}
                name="password"
                type="password"
                autoComplete="current-password"
                maxLength={128}
                value={password}
                aria-describedby={message ? ids.msg : undefined}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => guard.onKeyDown(e)}
              />
            </>
          ) : (
            <>
              <label htmlFor={ids.code}>{t('auth.mfa_code_label')}</label>
              <input
                ref={codeRef}
                id={ids.code}
                name="one-time-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                aria-describedby={message ? ids.msg : undefined}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                onKeyDown={(e) => guard.onKeyDown(e)}
              />
            </>
          )}
          {message ? (
            <p id={ids.msg} className="stn-error" role="alert">
              {message}
            </p>
          ) : null}
          <div className="stn-actions">
            <button type="submit" className="stn-button stn-button-primary" disabled={busy}>
              {step === 'password' ? t('auth.submit') : t('auth.mfa_submit')}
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
