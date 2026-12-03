import { useCallback, useEffect, useRef, useState } from 'react';
import type { Device, DevicePairingCodeResponse, DeviceStatus } from '@bkl/contracts';
import { AbortedError } from '../../../shared/api/index.ts';
import { useAuth } from '../../../app/providers/AuthProvider.tsx';
import { useCenter, useCenterTimeZone } from '../../../app/providers/CenterProvider.tsx';
import { useLiveEvents } from '../../../app/providers/LiveProvider.tsx';
import { useFormat, useT } from '../../../shared/i18n/index.ts';
import {
  Banner,
  Button,
  EmptyState,
  PageHeader,
  Select,
  Spinner,
} from '../../../shared/ui/index.ts';
import { devicesApi } from './api.ts';
import { EnrolPanel } from './EnrolPanel.tsx';
import { PairingCodeDialog } from './PairingCodeDialog.tsx';
import { StationCard } from './StationCard.tsx';
import { TestCardSection } from './TestCardSection.tsx';
import './devices.css';

/**
 * Stations of the selected center (S-16, W21; FR-078..FR-083): honest readiness per station,
 * enrolment with a one-time pairing code (devices.enrol), the reserved test card
 * (devices.manage). Refreshed on live `station.status` events and every 30 s (roles without the
 * live stream, e.g. Technical Administrator, still see current status). No student data.
 */
export const DEVICES_POLL_MS = 30_000;

type Filter = 'all' | DeviceStatus;

const ORDER: Record<DeviceStatus, number> = { active: 0, pending: 1, revoked: 2 };

export function sortDevices(items: readonly Device[]): Device[] {
  return [...items].sort(
    (a, b) => ORDER[a.status] - ORDER[b.status] || a.label.localeCompare(b.label),
  );
}

export function DeviceListPage() {
  const t = useT();
  const { center } = useCenter();
  const { hasPermission } = useAuth();
  const timeZone = useCenterTimeZone();
  const f = useFormat(timeZone);
  const centerId = center?.center_id ?? null;
  const [filter, setFilter] = useState<Filter>('all');
  const [items, setItems] = useState<Device[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [enrolOpen, setEnrolOpen] = useState(false);
  const [code, setCode] = useState<DevicePairingCodeResponse | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /**
   * Only the newest load may write the list: a refresh started for another center or filter (live
   * event, poll or the Refresh button, which have no abort signal) must never overwrite the list of
   * the center now selected (center isolation on screen).
   */
  const seq = useRef(0);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!centerId) return;
      const mine = ++seq.current;
      try {
        const all: Device[] = [];
        let cursor: string | null = null;
        do {
          const page = await devicesApi.list(
            { centerId, status: filter === 'all' ? undefined : filter, cursor },
            signal,
          );
          all.push(...page.items);
          cursor = page.next_cursor;
          if (mine !== seq.current) return;
        } while (cursor);
        setItems(sortDevices(all));
        setFailed(false);
        setUpdatedAt(Date.now());
      } catch (e: unknown) {
        if (e instanceof AbortedError || mine !== seq.current) return;
        setFailed(true);
      }
    },
    [centerId, filter],
  );

  useEffect(() => {
    setItems(null);
    setFailed(false);
    setUpdatedAt(null);
    const c = new AbortController();
    void load(c.signal);
    const poll = setInterval(() => void load(c.signal), DEVICES_POLL_MS);
    return () => {
      c.abort();
      clearInterval(poll);
      if (timer.current) clearTimeout(timer.current);
    };
  }, [load]);

  useLiveEvents((event) => {
    if (event.type !== 'station.status' && event.type !== 'attention.changed') return;
    if (timer.current) return;
    timer.current = setTimeout(() => {
      timer.current = null;
      void load();
    }, 500);
  });

  if (!center) {
    return (
      <>
        <PageHeader title={t('stf.nav.devices')} />
        <EmptyState icon="building" title={t('shell.no_center')} />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title={t('stf.nav.devices')}
        description={t('dev.intro')}
        actions={
          hasPermission('devices.enrol') ? (
            <Button variant="primary" icon="station" onClick={() => setEnrolOpen(true)}>
              {t('dev.enrol')}
            </Button>
          ) : null
        }
      />
      <div className="dev-toolbar">
        <Select
          label={t('dev.filter')}
          value={filter}
          onChange={(e) => setFilter(e.currentTarget.value as Filter)}
          options={[
            { value: 'all', label: t('dev.filter.all') },
            { value: 'active', label: t('dev.filter.active') },
            { value: 'pending', label: t('dev.filter.pending') },
            { value: 'revoked', label: t('dev.filter.revoked') },
          ]}
        />
        <div className="dev-toolbar__end">
          {updatedAt !== null ? (
            <span className="dev-muted">{t('dev.updated', { time: f.time(updatedAt, true) })}</span>
          ) : null}
          <Button variant="ghost" onClick={() => void load()}>
            {t('dev.refresh')}
          </Button>
        </div>
      </div>
      {failed ? (
        <Banner
          tone="danger"
          icon="alert-circle"
          action={
            <Button variant="secondary" onClick={() => void load()}>
              {t('common.retry')}
            </Button>
          }
        >
          {t('adm.load_failed')}
        </Banner>
      ) : null}
      {items === null && !failed ? <Spinner label={t('common.loading')} /> : null}
      {items !== null && items.length === 0 ? (
        <EmptyState icon="station" title={t('dev.none')} />
      ) : null}
      {items !== null && items.length > 0 ? (
        <section
          className="dev-grid"
          aria-label={t('dev.list_label', { center: `${center.name} (${center.center_code})` })}
        >
          {items.map((d) => (
            <StationCard key={d.device_id} device={d} timeZone={timeZone} />
          ))}
        </section>
      ) : null}
      {hasPermission('devices.manage') ? (
        <TestCardSection centerId={center.center_id} timeZone={timeZone} />
      ) : null}
      {enrolOpen ? (
        <EnrolPanel
          centerId={center.center_id}
          centerName={`${center.name} (${center.center_code})`}
          onClose={() => setEnrolOpen(false)}
          onEnrolled={(res) => {
            setEnrolOpen(false);
            setCode(res);
            void load();
          }}
        />
      ) : null}
      {code ? (
        <PairingCodeDialog
          label={code.device.label}
          code={code.pairing_code}
          expiresAt={code.pairing_expires_at}
          onClose={() => setCode(null)}
        />
      ) : null}
    </>
  );
}
