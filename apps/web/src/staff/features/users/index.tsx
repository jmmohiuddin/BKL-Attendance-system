import { useEffect, useState } from 'react';
import { ROLES, STAFF_USER_STATUSES, staffUserSchema, type StaffUser } from '@bkl/contracts';
import { useCursorPagination } from '../../../shared/api/index.ts';
import { useFormat, useT } from '../../../shared/i18n/index.ts';
import {
  Button,
  LiveRegion,
  PageHeader,
  Pagination,
  Select,
  Table,
  Tabs,
  TextField,
  useToast,
  type TableColumn,
} from '../../../shared/ui/index.ts';
import { useAuth } from '../../../app/providers/AuthProvider.tsx';
import { problemText } from '../admin/common.tsx';
import { AccountAuditTab } from './AccountAudit.tsx';
import { BreakGlassTab } from './BreakGlass.tsx';
import { CreateUserPanel } from './CreateUserPanel.tsx';
import { roleKey, UserStatusBadge } from './fields.tsx';
import { UserPanel } from './UserPanel.tsx';

/**
 * Users and roles (WP-D8; DOC-008 S-10, FR-071..FR-077), mounted at /staff/users/*:
 *   Staff accounts  search, add, open an account (roles, password, two-step sign-in, status)
 *   Break-glass     emergency access grants (activate, review, end early)
 *   Account review  NFR-046 review of named accounts and two-step sign-in (HQ, users.read for all
 *                   centers)
 */

type TabId = 'users' | 'audit' | 'break_glass';

export default function UsersPage() {
  const t = useT();
  const { hasPermission, hasAnyPermission, me } = useAuth();
  const tabs: { id: TabId; label: string; allowed: boolean }[] = [
    { id: 'users', label: t('usr.tab.users'), allowed: hasPermission('users.read') },
    {
      // The account review covers every center: only users.read for all centers (HQ).
      id: 'audit',
      label: t('usr.tab.audit'),
      allowed: hasPermission('users.read') && me?.all_centers === true,
    },
    {
      id: 'break_glass',
      label: t('usr.tab.break_glass'),
      allowed: hasAnyPermission(['break_glass.activate', 'break_glass.review']),
    },
  ];
  const allowed = tabs.filter((x) => x.allowed);
  const [selected, setSelected] = useState<TabId>(allowed[0]?.id ?? 'users');
  const panel = (id: TabId) =>
    id === 'users' ? <UsersList /> : id === 'audit' ? <AccountAuditTab /> : <BreakGlassTab />;

  return (
    <div className="adm-stack">
      <PageHeader title={t('stf.nav.users')} description={t('usr.intro')} />
      {allowed.length === 1 ? (
        panel(allowed[0]!.id)
      ) : allowed.length > 1 ? (
        <Tabs
          label={t('stf.nav.users')}
          selectedId={selected}
          onSelect={(id) => setSelected(id as TabId)}
          items={allowed.map((x) => ({ id: x.id, label: x.label, panel: panel(x.id) }))}
        />
      ) : (
        <p>{t('err.forbidden')}</p>
      )}
    </div>
  );
}

function useDebounced(value: string, ms: number): string {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

function UsersList() {
  const t = useT();
  const f = useFormat();
  const { show } = useToast();
  const { hasPermission } = useAuth();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [role, setRole] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const query = useDebounced(q.trim(), 300);
  const list = useCursorPagination('/users', staffUserSchema, {
    limit: 50,
    query: {
      ...(query ? { q: query } : {}),
      ...(status ? { status } : {}),
      ...(role ? { role } : {}),
    },
  });

  const columns: TableColumn<StaffUser>[] = [
    {
      key: 'name',
      header: t('usr.display_name'),
      isRowHeader: true,
      cell: (u) => (
        <button type="button" className="adm-link-button" onClick={() => setOpen(u.user_id)}>
          {u.display_name}
        </button>
      ),
    },
    {
      key: 'login',
      header: t('usr.login'),
      cell: (u) => <span className="adm-mono">{u.login}</span>,
    },
    {
      key: 'roles',
      header: t('usr.roles'),
      cell: (u) =>
        u.roles
          .filter((r) => r.active)
          .map((r) => t(roleKey(r.role)))
          .join(', ') || t('usr.no_roles'),
    },
    { key: 'status', header: t('stu.status'), cell: (u) => <UserStatusBadge user={u} /> },
    {
      key: 'mfa',
      header: t('usr.mfa'),
      cell: (u) =>
        u.mfa_enrolled
          ? t('usr.mfa_enrolled')
          : u.mfa_required
            ? t('usr.mfa_pending')
            : t('usr.mfa_not_used'),
    },
    {
      key: 'last',
      header: t('usr.last_sign_in'),
      cell: (u) => (u.last_sign_in_at ? f.dateTime(u.last_sign_in_at) : t('usr.never')),
    },
  ];

  return (
    <div className="adm-stack">
      <form role="search" className="adm-row" onSubmit={(e) => e.preventDefault()}>
        <TextField
          label={t('usr.search')}
          type="search"
          maxLength={64}
          value={q}
          onChange={(e) => setQ(e.currentTarget.value)}
        />
        <Select
          label={t('stu.status')}
          value={status}
          placeholder={t('usr.any')}
          onChange={(e) => setStatus(e.currentTarget.value)}
          options={STAFF_USER_STATUSES.map((s) => ({
            value: s,
            label: t(s === 'active' ? 'usr.status.active' : 'usr.status.deactivated'),
          }))}
        />
        <Select
          label={t('usr.role')}
          value={role}
          placeholder={t('usr.any')}
          onChange={(e) => setRole(e.currentTarget.value)}
          options={ROLES.map((r) => ({ value: r, label: t(roleKey(r)) }))}
        />
        {hasPermission('users.manage') ? (
          <Button variant="primary" onClick={() => setAdding(true)}>
            {t('usr.add')}
          </Button>
        ) : null}
      </form>
      <LiveRegion
        message={list.status === 'ready' ? t('usr.count', { n: f.number(list.items.length) }) : ''}
      />
      <Table
        caption={t('usr.tab.users')}
        columns={columns}
        rows={list.items}
        rowKey={(u) => u.user_id}
        status={list.status}
        errorText={list.error ? problemText(t, list.error) : undefined}
        onRetry={list.reload}
        emptyText={t('usr.none')}
      />
      <Pagination
        page={list.page}
        hasPrevious={list.hasPrevious}
        hasNext={list.hasNext}
        onPrevious={list.previous}
        onNext={list.next}
        busy={list.status === 'loading'}
      />
      {adding ? (
        <CreateUserPanel
          onClose={() => setAdding(false)}
          onCreated={(u) => {
            setAdding(false);
            list.reload();
            show({ message: t('usr.created', { login: u.login }) });
            setOpen(u.user_id);
          }}
        />
      ) : null}
      {open ? (
        <UserPanel userId={open} onClose={() => setOpen(null)} onChanged={list.reload} />
      ) : null}
    </div>
  );
}
