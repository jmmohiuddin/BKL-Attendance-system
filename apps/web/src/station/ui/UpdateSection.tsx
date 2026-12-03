import { translate, type Locale, type MessageKey } from '@bkl/contracts';
import { useId, useState, useSyncExternalStore } from 'react';
import type { StationSnapshot } from '../core/controller.ts';
import type { StationUpdater, UpdateView, UpdateWaitReason } from '../core/update.ts';

/**
 * Staff panel "Station update" section (OPS-015, NFR-092, NFR-094). Shows this build and the minimum
 * the server accepts, whether a newer build is ready, and offers "Update now". An optional update
 * first sends the queued scans; a required one (outdated build) applies with the scans kept on the
 * station - the new build sends them. Staff never lose scans by pressing this button.
 *
 * UX-016 (one primary action per screen): "Update now" is the panel's primary button only while the
 * update is required (this build is below the server minimum) and the station does not need a new
 * pairing first; an optional update stays a secondary button next to "Back to scanning".
 */

const WAIT_KEYS: Record<UpdateWaitReason, MessageKey> = {
  not_running: 'stn.update.wait.not_running',
  staff_mode: 'stn.update.wait.staff_mode',
  in_flight: 'stn.update.wait.in_flight',
  recent_scan: 'stn.update.wait.recent_scan',
  outside_window: 'stn.update.wait.outside_window',
  unsent_scans: 'stn.update.wait.unsent_scans',
};

/** True when "Update now" is the staff panel's single primary action (UX-016). */
export function updateIsPrimary(s: StationSnapshot, view: UpdateView): boolean {
  return !s.needsEnrolment && view.updateReady && (view.required || s.version.outdated);
}

const NO_UPDATER_VIEW: UpdateView = {
  supported: false,
  updateReady: false,
  required: false,
  applying: false,
  decision: { kind: 'none' },
};
const noSubscribe = () => () => undefined;
const noView = () => NO_UPDATER_VIEW;

/** The updater's view, or a "no update" view when the panel runs without an updater. */
export function useUpdateView(updater: StationUpdater | undefined): UpdateView {
  return useSyncExternalStore(updater?.subscribe ?? noSubscribe, updater?.getView ?? noView);
}

export function UpdateSection({
  snapshot: s,
  updater,
  locale,
}: {
  snapshot: StationSnapshot;
  updater: StationUpdater;
  locale: Locale;
}) {
  const t = (key: MessageKey, params?: Record<string, string | number>) =>
    translate(locale, key, params);
  const view = useUpdateView(updater);
  const primary = updateIsPrimary(s, view);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const titleId = useId();

  const updateNow = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const r = await updater.staffUpdate();
      if (r.kind === 'applying') setMessage(t('stn.update.applying'));
      else if (r.kind === 'none') setMessage(t('stn.update.none'));
      else
        setMessage(
          r.reason === 'unsent_scans'
            ? t('stn.update.wait.unsent_scans_n', { n: r.pending })
            : t(WAIT_KEYS[r.reason]),
        );
    } finally {
      setBusy(false);
    }
  };

  const check = async () => {
    setBusy(true);
    setMessage(null);
    try {
      await updater.checkNow();
      setMessage(updater.getView().updateReady ? t('stn.update.ready') : t('stn.update.none'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="stn-section" aria-labelledby={titleId}>
      <h2 id={titleId}>{t('stn.update.title')}</h2>
      <ul className="stn-facts">
        <li>{t('stn.update.current', { v: s.version.current })}</li>
        <li>{t('stn.update.minimum', { v: s.version.minSupported })}</li>
      </ul>
      {s.version.outdated ? (
        <p className="stn-warning" role="alert">
          {t('stn.update.outdated')}
        </p>
      ) : null}
      {!view.supported ? (
        <p className="stn-hint">{t('stn.update.unsupported')}</p>
      ) : view.updateReady ? (
        <p role="status">{t('stn.update.ready')}</p>
      ) : (
        <p className="stn-hint">{t('stn.update.none')}</p>
      )}
      {view.updateReady && !s.version.outdated ? (
        <p className="stn-hint">
          {t('stn.update.window', {
            from: s.config.updateWindow.from,
            to: s.config.updateWindow.to,
          })}
        </p>
      ) : null}
      {message ? (
        <p className="stn-notice" role="status">
          {message}
        </p>
      ) : null}
      <div className="stn-actions">
        {view.updateReady ? (
          <button
            type="button"
            className={primary ? 'stn-button stn-button-primary' : 'stn-button'}
            disabled={busy || view.applying}
            onClick={() => void updateNow()}
          >
            {t('stn.update.now')}
          </button>
        ) : null}
        {view.supported ? (
          <button
            type="button"
            className="stn-button"
            disabled={busy || view.applying}
            onClick={() => void check()}
          >
            {t('stn.update.check')}
          </button>
        ) : (
          <button type="button" className="stn-button" onClick={() => window.location.reload()}>
            {t('stn.update.reload')}
          </button>
        )}
      </div>
    </section>
  );
}
