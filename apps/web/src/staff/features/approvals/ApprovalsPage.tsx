import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import type { Correction, Role } from '@bkl/contracts';
import { addDays } from '@bkl/domain';
import { useAuth, useMe } from '../../../app/providers/AuthProvider.tsx';
import { useFormat, useT } from '../../../shared/i18n/index.ts';
import {
  Badge,
  Banner,
  Button,
  ConfirmDialog,
  EmptyState,
  Spinner,
  TextField,
  useToast,
} from '../../../shared/ui/index.ts';
import { useResource } from '../admin/common.tsx';
import { correctionsApi, historyApi } from '../corrections/api.ts';
import { ChangeSummary } from '../corrections/ChangeSummary.tsx';
import {
  ApprovalBadge,
  ChangedAfterReportingBadge,
  correctionProblemText,
  middayOf,
  OfflineCorrectionsNotice,
  reasonLabel,
  todayIn,
  typeLabel,
  useOnline,
} from '../corrections/common.tsx';

/**
 * Approval queue (FR-050, BR-ATT-026, BR-ATT-027; DOC-009 W16): corrections waiting for a decision,
 * oldest first, each with its before/after values, reason, who asked and why approval is needed.
 * Four-eyes: the person who made a change cannot approve it; only a single-staff center may
 * self-approve, with a reason that is listed on the HQ report (shown below for approvers).
 */
const NOTE_MIN = 3;
const NOTE_MAX = 200;
/**
 * History window of the name lookup: approvers read up to MAX_REPORT_RANGE_DAYS; Center Staff only
 * the recent days their center allows (staff_history_days, 30 by default).
 */
const NAME_LOOKUP_DAYS_APPROVER = 399;
const NAME_LOOKUP_DAYS_STAFF = 29;

type Decision = { kind: 'approve' | 'reject'; correction: Correction; self: boolean };

