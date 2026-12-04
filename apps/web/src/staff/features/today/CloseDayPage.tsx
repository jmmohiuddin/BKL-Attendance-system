import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import type { AttentionItem, PresentItem, Session } from '@bkl/contracts';
import { AbortedError } from '../../../shared/api/index.ts';
import { useAuth } from '../../../app/providers/AuthProvider.tsx';
import { useCenter, useCenterTimeZone } from '../../../app/providers/CenterProvider.tsx';
import { useLiveEvents, useLiveResync } from '../../../app/providers/LiveProvider.tsx';
import { useFormat, useT } from '../../../shared/i18n/index.ts';
import {
  Badge,
  Banner,
  Button,
  EmptyState,
  Icon,
  PageHeader,
  Spinner,
  Table,
  type TableColumn,
} from '../../../shared/ui/index.ts';
import { todayApi } from './api.ts';
import { ResolvePanel } from './ResolvePanel.tsx';
import { useNow } from './useToday.ts';
import './today.css';

/**
 * Close the day (S-03, W23; FR-055, FR-056, BR-ATT-015, TC-STF-005): before staff leave, every
 * child still in the center is checked out or explained. Each child is resolved individually -
 * known departure (with its source), departure unknown, or left for the review queue with a reason
 * (recorded by the server and flagged Needs review now; it becomes Incomplete at the day close; no
 * time is invented). Visits already waiting for review and today's unknown codes are listed too,
 * with a clear count of what remains.
 */

interface CloseDayData {
  present: PresentItem[];
  review: Session[];
  unknownCodes: AttentionItem[];
}

/** Upper bound on pages followed for one list (200 rows a page). */
const MAX_PAGES = 25;

/** Every page of a cursor-paged list, so the remaining count is never a silent first-page count. */
async function allPages<T>(
  fetchPage: (cursor: string | null) => Promise<{ items: T[]; next_cursor: string | null }>,
): Promise<T[]> {
  const all: T[] = [];
  let cursor: string | null = null;
  let pages = 0;
  do {
    const page = await fetchPage(cursor);
    all.push(...page.items);
    cursor = page.next_cursor;
    pages += 1;
  } while (cursor && pages < MAX_PAGES);
  return all;
}

async function loadCloseDay(centerId: string, signal?: AbortSignal): Promise<CloseDayData> {
  const [present, unresolved, unknown] = await Promise.all([
    todayApi.present(centerId, signal),
    allPages((cursor) => todayApi.unresolved(centerId, { cursor }, signal)),
    allPages((cursor) =>
      todayApi.attention(centerId, { kind: 'unknown_code', limit: 200, cursor }, signal),
    ),
  ]);
  const presentIds = new Set(present.items.map((p) => p.session_id));
  return {
    present: present.items,
    // An open visit already listed as "still in the center" is not counted twice.
    review: unresolved.filter((s) => !presentIds.has(s.session_id)),
    unknownCodes: unknown,
  };
}

