import { useState, type ReactNode } from 'react';
import { LOCALES, type Locale, type RoleAssignment, type StaffUser } from '@bkl/contracts';
import { isProblem } from '../../../shared/api/index.ts';
import { useFormat, useT } from '../../../shared/i18n/index.ts';
import {
  Badge,
  Button,
  Card,
  Dialog,
  Select,
  SidePanel,
  Skeleton,
  Table,
  TextField,
  useToast,
  type TableColumn,
} from '../../../shared/ui/index.ts';
import { useAuth } from '../../../app/providers/AuthProvider.tsx';
import { useCenter } from '../../../app/providers/CenterProvider.tsx';
import {
  ConflictDialog,
  fieldErrorsOf,
  FormError,
  isVersionConflict,
  LoadError,
  ReasonField,
  reasonError,
  useResource,
} from '../admin/common.tsx';
import { useCenterNames } from '../students/labels.tsx';
import { usersApi } from './api.ts';
import {
  emptyGrant,
  GrantFields,
  grantErrors,
  PasswordField,
  passwordError,
  passwordMin,
  roleKey,
  toRoleGrant,
  UserStatusBadge,
} from './fields.tsx';

/**
 * One staff account (FR-071..FR-076, DOC-008 S-10): profile, role assignments with dates, grant and
 * end roles, reset password, reset two-step sign-in, unlock, deactivate / reactivate. Every change
 * names the account version it was based on; a stale change gets the conflict dialog (FR-053).
 */

type Action = 'password' | 'mfa' | 'unlock' | 'deactivate' | 'reactivate' | 'grant' | 'profile';

