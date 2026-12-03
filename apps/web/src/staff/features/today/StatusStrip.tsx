import { Link } from 'react-router';
import type { Device, FreshnessState, MessageKey } from '@bkl/contracts';
import { useFormat, useT } from '../../../shared/i18n/index.ts';
import { Badge, Icon, type BadgeTone, type IconName } from '../../../shared/ui/index.ts';
import {
  honestScannerStatus,
  stationStatusIcon,
  stationStatusKey,
  stationStatusTone,
} from '../devices/labels.ts';

/**
 * Zone 1, the status strip (FR-036, DOC-008 §3 level 1, UX-011, UX-021, FR-100): station state
 * (worst station wins), each station's honest status, system freshness and the unsent count
 * "Saved on station, waiting to send (n)" with the last saved scan time, and the number of
 * incomplete (draft) student records that cannot be scanned yet (FR-062). Words + icons, never
 * colour alone. Not a live region: changes are announced through the activity feed and the
 * freshness indicator in the header.
 */

export type StripStationState = 'ok' | 'attention' | 'not_connected' | 'no_station';

const STATE_KEY: Record<StripStationState, MessageKey> = {
  ok: 'tdy.strip.station.ok',
  attention: 'tdy.strip.station.attention',
  not_connected: 'tdy.strip.station.not_connected',
  no_station: 'tdy.strip.station.no_station',
};
const STATE_TONE: Record<StripStationState, BadgeTone> = {
  ok: 'arrival',
  attention: 'attention',
  not_connected: 'danger',
  no_station: 'neutral',
};
const STATE_ICON: Record<StripStationState, IconName> = {
  ok: 'check',
  attention: 'warning',
  not_connected: 'cloud-off',
  no_station: 'info',
};

const FRESH_ICON: Record<FreshnessState, IconName> = {
  live: 'dot',
  delayed: 'clock',
  stale: 'warning',
  offline: 'cloud-off',
};

export interface StatusStripProps {
  stationState: StripStationState;
  stations: readonly Device[];
  unsentCount: number;
  /** Null for roles that see station status only (no student counts). */
  presentCount: number | null;
  attentionCount: number | null;
  freshness: FreshnessState | null;
  updatedAt: number | null;
  timeZone: string;
  /** Show the link to the Stations screen. */
  canOpenStations: boolean;
  /**
   * FR-062: draft student records of this center (null = not reported, or the role cannot see the
   * student register). Shown only when there are some.
   */
  incompleteRecords?: number | null;
  /** Show the link to the draft records in the student register. */
  canOpenStudents?: boolean;
}

