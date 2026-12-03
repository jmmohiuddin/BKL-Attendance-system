import { useEffect, useState } from 'react';
import {
  accountAuditResponseSchema,
  type AccountAuditFinding,
  type AccountAuditItem,
  type MessageKey,
} from '@bkl/contracts';
import { api } from '../../../shared/api/index.ts';
import { useFormat, useT } from '../../../shared/i18n/index.ts';
import {
  Badge,
  Banner,
  Button,
  Card,
  Checkbox,
  LiveRegion,
  RadioGroup,
  Table,
  TextField,
  type BadgeTone,
  type IconName,
  type TableColumn,
} from '../../../shared/ui/index.ts';
import { problemText, useResource } from '../admin/common.tsx';
import { roleKey } from './fields.tsx';
import { UserPanel } from './UserPanel.tsx';

/**
 * Staff account review (NFR-046, TC-NFR-014; FR-071 named accounts, FR-073 two-step sign-in), the
 * "Account review" tab under Users and roles. HQ checks that every HQ, administrator and support
 * account is an individual, named account with two-step sign-in, using
 * GET /users/account-audit (`users.read` for all centers; the tab is hidden otherwise and the
 * server answers 403 to anyone else). Filters: which accounts (privileged / all), deactivated
 * accounts, and the number of days without sign-in after which an account counts as unused.
 * Every finding is a badge with words and an icon (never colour alone, UX-018).
 */

type Scope = 'privileged' | 'all';

export const DORMANT_MIN = 7;
export const DORMANT_MAX = 730;
const DORMANT_DEFAULT = 90;

const FINDINGS: Record<AccountAuditFinding, { key: MessageKey; tone: BadgeTone; icon: IconName }> =
  {
    mfa_missing: { key: 'usr.audit.finding.mfa_missing', tone: 'danger', icon: 'lock' },
    privileged_without_mfa: {
      key: 'usr.audit.finding.privileged_without_mfa',
      tone: 'danger',
      icon: 'user-shield',
    },
    generic_login: { key: 'usr.audit.finding.generic_login', tone: 'danger', icon: 'warning' },
    password_change_pending: {
      key: 'usr.audit.finding.password_change_pending',
      tone: 'attention',
      icon: 'warning',
    },
    never_signed_in: {
      key: 'usr.audit.finding.never_signed_in',
      tone: 'attention',
      icon: 'clock',
    },
    dormant: { key: 'usr.audit.finding.dormant', tone: 'attention', icon: 'clock' },
  };

function parseDays(raw: string): number | null {
  if (!/^\d{1,4}$/.test(raw.trim())) return null;
  const n = Number(raw.trim());
  return n >= DORMANT_MIN && n <= DORMANT_MAX ? n : null;
}

