import { useCallback, useState } from 'react';
import { Link } from 'react-router';
import type { PresentItem, ScanLogItem, Session, SessionResolution } from '@bkl/contracts';
import { useAuth } from '../../../app/providers/AuthProvider.tsx';
import { useFormat, useT } from '../../../shared/i18n/index.ts';
import {
  Banner,
  Button,
  Card,
  Spinner,
  Table,
  useToast,
  type TableColumn,
} from '../../../shared/ui/index.ts';
import { useResource } from '../admin/common.tsx';
import { attendanceApi } from './api.ts';
import {
  correctionProblemText,
  FlagList,
  middayOf,
  OfflineCorrectionsNotice,
  StateBadge,
  todayIn,
  useOnline,
} from './common.tsx';
import { CorrectionPanel, type SessionTarget } from './CorrectionPanel.tsx';
import { presentTarget, ResolvePanel } from './ResolvePanel.tsx';
import { useCorrectionResult } from './useCorrectionResult.ts';

/**
 * Close the day (DOC-009 W23; FR-055, FR-056, BR-ATT-015, UX-023, TC-STF-005): before staff leave,
 * every child still marked present is checked out (known time with its source), marked "departure
 * unknown", or deliberately left for the review queue; the count of what remains is always
 * visible. Visits already waiting for review and today's unknown codes are listed below. At the
 * day-close time any visit still open becomes Incomplete with no time invented (FR-054).
 */