export function StatusStrip({
  stationState,
  stations,
  unsentCount,
  presentCount,
  attentionCount,
  freshness,
  updatedAt,
  timeZone,
  canOpenStations,
  incompleteRecords = null,
  canOpenStudents = false,
}: StatusStripProps) {
  const t = useT();
  const f = useFormat(timeZone);
  const current = stations.filter((s) => s.status !== 'revoked');
  const lastScan = current
    .map((s) => s.last_scan_at)
    .filter((v): v is string => v !== null)
    .sort()
    .at(-1);
  const oldestQueued = current
    .map((s) => s.oldest_queued_at)
    .filter((v): v is string => v !== null)
    .sort()[0];
  // UX-021 honest offline state: a station that is not connected cannot report what it saved since
  // its last heartbeat, so "All scans sent" is claimed only while every active station is connected;
  // otherwise the strip says scans are being saved on the station.
  const unknownQueue = current.some((s) => s.status === 'active' && s.connection !== 'online');

  return (
    <section className="tdy-zone tdy-strip" aria-labelledby="tdy-strip-title">
      <h2 id="tdy-strip-title" className="bkl-visually-hidden">
        {t('tdy.zone.strip')}
      </h2>
      <ul className="tdy-strip__items">
        <li className="tdy-strip__item">
          <Badge tone={STATE_TONE[stationState]} icon={STATE_ICON[stationState]}>
            {t(STATE_KEY[stationState])}
          </Badge>
        </li>
        {freshness ? (
          <li className="tdy-strip__item">
            <span className={`tdy-strip__fresh tdy-strip__fresh--${freshness}`}>
              <Icon name={FRESH_ICON[freshness]} size={16} />
              {t('stf.fresh.label')}: {t(`stf.fresh.${freshness}`)}
              {updatedAt !== null ? (
                <span className="tdy-muted">
                  {' · '}
                  {t('stf.fresh.updated_at', { time: f.time(updatedAt, true) })}
                </span>
              ) : null}
            </span>
          </li>
        ) : null}
        <li className="tdy-strip__item" data-testid="tdy-unsent">
          <Icon
            name={unsentCount > 0 ? 'upload' : unknownQueue ? 'cloud-off' : 'check'}
            size={16}
          />
          {unsentCount > 0
            ? t('stf.offline.queue', { n: f.number(unsentCount) })
            : unknownQueue
              ? t('stf.fresh.offline_detail')
              : t('tdy.strip.all_sent')}
          {unsentCount > 0 && unknownQueue ? (
            <span className="tdy-muted">
              {' · '}
              {t('stf.fresh.offline_detail')}
            </span>
          ) : null}
          {unsentCount > 0 && oldestQueued ? (
            <span className="tdy-muted">
              {' · '}
              {t('tdy.strip.oldest_unsent', { time: f.time(oldestQueued) })}
            </span>
          ) : null}
          {lastScan ? (
            <span className="tdy-muted">
              {' · '}
              {t('stf.offline.last', { time: f.time(lastScan) })}
            </span>
          ) : null}
        </li>
        {presentCount !== null ? (
          <li className="tdy-strip__item">
            <Icon name="students" size={16} />
            {t('tdy.strip.present', { n: f.number(presentCount) })}
          </li>
        ) : null}
        {attentionCount !== null ? (
          <li className="tdy-strip__item">
            <Icon name={attentionCount > 0 ? 'warning' : 'check'} size={16} />
            {t('tdy.strip.attention', { n: f.number(attentionCount) })}
          </li>
        ) : null}
        {incompleteRecords !== null && incompleteRecords > 0 ? (
          <li className="tdy-strip__item" data-testid="tdy-incomplete">
            <Icon name="info" size={16} />
            {t('tdy.strip.incomplete', { n: f.number(incompleteRecords) })}
            {canOpenStudents ? (
              <>
                {' · '}
                <Link className="tdy-link" to="/staff/students?status=draft">
                  {t('tdy.strip.incomplete_open')}
                </Link>
              </>
            ) : null}
          </li>
        ) : null}
      </ul>
      {current.length > 0 ? (
        <div className="tdy-strip__stations">
          <span className="tdy-strip__stations-label">{t('tdy.strip.stations_label')}:</span>
          <ul>
            {current.map((s) => (
              <li key={s.device_id}>
                <Badge tone={stationStatusTone(s)} icon={stationStatusIcon(s)}>
                  {t('tdy.strip.station_line', {
                    label: s.label,
                    status: t(stationStatusKey(s)),
                  })}
                  {s.connection === 'online' &&
                  (honestScannerStatus(s) === 'receiving' ||
                    honestScannerStatus(s) === 'verified') &&
                  s.last_scan_at ? (
                    <span className="tdy-muted">
                      {' · '}
                      {t('stf.readiness.last_scan', { time: f.time(s.last_scan_at) })}
                    </span>
                  ) : null}
                </Badge>
              </li>
            ))}
          </ul>
          {canOpenStations ? (
            <Link className="tdy-link" to="/staff/devices">
              {t('tdy.strip.open_stations')}
            </Link>
          ) : null}
        </div>
      ) : null}
      {stationState === 'not_connected' ? (
        <p className="tdy-strip__checklist">
          <Icon name="info" size={16} />
          {t('tdy.strip.checklist')}
        </p>
      ) : null}
    </section>
  );
}