export function ApprovalsPage({ centerId, timeZone }: { centerId: string; timeZone: string }) {
  const t = useT();
  const f = useFormat(timeZone);
  const me = useMe();
  const { hasPermission } = useAuth();
  const { show } = useToast();
  const online = useOnline();
  const canDecide = hasPermission('corrections.approve');
  const today = todayIn(timeZone);
  const pending = useResource(`pending:${centerId}`, (signal) =>
    correctionsApi.list({ center_id: centerId, status: 'pending', limit: 200 }, signal),
  );
  // Student names for the queue (the correction resource carries ids only).
  const names = useResource(`pending-names:${centerId}`, (signal) =>
    historyApi.corrections(
      {
        center_id: centerId,
        approval_status: 'pending',
        from: addDays(today, -(canDecide ? NAME_LOOKUP_DAYS_APPROVER : NAME_LOOKUP_DAYS_STAFF)),
        to: today,
        limit: 200,
      },
      signal,
    ),
  );
  const nameOf = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of names.data?.items ?? []) {
      if (c.student_display_name) m.set(c.correction_id, c.student_display_name);
    }
    return m;
  }, [names.data]);
  const [decision, setDecision] = useState<Decision | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [showSelf, setShowSelf] = useState(false);

  const myRoles = useMemo(
    () =>
      new Set<Role>(
        me.roles.filter((r) => r.center_id === null || r.center_id === centerId).map((r) => r.role),
      ),
    [me.roles, centerId],
  );

  const close = () => {
    setDecision(null);
    setNote('');
    setError(null);
  };

  if (pending.status === 'loading' && !pending.data) return <Spinner />;

  const items = pending.data?.items ?? [];

  return (
    <div className="cor-stack">
      <p>{canDecide ? t('apr.intro_approver') : t('apr.intro_proposer')}</p>
      {!online ? <OfflineCorrectionsNotice /> : null}
      {pending.error ? (
        <Banner tone="danger" icon="alert-circle" live="alert" title={t('apr.load_failed')}>
          {correctionProblemText(t, pending.error)}
        </Banner>
      ) : null}
      <p className="cor-count" role="status">
        {t('apr.count', { n: items.length })}
      </p>
      {items.length === 0 && pending.status === 'ready' ? (
        <EmptyState icon="corrections" title={t('apr.empty')} />
      ) : (
        <ul className="cor-list" aria-label={t('apr.list_label')}>
          {items.map((c) => {
            const mine = c.actor_id === me.user_id;
            const roleAllowed = c.approver_roles.some((r) => myRoles.has(r));
            const selfOk = mine && c.self_approval_allowed;
            const blocked = !canDecide || !roleAllowed || (mine && !selfOk);
            return (
              <li key={c.correction_id} className="cor-item">
                <div className="cor-item__head">
                  {/* h2: the queue sits directly under the page's h1 (WCAG 1.3.1, A11Y-06). */}
                  <h2 className="cor-item__title">
                    {typeLabel(t, c.type)}
                    {nameOf.get(c.correction_id) ? ` - ${nameOf.get(c.correction_id)}` : ''}
                  </h2>
                  <div className="cor-chips">
                    <ApprovalBadge status={c.approval_status} />
                    {c.period_state === 'locked' ? <ChangedAfterReportingBadge /> : null}
                  </div>
                </div>
                <p className="cor-muted">
                  {t('apr.asked_by', {
                    name: mine ? t('apr.you') : (c.actor_name ?? t('hist.unknown_person')),
                    time: f.dateTime(c.created_at),
                  })}
                  {c.business_date
                    ? ` - ${t('apr.record_day', { date: f.date(middayOf(c.business_date)) })}`
                    : ''}
                </p>
                {c.approval_reason ? (
                  <p>
                    <Badge tone="attention">{t(`apr.reason.${c.approval_reason}`)}</Badge>
                  </p>
                ) : null}
                <p>
                  {t('hist.detail.reason', { reason: reasonLabel(t, c.reason_code) })}
                  {c.note ? ` - ${c.note}` : ''}
                </p>
                <ChangeSummary
                  before={c.before}
                  after={c.after}
                  timeZone={timeZone}
                  studentName={nameOf.get(c.correction_id) ?? null}
                />
                <p className="cor-muted">
                  {t('apr.approver_roles', {
                    roles: c.approver_roles.map((r) => t(`role.${r}`)).join(', '),
                  })}
                </p>
                {mine && !selfOk ? (
                  <Banner tone="info" live="off">
                    {t('apr.four_eyes')}
                  </Banner>
                ) : null}
                {selfOk && canDecide ? (
                  <Banner tone="attention" live="off">
                    {t('apr.self_allowed')}
                  </Banner>
                ) : null}
                {canDecide && !roleAllowed ? (
                  <p className="cor-muted">{t('apr.role_not_allowed')}</p>
                ) : null}
                <div className="cor-item__actions">
                  {c.session_id ? (
                    <Link to={`/staff/history/sessions/${c.session_id}`}>
                      {t('apr.open_visit')}
                    </Link>
                  ) : null}
                  {canDecide && online && !blocked ? (
                    <>
                      <Button
                        variant="primary"
                        onClick={() => setDecision({ kind: 'approve', correction: c, self: mine })}
                      >
                        {t(mine ? 'apr.self_approve' : 'apr.approve')}
                      </Button>
                      {!mine ? (
                        <Button
                          variant="secondary"
                          onClick={() =>
                            setDecision({ kind: 'reject', correction: c, self: false })
                          }
                        >
                          {t('apr.reject')}
                        </Button>
                      ) : null}
                    </>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {canDecide ? (
        <section className="cor-section">
          <h2>{t('apr.self_report_title')}</h2>
          <p className="cor-muted">{t('apr.self_report_intro')}</p>
          {showSelf ? (
            <SelfApprovedList centerId={centerId} timeZone={timeZone} />
          ) : (
            <div>
              <Button variant="secondary" onClick={() => setShowSelf(true)}>
                {t('apr.self_report_show')}
              </Button>
            </div>
          )}
        </section>
      ) : null}

      <ConfirmDialog
        open={decision !== null}
        title={
          decision?.kind === 'reject'
            ? t('apr.reject_title')
            : decision?.self
              ? t('apr.self_approve_title')
              : t('apr.approve_title')
        }
        tone={decision?.kind === 'reject' ? 'danger' : 'default'}
        confirmLabel={decision?.kind === 'reject' ? t('apr.reject') : t('apr.approve')}
        onCancel={close}
        errorText={error ?? undefined}
        onConfirm={async () => {
          if (!decision) return;
          const trimmed = note.trim();
          const needNote = decision.kind === 'reject' || decision.self;
          if ((needNote || trimmed) && (trimmed.length < NOTE_MIN || trimmed.length > NOTE_MAX)) {
            setError(t('cor.err.note_length', { min: NOTE_MIN, max: NOTE_MAX }));
            return;
          }
          try {
            if (decision.kind === 'approve') {
              await correctionsApi.approve(decision.correction.correction_id, trimmed || undefined);
              show({ message: t('apr.approved_toast') });
            } else {
              await correctionsApi.reject(decision.correction.correction_id, trimmed);
              show({ message: t('apr.rejected_toast'), tone: 'info' });
            }
            close();
            pending.reload();
            names.reload();
          } catch (e) {
            setError(correctionProblemText(t, e));
          }
        }}
      >
        <p>
          {decision?.kind === 'reject'
            ? t('apr.reject_body')
            : decision?.self
              ? t('apr.self_approve_body')
              : t('apr.approve_body')}
        </p>
        <TextField
          label={t('cor.field.note')}
          hint={t('cor.field.note_hint', { min: NOTE_MIN, max: NOTE_MAX })}
          required={decision?.kind === 'reject' || decision?.self === true}
          optional={decision?.kind !== 'reject' && decision?.self !== true}
          maxLength={NOTE_MAX}
          value={note}
          onChange={(e) => setNote(e.currentTarget.value)}
        />
      </ConfirmDialog>
    </div>
  );
}

/** BR-ATT-026: self-approvals of single-staff centers, listed for HQ review. */
function SelfApprovedList({ centerId, timeZone }: { centerId: string; timeZone: string }) {
  const t = useT();
  const f = useFormat(timeZone);
  const res = useResource(`self:${centerId}`, (signal) =>
    correctionsApi.list({ center_id: centerId, self_approved: 'true', limit: 200 }, signal),
  );
  if (res.status === 'loading' && !res.data) return <Spinner />;
  if (res.error) {
    return (
      <Banner tone="danger" live="alert">
        {correctionProblemText(t, res.error)}
      </Banner>
    );
  }
  const items = res.data?.items ?? [];
  if (items.length === 0) return <p className="cor-muted">{t('apr.self_report_empty')}</p>;
  return (
    <ul className="cor-list">
      {items.map((c) => (
        <li key={c.correction_id} className="cor-item">
          <p className="cor-item__title">{typeLabel(t, c.type)}</p>
          <p className="cor-muted">
            {t('apr.self_line', {
              name: c.actor_name ?? t('hist.unknown_person'),
              time: c.approval ? f.dateTime(c.approval.decided_at) : '',
            })}
          </p>
          {c.approval?.note ? <p>{c.approval.note}</p> : null}
        </li>
      ))}
    </ul>
  );
}
