import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { paperIncidentSchema, type PaperIncident } from '@bkl/contracts';
import { useAuth } from '../../../app/providers/AuthProvider.tsx';
import { useCursorPagination } from '../../../shared/api/index.ts';
import { useFormat, useT } from '../../../shared/i18n/index.ts';
import {
  Badge,
  Banner,
  Button,
  Card,
  DateInput,
  Pagination,
  Select,
  Table,
  TextField,
  type TableColumn,
} from '../../../shared/ui/index.ts';
import { paperApi } from '../corrections/api.ts';
import {
  correctionFieldErrors,
  correctionProblemText,
  middayOf,
  OfflineCorrectionsNotice,
  todayIn,
  useOnline,
} from '../corrections/common.tsx';

/**
 * Paper fallback back-entry (FR-105, OPS-016): when stations could not be used, staff keep the
 * paper sheet; afterwards each sheet (incident) is registered with its incident number and its
 * rows are entered as corrections with source "paper". This page lists the incidents of the
 * center and registers a new one; the rows are entered on the incident page.
 */
const INCIDENT_RE = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,39}$/;

export function PaperPage({ centerId, timeZone }: { centerId: string; timeZone: string }) {
  const t = useT();
  const f = useFormat(timeZone);
  const navigate = useNavigate();
  const { hasAnyPermission } = useAuth();
  const online = useOnline();
  const today = todayIn(timeZone);
  const [status, setStatus] = useState('');
  const page = useCursorPagination(
    `/centers/${encodeURIComponent(centerId)}/paper-incidents`,
    paperIncidentSchema,
    { query: { status: status || undefined } },
  );
  const canEnter = hasAnyPermission([
    'corrections.create',
    'corrections.propose',
    'attendance.manual_entry',
  ]);
  const [ref, setRef] = useState('');
  const [date, setDate] = useState(today);
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  const create = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!INCIDENT_RE.test(ref.trim())) errs['incident_ref'] = t('ppr.err.ref');
    if (!date || date > today) errs['business_date'] = t('ppr.err.date');
    const trimmed = note.trim();
    if (trimmed && (trimmed.length < 3 || trimmed.length > 200)) {
      errs['note'] = t('cor.err.note_length', { min: 3, max: 200 });
    }
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    setFailure(null);
    try {
      const incident = await paperApi.create(centerId, {
        incident_ref: ref.trim(),
        business_date: date,
        ...(trimmed ? { note: trimmed } : {}),
      });
      void navigate(incident.incident_id);
    } catch (err) {
      setErrors(correctionFieldErrors(t, err));
      setFailure(err);
    } finally {
      setBusy(false);
    }
  };

  const columns: TableColumn<PaperIncident>[] = [
    {
      key: 'ref',
      header: t('ppr.col.ref'),
      isRowHeader: true,
      cell: (r) => <Link to={r.incident_id}>{r.incident_ref}</Link>,
    },
    { key: 'date', header: t('hist.col.date'), cell: (r) => f.date(middayOf(r.business_date)) },
    {
      key: 'status',
      header: t('ppr.col.status'),
      cell: (r) =>
        r.status === 'open' ? (
          <Badge tone="attention">{t('ppr.status.open')}</Badge>
        ) : (
          <Badge tone="neutral" icon="check">
            {t('ppr.status.closed')}
          </Badge>
        ),
    },
    {
      key: 'entered',
      header: t('ppr.col.entered'),
      align: 'end',
      cell: (r) => f.number(r.entered_rows),
    },
    { key: 'kept', header: t('ppr.col.kept'), align: 'end', cell: (r) => f.number(r.kept_rows) },
    { key: 'opened', header: t('ppr.col.opened'), cell: (r) => f.dateTime(r.opened_at) },
  ];

  return (
    <div className="cor-stack">
      <p>{t('ppr.intro')}</p>
      {!online ? <OfflineCorrectionsNotice /> : null}
      {canEnter && online ? (
        <Card title={t('ppr.new_title')}>
          <form className="cor-stack" noValidate onSubmit={(e) => void create(e)}>
            <div className="cor-filters">
              <TextField
                label={t('ppr.field.ref')}
                hint={t('ppr.field.ref_hint')}
                required
                maxLength={40}
                value={ref}
                error={errors['incident_ref']}
                onChange={(e) => setRef(e.currentTarget.value)}
              />
              <DateInput
                label={t('ppr.field.date')}
                required
                value={date}
                max={today}
                error={errors['business_date']}
                onChange={setDate}
              />
              <TextField
                label={t('cor.field.note')}
                optional
                maxLength={200}
                value={note}
                error={errors['note']}
                onChange={(e) => setNote(e.currentTarget.value)}
              />
            </div>
            {failure && Object.keys(errors).length === 0 ? (
              <Banner tone="danger" icon="alert-circle" live="alert" title={t('cor.err.not_saved')}>
                {correctionProblemText(t, failure)}
              </Banner>
            ) : null}
            <div>
              <Button type="submit" variant="primary" busy={busy}>
                {t('ppr.create')}
              </Button>
            </div>
          </form>
        </Card>
      ) : null}
      <div className="cor-row">
        <Select
          label={t('ppr.filter.status')}
          placeholder={t('hist.filter.any')}
          value={status}
          options={[
            { value: 'open', label: t('ppr.status.open') },
            { value: 'closed', label: t('ppr.status.closed') },
          ]}
          onChange={(e) => setStatus(e.currentTarget.value)}
        />
      </div>
      <Table
        caption={t('ppr.caption')}
        columns={columns}
        rows={page.items}
        rowKey={(r) => r.incident_id}
        status={page.status}
        errorText={page.error ? correctionProblemText(t, page.error) : undefined}
        onRetry={page.reload}
        emptyText={t('ppr.empty')}
      />
      <Pagination
        page={page.page}
        hasPrevious={page.hasPrevious}
        hasNext={page.hasNext}
        onPrevious={page.previous}
        onNext={page.next}
        busy={page.status === 'loading'}
      />
    </div>
  );
}