export function UserPanel({
  userId,
  onClose,
  onChanged,
}: {
  userId: string;
  onClose: () => void;
  onChanged: () => void;
}) {
  const t = useT();
  const f = useFormat();
  const { hasPermission, me } = useAuth();
  const canManage = hasPermission('users.manage');
  const res = useResource(userId, (signal) => usersApi.get(userId, signal));
  const user = res.data;
  const [action, setAction] = useState<Action | null>(null);
  const [ending, setEnding] = useState<RoleAssignment | null>(null);
  const [conflict, setConflict] = useState(false);
  const centerName = useCenterNames();
  const self = me?.user_id === userId;

  const done = (u: StaffUser) => {
    res.setData(u);
    setAction(null);
    setEnding(null);
    onChanged();
  };
  const onConflict = () => {
    setAction(null);
    setEnding(null);
    setConflict(true);
  };

  const locked =
    user?.locked_until !== null &&
    user?.locked_until !== undefined &&
    new Date(user.locked_until).getTime() > Date.now();

  const roleColumns: TableColumn<RoleAssignment>[] = [
    { key: 'role', header: t('usr.role'), isRowHeader: true, cell: (r) => t(roleKey(r.role)) },
    {
      key: 'center',
      header: t('usr.role_center'),
      cell: (r) => (r.center_id ? centerName(r.center_id) : t('usr.all_centers')),
    },
    { key: 'from', header: t('usr.valid_from'), cell: (r) => f.date(r.valid_from) },
    {
      key: 'to',
      header: t('usr.valid_to'),
      cell: (r) => (r.valid_to ? f.date(r.valid_to) : t('usr.open_ended')),
    },
    {
      key: 'state',
      header: t('stu.status'),
      cell: (r) => (
        <Badge tone={r.active ? 'arrival' : 'neutral'}>
          {t(r.active ? 'usr.role_active' : 'usr.role_ended')}
        </Badge>
      ),
    },
    ...(canManage
      ? [
          {
            key: 'end',
            header: t('common.actions'),
            hideHeader: true,
            align: 'end' as const,
            cell: (r: RoleAssignment) =>
              r.valid_to === null || new Date(r.valid_to).getTime() > Date.now() ? (
                <Button variant="row" onClick={() => setEnding(r)}>
                  {t('usr.end_role', { role: t(roleKey(r.role)) })}
                </Button>
              ) : null,
          },
        ]
      : []),
  ];

  let body: ReactNode;
  if (!user) {
    body =
      res.status === 'error' ? (
        <LoadError error={res.error} onRetry={res.reload} />
      ) : (
        <Skeleton lines={6} />
      );
  } else {
    body = (
      <div className="adm-stack">
        <dl className="adm-dl">
          <dt>{t('usr.login')}</dt>
          <dd className="adm-mono">{user.login}</dd>
          <dt>{t('stu.status')}</dt>
          <dd>
            <UserStatusBadge user={user} />
          </dd>
          <dt>{t('usr.locale')}</dt>
          <dd>{t(user.locale === 'bn' ? 'usr.locale_bn' : 'usr.locale_en')}</dd>
          <dt>{t('usr.mfa')}</dt>
          <dd>
            {user.mfa_enrolled
              ? t('usr.mfa_enrolled')
              : user.mfa_required
                ? t('usr.mfa_pending')
                : t('usr.mfa_not_used')}
          </dd>
          {user.must_change_password ? (
            <>
              <dt>{t('usr.password')}</dt>
              <dd>{t('usr.must_change')}</dd>
            </>
          ) : null}
          <dt>{t('usr.last_sign_in')}</dt>
          <dd>{user.last_sign_in_at ? f.dateTime(user.last_sign_in_at) : t('usr.never')}</dd>
          {locked && user.locked_until ? (
            <>
              <dt>{t('usr.locked_until')}</dt>
              <dd>{f.dateTime(user.locked_until)}</dd>
            </>
          ) : null}
        </dl>
        {canManage ? (
          <div className="adm-actions">
            <Button variant="secondary" onClick={() => setAction('profile')}>
              {t('usr.edit_profile')}
            </Button>
            <Button variant="secondary" onClick={() => setAction('password')}>
              {t('usr.reset_password')}
            </Button>
            <Button
              variant="secondary"
              onClick={() => setAction('mfa')}
              disabled={!user.mfa_enrolled}
            >
              {t('usr.reset_mfa')}
            </Button>
            {locked ? (
              <Button variant="secondary" onClick={() => setAction('unlock')}>
                {t('usr.unlock')}
              </Button>
            ) : null}
            {user.status === 'active' ? (
              <Button variant="danger" onClick={() => setAction('deactivate')} disabled={self}>
                {t('usr.deactivate')}
              </Button>
            ) : (
              <Button variant="secondary" onClick={() => setAction('reactivate')}>
                {t('usr.reactivate')}
              </Button>
            )}
          </div>
        ) : null}
        {self && canManage ? <p className="adm-muted">{t('usr.self_note')}</p> : null}
        <Card
          title={t('usr.roles')}
          action={
            canManage && user.status === 'active' ? (
              <Button variant="secondary" onClick={() => setAction('grant')}>
                {t('usr.grant_role')}
              </Button>
            ) : undefined
          }
        >
          <Table
            caption={t('usr.roles')}
            columns={roleColumns}
            rows={[...user.roles].sort((a, b) => Number(b.active) - Number(a.active))}
            rowKey={(r) => r.role_assignment_id}
            emptyText={t('usr.no_roles')}
          />
        </Card>
      </div>
    );
  }

  return (
    <>
      <SidePanel
        open={action === null && ending === null && !conflict}
        title={user ? user.display_name : t('usr.user')}
        onClose={onClose}
      >
        {body}
      </SidePanel>
      {user && action === 'profile' ? (
        <ProfileDialog
          user={user}
          onDone={done}
          onConflict={onConflict}
          onClose={() => setAction(null)}
        />
      ) : null}
      {user && action === 'password' ? (
        <PasswordDialog
          user={user}
          onDone={done}
          onConflict={onConflict}
          onClose={() => setAction(null)}
        />
      ) : null}
      {user && action === 'grant' ? (
        <GrantDialog user={user} onDone={done} onClose={() => setAction(null)} />
      ) : null}
      {user &&
      (action === 'mfa' ||
        action === 'unlock' ||
        action === 'deactivate' ||
        action === 'reactivate') ? (
        <AccountActionDialog
          user={user}
          action={action}
          onDone={done}
          onConflict={onConflict}
          onClose={() => setAction(null)}
        />
      ) : null}
      {user && ending ? (
        <EndRoleDialog
          user={user}
          assignment={ending}
          onDone={() => {
            setEnding(null);
            res.reload();
            onChanged();
          }}
          onClose={() => setEnding(null)}
        />
      ) : null}
      <ConflictDialog
        open={conflict}
        onClose={() => setConflict(false)}
        onReload={() => {
          setConflict(false);
          res.reload();
        }}
      />
    </>
  );
}

