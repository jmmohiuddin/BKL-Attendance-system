import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  CORRECTION_REASON_CODES,
  type AttentionItem,
  type CorrectionReasonCode,
  type Session,
} from '@bkl/contracts';
import { AbortedError, isProblem } from '../../../shared/api/index.ts';
import { useFormat, useT } from '../../../shared/i18n/index.ts';
import {
  Banner,
  Button,
  Select,
  SidePanel,
  Spinner,
  TextField,
  useToast,
} from '../../../shared/ui/index.ts';
import { todayApi } from './api.ts';
import { REASON_KEY } from './model.ts';

/**
 * One-click fix of an ignored repeat (FR-040 `convert_repeat`, BR-ATT-023): the repeat scan's
 * capture time becomes the departure of the visit, through the corrections workflow (a new
 * correction record; the original scan stays). The authority matrix may hold it for approval,
 * which the toast says. An Idempotency-Key makes a double submit safe.
 */
export interface RepeatPanelProps {
  item: AttentionItem;
  timeZone: string;
  onClose: () => void;
  onSaved: () => void;
}

export function RepeatPanel({ item, timeZone, onClose, onSaved }: RepeatPanelProps) {
  const t = useT();
  const f = useFormat(timeZone);
  const toast = useToast();
  const [session, setSession] = useState<Session | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reason, setReason] = useState<CorrectionReasonCode | ''>('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<{ reason?: string; note?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const idemKey = useRef(crypto.randomUUID());

  useEffect(() => {
    if (!item.session_id) return undefined;
    const c = new AbortController();
    todayApi
      .session(item.session_id, c.signal)
      .then(setSession)
      .catch((e: unknown) => {
        if (e instanceof AbortedError) return;
        setLoadError(isProblem(e) ? t(e.messageKey) : t('tdy.load_failed'));
      });
    return () => c.abort();
  }, [item.session_id, t]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!session || !item.scan_id) return;
    const n = note.trim();
    const errs: { reason?: string; note?: string } = {};
    if (!reason) errs.reason = t('res.reason_required');
    if ((reason === 'other' && !n) || (n && (n.length < 10 || n.length > 200)))
      errs.note = t('res.note_length');
    setErrors(errs);
    if (Object.keys(errs).length > 0 || !reason) return;
    setSaving(true);
    setFormError(null);
    try {
      const c = await todayApi.convertRepeat(
        {
          session_id: session.session_id,
          scan_id: item.scan_id,
          version: session.version,
          reason_code: reason,
          ...(n ? { note: n } : {}),
        },
        idemKey.current,
      );
      toast.show({ message: t(c.approval_status === 'pending' ? 'rep.pending' : 'rep.saved') });
      onSaved();
    } catch (err: unknown) {
      if (isProblem(err, 'conflict') && err.code === 'version_mismatch') {
        setFormError(t('res.conflict'));
        idemKey.current = crypto.randomUUID();
        todayApi
          .session(session.session_id)
          .then(setSession)
          .catch(() => undefined);
      } else {
        setFormError(isProblem(err) ? t(err.messageKey) : t('err.unknown'));
      }
    } finally {
      setSaving(false);
    }
  }

  const name = session?.display_name ?? item.display_name ?? '';
  return (
    <SidePanel
      open
      title={t('rep.title')}
      onClose={onClose}
      dismissible={!saving}
      footer={
        session ? (
          <>
            <Button variant="secondary" onClick={onClose} disabled={saving}>
              {t('common.cancel')}
            </Button>
            <Button variant="primary" type="submit" form="tdy-repeat-form" busy={saving}>
              {t('rep.save')}
            </Button>
          </>
        ) : undefined
      }
    >
      {!item.session_id ? <Banner tone="info">{t('rep.no_session')}</Banner> : null}
      {loadError ? (
        <Banner tone="danger" icon="alert-circle">
          {loadError}
        </Banner>
      ) : null}
      {item.session_id && !session && !loadError ? <Spinner label={t('common.loading')} /> : null}
      {session ? (
        <form
          id="tdy-repeat-form"
          className="tdy-form"
          noValidate
          onSubmit={(e) => void onSubmit(e)}
        >
          <p>{t('rep.body', { time: f.time(item.raised_at), name })}</p>
          {formError ? (
            <Banner tone="attention" icon="warning" live="alert">
              {formError}
            </Banner>
          ) : null}
          <Select
            label={t('res.reason')}
            required
            placeholder
            value={reason}
            onChange={(e) => setReason(e.currentTarget.value as CorrectionReasonCode | '')}
            options={CORRECTION_REASON_CODES.map((c) => ({ value: c, label: t(REASON_KEY[c]) }))}
            error={errors.reason}
          />
          <TextField
            label={t('res.note')}
            hint={t('res.note_hint')}
            optional={reason !== 'other'}
            required={reason === 'other'}
            maxLength={200}
            value={note}
            onChange={(e) => setNote(e.currentTarget.value)}
            error={errors.note}
          />
        </form>
      ) : null}
    </SidePanel>
  );
}
