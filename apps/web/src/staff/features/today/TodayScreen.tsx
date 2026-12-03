import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import type { ActivityItem, AttentionItem, PresentItem, SessionResolution } from '@bkl/contracts';
import { isProblem } from '../../../shared/api/index.ts';
import { useAuth } from '../../../app/providers/AuthProvider.tsx';
import { useCenter, useCenterTimeZone } from '../../../app/providers/CenterProvider.tsx';
import { useLiveSnapshot } from '../../../app/providers/LiveProvider.tsx';
import { useFormat, useT } from '../../../shared/i18n/index.ts';
import {
  Banner,
  Button,
  cx,
  EmptyState,
  PageHeader,
  Spinner,
  useAnnounce,
  useToast,
} from '../../../shared/ui/index.ts';
import { ActivityFeed } from './ActivityFeed.tsx';
import { todayApi } from './api.ts';
import { InCenterNow } from './InCenterNow.tsx';
import { dayInstant, type FixAction } from './model.ts';
import { NeedsAttention } from './NeedsAttention.tsx';
import { RepeatPanel } from './RepeatPanel.tsx';
import { ResolvePanel } from './ResolvePanel.tsx';
import { StatusStrip } from './StatusStrip.tsx';
import { useNow, useToday } from './useToday.ts';
import './today.css';

/**
 * Staff Today screen (S-02, W10; FR-036..FR-040, UX-010, UX-012, UX-015, UX-021, FR-100,
 * NFR-073): four zones in fixed order - status strip, Needs attention, In the center now, Recent
 * activity. Live events refresh the zones in place and are announced politely; nothing ever pops
 * up (UX-015). Edits open in a side panel so the lists stay visible. When data is Stale or Offline
 * the zones are greyed and say so (the shell shows the stale/offline banner).
 */

type Panel =
  | { type: 'resolve'; sessionId: string; preset?: SessionResolution }
  | { type: 'repeat'; item: AttentionItem }
  | null;

function mergeById<T>(base: readonly T[], extra: readonly T[], id: (x: T) => string): T[] {
  const seen = new Set(base.map(id));
  return [...base, ...extra.filter((x) => !seen.has(id(x)))];
}

