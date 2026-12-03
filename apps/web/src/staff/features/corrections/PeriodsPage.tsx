import { useState } from 'react';
import { Link } from 'react-router';
import type { Correction, ReportingPeriod } from '@bkl/contracts';
import { useAuth, useMe } from '../../../app/providers/AuthProvider.tsx';
import { useFormat, useT } from '../../../shared/i18n/index.ts';
import {
  Badge,
  Banner,
  Button,
  Card,
  ConfirmDialog,
  Table,
  TextField,
  useToast,
  type TableColumn,
} from '../../../shared/ui/index.ts';
import { ConflictDialog, isVersionConflict, useResource } from '../admin/common.tsx';
import { periodsApi } from './api.ts';
import { ChangeSummary } from './ChangeSummary.tsx';
import {
  ApprovalBadge,
  correctionProblemText,
  OfflineCorrectionsNotice,
  reasonLabel,
  todayIn,
  typeLabel,
  useOnline,
} from './common.tsx';

/**
 * Reporting periods (FR-051, FR-090, BR-ATT-027): a Center Lead or HQ locks an ended month after
 * the AB Report step (with the reminder once the reminder day has passed); later corrections to a
 * locked month need approval and are listed as "changed after reporting". Only HQ may reopen a
 * locked month, with a reason (audited).
 */
const NOTE_MIN_LOCK = 3;
const NOTE_MIN_UNLOCK = 10;
const NOTE_MAX = 200;

export function PeriodsPage({ centerId, timeZone }: { centerId: string; timeZone: string }) {
  const t = useT();
  const f = useFormat(timeZone);
  const me = useMe();
  const { hasPermission } = useAuth();
  const { show } = useToast();
  const online = useOnline();
  const periods = useResource(`periods:${centerId}`, (signal) => periodsApi.list(centerId, signal));
  const [action, setAction] = useState<{ kind: 'lock' | 'unlock'; period: ReportingPeriod } | null>(
    null,
  );
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const [changesOf, setChangesOf] = useState<string | null>(null);

  const canLock = hasPermission('periods.lock');
  const canUnlock = canLock && me.all_centers;
  const canSeeChanges = hasPermission('reports.read');
  const currentMonth = todayIn(timeZone).slice(0, 7);

  const closeDialog = () => {
    setAction(null);
    setNote('');
    setError(null);
  };

  const columns: TableColumn<ReportingPeriod>[] = [
    { key: 'month', header: t('per.col.month'), isRowHeader: true, cell: (r) => f.month(r.month) },
    {
      key: 'state',
      header: t('per.col.state'),
      cell: (r) => (
        <div className="cor-chips">
          {r.state === 'locked' ? (
            <Badge tone="info" icon="lock">
              {t('per.state.locked')}
            </Badge>
          ) : (
            <Badge tone="neutral">{t('per.state.open')}</Badge>
          )}
          {r.lock_due ? <Badge tone="attention">{t('per.lock_due')}</Badge> : null}
        </div>
      ),
    },
    {
      key: 'locked',
      header: t('per.col.locked_at'),
      cell: (r) => (r.locked_at ? f.dateTime(r.locked_at) : t('common.no_data')),
    },
    {
      key: 'changes',
      header: t('per.col.changes'),
      align: 'end',
      cell: (r) =>
        r.changed_after_reporting > 0 ? (
          canSeeChanges ? (
            <Button variant="row" onClick={() => setChangesOf(r.month)}>
              {t('per.changes_count', { n: r.changed_after_reporting })}
            </Button>
          ) : (
            t('per.changes_count', { n: r.changed_after_reporting })
          )
        ) : (
          f.number(0)
        ),
    },
    {
      key: 'actions',
      header: t('common.actions'),
      hideHeader: true,
      cell: (r) => {
        if (!online || !canLock) return null;
        if (r.state === 'open') {
          return r.month < currentMonth ? (
            <Button
              variant="secondary"
              icon="lock"
              onClick={() => setAction({ kind: 'lock', period: r })}
            >
              {t('per.lock', { month: f.month(r.month) })}
            </Button>
          ) : (
            <span className="cor-muted">{t('per.not_ended')}</span>
          );
        }
        return canUnlock ? (
          <Button variant="secondary" onClick={() => setAction({ kind: 'unlock', period: r })}>
            {t('per.unlock', { month: f.month(r.month) })}
          </Button>
        ) : (
          <span className="cor-muted">{t('per.unlock_hq_only')}</span>
        );
      },
    },
  ];

  return (
    <div className="cor-stack">
      <p>{t('per.intro')}</p>
      {!online ? <OfflineCorrectionsNotice /> : null}
      <Table
        caption={t('per.caption')}
        columns={columns}
        rows={periods.data?.items ?? []}
        rowKey={(r) => r.month}
        status={periods.status}
        errorText={periods.error ? correctionProblemText(t, periods.error) : undefined}
        onRetry={periods.reload}
        emptyText={t('per.empty')}
      />
      {changesOf ? (
        <ChangesCard
          centerId={centerId}
          month={changesOf}
          timeZone={timeZone}
          onClose={() => setChangesOf(null)}
        />
      ) : null}

      <ConfirmDialog
        open={action !== null}
        title={
          action?.kind === 'unlock'
            ? t('per.unlock_title', { month: action ? f.month(action.period.month) : '' })
            : t('per.lock_title', { month: action ? f.month(action.period.month) : '' })
        }
        tone={action?.kind === 'unlock' ? 'danger' : 'default'}
        confirmLabel={action?.kind === 'unlock' ? t('per.unlock_confirm') : t('per.lock_confirm')}
        onCancel={closeDialog}
        errorText={error ?? undefined}
        onConfirm={async () => {
          if (!action) return;
          const trimmed = note.trim();
          const min = action.kind === 'unlock' ? NOTE_MIN_UNLOCK : NOTE_MIN_LOCK;
          if (
            (action.kind === 'unlock' || trimmed) &&
            (trimmed.length < min || trimmed.length > NOTE_MAX)
          ) {
            setError(t('cor.err.note_length', { min, max: NOTE_MAX }));
            return;
          }
          try {
            if (action.kind === 'lock') {
              await periodsApi.lock(centerId, action.period.month, {
                version: action.period.version,
                ...(trimmed ? { note: trimmed } : {}),
              });
              show({ message: t('per.locked_toast', { month: f.month(action.period.month) }) });
            } else {
              await periodsApi.unlock(centerId, action.period.month, {
                version: action.period.version,
                note: trimmed,
              });
              show({ message: t('per.unlocked_toast', { month: f.month(action.period.month) }) });
            }
            closeDialog();
            periods.reload();
          } catch (e) {
            if (isVersionConflict(e)) {
              closeDialog();
              setConflict(true);
              return;
            }
            setError(correctionProblemText(t, e));
          }
        }}
      >
        <p>{action?.kind === 'unlock' ? t('per.unlock_body') : t('per.lock_body')}</p>
        <TextField
          label={t('cor.field.note')}
          hint={t('cor.field.note_hint', {
            min: action?.kind === 'unlock' ? NOTE_MIN_UNLOCK : NOTE_MIN_LOCK,
            max: NOTE_MAX,
          })}
          required={action?.kind === 'unlock'}
          optional={action?.kind !== 'unlock'}
          maxLength={NOTE_MAX}
          value={note}
          onChange={(e) => setNote(e.currentTarget.value)}
        />
      </ConfirmDialog>
      <ConflictDialog
        open={conflict}
        onClose={() => setConflict(false)}
        onReload={() => {
          setConflict(false);
          periods.reload();
        }}
      />
    </div>
  );
}

