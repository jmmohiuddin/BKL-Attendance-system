import {
  DEVICE_MODES,
  translate,
  type DeviceMode,
  type Locale,
  type MessageKey,
} from '@bkl/contracts';
import { useId, useState, type ReactNode } from 'react';
import type { StationController, StationSnapshot } from '../core/controller.ts';
import { STATION_APP_VERSION } from '../core/diagnostics.ts';
import type { StationUpdater } from '../core/update.ts';
import { usagePercent } from '../storage/persistence.ts';
import { ENROL_ERROR_KEYS } from './EnrolmentScreen.tsx';
import { formatMegabytes, formatTime } from './format.ts';
import { UpdateSection, updateIsPrimary, useUpdateView } from './UpdateSection.tsx';

/**
 * Station staff panel - staff mode S11 (FR-012, FR-079..FR-083, NFR-027, NFR-036, NFR-091,
 * OPS-020, WP-D3). Shown only after a staff sign-in (FR-012: the staff member's own account, held
 * in memory, signed out on exit or after 2 minutes without use); "Not for students" stays visible.
 * UX-024: "Help a student scan" returns to the child screen and marks those scans as assisted.
 * UX-016: one primary button per screen ("Set up again" while the station needs it, else "Update
 * now" while an update is required, else "Back to scanning").
 *
 * Readiness wording is honest (BR-ATT-020, IMP-020): in keyboard mode it says "Scan input: ready to
 * receive" and "Last scan received ...", never "connected". Queue counts appear here only, never on
 * the child screen (UX-005). No names, codes or credentials are shown (scanner test is masked).
 */

const BAUD_RATES = [9600, 19200, 38400, 57600, 115200] as const;

export interface StaffPanelProps {
  readonly snapshot: StationSnapshot;
  readonly controller: StationController;
  readonly locale: Locale;
  /** Station update manager (OPS-015, NFR-094); absent in tests that do not exercise updates. */
  readonly updater?: StationUpdater | undefined;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section className="stn-section" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      {children}
    </section>
  );
}

