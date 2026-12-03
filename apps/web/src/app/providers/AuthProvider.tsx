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
import { meSchema, type Locale, type Me, type Permission } from '@bkl/contracts';
import {
  api,
  isProblem,
  NetworkError,
  type ProblemError,
  setClientHooks,
  setCsrfToken,
} from '../../shared/api/index.ts';
import { useI18n } from '../../shared/i18n/index.ts';

/**
 * Staff authentication state (INTEGRATION_CONTRACTS §3, FR-071..FR-076, IMP-006).
 *
 * The session lives in the HttpOnly `bkl_sid` cookie; this provider only knows what
 * GET /auth/me says. A session is "complete" when MFA is verified or not required and no password
 * change is pending; otherwise the sign-in page finishes the remaining step.
 */
export type SignOutReason = 'signed_out' | 'idle' | 'expired' | 'required';

export type AuthStatus = 'loading' | 'anonymous' | 'authenticated' | 'offline';

/** Which sign-in step a partially authenticated session still needs. */
export type PendingStep = 'mfa' | 'enrol' | 'password' | null;

export interface AuthContextValue {
  status: AuthStatus;
  me: Me | null;
  /** Remaining step for a pending session (null when complete or anonymous). */
  pendingStep: PendingStep;
  endReason: SignOutReason | null;
  /** Re-read GET /auth/me. Resolves with the new Me (null when signed out). */
  refresh: (opts?: { quiet?: boolean }) => Promise<Me | null>;
  /** Adopt a Me returned by a sign-in step. */
  acceptMe: (me: Me) => void;
  /** Mark that the server requires a step before Me is available (sign-in responses). */
  setPendingStep: (step: PendingStep) => void;
  signOut: (reason?: SignOutReason) => Promise<void>;
  /** Change the UI language; remembered per user on the server when supported (FR-106). */
  changeLocale: (locale: Locale) => void;
  hasPermission: (p: Permission) => boolean;
  hasAnyPermission: (ps: readonly Permission[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function isSessionComplete(me: Me): boolean {
  return (
    (me.mfa_state === 'not_required' || me.mfa_state === 'verified') && !me.must_change_password
  );
}

export function pendingStepOf(me: Me): PendingStep {
  if (me.mfa_state === 'pending_enrolment') return 'enrol';
  if (me.mfa_state === 'pending_verification') return 'mfa';
  if (me.must_change_password) return 'password';
  return null;
}

function reasonFromProblem(p: ProblemError): SignOutReason {
  if (p.code === 'idle_timeout') return 'idle';
  return 'expired';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const { locale, setLocale } = useI18n();
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [me, setMe] = useState<Me | null>(null);
  const [pendingStep, setPendingStepState] = useState<PendingStep>(null);
  const [endReason, setEndReason] = useState<SignOutReason | null>(null);
  const localeServerSupported = useRef(true);
  /** Language picked on the sign-in page before signing in (saved to the profile afterwards). */
  const localeChosenAnonymously = useRef<Locale | null>(null);
  const localeRef = useRef(locale);
  localeRef.current = locale;

  const persistLocale = useCallback(async (next: Locale) => {
    if (!localeServerSupported.current) return;
    try {
      await api.patch('/users/me', { locale: next }, { skipAuthRedirect: true });
    } catch (e) {
      // Endpoint not offered by this API version: keep the browser preference only.
      if (isProblem(e) && (e.status === 404 || e.status === 405))
        localeServerSupported.current = false;
    }
  }, []);

  const adopt = useCallback(
    (next: Me) => {
      setCsrfToken(next.csrf_token);
      setMe(next);
      setEndReason(null);
      const step = pendingStepOf(next);
      setPendingStepState(step);
      setStatus(step === null ? 'authenticated' : 'anonymous');
      if (step === null) {
        const chosen = localeChosenAnonymously.current;
        if (chosen && chosen !== next.locale) {
          localeChosenAnonymously.current = null;
          setMe({ ...next, locale: chosen });
          void persistLocale(chosen);
        } else if (next.locale !== localeRef.current) {
          setLocale(next.locale);
        }
      }
    },
    [persistLocale, setLocale],
  );

  const clearSession = useCallback((reason: SignOutReason | null) => {
    setCsrfToken(null);
    setMe(null);
    setPendingStepState(null);
    setEndReason(reason);
    setStatus('anonymous');
  }, []);

  const refresh = useCallback(
    async ({ quiet = false }: { quiet?: boolean } = {}): Promise<Me | null> => {
      if (!quiet) setStatus((s) => (s === 'authenticated' ? s : 'loading'));
      try {
        const next = await api.get('/auth/me', { schema: meSchema, skipAuthRedirect: true });
        adopt(next);
        return next;
      } catch (e) {
        if (isProblem(e, 'mfa-required')) {
          setMe(null);
          setPendingStepState(e.code === 'mfa_enrolment_required' ? 'enrol' : 'mfa');
          setStatus('anonymous');
          return null;
        }
        if (isProblem(e) && e.status === 401) {
          clearSession(null);
          return null;
        }
        if (e instanceof NetworkError) {
          // Keep an existing session on screen during a blip; only a cold start shows "offline".
          setStatus((s) => (s === 'authenticated' ? s : 'offline'));
          return null;
        }
        throw e;
      }
    },
    [adopt, clearSession],
  );

  // Initial load.
  useEffect(() => {
    refresh().catch(() => setStatus('offline'));
  }, [refresh]);

  // Any API call that finds the session gone sends the user back to sign-in.
  useEffect(
    () =>
      setClientHooks({
        onUnauthenticated: (problem) => clearSession(reasonFromProblem(problem)),
        onMfaRequired: () => {
          void refresh({ quiet: true });
        },
      }),
    [clearSession, refresh],
  );

  const signOut = useCallback(
    async (reason: SignOutReason = 'signed_out') => {
      try {
        await api.post('/auth/sign-out', undefined, { skipAuthRedirect: true });
      } catch {
        // Already ended on the server (idle timeout) or unreachable: clear locally anyway.
      }
      clearSession(reason);
    },
    [clearSession],
  );

  const changeLocale = useCallback(
    (next: Locale) => {
      setLocale(next);
      if (status === 'authenticated' && me) {
        setMe({ ...me, locale: next });
        void persistLocale(next);
      } else {
        localeChosenAnonymously.current = next;
      }
    },
    [me, persistLocale, setLocale, status],
  );

  const setPendingStep = useCallback((step: PendingStep) => setPendingStepState(step), []);

  const value = useMemo<AuthContextValue>(() => {
    const perms = new Set<string>(status === 'authenticated' && me ? me.permissions : []);
    return {
      status,
      me,
      pendingStep,
      endReason,
      refresh,
      acceptMe: adopt,
      setPendingStep,
      signOut,
      changeLocale,
      hasPermission: (p) => perms.has(p),
      hasAnyPermission: (ps) => ps.some((p) => perms.has(p)),
    };
  }, [status, me, pendingStep, endReason, refresh, adopt, setPendingStep, signOut, changeLocale]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

/** The signed-in user (only inside authenticated routes). */
export function useMe(): Me {
  const { me, status } = useAuth();
  if (!me || status !== 'authenticated')
    throw new Error('useMe used outside an authenticated route');
  return me;
}