export function CloseDayPage({ centerId, timeZone }: { centerId: string; timeZone: string }) {
  const t = useT();
  const f = useFormat(timeZone);
  const { hasPermission } = useAuth();
  const { show } = useToast();
  const online = useOnline();
  const today = todayIn(timeZone);
  const present = useResource(`present:${centerId}`, (signal) =>
    attendanceApi.present(centerId, signal),
  );
  const review = useResource(`review:${centerId}`, (signal) =>
    attendanceApi.unresolved(centerId, { limit: 200 }, signal),
  );
  const unknown = useResource(
    hasPermission('attendance.read') ? `unknown:${centerId}:${today}` : null,
    (signal) =>
      attendanceApi.scans(centerId, { date: today, outcome: 'unknown', limit: 200 }, signal),
  );
  const [left, setLeft] = useState<ReadonlySet<string>>(new Set());
  const [resolving, setResolving] = useState<{
    session: SessionTarget;
    initial?: SessionResolution;
  } | null>(null);
  const [proposeVoid, setProposeVoid] = useState<SessionTarget | null>(null);

  const reloadPresent = present.reload;
  const reloadReview = review.reload;
  const reloadAll = useCallback(() => {
    reloadPresent();
    reloadReview();
  }, [reloadPresent, reloadReview]);
  const onSaved = useCorrectionResult(reloadAll);

  const presentItems = present.data?.items ?? [];
  const stillHere = presentItems.filter((p) => !left.has(p.session_id));
  const reviewItems = review.data?.items ?? [];
  const remaining = stillHere.length;

  const resolved = (s: Session) => {
    show({ message: t('cday.resolved', { name: s.display_name }) });
    reloadAll();
  };

  const presentColumns: TableColumn<PresentItem>[] = [
    { key: 'name', header: t('hist.col.student'), isRowHeader: true, cell: (r) => r.display_name },
    { key: 'arrived', header: t('hist.col.arrival'), cell: (r) => f.time(r.arrived_at) },
    { key: 'flags', header: t('hist.col.flags'), cell: (r) => <FlagList flags={r.flags} /> },
    {
      key: 'actions',
      header: t('common.actions'),
      hideHeader: true,
      cell: (r) =>
        online ? (
          <div className="cor-item__actions">
            <Button
              variant="primary"
              onClick={() =>
                setResolving({
                  session: presentTarget(r, centerId, timeZone),
                  initial: 'departure_known',
                })
              }
            >
              {t('cday.add_departure', { name: r.short_display_name })}
            </Button>
            <Button
              variant="secondary"
              onClick={() =>
                setResolving({
                  session: presentTarget(r, centerId, timeZone),
                  initial: 'departure_unknown',
                })
              }
            >
              {t('cday.mark_unknown')}
            </Button>
            <Button
              variant="row"
              onClick={() => setLeft((s) => new Set([...s, r.session_id]))}
            >
              {t('cday.leave')}
            </Button>
          </div>
        ) : null,
    },
  ];

  const reviewColumns: TableColumn<Session>[] = [
    {
      key: 'name',
      header: t('hist.col.student'),
      isRowHeader: true,
      cell: (r) => (
        <Link to={`/staff/history/sessions/${r.session_id}`}>{r.display_name}</Link>
      ),
    },
    { key: 'date', header: t('hist.col.date'), cell: (r) => f.date(middayOf(r.business_date)) },
    { key: 'arrival', header: t('hist.col.arrival'), cell: (r) => f.time(r.arrival.time) },
    { key: 'state', header: t('hist.col.state'), cell: (r) => <StateBadge state={r.state} /> },
    { key: 'flags', header: t('hist.col.flags'), cell: (r) => <FlagList flags={r.flags} /> },
    {
      key: 'actions',
      header: t('common.actions'),
      hideHeader: true,
      cell: (r) =>
        online ? (
          <Button variant="secondary" onClick={() => setResolving({ session: r })}>
            {t('cday.resolve', { name: r.short_display_name })}
          </Button>
        ) : null,
    },
  ];

  const unknownColumns: TableColumn<ScanLogItem>[] = [
    { key: 'time', header: t('hist.col.time'), isRowHeader: true, cell: (r) => f.time(r.occurred_at, true) },
    { key: 'code', header: t('hist.col.code'), cell: (r) => <span className="cor-mono">{r.value_masked}</span> },
    {
      key: 'investigate',
      header: t('common.actions'),
      hideHeader: true,
      cell: () => (
        <Link to={`/staff/history?tab=activity&kind=rejected_scan&from=${today}&to=${today}`}>
          {t('cday.investigate')}
        </Link>
      ),
    },
  ];

  if (present.status === 'loading' && !present.data) return <Spinner />;

  return (
    <div className="cor-stack">
      <p>{t('cday.intro')}</p>
      {!online ? <OfflineCorrectionsNotice /> : null}
      {present.error ? (
        <Banner tone="danger" icon="alert-circle" live="alert" title={t('cday.load_failed')}>
          {correctionProblemText(t, present.error)}
        </Banner>
      ) : null}
      <div role="status" aria-live="polite">
        {remaining === 0 ? (
          <Banner tone="success" live="off" title={t('cday.all_done')}>
            {left.size > 0 ? t('cday.left_count', { n: left.size }) : null}
          </Banner>
        ) : (
          <p className="cor-count">{t('cday.remaining', { n: remaining })}</p>
        )}
      </div>

      <Card title={t('cday.still_here')}>
        <Table
          caption={t('cday.still_here')}
          columns={presentColumns}
          rows={stillHere}
          rowKey={(r) => r.session_id}
          status={present.status === 'error' ? 'error' : 'ready'}
          onRetry={present.reload}
          emptyText={t('cday.nobody_here')}
        />
        {left.size > 0 ? (
          <p className="cor-muted">
            {t('cday.left_hint', { n: left.size })}{' '}
            <Button variant="row" onClick={() => setLeft(new Set())}>
              {t('cday.show_left')}
            </Button>
          </p>
        ) : null}
      </Card>

      <Card title={t('cday.to_review', { n: reviewItems.length })}>
        <Table
          caption={t('cday.to_review', { n: reviewItems.length })}
          columns={reviewColumns}
          rows={reviewItems}
          rowKey={(r) => r.session_id}
          status={review.status}
          errorText={review.error ? correctionProblemText(t, review.error) : undefined}
          onRetry={review.reload}
          emptyText={t('cday.review_empty')}
        />
      </Card>

      {unknown.status !== 'loading' || unknown.data ? (
        <Card title={t('cday.unknown_codes')}>
          <Table
            caption={t('cday.unknown_codes')}
            columns={unknownColumns}
            rows={unknown.data?.items ?? []}
            rowKey={(r) => r.scan_id}
            status={unknown.status}
            onRetry={unknown.reload}
            emptyText={t('cday.unknown_none')}
          />
        </Card>
      ) : null}

      <ResolvePanel
        open={resolving !== null}
        session={resolving?.session ?? null}
        initial={resolving?.initial}
        timeZone={timeZone}
        onClose={() => setResolving(null)}
        onResolved={resolved}
        onReload={reloadAll}
        onProposeVoid={setProposeVoid}
      />
      <CorrectionPanel
        open={proposeVoid !== null}
        mode="void"
        centerId={centerId}
        timeZone={timeZone}
        session={proposeVoid}
        onClose={() => setProposeVoid(null)}
        onSaved={onSaved}
        onReload={reloadAll}
      />
    </div>
  );
}
