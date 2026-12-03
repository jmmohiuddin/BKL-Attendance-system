import { useRef, useState, type FormEvent } from 'react';
import { CENTER_STATUSES, centerSchema, type Center, type CenterStatus } from '@bkl/contracts';
import { api, useCursorPagination } from '../../../shared/api/index.ts';
import { useFormat, useT } from '../../../shared/i18n/index.ts';
import {
  Badge,
  Button,
  Pagination,
  Select,
  SidePanel,
  Table,
  TextField,
  useToast,
  type TableColumn,
} from '../../../shared/ui/index.ts';
import { useAuth } from '../../../app/providers/AuthProvider.tsx';
import {
  ConflictDialog,
  fieldErrorsOf,
  FormError,
  isVersionConflict,
  problemText,
} from '../admin/common.tsx';

/**
 * Centers (FR-069, DOC-013 21.1): HQ administrators (centers.manage) add a center and change its name,
 * time zone or status. Codes are permanent (they appear in exports and import files). Edits are
 * versioned: a stale edit gets the conflict dialog (FR-053).
 */

const centersApi = {
  create(body: { center_code: string; name: string; time_zone: string; status: CenterStatus }) {
    return api.post('/centers', body, { schema: centerSchema });
  },
  update(
    id: string,
    body: { version: number; name: string; time_zone: string; status: CenterStatus },
  ) {
    return api.patch(`/centers/${encodeURIComponent(id)}`, body, { schema: centerSchema });
  },
};

export function CentersAdmin() {
  const t = useT();
  const f = useFormat();
  const auth = useAuth();
  const list = useCursorPagination('/centers', centerSchema, { limit: 50 });
  const [editing, setEditing] = useState<Center | 'new' | null>(null);

  const columns: TableColumn<Center>[] = [
    {
      key: 'code',
      header: t('set.center.code'),
      cell: (c) => <span className="adm-mono">{c.center_code}</span>,
    },
    { key: 'name', header: t('set.center.name'), isRowHeader: true, cell: (c) => c.name },
    { key: 'tz', header: t('set.center.time_zone'), cell: (c) => c.time_zone },
    {
      key: 'status',
      header: t('stu.status'),
      cell: (c) => (
        <Badge tone={c.status === 'active' ? 'arrival' : 'neutral'}>
          {t(c.status === 'active' ? 'set.center.active' : 'set.center.inactive')}
        </Badge>
      ),
    },
    { key: 'updated', header: t('set.center.updated'), cell: (c) => f.dateTime(c.updated_at) },
    {
      key: 'actions',
      header: t('common.actions'),
      hideHeader: true,
      align: 'end',
      cell: (c) => (
        <Button variant="row" onClick={() => setEditing(c)}>
          {t('set.center.edit', { name: c.name })}
        </Button>
      ),
    },
  ];

  return (
    <div className="adm-stack">
      <div className="adm-actions" style={{ justifyContent: 'space-between' }}>
        <p>{t('set.center.intro')}</p>
        <Button variant="primary" onClick={() => setEditing('new')}>
          {t('set.center.add')}
        </Button>
      </div>
      <Table
        caption={t('set.tab.centers')}
        columns={columns}
        rows={list.items}
        rowKey={(c) => c.center_id}
        status={list.status}
        errorText={list.error ? problemText(t, list.error) : undefined}
        onRetry={list.reload}
        emptyText={t('set.center.none')}
      />
      <Pagination
        page={list.page}
        hasPrevious={list.hasPrevious}
        hasNext={list.hasNext}
        onPrevious={list.previous}
        onNext={list.next}
        busy={list.status === 'loading'}
      />
      {editing ? (
        <CenterPanel
          center={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            list.reload();
            // The new or renamed center appears in the header center picker.
            void auth.refresh({ quiet: true });
          }}
          onConflict={() => list.reload()}
        />
      ) : null}
    </div>
  );
}

