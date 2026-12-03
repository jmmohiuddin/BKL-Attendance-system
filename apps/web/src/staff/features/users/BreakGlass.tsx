import { useState, type FormEvent } from 'react';
import { breakGlassGrantSchema, type BreakGlassGrant } from '@bkl/contracts';
import type { CursorPageState } from '../../../shared/api/index.ts';
import { useCursorPagination } from '../../../shared/api/index.ts';
import { useFormat, useT } from '../../../shared/i18n/index.ts';
import {
  Badge,
  Banner,
  Button,
  Card,
  Checkbox,
  ConfirmDialog,
  Pagination,
  Select,
  Table,
  TextField,
  useToast,
  type TableColumn,
} from '../../../shared/ui/index.ts';
import { useAuth } from '../../../app/providers/AuthProvider.tsx';
import { useCenter } from '../../../app/providers/CenterProvider.tsx';
import {
  fieldErrorsOf,
  FormError,
  problemText,
  ReasonField,
  reasonError,
} from '../admin/common.tsx';
import { useCenterNames } from '../students/labels.tsx';
import { breakGlassApi } from './api.ts';

/**
 * Break-glass emergency access (FR-077, SEC): time-limited, reasoned, audited elevation for one
 * center (preferred) or all centers. Holders of break_glass.activate start and end their own grant;
 * break_glass.review sees every grant (read-only); users.manage may also end any grant. The session picks the grant up at
 * once (GET /auth/me is re-read after each change).
 */

const ALL = '__all__';

export function BreakGlassTab() {
  const t = useT();
  const { hasPermission, me } = useAuth();
  const canActivate = hasPermission('break_glass.activate');
  const [onlyActive, setOnlyActive] = useState(true);
  const list = useCursorPagination('/break-glass', breakGlassGrantSchema, {
    limit: 20,
    query: onlyActive ? { active: 'true' } : {},
  });

  return (
    <div className="adm-stack">
      <p>{t('bg.intro')}</p>
      {me?.break_glass ? <ActiveGrantBanner onEnded={list.reload} /> : null}
      {canActivate && !me?.break_glass ? <ActivateForm onActivated={list.reload} /> : null}
      <GrantList list={list} onlyActive={onlyActive} onOnlyActive={setOnlyActive} />
    </div>
  );
}

function ActiveGrantBanner({ onEnded }: { onEnded: () => void }) {
  const t = useT();
  const f = useFormat();
  const auth = useAuth();
  const { show } = useToast();
  const centerName = useCenterNames();
  const grant = auth.me?.break_glass;
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<unknown>(null);
  if (!grant) return null;
  return (
    <Banner tone="danger" icon="warning" title={t('bg.active_title')}>
      <div className="adm-stack adm-stack--tight">
        <p>
          {t('bg.active_body', {
            scope: grant.center_id ? centerName(grant.center_id) : t('usr.all_centers'),
            until: f.time(grant.expires_at),
          })}
        </p>
        <div>
          <Button variant="danger" onClick={() => setConfirm(true)}>
            {t('bg.end_now')}
          </Button>
        </div>
      </div>
      <ConfirmDialog
        open={confirm}
        title={t('bg.end_title')}
        confirmLabel={t('bg.end_now')}
        tone="danger"
        errorText={error ? problemText(t, error) : undefined}
        onCancel={() => setConfirm(false)}
        onConfirm={async () => {
          try {
            setError(null);
            await breakGlassApi.revoke(grant.grant_id);
            setConfirm(false);
            await auth.refresh({ quiet: true });
            onEnded();
            show({ message: t('bg.ended') });
          } catch (e) {
            setError(e);
          }
        }}
      >
        <p>{t('bg.end_body')}</p>
      </ConfirmDialog>
    </Banner>
  );
}

function ActivateForm({ onActivated }: { onActivated: () => void }) {
  const t = useT();
  const auth = useAuth();
  const { show } = useToast();
  const { centers, center } = useCenter();
  const [scope, setScope] = useState<string>(center?.center_id ?? ALL);
  const [reason, setReason] = useState('');
  const [ticket, setTicket] = useState('');
  const [duration, setDuration] = useState('60');
  const [touched, setTouched] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const server = fieldErrorsOf(t, error);
  const minutes = Number(duration);
  const local = {
    reason: reasonError(t, reason, 10, 500),
    duration_min:
      Number.isInteger(minutes) && minutes >= 5 && minutes <= 240
        ? undefined
        : t('bg.duration_range', { min: 5, max: 240 }),
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (Object.values(local).some(Boolean)) return;
    setConfirm(true);
  };

  return (
    <Card title={t('bg.activate_title')}>
      <form className="adm-stack" onSubmit={submit} noValidate>
        <p className="adm-muted">{t('bg.activate_intro')}</p>
        <FormError error={error} />
        <Select
          label={t('bg.scope')}
          hint={t('bg.scope_hint')}
          value={scope}
          error={server['center_id']}
          onChange={(e) => setScope(e.currentTarget.value)}
          options={[
            ...centers.map((c) => ({ value: c.center_id, label: `${c.name} (${c.center_code})` })),
            { value: ALL, label: t('usr.all_centers') },
          ]}
        />
        <ReasonField
          value={reason}
          onChange={setReason}
          min={10}
          max={500}
          hint={t('bg.reason_hint')}
          error={(touched ? local.reason : undefined) ?? server['reason']}
        />
        <div className="adm-row">
          <TextField
            label={t('bg.ticket')}
            hint={t('bg.ticket_hint')}
            optional
            maxLength={64}
            value={ticket}
            error={server['ticket_ref']}
            onChange={(e) => setTicket(e.currentTarget.value)}
          />
          <TextField
            label={t('bg.duration')}
            hint={t('bg.duration_hint')}
            type="number"
            inputMode="numeric"
            min={5}
            max={240}
            required
            value={duration}
            error={(touched ? local.duration_min : undefined) ?? server['duration_min']}
            onChange={(e) => setDuration(e.currentTarget.value)}
          />
        </div>
        <div>
          <Button type="submit" variant="danger">
            {t('bg.activate')}
          </Button>
        </div>
      </form>
      <ConfirmDialog
        open={confirm}
        title={t('bg.confirm_title')}
        confirmLabel={t('bg.activate')}
        tone="danger"
        onCancel={() => setConfirm(false)}
        onConfirm={async () => {
          setError(null);
          try {
            await breakGlassApi.create({
              reason: reason.trim(),
              center_id: scope === ALL ? null : scope,
              duration_min: minutes,
              ...(ticket.trim() ? { ticket_ref: ticket.trim() } : {}),
            });
            await auth.refresh({ quiet: true });
            onActivated();
            show({ message: t('bg.activated') });
          } catch (e) {
            setError(e);
          } finally {
            setConfirm(false);
          }
        }}
      >
        <p>{t('bg.confirm_body', { minutes })}</p>
      </ConfirmDialog>
    </Card>
  );
}