export function TodayScreen({ centerId }: { centerId: string }) {
  const t = useT();
  const timeZone = useCenterTimeZone();
  const f = useFormat(timeZone);
  const { hasPermission, hasAnyPermission } = useAuth();
  const live = useLiveSnapshot();
  const announce = useAnnounce();
  const toast = useToast();
  const navigate = useNavigate();
  const now = useNow(30_000);
  const [panel, setPanel] = useState<Panel>(null);
  const [showRejected, setShowRejected] = useState(true);
  const [moreActivity, setMoreActivity] = useState<{
    items: ActivityItem[];
    cursor: string | null;
  } | null>(null);
  const [moreAttention, setMoreAttention] = useState<{
    items: AttentionItem[];
    cursor: string | null;
  } | null>(null);
  const [loadingMore, setLoadingMore] = useState<'activity' | 'attention' | null>(null);

  const onNewActivity = useCallback(
    (items: ActivityItem[]) => {
      const first = items[0];
      if (items.length === 1 && first) {
        const time = f.time(first.at);
        const name = first.short_display_name ?? first.display_name;
        if (first.kind === 'arrival' && name) announce(t('tdy.announce.arrival', { name, time }));
        else if (first.kind === 'departure' && name)
          announce(t('tdy.announce.departure', { name, time }));
        else announce(t('tdy.announce.other', { time }));
      } else if (items.length > 1) {
        announce(t('tdy.announce.many', { n: f.number(items.length) }));
      }
    },
    [announce, f, t],
  );

  const { data, status, refresh } = useToday(centerId, onNewActivity);
  const businessDate = data?.business_date ?? null;

  useEffect(() => {
    setPanel(null);
    setMoreActivity(null);
    setMoreAttention(null);
  }, [centerId]);

  // A new attendance day (the screen stayed open past midnight at the center): older pages loaded
  // with "Show older" belong to the previous day and are dropped, never merged into today's lists.
  useEffect(() => {
    setMoreActivity(null);
    setMoreAttention(null);
  }, [businessDate]);

  const stationLabels = useMemo(() => {
    const m = new Map<string, string>();
    for (const s of data?.status_strip.stations ?? []) m.set(s.device_id, s.label);
    return m;
  }, [data]);

  if (status === 'loading' && !data) {
    return (
      <>
        <PageHeader title={t('stf.nav.today')} />
        <Spinner label={t('common.loading')} />
      </>
    );
  }
  if (!data) {
    return (
      <>
        <PageHeader title={t('stf.nav.today')} />
        <Banner
          tone="danger"
          icon="alert-circle"
          live="alert"
          action={
            <Button variant="secondary" onClick={() => void refresh().catch(() => undefined)}>
              {t('common.retry')}
            </Button>
          }
        >
          {t('tdy.load_failed')}
        </Banner>
      </>
    );
  }

  const greyed = live.freshness === 'stale' || live.freshness === 'offline';
  const attentionItems = mergeById(
    data.needs_attention.items,
    moreAttention?.items ?? [],
    (a) => a.item_key,
  );
  const attentionCursor = moreAttention ? moreAttention.cursor : data.needs_attention.next_cursor;
  const activityItems = mergeById(
    data.recent_activity.items,
    moreActivity?.items ?? [],
    (a) => a.activity_id,
  );
  const activityCursor = moreActivity ? moreActivity.cursor : data.recent_activity.next_cursor;

  async function loadMore(which: 'activity' | 'attention') {
    setLoadingMore(which);
    try {
      if (which === 'activity' && activityCursor) {
        const page = await todayApi.activity(centerId, {
          cursor: activityCursor,
          includeRejected: true,
        });
        setMoreActivity((m) => ({
          items: [...(m?.items ?? []), ...page.items],
          cursor: page.next_cursor,
        }));
      } else if (which === 'attention' && attentionCursor) {
        const page = await todayApi.attention(centerId, { cursor: attentionCursor });
        setMoreAttention((m) => ({
          items: [...(m?.items ?? []), ...page.items],
          cursor: page.next_cursor,
        }));
      }
    } catch (e: unknown) {
      toast.show({ message: isProblem(e) ? t(e.messageKey) : t('err.unknown'), tone: 'danger' });
    } finally {
      setLoadingMore(null);
    }
  }

  function onFix(item: AttentionItem, action: FixAction) {
    switch (action) {
      case 'station':
        if (item.device_id) void navigate(`/staff/devices/${item.device_id}`);
        return;
      case 'resolve':
        if (item.session_id)
          setPanel({
            type: 'resolve',
            sessionId: item.session_id,
            ...(item.fix === 'check_out' ? { preset: 'departure_known' as const } : {}),
          });
        return;
      case 'repeat':
        setPanel({ type: 'repeat', item });
        return;
      case 'student':
        void navigate(item.student_id ? `/staff/students/${item.student_id}` : '/staff/students');
        return;
      case 'approval':
        void navigate('/staff/corrections/approvals');
        return;
      case 'acknowledge':
        return;
    }
  }

  const afterChange = () => {
    setMoreAttention(null);
    void refresh().catch(() => undefined);
  };

  return (
    <>
      <PageHeader
        title={t('stf.nav.today')}
        description={t('tdy.business_date', {
          date: f.date(dayInstant(data.business_date, timeZone)),
        })}
        actions={
          hasPermission('attendance.day_close') ? (
            <Button variant="secondary" icon="calendar" onClick={() => void navigate('close-day')}>
              {t('tdy.close_day')}
            </Button>
          ) : null
        }
      />
      <div className={cx('tdy-layout', panel && 'has-panel')}>
        <StatusStrip
          stationState={data.status_strip.station_state}
          stations={data.status_strip.stations}
          unsentCount={data.status_strip.unsent_count}
          presentCount={data.status_strip.present_count}
          attentionCount={data.status_strip.attention_count}
          freshness={live.enabled ? live.freshness : null}
          updatedAt={live.lastUpdatedAt}
          timeZone={timeZone}
          canOpenStations={hasPermission('devices.read')}
          incompleteRecords={
            hasPermission('students.read')
              ? (data.status_strip.incomplete_records_count ?? null)
              : null
          }
          canOpenStudents={hasPermission('students.read')}
        />
        {greyed ? <p className="tdy-greyed-note">{t('tdy.greyed')}</p> : null}
        <div className={cx('tdy-zones', greyed && 'is-greyed')}>
          <NeedsAttention
            centerId={centerId}
            items={attentionItems}
            count={data.needs_attention.count}
            hasMore={attentionCursor !== null}
            loadingMore={loadingMore === 'attention'}
            onLoadMore={() => void loadMore('attention')}
            timeZone={timeZone}
            hasAnyPermission={hasAnyPermission}
            stationLabel={(id) => stationLabels.get(id) ?? null}
            onFix={onFix}
            onChanged={afterChange}
          />
          <div className="tdy-lower">
            <InCenterNow
              items={data.in_center_now.items}
              count={data.in_center_now.count}
              now={now}
              timeZone={timeZone}
              canCheckOut={hasPermission('attendance.day_close')}
              canOpenStudent={hasPermission('students.read')}
              onCheckOut={(p: PresentItem) =>
                setPanel({ type: 'resolve', sessionId: p.session_id, preset: 'departure_known' })
              }
            />
            <ActivityFeed
              items={activityItems}
              showRejected={showRejected}
              onShowRejectedChange={setShowRejected}
              hasMore={activityCursor !== null}
              loadingMore={loadingMore === 'activity'}
              onLoadMore={() => void loadMore('activity')}
              timeZone={timeZone}
              canOpenVisit={hasPermission('attendance.read')}
            />
          </div>
        </div>
      </div>
      {panel?.type === 'resolve' ? (
        <ResolvePanel
          key={panel.sessionId}
          sessionId={panel.sessionId}
          preset={panel.preset}
          timeZone={timeZone}
          onClose={() => setPanel(null)}
          onSaved={() => {
            setPanel(null);
            afterChange();
          }}
        />
      ) : null}
      {panel?.type === 'repeat' ? (
        <RepeatPanel
          key={panel.item.item_key}
          item={panel.item}
          timeZone={timeZone}
          onClose={() => setPanel(null)}
          onSaved={() => {
            setPanel(null);
            afterChange();
          }}
        />
      ) : null}
    </>
  );
}

/** Today for a center, or the empty state when the user has no center. */
export function TodayRoute() {
  const t = useT();
  const { center } = useCenter();
  if (!center) {
    return (
      <>
        <PageHeader title={t('stf.nav.today')} />
        <EmptyState icon="building" title={t('shell.no_center')} />
      </>
    );
  }
  return <TodayScreen key={center.center_id} centerId={center.center_id} />;
}
