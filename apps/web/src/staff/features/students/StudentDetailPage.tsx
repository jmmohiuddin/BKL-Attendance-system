import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import type { Center, Program, StudentDetail } from '@bkl/contracts';
import { isProblem } from '../../../shared/api/index.ts';
import { useFormat, useT } from '../../../shared/i18n/index.ts';
import {
  Banner,
  Button,
  Card,
  EmptyState,
  PageHeader,
  Skeleton,
  Table,
  useToast,
} from '../../../shared/ui/index.ts';
import { useAuth } from '../../../app/providers/AuthProvider.tsx';
import { useCenter } from '../../../app/providers/CenterProvider.tsx';
import { LoadError, useResource } from '../admin/common.tsx';
import { loadCenters, loadPrograms, studentsApi } from './api.ts';
import { CodesCard } from './CodesCard.tsx';
import { EnrollmentsCard } from './EnrollmentsCard.tsx';
import { READINESS_KEY, StudentStatusBadge, useCenterNames } from './labels.tsx';
import { SymbolName } from './symbols.tsx';
import {
  EditStudentPanel,
  MergeDialog,
  STATUS_MOVES,
  StatusDialog,
  TransferDialog,
} from './StudentDialogs.tsx';

/**
 * Student profile (W13): identity, scan readiness, programs, center history and codes in one
 * place. Actions follow the user's permissions (deny by default, FR-072); the server re-checks
 * every change and answers 404 for students outside the user's centers.
 */

type Open = 'edit' | 'status' | 'transfer' | 'merge' | null;

