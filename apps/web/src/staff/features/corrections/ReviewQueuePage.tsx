import { useState } from 'react';
import { Link } from 'react-router';
import { sessionSchema, type Session } from '@bkl/contracts';
import { useCursorPagination } from '../../../shared/api/index.ts';
import { useFormat, useT } from '../../../shared/i18n/index.ts';
import { Button, Pagination, Table, useToast, type TableColumn } from '../../../shared/ui/index.ts';
import {
  correctionProblemText,
  FlagList,
  middayOf,
  OfflineCorrectionsNotice,
  StateBadge,
  useOnline,
} from './common.tsx';
import { CorrectionPanel, type SessionTarget } from './CorrectionPanel.tsx';
import { ResolvePanel } from './ResolvePanel.tsx';
import { useCorrectionResult } from './useCorrectionResult.ts';

/**
 * Unresolved visits queue (FR-056, DOC-019 R3): Incomplete and flagged visits, oldest first. Each
 * is resolved with a known departure time and its source, "departure unknown" (no duration),
 * confirmation that the record is right, or a void with a reason.
 */
export function ReviewQueuePage({ centerId, timeZone }: { centerId: string; timeZone: string }) {
  const t = useT();
  const f = useFormat(timeZone);
  const { show } = useToast();
  const online = useOnline();
  const page = useCursorPagination(
    `/centers/${encodeURIComponent(centerId)}/unresolved-visits`,
    sessionSchema,
  );
  const [resolving, setResolving] = useState<SessionTarget | null>(null);
  const [proposeVoid, setProposeVoid] = useState<SessionTarget | null>(null);
  const onSaved = useCorrectionResult(page.reload);

  const columns: TableColumn<Session>[] = [
    {
      key: 'name',
      header: t('hist.col.student'),
      isRowHeader: true,
      cell: (r) => <Link to={`/staff/history/sessions/${r.session_id}`}>{r.display_name}</Link>,
    },
    { key: 'date', header: t('hist.col.date'), cell: (r) => f.date(middayOf(r.business_date)) },
    { key: 'arrival', header: t('hist.col.arrival'), cell: (r) => f.time(r.arrival.time) },
    {
      key: 'departure',
      header: t('hist.col.departure'),
      cell: (r) => (r.departure ? f.time(r.departure.time) : t('common.no_data')),
    },
    { key: 'state', header: t('hist.col.state'), cell: (r) => <StateBadge state={r.state} /> },
    { key: 'flags', header: t('hist.col.flags'), cell: (r) => <FlagList flags={r.flags} /> },
    {
      key: 'actions',
      header: t('common.actions'),
      hideHeader: true,
      cell: (r) =>
        online ? (
          <Button variant="secondary" onClick={() => setResolving(r)}>
            {t('cday.resolve', { name: r.short_display_name })}
          </Button>
        ) : null,
    },
  ];

  return (
    <div className="cor-stack">
      <p>{t('review.intro')}</p>
      {!online ? <OfflineCorrectionsNotice /> : null}
      <Table
        caption={t('review.caption')}
        columns={columns}
        rows={page.items}
        rowKey={(r) => r.session_id}
        status={page.status}
        errorText={page.error ? correctionProblemText(t, page.error) : undefined}
        onRetry={page.reload}
        emptyText={t('cday.review_empty')}
      />
      <Pagination
        page={page.page}
        hasPrevious={page.hasPrevious}
        hasNext={page.hasNext}
        onPrevious={page.previous}
        onNext={page.next}
        busy={page.status === 'loading'}
      />
      <ResolvePanel
        open={resolving !== null}
        session={resolving}
        timeZone={timeZone}
        onClose={() => setResolving(null)}
        onResolved={(s) => {
          show({ message: t('cday.resolved', { name: s.display_name }) });
          page.reload();
        }}
        onReload={page.reload}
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
        onReload={page.reload}
      />
    </div>
  );
}