export function AccountAuditTab() {
  const t = useT();
  const f = useFormat();
  const [scope, setScope] = useState<Scope>('privileged');
  const [includeDeactivated, setIncludeDeactivated] = useState(false);
  const [daysText, setDaysText] = useState(String(DORMANT_DEFAULT));
  const [days, setDays] = useState(DORMANT_DEFAULT);
  const [open, setOpen] = useState<string | null>(null);
  const typedDays = parseDays(daysText);

  // Apply a valid number of days after a short pause in typing; an invalid one keeps the last.
  useEffect(() => {
    if (typedDays === null || typedDays === days) return undefined;
    const id = setTimeout(() => setDays(typedDays), 400);
    return () => clearTimeout(id);
  }, [typedDays, days]);

  const resource = useResource(`${scope}|${includeDeactivated}|${days}`, (signal) =>
    api.get('/users/account-audit', {
      query: { scope, include_deactivated: includeDeactivated, dormant_days: days },
      schema: accountAuditResponseSchema,
      signal,
    }),
  );
  const report = resource.data;
  const findingText = (finding: AccountAuditFinding) =>
    t(
      FINDINGS[finding].key,
      finding === 'dormant' ? { n: f.number(report?.dormant_days ?? days) } : undefined,
    );

  const columns: TableColumn<AccountAuditItem>[] = [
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
      cell: (u) => u.roles.map((r) => t(roleKey(r.role))).join(', ') || t('usr.no_roles'),
    },
    {
      key: 'status',
      header: t('stu.status'),
      cell: (u) => (
        <Badge tone={u.status === 'active' ? 'arrival' : 'neutral'}>
          {t(u.status === 'active' ? 'usr.status.active' : 'usr.status.deactivated')}
        </Badge>
      ),
    },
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
    {
      key: 'findings',
      header: t('usr.audit.findings'),
      cell: (u) =>
        u.findings.length === 0 ? (
          <Badge tone="arrival" icon="check">
            {t('usr.audit.summary.compliant')}
          </Badge>
        ) : (
          <span className="adm-actions">
            {u.findings.map((finding) => (
              <Badge key={finding} tone={FINDINGS[finding].tone} icon={FINDINGS[finding].icon}>
                {findingText(finding)}
              </Badge>
            ))}
          </span>
        ),
    },
  ];

  return (
    <div className="adm-stack">
      <p>{t('usr.audit.intro')}</p>
      <form className="adm-row" onSubmit={(e) => e.preventDefault()}>
        <RadioGroup
          legend={t('usr.audit.scope')}
          name="account-audit-scope"
          inline
          value={scope}
          onChange={(v) => setScope(v === 'all' ? 'all' : 'privileged')}
          options={[
            { value: 'privileged', label: t('usr.audit.scope.privileged') },
            { value: 'all', label: t('usr.audit.scope.all') },
          ]}
        />
        <Checkbox
          label={t('usr.audit.include_deactivated')}
          checked={includeDeactivated}
          onChange={(e) => setIncludeDeactivated(e.currentTarget.checked)}
        />
        <TextField
          label={t('usr.audit.dormant_days')}
          hint={t('usr.audit.dormant_hint')}
          type="number"
          inputMode="numeric"
          min={DORMANT_MIN}
          max={DORMANT_MAX}
          step={1}
          value={daysText}
          error={typedDays === null ? t('usr.audit.dormant_invalid') : undefined}
          onChange={(e) => setDaysText(e.currentTarget.value)}
        />
        <Button variant="secondary" onClick={resource.reload} busy={resource.status === 'loading'}>
          {t('usr.audit.refresh')}
        </Button>
      </form>

      {report ? (
        <Card title={t('usr.audit.summary')}>
          <dl className="adm-dl">
            <dt>{t('usr.audit.summary.accounts')}</dt>
            <dd>{f.number(report.summary.accounts)}</dd>
            <dt>{t('usr.audit.summary.mfa_required')}</dt>
            <dd>{f.number(report.summary.mfa_required)}</dd>
            <dt>{t('usr.audit.summary.mfa_enrolled')}</dt>
            <dd>{f.number(report.summary.mfa_enrolled)}</dd>
            <dt>{t('usr.audit.summary.compliant')}</dt>
            <dd>{f.number(report.summary.compliant)}</dd>
            <dt>{t('usr.audit.summary.with_findings')}</dt>
            <dd>{f.number(report.summary.with_findings)}</dd>
          </dl>
          <p className="adm-muted">
            {t('usr.audit.generated', { time: f.dateTime(report.generated_at) })}
          </p>
          {report.summary.with_findings === 0 ? (
            <Banner tone="success" icon="check" live="off" title={t('usr.audit.all_ok')} />
          ) : (
            <Banner
              tone="attention"
              icon="warning"
              live="off"
              title={t('usr.audit.some_findings', { n: f.number(report.summary.with_findings) })}
            />
          )}
        </Card>
      ) : null}

      <LiveRegion
        message={
          resource.status !== 'ready' || !report
            ? ''
            : report.summary.with_findings === 0
              ? t('usr.audit.all_ok')
              : t('usr.audit.some_findings', { n: f.number(report.summary.with_findings) })
        }
      />
      <Table
        caption={t('usr.audit.caption')}
        columns={columns}
        rows={report?.items ?? []}
        rowKey={(u) => u.user_id}
        status={resource.status}
        errorText={resource.error ? problemText(t, resource.error) : undefined}
        onRetry={resource.reload}
        emptyText={t('usr.audit.none')}
      />
      {open ? (
        <UserPanel userId={open} onClose={() => setOpen(null)} onChanged={resource.reload} />
      ) : null}
    </div>
  );
}
