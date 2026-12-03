import { Link } from 'react-router';
import type { Device } from '@bkl/contracts';
import { useFormat, useT } from '../../../shared/i18n/index.ts';
import { Badge, Icon, type IconName } from '../../../shared/ui/index.ts';
import {
  CONNECTION_KEY,
  megabytes,
  readinessLadder,
  SCANNER_ICON,
  SCANNER_KEY,
  SCANNER_TONE,
  type RungState,
} from './labels.ts';

/**
 * Station card and readiness ladder (W21; FR-079..FR-083, DOC-016 §9): status, connection, honest
 * scanner status, then the facts staff need - last seen, last scan received, test card time,
 * waiting scans, storage persistence, app version, clock difference. No student data.
 */

const RUNG_ICON: Record<RungState, IconName> = {
  done: 'check',
  not_yet: 'dot',
  problem: 'warning',
};
const RUNG_KEY = {
  done: 'dev.ladder.done',
  not_yet: 'dev.ladder.not_yet',
  problem: 'dev.ladder.problem',
} as const;

export function ReadinessLadder({ device }: { device: Device }) {
  const t = useT();
  const rungs = readinessLadder(device);
  return (
    <div className="dev-ladder">
      <p className="dev-ladder__title" id={`ladder-${device.device_id}`}>
        {t('dev.ladder.title')}
      </p>
      <ol className="dev-ladder__rungs" aria-labelledby={`ladder-${device.device_id}`}>
        {rungs.map((r) => (
          <li key={r.key} className={`dev-ladder__rung is-${r.state}`}>
            <Icon name={RUNG_ICON[r.state]} size={16} />
            <span>{t(r.labelKey)}</span>
            <span className="dev-ladder__state">{t(RUNG_KEY[r.state])}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function StatusBadges({ device }: { device: Device }) {
  const t = useT();
  if (device.status === 'revoked') {
    return (
      <Badge tone="neutral" icon="lock">
        {t('dev.status.revoked')}
      </Badge>
    );
  }
  if (device.status === 'pending') {
    return (
      <Badge tone="info" icon="clock">
        {t('dev.status.pending')}
      </Badge>
    );
  }
  return (
    <span className="dev-badges">
      <Badge
        tone={device.connection === 'online' ? 'arrival' : 'danger'}
        icon={device.connection === 'online' ? 'dot' : 'cloud-off'}
      >
        {t(CONNECTION_KEY[device.connection])}
      </Badge>
      {device.connection === 'online' ? (
        <Badge
          tone={SCANNER_TONE[device.scanner_status]}
          icon={SCANNER_ICON[device.scanner_status]}
        >
          {t(SCANNER_KEY[device.scanner_status])}
        </Badge>
      ) : null}
    </span>
  );
}

export function StationFacts({ device, timeZone }: { device: Device; timeZone: string }) {
  const t = useT();
  const f = useFormat(timeZone);
  const when = (v: string | null) => (v ? f.dateTime(v) : t('dev.never'));
  const rows: Array<[string, string]> = [
    [t('dev.mode'), t(`dev.mode.${device.scanner_mode ?? device.mode}`)],
    [t('dev.last_seen'), when(device.last_seen_at)],
    [t('dev.last_scan'), when(device.last_scan_at)],
    [t('dev.test_card_at'), when(device.test_card_verified_at)],
    [
      t('dev.queue'),
      device.queue_depth === null ? t('dev.not_known') : f.number(device.queue_depth),
    ],
  ];
  if (device.oldest_queued_at)
    rows.push([t('dev.oldest_queued'), f.dateTime(device.oldest_queued_at)]);
  rows.push(
    [
      t('dev.persistence'),
      device.persistence_granted === null
        ? t('dev.not_known')
        : t(device.persistence_granted ? 'common.yes' : 'common.no'),
    ],
    [
      t('dev.storage'),
      device.storage_usage_bytes !== null && device.storage_quota_bytes !== null
        ? t('dev.storage_value', {
            used: f.number(megabytes(device.storage_usage_bytes)),
            quota: f.number(megabytes(device.storage_quota_bytes)),
          })
        : t('dev.not_known'),
    ],
    [t('dev.app_version'), device.app_version ?? t('dev.not_known')],
    [
      t('dev.clock_offset'),
      device.last_clock_offset_s === null
        ? t('dev.not_known')
        : t('dev.clock_value', { n: f.number(device.last_clock_offset_s) }),
    ],
  );
  return (
    <dl className="dev-facts">
      {rows.map(([k, v]) => (
        <div key={k} className="dev-facts__row">
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function StationCard({ device, timeZone }: { device: Device; timeZone: string }) {
  const t = useT();
  const f = useFormat(timeZone);
  const pendingExpired =
    device.status === 'pending' &&
    device.pairing_expires_at !== null &&
    Date.parse(device.pairing_expires_at) <= Date.now();
  return (
    <article className="dev-card" aria-labelledby={`dev-${device.device_id}`}>
      <header className="dev-card__head">
        <h2 id={`dev-${device.device_id}`} className="dev-card__title">
          <Icon name="station" />
          {device.label}
        </h2>
        <StatusBadges device={device} />
      </header>
      {device.status === 'active' ? <ReadinessLadder device={device} /> : null}
      {device.status === 'active' && device.connection !== 'online' ? (
        <p className="dev-hint">
          <Icon name="info" size={16} />
          {t('dev.checklist')}
        </p>
      ) : null}
      {device.status === 'pending' ? (
        <p className="dev-hint">
          <Icon name="clock" size={16} />
          {pendingExpired || !device.pairing_expires_at
            ? t('dev.pending_expired')
            : t('dev.pending_hint', { time: f.time(device.pairing_expires_at) })}
        </p>
      ) : null}
      {device.status === 'revoked' && device.revoked_at ? (
        <p className="dev-hint">
          {t('dev.revoked_on', { time: f.dateTime(device.revoked_at) })}
          {device.replaced_by ? ` · ${t('dev.replaced')}` : null}
        </p>
      ) : null}
      {device.status === 'active' ? <StationFacts device={device} timeZone={timeZone} /> : null}
      <footer className="dev-card__foot">
        <Link
          className="dev-link"
          to={`/staff/devices/${device.device_id}`}
          aria-label={`${t('dev.open')}: ${device.label}`}
        >
          {t('dev.open')}
        </Link>
      </footer>
    </article>
  );
}
