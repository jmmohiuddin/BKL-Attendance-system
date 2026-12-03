import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import type {
  Device,
  DevicePairingCodeResponse,
  MessageKey,
  ScannerStatus,
  StationStatusLogItem,
} from '@bkl/contracts';
import { STATION_LOG_EVENTS } from '@bkl/contracts';
import { AbortedError, isProblem } from '../../../shared/api/index.ts';
import { useAuth } from '../../../app/providers/AuthProvider.tsx';
import { useCenterTimeZone } from '../../../app/providers/CenterProvider.tsx';
import { useLiveEvents } from '../../../app/providers/LiveProvider.tsx';
import { useFormat, useT } from '../../../shared/i18n/index.ts';
import {
  Banner,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  PageHeader,
  Select,
  Spinner,
  Table,
  useToast,
  type TableColumn,
} from '../../../shared/ui/index.ts';
import { copyText, devicesApi, diagnosticsText, type StationLogEvent } from './api.ts';
import {
  deviceErrorMessage,
  EditDevicePanel,
  isVersionConflict,
  ReplacePanel,
  RevokeDialog,
} from './DeviceActions.tsx';
import { SCANNER_KEY } from './labels.ts';
import { PairingCodeDialog } from './PairingCodeDialog.tsx';
import { ReadinessLadder, StationFacts, StatusBadges } from './StationCard.tsx';
import './devices.css';

/**
 * One station (W21; FR-078..FR-083): honest status and readiness ladder, facts, the actions the
 * user's role allows (rename / scanner type: devices.manage; new pairing code: devices.enrol;
 * revoke: devices.revoke; replace: both), copy diagnostics (no student data) and the status
 * history. Out-of-scope or unknown stations are a plain "not found" (center isolation, 404).
 */

type Dialog = 'edit' | 'repair' | 'revoke' | 'replace' | null;

function StatusLog({ deviceId, timeZone }: { deviceId: string; timeZone: string }) {
  const t = useT();
  const f = useFormat(timeZone);
  const [event, setEvent] = useState<StationLogEvent | ''>('');
  const [items, setItems] = useState<StationStatusLogItem[] | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const load = useCallback(
    async (after: string | null, signal?: AbortSignal) => {
      try {
        const page = await devicesApi.statusLog(
          deviceId,
          { event: event || undefined, cursor: after },
          signal,
        );
        setItems((cur) => (after ? [...(cur ?? []), ...page.items] : page.items));
        setCursor(page.next_cursor);
        setFailed(false);
      } catch (e: unknown) {
        if (e instanceof AbortedError) return;
        setFailed(true);
      }
    },
    [deviceId, event],
  );

  useEffect(() => {
    setItems(null);
    const c = new AbortController();
    void load(null, c.signal);
    return () => c.abort();
  }, [load]);

  /** Readiness as words (the log stores the station's raw readiness value). */
  const readinessText = (value: string): string => {
    if (value === 'ready') return t('dev.scanner.receiving');
    return value in SCANNER_KEY ? t(SCANNER_KEY[value as ScannerStatus]) : value;
  };

  const detail = (i: StationStatusLogItem): string => {
    const parts: string[] = [];
    if (i.readiness) parts.push(t('dev.log.readiness', { value: readinessText(i.readiness) }));
    if (i.queue_depth !== null) parts.push(t('dev.log.queue', { n: f.number(i.queue_depth) }));
    if (i.app_version) parts.push(t('dev.log.version', { value: i.app_version }));
    if (i.clock_offset_s !== null)
      parts.push(t('dev.log.offset', { n: f.number(i.clock_offset_s) }));
    return parts.join(' · ');
  };

  const columns: TableColumn<StationStatusLogItem>[] = [
    { key: 'at', header: t('dev.log.col_time'), cell: (i) => f.dateTime(i.at) },
    {
      key: 'event',
      header: t('dev.log.col_event'),
      isRowHeader: true,
      cell: (i) => t(`dev.log.event.${i.event}` as MessageKey),
    },
    { key: 'detail', header: t('dev.log.col_detail'), cell: detail },
  ];

  return (
    <Card title={t('dev.log.title')}>
      <div className="dev-toolbar">
        <Select
          label={t('dev.log.filter')}
          value={event}
          onChange={(e) => setEvent(e.currentTarget.value as StationLogEvent | '')}
          options={[
            { value: '', label: t('dev.log.all') },
            ...STATION_LOG_EVENTS.map((ev) => ({
              value: ev,
              label: t(`dev.log.event.${ev}` as MessageKey),
            })),
          ]}
        />
      </div>
      <Table
        caption={t('dev.log.title')}
        columns={columns}
        rows={items ?? []}
        rowKey={(i) => String(i.id)}
        status={failed ? 'error' : items === null ? 'loading' : 'ready'}
        onRetry={() => void load(null)}
        emptyText={t('dev.log.empty')}
      />
      {cursor ? (
        <Button
          variant="ghost"
          busy={loadingMore}
          onClick={() => {
            setLoadingMore(true);
            void load(cursor).finally(() => setLoadingMore(false));
          }}
        >
          {t('dev.log.more')}
        </Button>
      ) : null}
    </Card>
  );
}

