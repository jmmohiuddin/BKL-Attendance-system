import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Navigate, useSearchParams } from 'react-router';
import {
  meSchema,
  mfaEnrolResponseSchema,
  mfaVerifyResponseSchema,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH_WITH_MFA,
  PASSWORD_MIN_LENGTH_WITHOUT_MFA,
  signInResponseSchema,
  type MessageKey,
  type MfaEnrolResponse,
} from '@bkl/contracts';
import { z } from 'zod';
import { api, isApiError, isProblem, setCsrfToken, type ApiError } from '../../shared/api/index.ts';
import { toLatinDigits } from '../../shared/format/index.ts';
import { useI18n } from '../../shared/i18n/index.ts';
import { Banner, Button, IconButton, Spinner, TextField } from '../../shared/ui/index.ts';
import { LanguageSwitcher } from '../layout/LanguageSwitcher.tsx';
import { useAuth, type PendingStep } from '../providers/AuthProvider.tsx';
import { safeNextPath } from './guards.tsx';

/**
 * Staff sign-in (W09, S-01; FR-071, FR-073, FR-076; UX-025 / WCAG 3.3.8):
 *   1. username + password (paste and password managers allowed, no puzzles);
 *   2. MFA code for roles that need it, or first-time MFA enrolment with a QR code;
 *   3. password change when an administrator set or reset the password.
 * Errors never say which of username/password was wrong (W09).
 */

function lockedMessage(
  t: (k: MessageKey, p?: Record<string, string | number>) => string,
  e: ApiError,
): string {
  if (isProblem(e) && e.retryAfterS !== undefined && e.retryAfterS > 0) {
    return t('auth.error_locked_minutes', { minutes: Math.max(1, Math.ceil(e.retryAfterS / 60)) });
  }
  return t('auth.error_locked');
}

/** Normalise a typed OTP: Bangla digits to Latin, spaces removed. */
export function normaliseOtp(value: string): string {
  return toLatinDigits(value).replace(/\s+/g, '');
}

function StepHeading({ children }: { children: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    ref.current?.focus();
  }, []);
  return (
    <h1 ref={ref} tabIndex={-1} className="bkl-auth__title">
      {children}
    </h1>
  );
}

