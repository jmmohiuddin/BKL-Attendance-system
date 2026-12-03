import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import {
  PRIVACY_REQUEST_STATUSES,
  PRIVACY_REQUEST_TYPES,
  privacyRequestSchema,
  type PrivacyRequest,
} from '@bkl/contracts';
import { useMe } from '../../../app/providers/AuthProvider.tsx';
import { useCursorPagination, type Query } from '../../../shared/api/index.ts';
import { useFormat, useT } from '../../../shared/i18n/index.ts';
import {
  Badge,
  Button,
  Checkbox,
  Pagination,
  Select,
  Table,
  type TableColumn,
} from '../../../shared/ui/index.ts';
import { PRIVACY_REQUESTS_PATH, daysUntil } from './api.ts';
import { STATUS_LABEL, STATUS_TONE, TYPE_LABEL } from './labels.ts';
import { NewRequestPanel } from './NewRequestPanel.tsx';

/**
 * Data-subject request log (FR-113, NFR-061 "answered within 30 days"): newest first, with the due
 * date and an overdue mark. Rows carry the internal student id only (no names in the list).
 */
export function RequestsTab() {
  const t = useT();
  const f = useFormat();
  const me = useMe();
  const navigate = useNavigate();
  const [status, setStatus] = useState<string>('open');
  const [type, setType] = useState<string>('');
  const [center, setCenter] = useState<string>('');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [creating, setCreating] = useState(false);

  const query = useMemo<Query>(
    () => ({
      status: status || undefined,
      type: type || undefined,
      center_id: center || undefined,
      overdue: overdueOnly ? 'true' : undefined,
    }),
    [status, type, center, overdueOnly],
  );
  const list = useCursorPagination(PRIVACY_REQUESTS_PATH, privacyRequestSchema, { query });
  const centerCode = (id: string) => me.centers.find((c) => c.center_id === id)?.center_code ?? '';

  const columns: TableColumn<PrivacyRequest>[] = [
    {
      key: 'received',
      header: t('prv.col.received'),
      isRowHeader: true,
      cell: (r) => (
        <Link to={`/staff/privacy/requests/${r.request_id}`}>{f.date(r.received_at)}</Link>
      ),
    },
    { key: 'type', header: t('prv.col.type'), cell: (r) => t(TYPE_LABEL[r.type]) },
    {
      key: 'reference',
      header: t('prv.col.reference'),
      cell: (r) => <span className="adm-mono">{r.request_reference}</span>,
    },
    { key: 'center', header: t('prv.col.center'), cell: (r) => centerCode(r.center_id) },
    {
      key: 'status',
      header: t('prv.col.status'),
      cell: (r) => (
        <span className="prv-badges">
          <Badge tone={STATUS_TONE[r.status]}>{t(STATUS_LABEL[r.status])}</Badge>
          {r.overdue ? (
            <Badge tone="danger" icon="warning">
              {t('prv.overdue')}
            </Badge>
          ) : null}
        </span>
      ),
    },
    {
      key: 'due',
      header: t('prv.col.due'),
      cell: (r) =>
        r.status === 'open' ? (
          <span>
            {f.date(r.due_at)}
            <span className="adm-muted prv-due-note">
              {' '}
              {daysUntil(r.due_at) >= 0
                ? t('prv.due_in', { n: f.number(daysUntil(r.due_at)) })
                : t('prv.due_ago', { n: f.number(-daysUntil(r.due_at)) })}
            </span>
          </span>
        ) : (
          <span className="adm-muted">{r.closed_at ? f.date(r.closed_at) : '-'}</span>
        ),
    },
  ];

  return (
    <div className="adm-stack">
      <div className="prv-toolbar">
        <div className="prv-filters" role="group" aria-label={t('prv.filters')}>
          <Select
            label={t('prv.filter.status')}
            value={status}
            onChange={(e) => setStatus(e.currentTarget.value)}
            options={[
              { value: '', label: t('prv.filter.all') },
              ...PRIVACY_REQUEST_STATUSES.map((s) => ({ value: s, label: t(STATUS_LABEL[s]) })),
            ]}
          />
          <Select
            label={t('prv.filter.type')}
            value={type}
            onChange={(e) => setType(e.currentTarget.value)}
            options={[
              { value: '', label: t('prv.filter.all') },
              ...PRIVACY_REQUEST_TYPES.map((s) => ({ value: s, label: t(TYPE_LABEL[s]) })),
            ]}
          />
          {me.centers.length > 1 ? (
            <Select
              label={t('prv.filter.center')}
              value={center}
              onChange={(e) => setCenter(e.currentTarget.value)}
              options={[
                { value: '', label: t('prv.filter.all_centers') },
                ...me.centers.map((c) => ({
                  value: c.center_id,
                  label: `${c.center_code} ${c.name}`,
                })),
              ]}
            />
          ) : null}
          <Checkbox
            label={t('prv.filter.overdue')}
            checked={overdueOnly}
            onChange={(e) => setOverdueOnly(e.currentTarget.checked)}
          />
        </div>
        <Button variant="primary" icon="lock" onClick={() => setCreating(true)}>
          {t('prv.new')}
        </Button>
      </div>
      <Table
        caption={t('prv.list_caption')}
        columns={columns}
        rows={list.items}
        rowKey={(r) => r.request_id}
        status={list.status}
        onRetry={list.reload}
        emptyText={t('prv.list_empty')}
        rowState={(r) => (r.overdue ? 'stale' : undefined)}
      />
      <Pagination
        page={list.page}
        hasPrevious={list.hasPrevious}
        hasNext={list.hasNext}
        onPrevious={list.previous}
        onNext={list.next}
        busy={list.status === 'loading'}
      />
      <NewRequestPanel
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(r) => {
          setCreating(false);
          void navigate(`/staff/privacy/requests/${r.request_id}`);
        }}
      />
    </div>
  );
}