/** FR-090: corrections applied to a locked month. */
function ChangesCard({
  centerId,
  month,
  timeZone,
  onClose,
}: {
  centerId: string;
  month: string;
  timeZone: string;
  onClose: () => void;
}) {
  const t = useT();
  const f = useFormat(timeZone);
  const res = useResource(`changes:${centerId}:${month}`, (signal) =>
    periodsApi.changes(centerId, month, signal),
  );
  const columns: TableColumn<Correction>[] = [
    {
      key: 'when',
      header: t('hist.col.when'),
      isRowHeader: true,
      cell: (r) => f.dateTime(r.created_at),
    },
    { key: 'type', header: t('hist.col.type'), cell: (r) => typeLabel(t, r.type) },
    {
      key: 'change',
      header: t('hist.col.change'),
      cell: (r) => <ChangeSummary before={r.before} after={r.after} timeZone={timeZone} />,
    },
    { key: 'reason', header: t('hist.col.reason'), cell: (r) => reasonLabel(t, r.reason_code) },
    {
      key: 'who',
      header: t('hist.col.who'),
      cell: (r) => r.actor_name ?? t('hist.unknown_person'),
    },
    {
      key: 'approval',
      header: t('hist.col.approval'),
      cell: (r) => <ApprovalBadge status={r.approval_status} />,
    },
    {
      key: 'open',
      header: t('common.actions'),
      hideHeader: true,
      cell: (r) =>
        r.session_id ? (
          <Link to={`/staff/history/sessions/${r.session_id}`}>{t('per.open_visit')}</Link>
        ) : null,
    },
  ];
  return (
    <Card
      title={t('per.changes_title', { month: f.month(month) })}
      action={
        <Button variant="row" onClick={onClose}>
          {t('common.close')}
        </Button>
      }
    >
      {res.error ? (
        <Banner tone="danger" live="alert">
          {correctionProblemText(t, res.error)}
        </Banner>
      ) : null}
      <Table
        caption={t('per.changes_title', { month: f.month(month) })}
        columns={columns}
        rows={res.data?.items ?? []}
        rowKey={(r) => r.correction_id}
        status={res.status === 'error' ? 'error' : res.status}
        onRetry={res.reload}
        emptyText={t('per.changes_empty')}
      />
    </Card>
  );
}