export function StudentDetailPage() {
  const { id = '' } = useParams();
  const t = useT();
  const { show } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const { hasPermission } = useAuth();
  const { centers: myCenters } = useCenter();
  const res = useResource(id, (signal) => studentsApi.get(id, signal));
  const programs = useResource<Program[]>('programs', (signal) => loadPrograms(signal));
  const canTransfer = hasPermission('students.transfer');
  const allCenters = useResource<Center[]>(canTransfer ? 'centers' : null, (signal) =>
    loadCenters(signal),
  );
  const centerName = useCenterNames(allCenters.data ?? []);
  const [open, setOpen] = useState<Open>(null);
  // "Save and link a code" opens the link dialog once for the student just added. The request is
  // taken from the history entry once and cleared, so a reload or Back does not open it again.
  const [linkFor] = useState(() =>
    (location.state as { linkCode?: boolean } | null)?.linkCode === true ? id : null,
  );
  useEffect(() => {
    if ((location.state as { linkCode?: boolean } | null)?.linkCode === true) {
      void navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
    }
  }, [location.state, location.pathname, location.search, navigate]);
  const linkRequested = linkFor === id;

  const student = res.data;
  const tz =
    myCenters.find((c) => c.center_id === student?.home_center_id)?.time_zone ?? 'Asia/Dhaka';
  const f = useFormat(tz);

  if (res.status === 'loading' && !student) {
    return (
      <div aria-busy="true">
        <PageHeader title={t('stf.nav.students')} />
        <Skeleton lines={6} />
      </div>
    );
  }
  if (res.status === 'error' && !student) {
    if (isProblem(res.error, 'not-found')) {
      return (
        <>
          <PageHeader title={t('stf.nav.students')} />
          <EmptyState
            icon="students"
            title={t('stu.not_found')}
            body={t('stu.not_found_body')}
            action={<Link to="/staff/students">{t('stu.back_to_list')}</Link>}
          />
        </>
      );
    }
    return (
      <>
        <PageHeader title={t('stf.nav.students')} />
        <LoadError error={res.error} onRetry={res.reload} />
      </>
    );
  }
  if (!student) return null;

  const saved = (s: StudentDetail, message = t('common.saved')) => {
    setOpen(null);
    res.setData(s);
    show({ message });
  };
  const reload = () => {
    setOpen(null);
    res.reload();
  };

  const canWrite = hasPermission('students.write') && student.status !== 'merged';
  const canMerge = hasPermission('students.merge') && student.status !== 'merged';
  const canMove = canTransfer && student.status !== 'merged' && student.home_center_id !== null;
  const moves = STATUS_MOVES[student.status] ?? [];

  return (
    <div className="adm-stack">
      <p>
        <Link to="/staff/students">{t('stu.back_to_list')}</Link>
      </p>
      <PageHeader
        title={student.display_name}
        description={
          <>
            {student.display_name_alt ? <span>{student.display_name_alt} · </span> : null}
            <StudentStatusBadge status={student.status} />
          </>
        }
        actions={
          <div className="adm-actions">
            {canWrite ? (
              <Button variant="secondary" onClick={() => setOpen('edit')}>
                {t('stu.edit.action')}
              </Button>
            ) : null}
            {canWrite && moves.length > 0 ? (
              <Button variant="secondary" onClick={() => setOpen('status')}>
                {t('stu.status_change.action')}
              </Button>
            ) : null}
            {canMove ? (
              <Button variant="secondary" onClick={() => setOpen('transfer')}>
                {t('stu.transfer.action')}
              </Button>
            ) : null}
            {canMerge ? (
              <Button variant="secondary" onClick={() => setOpen('merge')}>
                {t('stu.merge.action')}
              </Button>
            ) : null}
          </div>
        }
      />

      {student.status === 'merged' && student.merged_into ? (
        <Banner tone="info" title={t('stu.merged_title')}>
          <Link to={`/staff/students/${student.merged_into}`}>{t('stu.merged_open')}</Link>
        </Banner>
      ) : student.scan_readiness.ready ? (
        <Banner tone="success" icon="check" title={t('stu.readiness.ready')} />
      ) : (
        <Banner tone="attention" icon="warning" title={t('stu.readiness.not_ready')}>
          <ul>
            {student.scan_readiness.issues.map((i) => (
              <li key={i}>{t(READINESS_KEY[i])}</li>
            ))}
          </ul>
        </Banner>
      )}

      <div className="adm-grid">
        <Card title={t('stu.profile')}>
          <dl className="adm-dl">
            <dt>{t('stu.field.name')}</dt>
            <dd>{student.display_name}</dd>
            <dt>{t('stu.field.name_alt')}</dt>
            <dd>{student.display_name_alt ?? t('common.no_data')}</dd>
            <dt>{t('stu.field.short')}</dt>
            <dd>{student.short_display_name}</dd>
            <dt>{t('stu.field.symbol')}</dt>
            <dd>
              {student.symbol ? <SymbolName symbol={student.symbol} /> : t('stu.symbol.none')}
            </dd>
            <dt>{t('stu.field.number')}</dt>
            <dd>{student.student_number ?? t('common.no_data')}</dd>
            <dt>{t('stu.status')}</dt>
            <dd>
              <StudentStatusBadge status={student.status} />
              {student.inactive_reason ? ` ${student.inactive_reason}` : null}
            </dd>
            <dt>{t('stu.center')}</dt>
            <dd>
              {student.home_center_id ? centerName(student.home_center_id) : t('stu.no_center')}
              {student.home_center_since
                ? ` · ${t('stu.since', { date: f.date(student.home_center_since) })}`
                : null}
            </dd>
            <dt>{t('stu.field.consent')}</dt>
            <dd>{student.consent_reference ?? t('stu.consent_missing')}</dd>
            <dt>{t('stu.source')}</dt>
            <dd>{student.source === 'import' ? t('stu.source.import') : t('stu.source.manual')}</dd>
            <dt>{t('stu.updated')}</dt>
            <dd>{f.dateTime(student.updated_at)}</dd>
          </dl>
          {student.merged_from.length > 0 ? (
            <div className="adm-stack adm-stack--tight">
              <h3>{t('stu.merged_from')}</h3>
              <ul>
                {student.merged_from.map((m) => (
                  <li key={m}>
                    <Link to={`/staff/students/${m}`}>{t('stu.merged_record')}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </Card>

        {hasPermission('credentials.read') ? (
          <CodesCard
            studentId={student.student_id}
            canLink={student.status !== 'merged' && student.status !== 'withdrawn'}
            autoOpenLink={linkRequested}
            onChanged={res.reload}
          />
        ) : null}
      </div>

      <EnrollmentsCard
        student={student}
        programs={programs.data ?? []}
        centerName={centerName}
        timeZone={tz}
        canWrite={canWrite}
        onChanged={res.reload}
      />

      <Card title={t('stu.history.title')}>
        <Table
          caption={t('stu.history.title')}
          rows={[...student.assignments].sort((a, b) => b.valid_from.localeCompare(a.valid_from))}
          rowKey={(a) => a.assignment_id}
          emptyText={t('stu.history.none')}
          columns={[
            {
              key: 'center',
              header: t('stu.center'),
              cell: (a) => centerName(a.center_id),
              isRowHeader: true,
            },
            { key: 'from', header: t('stu.history.from'), cell: (a) => f.date(a.valid_from) },
            {
              key: 'to',
              header: t('stu.history.to'),
              cell: (a) => (a.valid_to ? f.date(a.valid_to) : t('stu.history.current')),
            },
            { key: 'reason', header: t('cred.reason'), cell: (a) => a.reason ?? '' },
          ]}
        />
      </Card>

      {open === 'edit' ? (
        <EditStudentPanel
          student={student}
          centerName={centerName}
          onClose={() => setOpen(null)}
          onSaved={(s) => saved(s)}
          onReload={reload}
        />
      ) : null}
      {open === 'status' ? (
        <StatusDialog
          student={student}
          onClose={() => setOpen(null)}
          onSaved={(s) => saved(s, t('stu.status_change.done'))}
          onReload={reload}
        />
      ) : null}
      {open === 'transfer' ? (
        <TransferDialog
          student={student}
          centers={allCenters.data ?? []}
          timeZone={tz}
          onClose={() => setOpen(null)}
          onSaved={(s) => {
            saved(s, t('stu.transfer.done'));
          }}
          onReload={reload}
        />
      ) : null}
      {open === 'merge' ? (
        <MergeDialog
          survivor={student}
          centerName={centerName}
          onClose={() => setOpen(null)}
          onMerged={(s) => {
            saved(s, t('stu.merge.done'));
            void navigate(`/staff/students/${s.student_id}`, { replace: true });
          }}
          onReload={reload}
        />
      ) : null}
    </div>
  );
}
