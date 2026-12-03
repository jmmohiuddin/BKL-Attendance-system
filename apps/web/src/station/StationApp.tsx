import { translate } from '@bkl/contracts';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import '../shared/ui/tokens.css';
import '../shared/ui/base.css';
import './ui/station.css';
import { webSerial } from './capture/webSerial.ts';
import { languagesOf } from './core/config.ts';
import { StationController } from './core/controller.ts';
import { WebAudioPlayer } from './core/sound.ts';
import { IndexedDbStationStore } from './storage/idb.ts';
import { ChildScreen } from './ui/ChildScreen.tsx';
import { EnrolmentScreen } from './ui/EnrolmentScreen.tsx';
import { PinDialog } from './ui/PinDialog.tsx';
import { StaffPanel } from './ui/StaffPanel.tsx';

/**
 * Station kiosk PWA (/station/*; WP-D1, WP-D2, WP-D3, IMP-014). No staff session and no cookies:
 * the station authenticates with its device credential from IndexedDB (FR-012, TC-CHD-010).
 *
 * Staff mode is opened by a 2-second press on the top-right corner or Ctrl+Alt+Shift+S, then the
 * station staff PIN (set at enrolment). Nothing on the child screen hints at it.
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

export default function StationApp({
  factory = createStationController,
}: {
  factory?: ControllerFactory;
}) {
  const [controller, setController] = useState<StationController | null>(null);

  useEffect(() => {
    const c = factory();
    setController(c);
    void c.boot();
    return () => {
      c.dispose();
      setController(null);
    };
  }, [factory]);

  if (!controller) {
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
  return <StationView controller={controller} />;
}

function StationView({ controller }: { controller: StationController }) {
  const s = useSyncExternalStore(controller.subscribe, controller.getSnapshot);
  const [pinOpen, setPinOpen] = useState(false);
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const locale = languagesOf(s.config.languageOrder)[0] ?? 'bn';

  const openPin = useCallback(() => {
    if (s.phase === 'running' && !s.staffMode) setPinOpen(true);
  }, [s.phase, s.staffMode]);
  const closePin = useCallback(() => setPinOpen(false), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.altKey && e.shiftKey && (e.key === 'S' || e.key === 's')) {
        e.preventDefault();
        openPin();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openPin]);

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
  if (s.staffMode && s.phase === 'running') {
    return <StaffPanel snapshot={s} controller={controller} locale={locale} />;
  }

  const staffNote =
    s.phase === 'storage_failed' || !s.storageOk
      ? translate(locale, 'stn.staff.storage.failed')
      : null;

  return (
    <>
      <ChildScreen
        screen={s.screen.id}
        seq={s.screen.seq}
        shortName={s.screen.shortName}
        languageOrder={s.config.languageOrder}
        savedOnStation={s.queue.pending > 0}
        staffNote={staffNote}
      />
      {s.phase === 'running' ? (
        <button
          type="button"
          className="stn-staff-corner"
          aria-label={translate(locale, 'stn.staff.title')}
          tabIndex={-1}
          onPointerDown={() => {
            cancelPress();
            pressTimer.current = setTimeout(openPin, LONG_PRESS_MS);
          }}
          onPointerUp={cancelPress}
          onPointerLeave={cancelPress}
          onPointerCancel={cancelPress}
          onContextMenu={(e) => e.preventDefault()}
        />
      ) : null}
      {pinOpen ? (
        <PinDialog
          locale={locale}
          timeZone={s.config.timeZone}
          lockedUntil={s.pinLockedUntil}
          onSubmit={async (pin) => {
            const result = await controller.enterStaffMode(pin);
            if (result === 'ok') setPinOpen(false);
            return result;
          }}
          onClose={closePin}
        />
      ) : null}
    </>
  );
}
