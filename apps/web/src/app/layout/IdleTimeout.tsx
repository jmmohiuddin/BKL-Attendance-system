import { useCallback, useEffect, useRef, useState } from 'react';
import { useFormat, useT } from '../../shared/i18n/index.ts';
import { Button, Dialog } from '../../shared/ui/index.ts';
import { readPreference, writePreference } from '../../shared/storage/index.ts';
import { useAuth, useMe } from '../providers/AuthProvider.tsx';

/**
 * Idle and absolute session timeouts (FR-074: lock after 15 min idle, end after 12 h; the exact
 * idle value comes from Me.idle_timeout_s).
 *
 *  - User activity (keyboard, pointer, touch, wheel) in any tab of this app counts.
 *  - While the user is active, the server session is kept alive with a quiet GET /auth/me at most
 *    every 2 minutes, so a user who reads or fills a long form is not signed out by the server.
 *  - 60 s before the idle limit a warning dialog offers "Stay signed in"; at the limit the user
 *    is signed out and sent to sign-in with an explanation.
 *  - At Me.session_expires_at (absolute limit) the session ends regardless of activity.
 */
const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'] as const;
const ACTIVITY_KEY = 'bkl.lastActivity';
const KEEPALIVE_MIN_INTERVAL_MS = 120_000;
const SHARE_THROTTLE_MS = 5_000;
const CHECK_INTERVAL_MS = 1_000;

/** When to warn before the idle limit: 60 s, or a third of very short limits. */
export function warningLeadSeconds(idleTimeoutS: number): number {
  return Math.min(60, Math.max(5, Math.floor(idleTimeoutS / 3)));
}

export interface IdleState {
  warning: boolean;
  secondsLeft: number;
}

/** Pure decision used by the timer (exported for tests). */
export function idleDecision(
  now: number,
  lastActivity: number,
  idleTimeoutS: number,
): 'active' | 'warn' | 'expire' {
  const idleMs = now - lastActivity;
  if (idleMs >= idleTimeoutS * 1000) return 'expire';
  if (idleMs >= (idleTimeoutS - warningLeadSeconds(idleTimeoutS)) * 1000) return 'warn';
  return 'active';
}

export function IdleTimeout() {
  const t = useT();
  const f = useFormat();
  const me = useMe();
  const { signOut, refresh } = useAuth();
  const idleTimeoutS = me.idle_timeout_s > 0 ? me.idle_timeout_s : 900;
  const lastActivity = useRef(Date.now());
  const lastServerTouch = useRef(Date.now());
  const lastShared = useRef(0);
  const [state, setState] = useState<IdleState>({ warning: false, secondsLeft: 0 });
  const stayRef = useRef<HTMLButtonElement>(null);
  const warningRef = useRef(false);
  warningRef.current = state.warning;

  const markActive = useCallback((at = Date.now()) => {
    lastActivity.current = Math.max(lastActivity.current, at);
  }, []);

  // Record activity locally and share it with other tabs of this app.
  useEffect(() => {
    const onActivity = () => {
      // While the warning is shown only the explicit button keeps the session (no accidental stay).
      if (warningRef.current) return;
      const now = Date.now();
      markActive(now);
      if (now - lastShared.current > SHARE_THROTTLE_MS) {
        lastShared.current = now;
        writePreference(ACTIVITY_KEY, String(now));
      }
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === ACTIVITY_KEY && e.newValue) {
        const at = Number(e.newValue);
        if (Number.isFinite(at)) markActive(at);
      }
    };
    for (const ev of ACTIVITY_EVENTS)
      window.addEventListener(ev, onActivity, { passive: true, capture: true });
    window.addEventListener('storage', onStorage);
    const shared = Number(readPreference(ACTIVITY_KEY));
    if (Number.isFinite(shared)) markActive(shared);
    return () => {
      for (const ev of ACTIVITY_EVENTS)
        window.removeEventListener(ev, onActivity, { capture: true });
      window.removeEventListener('storage', onStorage);
    };
  }, [markActive]);

  // Periodic check: warn, expire, keep the server session alive while active, absolute expiry.
  useEffect(() => {
    const absoluteEnd = Date.parse(me.session_expires_at);
    const timer = setInterval(() => {
      const now = Date.now();
      if (Number.isFinite(absoluteEnd) && now >= absoluteEnd) {
        void signOut('expired');
        return;
      }
      const decision = idleDecision(now, lastActivity.current, idleTimeoutS);
      if (decision === 'expire') {
        void signOut('idle');
        return;
      }
      if (decision === 'warn') {
        const secondsLeft = Math.max(
          0,
          Math.ceil((lastActivity.current + idleTimeoutS * 1000 - now) / 1000),
        );
        setState({ warning: true, secondsLeft });
        return;
      }
      setState((s) => (s.warning ? { warning: false, secondsLeft: 0 } : s));
      if (
        lastActivity.current > lastServerTouch.current &&
        now - lastServerTouch.current >= KEEPALIVE_MIN_INTERVAL_MS
      ) {
        lastServerTouch.current = now;
        void refresh({ quiet: true }).catch(() => undefined);
      }
    }, CHECK_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [idleTimeoutS, me.session_expires_at, refresh, signOut]);

  const stay = () => {
    const now = Date.now();
    lastActivity.current = now;
    lastServerTouch.current = now;
    writePreference(ACTIVITY_KEY, String(now));
    setState({ warning: false, secondsLeft: 0 });
    void refresh({ quiet: true }).catch(() => undefined);
  };

  return (
    <Dialog
      open={state.warning}
      title={t('idle.title')}
      role="alertdialog"
      size="sm"
      onClose={stay}
      initialFocus={stayRef}
      footer={
        <>
          <Button variant="secondary" onClick={() => void signOut('signed_out')}>
            {t('idle.sign_out')}
          </Button>
          <Button ref={stayRef} variant="primary" onClick={stay}>
            {t('idle.stay')}
          </Button>
        </>
      }
    >
      <p>{t('idle.body', { seconds: f.number(state.secondsLeft) })}</p>
    </Dialog>
  );
}