export function DeviceDetailPage() {
  const t = useT();
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { hasPermission } = useAuth();
  const timeZone = useCenterTimeZone();
  const toast = useToast();
  const [device, setDevice] = useState<Device | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'not_found' | 'error'>('loading');
  const [dialog, setDialog] = useState<Dialog>(null);
  const [code, setCode] = useState<{ label: string; res: DevicePairingCodeResponse } | null>(null);
  const [repairError, setRepairError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Only the newest load writes: a reload of the previous station (live event or conflict, no abort
  // signal) must not land on the page of its replacement after navigating there.
  const seq = useRef(0);
  const load = useCallback(
    async (signal?: AbortSignal) => {
      const mine = ++seq.current;
      try {
        const next = await devicesApi.get(id, signal);
        if (mine !== seq.current) return;
        setDevice(next);
        setState('ready');
      } catch (e: unknown) {
        if (e instanceof AbortedError || mine !== seq.current) return;
        setState(isProblem(e, 'not-found') ? 'not_found' : 'error');
      }
    },
    [id],
  );

  useEffect(() => {
    setState('loading');
    setDevice(null);
    // A conflict notice belongs to the station it was raised on (e.g. not to its replacement).
    setNotice(null);
    const c = new AbortController();
    void load(c.signal);
    return () => c.abort();
  }, [load]);

  useLiveEvents((event) => {
    if (event.type === 'station.status' && event.data['device_id'] === id) void load();
  });

  const onConflict = () => void load();

  if (state === 'loading') return <Spinner label={t('common.loading')} />;
  if (state === 'not_found' || state === 'error' || !device) {
    return (
      <>
        <PageHeader title={t('stf.nav.devices')} />
        <EmptyState
          icon="station"
          title={state === 'not_found' ? t('dev.not_found') : t('adm.load_failed')}
          action={
            <Link className="dev-link" to="/staff/devices">
              {t('dev.back')}
            </Link>
          }
        />
      </>
    );
  }

  const live = device.status !== 'revoked';
  const canEdit = live && hasPermission('devices.manage');
  const canRepair = live && hasPermission('devices.enrol');
  const canRevoke = live && hasPermission('devices.revoke');
  const canReplace = live && hasPermission('devices.revoke') && hasPermission('devices.enrol');

  return (
    <>
      <p>
        <Link className="dev-link" to="/staff/devices">
          {t('dev.back')}
        </Link>
      </p>
      <PageHeader title={device.label} description={<StatusBadges device={device} />} />
      {notice ? (
        <Banner tone="attention" icon="warning">
          {notice}
        </Banner>
      ) : null}
      <div className="dev-detail">
        <Card title={t('dev.ladder.title')}>
          {device.status === 'active' ? <ReadinessLadder device={device} /> : null}
          {device.status === 'active' && device.connection !== 'online' ? (
            <p className="dev-hint">{t('dev.checklist')}</p>
          ) : null}
          <StationFacts device={device} timeZone={timeZone} />
          <div className="dev-actions">
            {canEdit ? (
              <Button variant="secondary" onClick={() => setDialog('edit')}>
                {t('dev.edit')}
              </Button>
            ) : null}
            {canRepair ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setRepairError(null);
                  setDialog('repair');
                }}
              >
                {t('dev.repair')}
              </Button>
            ) : null}
            {canReplace ? (
              <Button variant="secondary" onClick={() => setDialog('replace')}>
                {t('dev.replace')}
              </Button>
            ) : null}
            {canRevoke ? (
              <Button variant="danger" onClick={() => setDialog('revoke')}>
                {t('dev.revoke')}
              </Button>
            ) : null}
            <Button
              variant="ghost"
              onClick={() => {
                void copyText(diagnosticsText(device)).then((ok) =>
                  toast.show({
                    message: ok ? t('dev.diag_copied') : t('dev.copy_failed'),
                    tone: ok ? 'success' : 'attention',
                  }),
                );
              }}
            >
              {t('dev.diag_copy')}
            </Button>
          </div>
        </Card>
        <StatusLog deviceId={device.device_id} timeZone={timeZone} />
      </div>

      {dialog === 'edit' ? (
        <EditDevicePanel
          device={device}
          onClose={() => setDialog(null)}
          onConflict={onConflict}
          onSaved={(d) => {
            setDevice(d);
            setDialog(null);
            toast.show({ message: t('dev.edited') });
          }}
        />
      ) : null}
      {dialog === 'revoke' ? (
        <RevokeDialog
          device={device}
          onClose={() => setDialog(null)}
          onConflict={onConflict}
          onRevoked={(d) => {
            setDevice(d);
            setDialog(null);
            toast.show({ message: t('dev.revoked_toast') });
          }}
        />
      ) : null}
      {dialog === 'replace' ? (
        <ReplacePanel
          device={device}
          onClose={() => setDialog(null)}
          onConflict={onConflict}
          onReplaced={(res) => {
            setDialog(null);
            toast.show({ message: t('dev.replaced_toast') });
            setCode({ label: res.replacement.label, res: { ...res, device: res.replacement } });
            void navigate(`/staff/devices/${res.replacement.device_id}`);
          }}
        />
      ) : null}
      <ConfirmDialog
        open={dialog === 'repair'}
        title={t('dev.repair_title')}
        confirmLabel={t('dev.repair_confirm')}
        onCancel={() => setDialog(null)}
        errorText={repairError}
        onConfirm={async () => {
          try {
            const res = await devicesApi.pairingCode(device.device_id, device.version);
            setDevice(res.device);
            setDialog(null);
            setNotice(null);
            setCode({ label: res.device.label, res });
          } catch (e: unknown) {
            setRepairError(deviceErrorMessage(e, t));
            if (isVersionConflict(e)) {
              setNotice(t('dev.conflict'));
              void load();
            }
          }
        }}
      >
        {device.status === 'active' ? t('dev.repair_body_active') : t('dev.repair_body_pending')}
      </ConfirmDialog>
      {code ? (
        <PairingCodeDialog
          label={code.label}
          code={code.res.pairing_code}
          expiresAt={code.res.pairing_expires_at}
          onClose={() => setCode(null)}
        />
      ) : null}
    </>
  );
}