function CredentialsStep() {
  const { t } = useI18n();
  const auth = useAuth();
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!login.trim() || !password) {
      setError(t('auth.error_required'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await api.post(
        '/auth/sign-in',
        { login: login.trim(), password },
        { schema: signInResponseSchema, skipAuthRedirect: true },
      );
      setCsrfToken(res.csrf_token);
      if (res.status === 'ok') {
        if (res.user) auth.acceptMe(res.user);
        else await auth.refresh({ quiet: true });
      } else {
        auth.setPendingStep(res.status === 'mfa_required' ? 'mfa' : 'enrol');
      }
    } catch (err) {
      setPassword('');
      if (isProblem(err) && err.status === 401) setError(t('auth.error_invalid'));
      else if (isProblem(err) && err.status === 429) setError(lockedMessage(t, err));
      else setError(t(isApiError(err) ? err.messageKey : 'err.unknown'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={(e) => void onSubmit(e)}
      noValidate
      aria-describedby={error ? 'signin-error' : undefined}
    >
      <StepHeading>{t('auth.title')}</StepHeading>
      <p className="bkl-auth__intro">{t('auth.intro')}</p>
      {error ? (
        <div id="signin-error">
          <Banner tone="danger" icon="alert-circle" live="alert">
            {error}
          </Banner>
        </div>
      ) : null}
      <TextField
        label={t('auth.login_label')}
        name="username"
        autoComplete="username"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        required
        value={login}
        onChange={(e) => setLogin(e.currentTarget.value)}
      />
      <TextField
        label={t('auth.password_label')}
        name="password"
        type={showPassword ? 'text' : 'password'}
        autoComplete="current-password"
        required
        maxLength={PASSWORD_MAX_LENGTH}
        value={password}
        onChange={(e) => setPassword(e.currentTarget.value)}
        endAdornment={
          <IconButton
            icon={showPassword ? 'eye-off' : 'eye'}
            label={showPassword ? t('auth.hide_password') : t('auth.show_password')}
            aria-pressed={showPassword}
            onClick={() => setShowPassword((s) => !s)}
          />
        }
      />
      <Button type="submit" variant="primary" fullWidth busy={busy}>
        {t('auth.submit')}
      </Button>
    </form>
  );
}

function OtpField({
  value,
  onChange,
  error,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  error: string | null;
  label: string;
}) {
  return (
    <TextField
      label={label}
      name="one-time-code"
      inputMode="numeric"
      autoComplete="one-time-code"
      maxLength={8}
      required
      value={value}
      error={error ?? undefined}
      onChange={(e) => onChange(e.currentTarget.value)}
    />
  );
}

function MfaStep() {
  const { t } = useI18n();
  const auth = useAuth();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const normalised = normaliseOtp(code);
    if (!/^\d{6}$/.test(normalised)) {
      setError(t('auth.mfa_error_format'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await api.post(
        '/auth/mfa/verify',
        { code: normalised },
        { schema: mfaVerifyResponseSchema, skipAuthRedirect: true },
      );
      auth.acceptMe(res.user);
    } catch (err) {
      setCode('');
      if (isProblem(err) && err.status === 429) setError(lockedMessage(t, err));
      else if (isProblem(err) && [400, 401, 422].includes(err.status))
        setError(t('auth.mfa_error_invalid'));
      else setError(t(isApiError(err) ? err.messageKey : 'err.unknown'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={(e) => void onSubmit(e)} noValidate>
      <StepHeading>{t('auth.mfa_title')}</StepHeading>
      <p className="bkl-auth__intro">{t('auth.mfa_intro')}</p>
      <OtpField label={t('auth.mfa_code_label')} value={code} onChange={setCode} error={error} />
      <Button type="submit" variant="primary" fullWidth busy={busy}>
        {t('auth.mfa_submit')}
      </Button>
    </form>
  );
}

const enrolConfirmResponseSchema = z.looseObject({ user: meSchema.optional() }).optional();

/** Group a base32 secret in blocks of four for easier typing. */
export function groupSecret(secret: string): string {
  return secret
    .replace(/\s+/g, '')
    .replace(/(.{4})/g, '$1 ')
    .trim();
}

function EnrolStep() {
  const { t } = useI18n();
  const auth = useAuth();
  const [enrolment, setEnrolment] = useState<MfaEnrolResponse | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  const start = () => {
    setLoadError(null);
    api
      .post('/auth/mfa/enrol', {}, { schema: mfaEnrolResponseSchema, skipAuthRedirect: true })
      .then(setEnrolment)
      .catch((err: unknown) => setLoadError(t(isApiError(err) ? err.messageKey : 'err.unknown')));
  };

  useEffect(() => {
    // Ask the server for a secret exactly once per visit (StrictMode re-runs effects in dev).
    if (started.current) return;
    started.current = true;
    start();
  }, []);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const normalised = normaliseOtp(code);
    if (!/^\d{6}$/.test(normalised)) {
      setError(t('auth.mfa_error_format'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await api.post(
        '/auth/mfa/enrol/confirm',
        { code: normalised },
        { schema: enrolConfirmResponseSchema, skipAuthRedirect: true },
      );
      if (res?.user) auth.acceptMe(res.user);
      else await auth.refresh({ quiet: true });
    } catch (err) {
      setCode('');
      if (isProblem(err) && err.status === 429) setError(lockedMessage(t, err));
      else if (isProblem(err) && [400, 401, 422].includes(err.status))
        setError(t('auth.mfa_error_invalid'));
      else setError(t(isApiError(err) ? err.messageKey : 'err.unknown'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={(e) => void onSubmit(e)} noValidate>
      <StepHeading>{t('auth.enrol_title')}</StepHeading>
      <p className="bkl-auth__intro">{t('auth.enrol_intro')}</p>
      {loadError ? (
        <Banner
          tone="danger"
          icon="alert-circle"
          live="alert"
          action={
            <Button variant="secondary" onClick={start}>
              {t('common.retry')}
            </Button>
          }
        >
          {loadError}
        </Banner>
      ) : !enrolment ? (
        <Spinner label={t('auth.enrol_loading')} />
      ) : (
        <div className="bkl-auth__enrol">
          <img
            className="bkl-auth__qr"
            src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(enrolment.qr_svg)}`}
            alt={t('auth.enrol_qr_alt')}
            width={200}
            height={200}
          />
          <p className="bkl-auth__manual">{t('auth.enrol_manual')}</p>
          <p className="bkl-auth__secret" lang="en">
            <code>{groupSecret(enrolment.secret)}</code>
          </p>
        </div>
      )}
      <OtpField label={t('auth.mfa_code_label')} value={code} onChange={setCode} error={error} />
      <Button type="submit" variant="primary" fullWidth busy={busy} disabled={!enrolment}>
        {t('auth.enrol_submit')}
      </Button>
    </form>
  );
}

function PasswordStep() {
  const { t } = useI18n();
  const auth = useAuth();
  const minLength = auth.me?.mfa_enrolled
    ? PASSWORD_MIN_LENGTH_WITH_MFA
    : PASSWORD_MIN_LENGTH_WITHOUT_MFA;
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<{
    current?: string;
    next?: string;
    confirm?: string;
    form?: string;
  }>({});

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const nextErrors: typeof errors = {};
    if (!current) nextErrors.current = t('auth.password_error_current');
    if ([...next].length < minLength)
      nextErrors.next = t('auth.password_error_short', { min: minLength });
    else if (next === current) nextErrors.next = t('auth.password_error_same');
    if (confirm !== next) nextErrors.confirm = t('auth.password_error_mismatch');
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    setBusy(true);
    try {
      await api.post(
        '/auth/password',
        { current_password: current, new_password: next },
        { skipAuthRedirect: true },
      );
      await auth.refresh({ quiet: true });
    } catch (err) {
      if (isProblem(err) && (err.status === 401 || err.fieldError('current_password'))) {
        setErrors({ current: t('auth.password_error_current') });
      } else if (isProblem(err) && (err.status === 400 || err.status === 422)) {
        setErrors({
          next: err.fieldError('new_password')
            ? t('auth.password_error_rejected')
            : t('err.validation-error'),
        });
      } else {
        setErrors({ form: t(isApiError(err) ? err.messageKey : 'err.unknown') });
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={(e) => void onSubmit(e)} noValidate>
      <StepHeading>{t('auth.password_title')}</StepHeading>
      <p className="bkl-auth__intro">{t('auth.password_intro')}</p>
      {errors.form ? (
        <Banner tone="danger" icon="alert-circle" live="alert">
          {errors.form}
        </Banner>
      ) : null}
      {/* Hidden username helps password managers update the right entry. */}
      <input
        type="text"
        name="username"
        autoComplete="username"
        value={auth.me?.login ?? ''}
        readOnly
        hidden
      />
      <TextField
        label={t('auth.password_current')}
        type="password"
        autoComplete="current-password"
        required
        maxLength={PASSWORD_MAX_LENGTH}
        value={current}
        error={errors.current}
        onChange={(e) => setCurrent(e.currentTarget.value)}
      />
      <TextField
        label={t('auth.password_new')}
        type="password"
        autoComplete="new-password"
        required
        maxLength={PASSWORD_MAX_LENGTH}
        hint={t('auth.password_rule', { min: minLength })}
        value={next}
        error={errors.next}
        onChange={(e) => setNext(e.currentTarget.value)}
      />
      <TextField
        label={t('auth.password_confirm')}
        type="password"
        autoComplete="new-password"
        required
        maxLength={PASSWORD_MAX_LENGTH}
        value={confirm}
        error={errors.confirm}
        onChange={(e) => setConfirm(e.currentTarget.value)}
      />
      <Button type="submit" variant="primary" fullWidth busy={busy}>
        {t('auth.password_submit')}
      </Button>
    </form>
  );
}

const REASON_KEY = {
  idle: 'auth.reason_idle',
  expired: 'auth.reason_expired',
  signed_out: 'auth.signed_out',
  required: 'auth.reason_required',
} as const satisfies Record<string, MessageKey>;

export function SignInPage() {
  const { t } = useI18n();
  const auth = useAuth();
  const [params] = useSearchParams();
  const next = safeNextPath(params.get('next'));

  if (auth.status === 'loading') {
    return (
      <div className="bkl-full-page-spinner">
        <Spinner />
      </div>
    );
  }
  if (auth.status === 'authenticated') return <Navigate to={next ?? '/staff'} replace />;

  const step: PendingStep | 'credentials' = auth.pendingStep ?? 'credentials';
  const reasonKey = auth.endReason ? REASON_KEY[auth.endReason] : next ? REASON_KEY.required : null;

  return (
    <main id="main" className="bkl-auth">
      <div className="bkl-auth__card">
        <div className="bkl-auth__top">
          <p className="bkl-auth__brand">{t('app.name')}</p>
          <LanguageSwitcher onChange={auth.changeLocale} compact />
        </div>
        {step === 'credentials' && reasonKey ? (
          <Banner
            tone={auth.endReason === 'idle' || auth.endReason === 'expired' ? 'attention' : 'info'}
          >
            {t(reasonKey)}
          </Banner>
        ) : null}
        {auth.status === 'offline' && step === 'credentials' ? (
          <Banner tone="danger" icon="cloud-off">
            {t('err.network')}
          </Banner>
        ) : null}
        {step === 'credentials' ? <CredentialsStep /> : null}
        {step === 'mfa' ? <MfaStep /> : null}
        {step === 'enrol' ? <EnrolStep /> : null}
        {step === 'password' ? <PasswordStep /> : null}
        {step !== 'credentials' ? (
          <p className="bkl-auth__alt">
            <Button variant="row" onClick={() => void auth.signOut('signed_out')}>
              {t('auth.use_other_account')}
            </Button>
          </p>
        ) : null}
      </div>
    </main>
  );
}