export function CloseDayPage() {
  const t = useT();
  const { center } = useCenter();
  const { hasPermission } = useAuth();
  const timeZone = useCenterTimeZone();
  const f = useFormat(timeZone);
  const now = useNow(30_000);
  const [data, setData] = useState<CloseDayData | null>(null);
  const [failed, setFailed] = useState(false);
  const [panel, setPanel] = useState<string | null>(null);
  // Only a role that may close the day loads the lists (no requests that would be refused).
  const centerId = hasPermission('attendance.day_close') ? (center?.center_id ?? null) : null;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Only the newest load writes the lists (a live-event reload for a previous center must not).
  const seq = useRef(0);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!centerId) return;
      const mine = ++seq.current;
      try {
        const next = await loadCloseDay(centerId, signal);
        if (mine !== seq.current) return;
        setData(next);
        setFailed(false);
      } catch (e: unknown) {
        if (e instanceof AbortedError || mine !== seq.current) return;
        setFailed(true);
        throw e;
      }
    },
    [centerId],
  );

  useEffect(() => {
    setData(null);
    setPanel(null);
    const c = new AbortController();
    load(c.signal).catch(() => undefined);
    return () => {
      c.abort();
      if (timer.current) clearTimeout(timer.current);
    };
  }, [load]);

  useLiveEvents(() => {
    if (timer.current) return;
    timer.current = setTimeout(() => {
      timer.current = null;
      load().catch(() => undefined);
    }, 300);
  });
  useLiveResync((signal) => load(signal));

  if (!center) {
    return <EmptyState icon="building" title={t('shell.no_center')} />;
  }
  if (!hasPermission('attendance.day_close')) {
    return (
      <>
        <PageHeader title={t('tdy.close_day')} />
        <EmptyState icon="lock" title={t('tdy.close.no_permission')} />
      </>
    );
  }

  // FR-055: a child still in the center counts as resolved once it is checked out, marked
  // departure unknown or in the review queue (left for review with a reason, or flagged Needs
  // review); it stays listed with an "In review queue" badge.
  const remaining = data
    ? data.present.filter((p) => !p.flags.includes('needs_review')).length + data.review.length
    : 0;

  const presentColumns: TableColumn<PresentItem>[] = [
    { key: 'name', header: t('tdy.col.name'), isRowHeader: true, cell: (p) => p.display_name },
    { key: 'arrived', header: t('tdy.col.arrived'), cell: (p) => f.time(p.arrived_at) },
    {
      key: 'so_far',
      header: t('tdy.col.so_far'),
      cell: (p) => f.elapsed(p.arrived_at, Math.max(now, Date.parse(p.arrived_at))),
    },
    {
      key: 'flags',
      header: t('tdy.col.flags'),
      cell: (p) => (
        <span className="tdy-flags">
          {p.presence_uncertain ? (
            <Badge tone="attention">{t('stf.flag.presence_uncertain')}</Badge>
          ) : null}
          {p.flags.includes('needs_review') ? (
            <Badge tone="neutral" icon={null}>
              {t('tdy.close.in_review')}
            </Badge>
          ) : null}
        </span>
      ),
    },
    {
      key: 'actions',
      header: t('common.actions'),
      hideHeader: true,
      align: 'end',
      cell: (p) => (
        <Button
          variant="row"
          onClick={() => setPanel(p.session_id)}
          aria-label={`${t('tdy.action.resolve')}: ${p.display_name}`}
        >
          {t('tdy.action.resolve')}
        </Button>
      ),
    },
  ];

  const reviewColumns: TableColumn<Session>[] = [
    { key: 'name', header: t('tdy.col.name'), isRowHeader: true, cell: (s) => s.display_name },
    { key: 'arrived', header: t('tdy.col.arrived'), cell: (s) => f.time(s.arrival.time) },
    { key: 'state', header: t('res.state'), cell: (s) => t(`stf.session.${s.state}`) },
    {
      key: 'flags',
      header: t('tdy.col.flags'),
      cell: (s) => (
        <span className="tdy-flags">
          {s.flags.map((fl) => (
            <Badge key={fl} tone="neutral" icon={null}>
              {t(`stf.flag.${fl}`)}
            </Badge>
          ))}
        </span>
      ),
    },
    {
      key: 'actions',
      header: t('common.actions'),
      hideHeader: true,
      align: 'end',
      cell: (s) => (
        <Button
          variant="row"
          onClick={() => setPanel(s.session_id)}
          aria-label={`${t('tdy.action.resolve')}: ${s.display_name}`}
        >
          {t('tdy.action.resolve')}
        </Button>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title={t('tdy.close_day')}
        description={t('tdy.close.intro')}
        actions={
          <Link className="tdy-link" to="/staff/today">
            {t('tdy.close.back')}
          </Link>
        }
      />
      {failed ? (
        <Banner
          tone="danger"
          icon="alert-circle"
          action={
            <Button variant="secondary" onClick={() => void load().catch(() => undefined)}>
              {t('common.retry')}
            </Button>
          }
        >
          {t('tdy.load_failed')}
        </Banner>
      ) : null}
      {!data && !failed ? <Spinner label={t('common.loading')} /> : null}
      {data ? (
        <div className="tdy-close">
          <p className="tdy-close__count" role="status">
            <Icon name={remaining === 0 ? 'check' : 'warning'} size={20} />
            {remaining === 0
              ? t('tdy.close.all_done')
              : t('tdy.close.remaining', { n: f.number(remaining) })}
          </p>
          <section className="tdy-zone" aria-labelledby="tdy-close-here">
            <h2 id="tdy-close-here" className="tdy-zone__title">
              {t('tdy.close.still_here')}
              <span className="tdy-count">{f.number(data.present.length)}</span>
            </h2>
            <p className="tdy-muted">{t('tdy.close.leave_hint')}</p>
            <Table
              caption={t('tdy.close.still_here')}
              columns={presentColumns}
              rows={data.present}
              rowKey={(p) => p.session_id}
              emptyText={t('tdy.present.none')}
            />
          </section>
          <section className="tdy-zone" aria-labelledby="tdy-close-review">
            <h2 id="tdy-close-review" className="tdy-zone__title">
              {t('tdy.close.to_review')}
              <span className="tdy-count">{f.number(data.review.length)}</span>
            </h2>
            <Table
              caption={t('tdy.close.to_review')}
              columns={reviewColumns}
              rows={data.review}
              rowKey={(s) => s.session_id}
              emptyText={t('tdy.attn.none')}
            />
          </section>
          <section className="tdy-zone" aria-labelledby="tdy-close-unknown">
            <h2 id="tdy-close-unknown" className="tdy-zone__title">
              {t('tdy.close.unknown_codes')}
              <span className="tdy-count">{f.number(data.unknownCodes.length)}</span>
            </h2>
            {data.unknownCodes.length === 0 ? (
              <p className="tdy-empty">
                <Icon name="check" size={16} />
                {t('tdy.close.unknown_none')}
              </p>
            ) : (
              <ul className="tdy-close__codes">
                {data.unknownCodes.map((u) => (
                  <li key={u.item_key}>
                    <span>
                      {t('tdy.attn.code', { code: u.value_masked ?? '' })} · {f.time(u.raised_at)}
                    </span>
                    {hasPermission('students.read') ? (
                      <Link className="tdy-link" to="/staff/students">
                        {t('tdy.attn.fix.review_scan')}
                      </Link>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      ) : null}
      {panel ? (
        <ResolvePanel
          key={panel}
          sessionId={panel}
          timeZone={timeZone}
          onClose={() => setPanel(null)}
          onSaved={() => {
            setPanel(null);
            load().catch(() => undefined);
          }}
        />
      ) : null}
    </>
  );
}
