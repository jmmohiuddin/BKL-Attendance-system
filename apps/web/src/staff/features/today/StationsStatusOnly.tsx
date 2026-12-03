import { useCallback, useEffect, useState } from 'react';
import type { CenterStationsResponse, Device } from '@bkl/contracts';
import { AbortedError } from '../../../shared/api/index.ts';
import { useAuth } from '../../../app/providers/AuthProvider.tsx';
import { useCenterTimeZone } from '../../../app/providers/CenterProvider.tsx';
import { useT } from '../../../shared/i18n/index.ts';
import { Banner, Button, PageHeader, Spinner } from '../../../shared/ui/index.ts';
import { todayApi } from './api.ts';
import { StatusStrip, type StripStationState } from './StatusStrip.tsx';
import './today.css';

/**
 * Today for roles with station status only (DOC-008 §8: Technical Administrator "Today: Status
 * only"; permission `stations.status` without `today.view`): the status strip from
 * GET /centers/{id}/stations, refreshed every 30 s (the live stream needs `today.view`). No student
 * data is requested or shown.
 */
export const STATUS_ONLY_POLL_MS = 30_000;

/**
 * Worst station wins (same rule as the server's status strip, live/today.ts; station conditions
 * in the attention queue are not visible to this role).
 */
export function stripStateOf(stations: readonly Device[]): StripStationState {
  const current = stations.filter((s) => s.status === 'active');
  if (current.length === 0) return 'no_station';
  if (current.some((s) => s.connection !== 'online')) return 'not_connected';
  const problem = new Set(['not_ready', 'not_detected', 'degraded', 'disconnected']);
  if (current.some((s) => problem.has(s.scanner_status))) return 'attention';
  return 'ok';
}

export function StationsStatusOnly({ centerId }: { centerId: string }) {
  const t = useT();
  const timeZone = useCenterTimeZone();
  const { hasPermission } = useAuth();
  const [data, setData] = useState<CenterStationsResponse | null>(null);
  const [failed, setFailed] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const res = await todayApi.stations(centerId, signal);
        setData(res);
        setFailed(false);
        setUpdatedAt(Date.now());
      } catch (e: unknown) {
        if (e instanceof AbortedError) return;
        setFailed(true);
      }
    },
    [centerId],
  );

  useEffect(() => {
    const c = new AbortController();
    void load(c.signal);
    const timer = setInterval(() => void load(c.signal), STATUS_ONLY_POLL_MS);
    return () => {
      c.abort();
      clearInterval(timer);
    };
  }, [load]);

  return (
    <>
      <PageHeader title={t('stf.nav.today')} description={t('tdy.status_only')} />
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
          {t('tdy.load_failed')}
        </Banner>
      ) : null}
      {data ? (
        <StatusStrip
          stationState={stripStateOf(data.items)}
          stations={data.items}
          unsentCount={data.unsent_count}
          presentCount={null}
          attentionCount={null}
          freshness={null}
          updatedAt={updatedAt}
          timeZone={timeZone}
          canOpenStations={hasPermission('devices.read')}
        />
      ) : failed ? null : (
        <Spinner label={t('common.loading')} />
      )}
    </>
  );
}