function GrantList({
  list,
  onlyActive,
  onOnlyActive,
}: {
  list: CursorPageState<BreakGlassGrant>;
  onlyActive: boolean;
  onOnlyActive: (v: boolean) => void;
}) {
  const t = useT();
  const f = useFormat();
  const auth = useAuth();
  const { show } = useToast();
  const centerName = useCenterNames();
  // The server lets the grant holder end their own grant; ending someone else's needs users.manage
  // (break_glass.review alone is read-only review and gets 403).
  const canEndAny = auth.hasPermission('users.manage');
  const [ending, setEnding] = useState<BreakGlassGrant | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<unknown>(null);

  const columns: TableColumn<BreakGlassGrant>[] = [
    { key: 'user', header: t('usr.login'), isRowHeader: true, cell: (g) => g.user_login },
    {
      key: 'scope',
      header: t('bg.scope'),
      cell: (g) => (g.center_id ? centerName(g.center_id) : t('usr.all_centers')),
    },
    { key: 'reason', header: t('adm.reason'), cell: (g) => g.reason },
    { key: 'ticket', header: t('bg.ticket'), cell: (g) => g.ticket_ref ?? '' },
    { key: 'from', header: t('bg.granted_at'), cell: (g) => f.dateTime(g.granted_at) },
    {
      key: 'to',
      header: t('bg.ends_at'),
      cell: (g) => f.dateTime(g.ended_at ?? g.expires_at),
    },
    {
      key: 'state',
      header: t('stu.status'),
      cell: (g) => (
        <Badge tone={g.active ? 'danger' : 'neutral'}>
          {t(g.active ? 'bg.state_active' : g.ended_at ? 'bg.state_ended' : 'bg.state_expired')}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: t('common.actions'),
      hideHeader: true,
      align: 'end',
      cell: (g) =>
        g.active && (canEndAny || g.user_id === auth.me?.user_id) ? (
          <Button variant="row" onClick={() => setEnding(g)}>
            {t('bg.end_for', { login: g.user_login })}
          </Button>
        ) : null,
    },
  ];

  return (
    <Card title={t('bg.list_title')}>
      <div className="adm-stack">
        <Checkbox
          label={t('bg.only_active')}
          checked={onlyActive}
          onChange={(e) => onOnlyActive(e.currentTarget.checked)}
        />
        <Table
          caption={t('bg.list_title')}
          columns={columns}
          rows={list.items}
          rowKey={(g) => g.grant_id}
          status={list.status}
          errorText={list.error ? problemText(t, list.error) : undefined}
          onRetry={list.reload}
          emptyText={t('bg.none')}
        />
        <Pagination
          page={list.page}
          hasPrevious={list.hasPrevious}
          hasNext={list.hasNext}
          onPrevious={list.previous}
          onNext={list.next}
          busy={list.status === 'loading'}
        />
      </div>
      <ConfirmDialog
        open={ending !== null}
        title={t('bg.end_title')}
        confirmLabel={t('bg.end_now')}
        tone="danger"
        errorText={error ? problemText(t, error) : undefined}
        onCancel={() => {
          setEnding(null);
          setError(null);
        }}
        onConfirm={async () => {
          if (!ending) return;
          const text = reason.trim();
          if (text !== '' && reasonError(t, text)) {
            setError(null);
            return;
          }
          try {
            setError(null);
            await breakGlassApi.revoke(ending.grant_id, text || undefined);
            if (ending.user_id === auth.me?.user_id) await auth.refresh({ quiet: true });
            setEnding(null);
            setReason('');
            list.reload();
            show({ message: t('bg.ended') });
          } catch (e) {
            setError(e);
          }
        }}
      >
        <div className="adm-stack">
          <p>{t('bg.end_body')}</p>
          <ReasonField
            value={reason}
            onChange={setReason}
            required={false}
            error={reason.trim() !== '' ? reasonError(t, reason) : undefined}
          />
        </div>
      </ConfirmDialog>
    </Card>
  );
}
