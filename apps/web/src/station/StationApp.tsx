import { translate } from '@bkl/contracts';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  applyStationUpdate,
  checkForStationUpdate,
  stationUpdateState,
  subscribeStationUpdate,
} from '../app/pwa.ts';
import { ErrorBoundary } from '../shared/ui/ErrorBoundary.tsx';
import '../shared/ui/tokens.css';
import '../shared/ui/base.css';
import './ui/station.css';
import { webSerial } from './capture/webSerial.ts';
import {
  beginBoot,
  clearRecoveryReport,
  HEALTHY_AFTER_MS,
  markHealthy,
  recoverStation,
  type BootDecision,
  type KeyValueStore,
} from './core/bootGuard.ts';
import { languagesOf } from './core/config.ts';
import { StationController } from './core/controller.ts';
import { STATION_APP_VERSION } from './core/diagnostics.ts';
import { StationUpdater, type UpdatePort } from './core/update.ts';
import { WebAudioPlayer } from './core/sound.ts';
import { IndexedDbStationStore } from './storage/idb.ts';
import { ChildScreen } from './ui/ChildScreen.tsx';
import { EnrolmentScreen } from './ui/EnrolmentScreen.tsx';
import { AssistBar } from './ui/AssistBar.tsx';
import { StaffPanel } from './ui/StaffPanel.tsx';
import { StaffSignInDialog } from './ui/StaffSignInDialog.tsx';

/**
 * Station kiosk PWA (/station/*; WP-D1, WP-D2, WP-D3, IMP-014). The station runs under its device
 * credential from IndexedDB only, never a staff session or cookies (FR-012, TC-CHD-010).
 *
 * Staff mode is opened by a 2-second press on the top-right corner or Ctrl+Alt+Shift+S, then a
 * real staff sign-in (with the 6-digit code when the account uses one). The staff session lives in
 * memory and is signed out when staff mode closes, by hand or after 2 minutes without use.
 * Nothing on the child screen hints at it.
 */

export type ControllerFactory = () => StationController;

export const createStationController: ControllerFactory = () =>
  new StationController({
    openStore: () => IndexedDbStationStore.open(),
    sound: new WebAudioPlayer(),
    win: window,
    serial: webSerial(),
  });

const LONG_PRESS_MS = 2000;
/** A crashed station screen restarts by itself after this long (counted by the boot guard). */
const CRASH_RELOAD_MS = 15_000;

/** The service worker registration (src/app/pwa.ts) as the update manager's port. */
export const browserUpdatePort: UpdatePort = {
  state: stationUpdateState,
  subscribe: subscribeStationUpdate,
  check: checkForStationUpdate,
  apply: applyStationUpdate,
};

function browserBootStore(): KeyValueStore | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

const defaultReload = (): void => window.location.reload();

/** One boot decision per page load (React StrictMode runs effects twice in development). */
let pageBoot: BootDecision | null = null;

function bootOnce(store: KeyValueStore | null): BootDecision {
  if (pageBoot) return pageBoot;
  pageBoot = store
    ? beginBoot(store, STATION_APP_VERSION, Date.now())
    : { kind: 'continue', report: null };
  return pageBoot;
}

/** Tests: forget the boot decision of this page load. */
export function resetStationBootForTests(): void {
  pageBoot = null;
}

export default function StationApp({
  factory = createStationController,
  updatePort = browserUpdatePort,
  bootStore = browserBootStore(),
  reload = defaultReload,
}: {
  factory?: ControllerFactory;
  updatePort?: UpdatePort;
  bootStore?: KeyValueStore | null;
  reload?: () => void;
}) {
  const [controller, setController] = useState<StationController | null>(null);
  const [recovering, setRecovering] = useState(false);

  useEffect(() => {
    // OPS-015: crash-loop guard before anything else starts (core/bootGuard.ts).
    const boot = bootOnce(bootStore);
    if (boot.kind === 'recover') {
      setRecovering(true);
      void recoverStation({
        serviceWorker: 'serviceWorker' in navigator ? navigator.serviceWorker : null,
        caches: typeof caches === 'undefined' ? null : caches,
        reload,
      });
      return undefined;
    }
    const c = factory();
    setController(c);
    void c.boot();
    if (boot.report && bootStore) {
      c.noteRecovery({
        reason: 'crash_loop_recovery',
        attempts: boot.report.attempts,
        version: boot.report.version.slice(0, 40),
      });
      clearRecoveryReport(bootStore);
    }
    // A start counts as healthy once the station has been up (running or waiting for enrolment)
    // for HEALTHY_AFTER_MS.
    let healthyTimer: ReturnType<typeof setTimeout> | null = null;
    const watch = c.subscribe(() => {
      const phase = c.getSnapshot().phase;
      if ((phase === 'running' || phase === 'enrol') && healthyTimer === null && bootStore) {
        healthyTimer = setTimeout(() => markHealthy(bootStore), HEALTHY_AFTER_MS);
      }
    });
    return () => {
      watch();
      if (healthyTimer !== null) clearTimeout(healthyTimer);
      c.dispose();
      setController(null);
    };
  }, [factory, bootStore, reload]);

  if (recovering || !controller) {
    return (
      <ChildScreen
        screen="S0"
        seq={0}
        shortName={null}
        languageOrder="bn,en"
        savedOnStation={false}
      />
    );
  }
  return (
    <ErrorBoundary fallback={() => <CrashScreen reload={reload} />}>
      <StationView controller={controller} updatePort={updatePort} />
    </ErrorBoundary>
  );
}