export function StaffPanel({ snapshot: s, controller, locale, updater }: StaffPanelProps) {
  const t = (key: MessageKey, params?: Record<string, string | number>) =>
    translate(locale, key, params);
  const tz = s.config.timeZone;
  const time = (v: number | string | null) => formatTime(v, locale, tz);
  const [notice, setNotice] = useState<string | null>(null);
  const [diagText, setDiagText] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<number | null>(null);
  const [repairCode, setRepairCode] = useState('');
  const ids = { mode: useId(), baud: useId(), diag: useId(), repair: useId() };

  const say = (text: string) => setNotice(text);
  const r = s.readiness;
  const tolerance = s.config.rules.clockToleranceS;
  const pct = usagePercent(s.storage);
  const updateView = useUpdateView(updater);
  const exitIsPrimary = !s.needsEnrolment && !updateIsPrimary(s, updateView);

  const readinessLines: string[] = [];
  switch (r.level) {
    case 'unknown':
      readinessLines.push(t('stn.staff.readiness.none'));
      break;
    case 'receiving':
      readinessLines.push(t('stn.staff.readiness.receiving'));
      break;
    case 'verified':
      readinessLines.push(
        s.scanner.mode === 'keyboard_wedge'
          ? t('stn.staff.readiness.receiving')
          : t('stn.staff.readiness.connected'),
      );
      break;
    case 'degraded':
      readinessLines.push(t('stf.readiness.degraded'));
      break;
    case 'input_not_ready':
      readinessLines.push(t('stn.staff.readiness.input_not_ready'));
      break;
    case 'connected':
      readinessLines.push(t('stn.staff.readiness.connected'));
      break;
    case 'disconnected':
      readinessLines.push(t('stn.staff.readiness.disconnected'));
      break;
  }
  if (r.lastScanAt !== null) {
    readinessLines.push(t('stf.readiness.last_scan', { time: time(r.lastScanAt) }));
  }
  readinessLines.push(
    r.verified && r.verifiedAt !== null
      ? t('stn.staff.readiness.verified', { time: time(r.verifiedAt) })
      : t('stn.staff.readiness.not_verified'),
  );

  const copyDiagnostics = async () => {
    controller.staffTouch();
    const text = controller.diagnosticsText();
    try {
      await navigator.clipboard.writeText(text);
      setDiagText(null);
      say(t('stn.staff.diagnostics.copied'));
    } catch {
      // Clipboard blocked (kiosk policy, no secure context): show the text to copy by hand.
      setDiagText(text);
      say(t('stn.staff.diagnostics.manual'));
    }
  };

  /** Always asks first; with scans still waiting the question says how many will be lost. */
  const remove = async (shownPending: number) => {
    controller.staffTouch();
    const result = await controller.deEnrol(shownPending);
    if (!result.ok) setConfirmRemove(result.pending);
  };

  return (
    <main
      className="stn-panel-page stn-staff"
      lang={locale}
      onPointerDown={() => controller.staffTouch()}
      onKeyDown={() => controller.staffTouch()}
    >
      <div className="stn-staff-banner" role="note">
        <span lang="bn">{translate('bn', 'stn.s11.staff')}</span>
        <span lang="en">{translate('en', 'stn.s11.staff')}</span>
      </div>
      <div className="stn-panel stn-staff-body">
        <header className="stn-staff-header">
          <h1>{t('stn.staff.title')}</h1>
          <button
            type="button"
            className={exitIsPrimary ? 'stn-button stn-button-primary' : 'stn-button'}
            onClick={() => controller.exitStaffMode()}
          >
            {t('stn.staff.exit')}
          </button>
        </header>
        {s.identity ? <p>{t('stn.staff.station', { label: s.identity.label })}</p> : null}
        {s.staffUser ? (
          <p className="stn-hint">
            {t('stn.staff.signed_in', { name: s.staffUser.displayName })}{' '}
            {t('stn.staff.signout_hint')}
          </p>
        ) : null}
        {notice ? (
          <p className="stn-notice" role="status">
            {notice}
          </p>
        ) : null}
        {s.needsEnrolment ? (
          <>
            <p className="stn-warning" role="alert">
              {t('stn.staff.reenrol.needed')}
            </p>
            <form
              className="stn-row"
              onSubmit={(e) => {
                e.preventDefault();
                void controller.rePair(repairCode).then((r) => {
                  setRepairCode('');
                  say(r.ok ? t('stn.staff.repair.done') : t(ENROL_ERROR_KEYS[r.reason]));
                });
              }}
            >
              <label htmlFor={ids.repair}>{t('stn.enrol.code')}</label>
              <input
                id={ids.repair}
                value={repairCode}
                autoComplete="off"
                spellCheck={false}
                maxLength={32}
                onChange={(e) => setRepairCode(e.target.value)}
              />
              <button type="submit" className="stn-button stn-button-primary">
                {t('stn.staff.repair')}
              </button>
            </form>
          </>
        ) : null}

        <Section title={t('stn.staff.section.scanner')}>
          <ul className="stn-facts">
            {readinessLines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <h3>{t('stn.staff.test.title')}</h3>
          <p className="stn-hint">{t('stn.staff.test.hint')}</p>
          {s.lastStaffTest ? (
            <p className="stn-test-result" role="status">
              {s.lastStaffTest.valid
                ? t('stn.staff.test.result_ok', {
                    length: s.lastStaffTest.length,
                    ms: s.lastStaffTest.durationMs,
                    masked: s.lastStaffTest.masked,
                  })
                : t('stn.staff.test.result_bad', { length: s.lastStaffTest.length })}
            </p>
          ) : null}
          <fieldset className="stn-fieldset">
            <legend>{t('stn.staff.mode')}</legend>
            {DEVICE_MODES.map((mode: DeviceMode) => (
              <label key={mode} className="stn-radio">
                <input
                  type="radio"
                  name={ids.mode}
                  value={mode}
                  checked={s.scanner.mode === mode}
                  disabled={mode === 'web_serial' && !s.serialSupported}
                  onChange={() => void controller.setScanner(mode, s.scanner.baudRate)}
                />
                {t(`stn.staff.mode.${mode}`)}
              </label>
            ))}
            {!s.serialSupported ? (
              <p className="stn-hint">{t('stn.staff.mode.serial_unsupported')}</p>
            ) : null}
          </fieldset>
          {s.scanner.mode === 'web_serial' ? (
            <div className="stn-row">
              <label htmlFor={ids.baud}>{t('stn.staff.baud')}</label>
              <select
                id={ids.baud}
                value={s.scanner.baudRate}
                onChange={(e) => void controller.setScanner('web_serial', Number(e.target.value))}
              >
                {BAUD_RATES.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="stn-button"
                onClick={() => void controller.chooseSerialPort()}
              >
                {t('stn.staff.serial.choose')}
              </button>
            </div>
          ) : null}
        </Section>

        <Section title={t('stn.staff.section.connection')}>
          <ul className="stn-facts">
            {s.notConnected ? (
              <>
                <li className="stn-warning">{t('stf.readiness.not_connected')}</li>
                <li>{t('stn.staff.connection.checklist')}</li>
              </>
            ) : (
              <li>{t('stn.staff.connection.ok', { time: time(s.lastHeartbeatOkAt) })}</li>
            )}
            {s.clockOffsetS === null ? (
              <li>{t('stn.staff.clock.unknown')}</li>
            ) : (
              <li>{t('stn.staff.clock', { s: s.clockOffsetS })}</li>
            )}
            {s.clockOffsetS !== null && Math.abs(s.clockOffsetS) > tolerance ? (
              <li className="stn-warning">{t('stn.staff.clock.warn', { s: tolerance })}</li>
            ) : null}
          </ul>
        </Section>

        <Section title={t('stn.staff.section.queue')}>
          <ul className="stn-facts">
            {s.queue.pending > 0 ? (
              <>
                <li>{t('stf.offline.queue', { n: s.queue.pending })}</li>
                <li>{t('stn.staff.queue.oldest', { time: time(s.queue.oldestPendingAt) })}</li>
              </>
            ) : (
              <li>{t('stn.staff.queue.all_sent')}</li>
            )}
            {s.unsentAlert ? (
              <li className="stn-warning">{t('stn.staff.queue.unsent_alert')}</li>
            ) : null}
            {s.queue.rejected > 0 ? (
              <li>{t('stn.staff.queue.rejected', { n: s.queue.rejected })}</li>
            ) : null}
          </ul>
          <div className="stn-actions">
            <button type="button" className="stn-button" onClick={() => controller.syncNow()}>
              {t('stn.staff.sync_now')}
            </button>
            <button
              type="button"
              className="stn-button"
              onClick={() =>
                void controller.resendKept().then((n) => say(t('stn.staff.resend.done', { n })))
              }
            >
              {t('stn.staff.resend')}
            </button>
          </div>
        </Section>

        <Section title={t('stn.staff.section.storage')}>
          <ul className="stn-facts">
            {!s.storageOk ? <li className="stn-warning">{t('stn.staff.storage.failed')}</li> : null}
            <li className={s.storage.persisted === false ? 'stn-warning' : undefined}>
              {s.storage.persisted === null
                ? t('stn.staff.storage.unsupported')
                : s.storage.persisted
                  ? t('stn.staff.storage.persisted')
                  : t('stn.staff.storage.not_persisted')}
            </li>
            {s.storage.suspectedPrivateMode ? (
              <li className="stn-warning">{t('stn.staff.storage.private')}</li>
            ) : null}
            {pct !== null && pct >= s.config.offlineQueueWarnPct ? (
              <li className="stn-warning">
                {t('stn.staff.storage.nearly_full', { pct: Math.round(pct) })}
              </li>
            ) : null}
            <li>
              {t('stn.staff.storage.usage', {
                used: formatMegabytes(s.storage.usage),
                quota: formatMegabytes(s.storage.quota),
              })}
            </li>
            <li>
              {s.roster
                ? t('stn.staff.roster', { version: s.roster.version, n: s.roster.size })
                : t('stn.staff.roster.none')}
            </li>
          </ul>
          <div className="stn-actions">
            <button
              type="button"
              className="stn-button"
              onClick={() => {
                controller.staffTouch();
                void controller.refreshRoster(true);
              }}
            >
              {t('stn.staff.roster.refresh')}
            </button>
            <button type="button" className="stn-button" onClick={() => void copyDiagnostics()}>
              {t('stn.staff.diagnostics')}
            </button>
          </div>
          {diagText !== null ? (
            <>
              <label htmlFor={ids.diag}>{t('stn.staff.diagnostics.manual')}</label>
              <textarea
                id={ids.diag}
                className="stn-diag"
                readOnly
                value={diagText}
                rows={12}
                onFocus={(e) => e.currentTarget.select()}
              />
            </>
          ) : null}
        </Section>

        <Section title={t('stn.assist.title')}>
          <p className="stn-hint">{t('stn.assist.hint')}</p>
          <div className="stn-actions">
            <button
              type="button"
              className="stn-button"
              disabled={s.needsEnrolment}
              onClick={() => controller.startAssisting()}
            >
              {t('stn.assist.start')}
            </button>
          </div>
        </Section>

        {s.staffUser?.canRemove ? (
          <Section title={t('stn.staff.deenrol')}>
            {confirmRemove === null ? (
              <button
                type="button"
                className="stn-button"
                onClick={() => setConfirmRemove(s.queue.pending)}
              >
                {t('stn.staff.deenrol')}
              </button>
            ) : (
              <div role="alertdialog" aria-live="assertive" className="stn-confirm">
                <p>
                  {confirmRemove > 0
                    ? t('stn.staff.deenrol.confirm', { n: confirmRemove })
                    : t('stn.staff.deenrol.confirm_empty')}
                </p>
                <div className="stn-actions">
                  <button
                    type="button"
                    className="stn-button stn-button-danger"
                    onClick={() => void remove(confirmRemove)}
                  >
                    {t('common.confirm')}
                  </button>
                  <button
                    type="button"
                    className="stn-button"
                    onClick={() => setConfirmRemove(null)}
                  >
                    {t('common.cancel')}
                  </button>
                </div>
              </div>
            )}
          </Section>
        ) : null}

        {updater ? <UpdateSection snapshot={s} updater={updater} locale={locale} /> : null}

        <p className="stn-hint">{t('stn.staff.version', { v: STATION_APP_VERSION })}</p>
      </div>
    </main>
  );
}