function CenterPanel({
  center,
  onClose,
  onSaved,
  onConflict,
}: {
  center: Center | null;
  onClose: () => void;
  onSaved: () => void;
  onConflict: () => void;
}) {
  const t = useT();
  const { show } = useToast();
  const firstRef = useRef<HTMLInputElement>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState(center?.name ?? '');
  const [timeZone, setTimeZone] = useState(center?.time_zone ?? 'Asia/Dhaka');
  const [status, setStatus] = useState<CenterStatus>(center?.status ?? 'active');
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [conflict, setConflict] = useState(false);
  const server = fieldErrorsOf(t, error);

  const local = {
    center_code:
      center === null && !/^[A-Za-z0-9]+(-[A-Za-z0-9]+)*$/.test(code.trim())
        ? t('set.center.code_hint')
        : undefined,
    name: name.trim() === '' ? t('set.required') : undefined,
    time_zone: timeZone.trim() === '' ? t('set.required') : undefined,
  };
  const err = (k: keyof typeof local) => (touched ? local[k] : undefined) ?? server[k];

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    setTouched(true);
    if (Object.values(local).some(Boolean) || busy) return;
    setBusy(true);
    setError(null);
    const req = center
      ? centersApi.update(center.center_id, {
          version: center.version,
          name: name.trim(),
          time_zone: timeZone.trim(),
          status,
        })
      : centersApi.create({
          center_code: code.trim().toUpperCase(),
          name: name.trim(),
          time_zone: timeZone.trim(),
          status,
        });
    req
      .then(() => {
        show({ message: t('set.center.saved') });
        onSaved();
      })
      .catch((ex: unknown) => {
        setBusy(false);
        if (isVersionConflict(ex)) setConflict(true);
        else setError(ex);
      });
  };

  return (
    <>
      <SidePanel
        open={!conflict}
        title={center ? t('set.center.edit_title', { name: center.name }) : t('set.center.add')}
        onClose={onClose}
        dismissible={!busy}
        initialFocus={firstRef}
        footer={
          <div className="adm-actions adm-actions--end">
            <Button variant="secondary" onClick={onClose} disabled={busy}>
              {t('common.cancel')}
            </Button>
            <Button variant="primary" busy={busy} onClick={() => submit()}>
              {t('common.save')}
            </Button>
          </div>
        }
      >
        <form className="adm-stack" onSubmit={submit} noValidate>
          <FormError error={error} />
          {center ? (
            <p>
              {t('set.center.code')}: <span className="adm-mono">{center.center_code}</span>
            </p>
          ) : (
            <TextField
              ref={firstRef}
              label={t('set.center.code')}
              hint={t('set.center.code_hint')}
              required
              maxLength={16}
              autoCapitalize="characters"
              spellCheck={false}
              value={code}
              error={err('center_code')}
              onChange={(e) => setCode(e.currentTarget.value)}
            />
          )}
          <TextField
            ref={center ? firstRef : undefined}
            label={t('set.center.name')}
            required
            maxLength={120}
            value={name}
            error={err('name')}
            onChange={(e) => setName(e.currentTarget.value)}
          />
          <TextField
            label={t('set.center.time_zone')}
            hint={t('set.center.time_zone_hint')}
            required
            maxLength={64}
            spellCheck={false}
            value={timeZone}
            error={err('time_zone')}
            onChange={(e) => setTimeZone(e.currentTarget.value)}
          />
          <Select
            label={t('stu.status')}
            value={status}
            error={server['status']}
            onChange={(e) => setStatus(e.currentTarget.value as CenterStatus)}
            options={CENTER_STATUSES.map((s) => ({
              value: s,
              label: t(s === 'active' ? 'set.center.active' : 'set.center.inactive'),
            }))}
          />
          {center && center.status === 'active' && status === 'inactive' ? (
            <p className="adm-muted">{t('set.center.inactive_note')}</p>
          ) : null}
        </form>
      </SidePanel>
      <ConflictDialog
        open={conflict}
        onClose={() => setConflict(false)}
        onReload={() => {
          setConflict(false);
          onConflict();
          onClose();
        }}
      />
    </>
  );
}