/**
 * The station screen failed to render: restart by itself after a short pause (OPS-015). Repeated
 * failures are a crash loop, which the boot guard turns into a recovery at the next start.
 */
function CrashScreen({ reload }: { reload: () => void }) {
  useEffect(() => {
    const t = setTimeout(reload, CRASH_RELOAD_MS);
    return () => clearTimeout(t);
  }, [reload]);
  return (
    <main className="stn-panel-page" role="alert">
      <div className="stn-panel">
        <p lang="bn">{translate('bn', 'stn.update.crash')}</p>
        <p lang="en">{translate('en', 'stn.update.crash')}</p>
      </div>
    </main>
  );
}

function StationView({
  controller,
  updatePort,
}: {
  controller: StationController;
  updatePort: UpdatePort;
}) {
  const s = useSyncExternalStore(controller.subscribe, controller.getSnapshot);
  const updater = useMemo(
    () => new StationUpdater(controller, updatePort),
    [controller, updatePort],
  );
  useEffect(() => {
    updater.start();
    return () => updater.stop();
  }, [updater]);
  const [signInOpen, setSignInOpen] = useState(false);
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const locale = languagesOf(s.config.languageOrder)[0] ?? 'bn';

  const openSignIn = useCallback(() => {
    if (s.phase === 'running' && !s.staffMode) setSignInOpen(true);
  }, [s.phase, s.staffMode]);
  const closeSignIn = useCallback(() => {
    setSignInOpen(false);
    controller.cancelStaffSignIn();
  }, [controller]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.altKey && e.shiftKey && (e.key === 'S' || e.key === 's')) {
        e.preventDefault();
        openSignIn();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openSignIn]);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const cancelPress = () => {
    if (pressTimer.current !== null) clearTimeout(pressTimer.current);
    pressTimer.current = null;
  };

  if (s.phase === 'enrol') {
    return <EnrolmentScreen locale={locale} onEnrol={(code, pin) => controller.enrol(code, pin)} />;
  }
  if (s.staffMode && s.phase === 'running' && !s.assisting) {
    return <StaffPanel snapshot={s} controller={controller} locale={locale} updater={updater} />;
  }

  // Staff-facing note on the child screen; children keep their normal results (scans are kept).
  const staffNote =
    s.phase === 'storage_failed' || !s.storageOk
      ? translate(locale, 'stn.staff.storage.failed')
      : s.version.outdated
        ? translate(locale, 'stn.update.outdated_note')
        : null;

  return (
    <>
      <ChildScreen
        screen={s.screen.id}
        seq={s.screen.seq}
        shortName={s.screen.shortName}
        symbol={s.screen.symbol ?? null}
        languageOrder={s.config.languageOrder}
        savedOnStation={s.queue.pending > 0}
        staffNote={staffNote}
      />
      {s.assisting ? <AssistBar locale={locale} controller={controller} /> : null}
      {s.phase === 'running' && !s.staffMode ? (
        <button
          type="button"
          className="stn-staff-corner"
          aria-label={translate(locale, 'stn.staff.title')}
          tabIndex={-1}
          onPointerDown={() => {
            cancelPress();
            pressTimer.current = setTimeout(openSignIn, LONG_PRESS_MS);
          }}
          onPointerUp={cancelPress}
          onPointerLeave={cancelPress}
          onPointerCancel={cancelPress}
          onContextMenu={(e) => e.preventDefault()}
        />
      ) : null}
      {signInOpen && !s.staffMode ? (
        <StaffSignInDialog
          locale={locale}
          onSignIn={async (login, password) => {
            const result = await controller.staffSignIn(login, password);
            if (result.kind === 'ok') setSignInOpen(false);
            return result;
          }}
          onVerify={async (code) => {
            const result = await controller.staffVerifyMfa(code);
            if (result.kind === 'ok') setSignInOpen(false);
            return result;
          }}
          onClose={closeSignIn}
        />
      ) : null}
    </>
  );
}