/** Dialog shell with busy/error handling shared by the account actions. */
function ActionDialog({
  title,
  confirmLabel,
  tone = 'primary',
  busy,
  onSubmit,
  onClose,
  children,
}: {
  title: string;
  confirmLabel: string;
  tone?: 'primary' | 'danger';
  busy: boolean;
  onSubmit: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  const t = useT();
  return (
    <Dialog
      open
      title={title}
      onClose={onClose}
      dismissible={!busy}
      role={tone === 'danger' ? 'alertdialog' : 'dialog'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            {t('common.cancel')}
          </Button>
          <Button variant={tone} busy={busy} onClick={onSubmit}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <form
        className="adm-stack"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
      >
        {children}
      </form>
    </Dialog>
  );
}

function useSubmit(onConflict?: () => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const run = <T,>(p: () => Promise<T>, ok: (v: T) => void) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    p()
      .then((v) => {
        setBusy(false);
        ok(v);
      })
      .catch((e: unknown) => {
        setBusy(false);
        if (onConflict && isVersionConflict(e)) onConflict();
        else setError(e);
      });
  };
  return { busy, error, run };
}

function ProfileDialog({
  user,
  onDone,
  onConflict,
  onClose,
}: {
  user: StaffUser;
  onDone: (u: StaffUser) => void;
  onConflict: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const { show } = useToast();
  const [name, setName] = useState(user.display_name);
  const [locale, setLocale] = useState<Locale>(user.locale);
  const [touched, setTouched] = useState(false);
  const s = useSubmit(onConflict);
  const server = fieldErrorsOf(t, s.error);
  const nameError = name.trim() === '' ? t('set.required') : undefined;
  const submit = () => {
    setTouched(true);
    if (nameError) return;
    s.run(
      () =>
        usersApi.update(user.user_id, {
          version: user.version,
          display_name: name.trim(),
          locale,
        }),
      (u) => {
        show({ message: t('common.saved') });
        onDone(u);
      },
    );
  };
  return (
    <ActionDialog
      title={t('usr.edit_profile')}
      confirmLabel={t('common.save')}
      busy={s.busy}
      onSubmit={submit}
      onClose={onClose}
    >
      <FormError error={s.error} />
      <TextField
        label={t('usr.display_name')}
        required
        maxLength={120}
        value={name}
        error={(touched ? nameError : undefined) ?? server['display_name']}
        onChange={(e) => setName(e.currentTarget.value)}
      />
      <Select
        label={t('usr.locale')}
        value={locale}
        onChange={(e) => setLocale(e.currentTarget.value as Locale)}
        options={LOCALES.map((l) => ({
          value: l,
          label: t(l === 'bn' ? 'usr.locale_bn' : 'usr.locale_en'),
        }))}
      />
    </ActionDialog>
  );
}

function PasswordDialog({
  user,
  onDone,
  onConflict,
  onClose,
}: {
  user: StaffUser;
  onDone: (u: StaffUser) => void;
  onConflict: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const { show } = useToast();
  const [password, setPassword] = useState('');
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const s = useSubmit(onConflict);
  const server = fieldErrorsOf(t, s.error);
  const mfa = user.mfa_enrolled || user.mfa_required;
  const pwError = passwordError(t, password, mfa);
  const submit = () => {
    setTouched(true);
    if (pwError || reasonError(t, reason)) return;
    s.run(
      () =>
        usersApi.update(user.user_id, {
          version: user.version,
          reset_password: password,
          reason: reason.trim(),
        }),
      (u) => {
        show({ message: t('usr.password_reset_done') });
        onDone(u);
      },
    );
  };
  return (
    <ActionDialog
      title={t('usr.reset_password_title', { name: user.display_name })}
      confirmLabel={t('usr.reset_password')}
      busy={s.busy}
      onSubmit={submit}
      onClose={onClose}
    >
      <p>{t('usr.reset_password_body')}</p>
      <FormError error={s.error} />
      <PasswordField
        label={t('usr.new_password')}
        hint={t('usr.password_hint', { min: passwordMin(mfa) })}
        value={password}
        onChange={setPassword}
        error={(touched ? pwError : undefined) ?? server['reset_password']}
      />
      <ReasonField
        value={reason}
        onChange={setReason}
        error={(touched ? reasonError(t, reason) : undefined) ?? server['reason']}
      />
    </ActionDialog>
  );
}

const ACTION_TEXT = {
  mfa: {
    title: 'usr.reset_mfa_title',
    body: 'usr.reset_mfa_body',
    confirm: 'usr.reset_mfa',
    done: 'usr.reset_mfa_done',
  },
  unlock: {
    title: 'usr.unlock_title',
    body: 'usr.unlock_body',
    confirm: 'usr.unlock',
    done: 'usr.unlock_done',
  },
  deactivate: {
    title: 'usr.deactivate_title',
    body: 'usr.deactivate_body',
    confirm: 'usr.deactivate',
    done: 'usr.deactivate_done',
  },
  reactivate: {
    title: 'usr.reactivate_title',
    body: 'usr.reactivate_body',
    confirm: 'usr.reactivate',
    done: 'usr.reactivate_done',
  },
} as const;

function AccountActionDialog({
  user,
  action,
  onDone,
  onConflict,
  onClose,
}: {
  user: StaffUser;
  action: keyof typeof ACTION_TEXT;
  onDone: (u: StaffUser) => void;
  onConflict: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const { show } = useToast();
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const s = useSubmit(onConflict);
  const text = ACTION_TEXT[action];
  const submit = () => {
    setTouched(true);
    if (reasonError(t, reason)) return;
    const change =
      action === 'mfa'
        ? { reset_mfa: true as const }
        : action === 'unlock'
          ? { unlock: true as const }
          : { status: action === 'deactivate' ? ('deactivated' as const) : ('active' as const) };
    s.run(
      () =>
        usersApi.update(user.user_id, { version: user.version, ...change, reason: reason.trim() }),
      (u) => {
        show({ message: t(text.done) });
        onDone(u);
      },
    );
  };
  return (
    <ActionDialog
      title={t(text.title, { name: user.display_name })}
      confirmLabel={t(text.confirm)}
      tone={action === 'deactivate' ? 'danger' : 'primary'}
      busy={s.busy}
      onSubmit={submit}
      onClose={onClose}
    >
      <p>{t(text.body)}</p>
      <FormError error={s.error} />
      <ReasonField
        value={reason}
        onChange={setReason}
        error={touched ? reasonError(t, reason) : undefined}
      />
    </ActionDialog>
  );
}

function GrantDialog({
  user,
  onDone,
  onClose,
}: {
  user: StaffUser;
  onDone: (u: StaffUser) => void;
  onClose: () => void;
}) {
  const t = useT();
  const { show } = useToast();
  const { centers } = useCenter();
  const [grant, setGrant] = useState(emptyGrant);
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const s = useSubmit();
  const server = fieldErrorsOf(t, s.error);
  const local = grantErrors(t, grant);
  const submit = () => {
    setTouched(true);
    if (Object.values(local).some(Boolean) || reasonError(t, reason)) return;
    s.run(
      () => usersApi.addRoles(user.user_id, [toRoleGrant(grant)], reason.trim()),
      (u) => {
        show({ message: t('usr.role_granted') });
        onDone(u);
      },
    );
  };
  const pick = (k: 'role' | 'center' | 'to', serverKey: string) =>
    (touched ? local[k] : undefined) ?? server[serverKey];
  return (
    <ActionDialog
      title={t('usr.grant_role_title', { name: user.display_name })}
      confirmLabel={t('usr.grant_role')}
      busy={s.busy}
      onSubmit={submit}
      onClose={onClose}
    >
      <FormError error={s.error} />
      <GrantFields
        value={grant}
        onChange={setGrant}
        centers={centers}
        errors={{
          role: pick('role', 'roles.0.role'),
          center: pick('center', 'roles.0.center_id'),
          to: pick('to', 'roles.0.valid_to'),
          from: server['roles.0.valid_from'],
        }}
      />
      <ReasonField
        value={reason}
        onChange={setReason}
        error={touched ? reasonError(t, reason) : undefined}
      />
    </ActionDialog>
  );
}

function EndRoleDialog({
  user,
  assignment,
  onDone,
  onClose,
}: {
  user: StaffUser;
  assignment: RoleAssignment;
  onDone: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const { show } = useToast();
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const s = useSubmit();
  const submit = () => {
    setTouched(true);
    if (reasonError(t, reason)) return;
    s.run(
      () => usersApi.endRole(user.user_id, assignment.role_assignment_id, reason.trim()),
      () => {
        show({ message: t('usr.role_ended_toast') });
        onDone();
      },
    );
  };
  const alreadyEnded = isProblem(s.error, 'conflict');
  return (
    <ActionDialog
      title={t('usr.end_role_title', {
        role: t(roleKey(assignment.role)),
        name: user.display_name,
      })}
      confirmLabel={t('usr.end_role_confirm')}
      tone="danger"
      busy={s.busy}
      onSubmit={alreadyEnded ? onDone : submit}
      onClose={onClose}
    >
      <p>{t('usr.end_role_body')}</p>
      <FormError error={s.error} />
      <ReasonField
        value={reason}
        onChange={setReason}
        error={touched ? reasonError(t, reason) : undefined}
      />
    </ActionDialog>
  );
}
