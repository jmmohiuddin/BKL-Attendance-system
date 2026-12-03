import { useState, type FormEvent } from 'react';
import {
  DEVICE_MODES,
  DEVICE_REVOKE_REASONS,
  type Device,
  type DeviceMode,
  type DeviceReplacementResponse,
  type DeviceRevokeReason,
} from '@bkl/contracts';
import { isProblem } from '../../../shared/api/index.ts';
import { useT } from '../../../shared/i18n/index.ts';
import {
  Banner,
  Button,
  Dialog,
  RadioGroup,
  Select,
  SidePanel,
  TextField,
} from '../../../shared/ui/index.ts';
import { devicesApi } from './api.ts';

/**
 * Station changes (FR-078, FR-083, WP-HI2): rename / change scanner type, revoke with a reason
 * (danger, confirmed, irreversible), replace (revoke + enrol a new station with its pairing code).
 * Each sends the version the user saw; a 409 version_mismatch reloads the station and says so.
 */

/** Plain-language message for a failed station change. */
export function deviceErrorMessage(e: unknown, t: ReturnType<typeof useT>): string {
  if (isProblem(e, 'conflict') && e.code === 'version_mismatch') return t('dev.conflict');
  if (isProblem(e)) return t(e.messageKey);
  return t('err.unknown');
}

export function isVersionConflict(e: unknown): boolean {
  return isProblem(e, 'conflict') && e.code === 'version_mismatch';
}

interface ChangeProps {
  device: Device;
  onClose: () => void;
  /** A conflict: the parent reloads the station. */
  onConflict: () => void;
}

export function EditDevicePanel({
  device,
  onClose,
  onConflict,
  onSaved,
}: ChangeProps & { onSaved: (d: Device) => void }) {
  const t = useT();
  const [label, setLabel] = useState(device.label);
  const [mode, setMode] = useState<DeviceMode>(device.mode);
  const [labelError, setLabelError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = label.trim();
    if (trimmed.length < 1 || trimmed.length > 40) {
      setLabelError(t('dev.label_required'));
      return;
    }
    setLabelError(undefined);
    const body = {
      version: device.version,
      ...(trimmed !== device.label ? { label: trimmed } : {}),
      ...(mode !== device.mode ? { mode } : {}),
    };
    if (body.label === undefined && body.mode === undefined) {
      setFormError(t('dev.nothing_changed'));
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      onSaved(await devicesApi.update(device.device_id, body));
    } catch (err: unknown) {
      setFormError(deviceErrorMessage(err, t));
      if (isVersionConflict(err)) onConflict();
    } finally {
      setSaving(false);
    }
  }

  return (
    <SidePanel
      open
      title={t('dev.edit_title')}
      onClose={onClose}
      dismissible={!saving}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            {t('common.cancel')}
          </Button>
          <Button variant="primary" type="submit" form="dev-edit-form" busy={saving}>
            {t('dev.edit_save')}
          </Button>
        </>
      }
    >
      <form id="dev-edit-form" className="dev-form" noValidate onSubmit={(e) => void onSubmit(e)}>
        {formError ? (
          <Banner tone="attention" icon="warning" live="alert">
            {formError}
          </Banner>
        ) : null}
        <TextField
          label={t('dev.label')}
          hint={t('dev.label_hint')}
          required
          maxLength={40}
          value={label}
          onChange={(e) => setLabel(e.currentTarget.value)}
          error={labelError}
        />
        <RadioGroup
          legend={t('dev.mode')}
          name="mode"
          value={mode}
          onChange={(v) => setMode(v as DeviceMode)}
          options={DEVICE_MODES.map((m) => ({ value: m, label: t(`dev.mode.${m}`) }))}
        />
      </form>
    </SidePanel>
  );
}

export function RevokeDialog({
  device,
  onClose,
  onConflict,
  onRevoked,
}: ChangeProps & { onRevoked: (d: Device) => void }) {
  const t = useT();
  const [reason, setReason] = useState<DeviceRevokeReason | ''>('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<{ reason?: string; note?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit() {
    const n = note.trim();
    const errs: { reason?: string; note?: string } = {};
    if (!reason) errs.reason = t('res.reason_required');
    if ((reason === 'other' && !n) || (n && (n.length < 3 || n.length > 160)))
      errs.note = t('dev.revoke_note_required');
    setErrors(errs);
    if (Object.keys(errs).length > 0 || !reason) return;
    setSaving(true);
    setFormError(null);
    try {
      onRevoked(
        await devicesApi.revoke(device.device_id, {
          version: device.version,
          reason,
          ...(n ? { note: n } : {}),
        }),
      );
    } catch (err: unknown) {
      setFormError(deviceErrorMessage(err, t));
      if (isVersionConflict(err)) onConflict();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open
      role="alertdialog"
      title={t('dev.revoke_title', { label: device.label })}
      onClose={onClose}
      dismissible={!saving}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            {t('common.cancel')}
          </Button>
          <Button variant="danger" busy={saving} onClick={() => void submit()}>
            {t('dev.revoke_confirm')}
          </Button>
        </>
      }
    >
      <div className="dev-form">
        <p>{t('dev.revoke_body')}</p>
        {formError ? (
          <Banner tone="danger" icon="alert-circle" live="alert">
            {formError}
          </Banner>
        ) : null}
        <Select
          label={t('dev.revoke_reason')}
          required
          placeholder
          value={reason}
          onChange={(e) => setReason(e.currentTarget.value as DeviceRevokeReason | '')}
          options={DEVICE_REVOKE_REASONS.map((r) => ({ value: r, label: t(`dev.reason.${r}`) }))}
          error={errors.reason}
        />
        <TextField
          label={t('dev.revoke_note')}
          hint={t('dev.revoke_note_hint')}
          optional={reason !== 'other'}
          required={reason === 'other'}
          maxLength={160}
          value={note}
          onChange={(e) => setNote(e.currentTarget.value)}
          error={errors.note}
        />
      </div>
    </Dialog>
  );
}

export function ReplacePanel({
  device,
  onClose,
  onConflict,
  onReplaced,
}: ChangeProps & { onReplaced: (res: DeviceReplacementResponse) => void }) {
  const t = useT();
  const [label, setLabel] = useState('');
  const [mode, setMode] = useState<DeviceMode>(device.mode);
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<{ label?: string; note?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const l = label.trim();
    const n = note.trim();
    const errs: { label?: string; note?: string } = {};
    if (l.length > 40) errs.label = t('dev.label_required');
    if (n && (n.length < 3 || n.length > 160)) errs.note = t('dev.revoke_note_required');
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    setSaving(true);
    setFormError(null);
    try {
      onReplaced(
        await devicesApi.replace(device.device_id, {
          version: device.version,
          ...(l ? { label: l } : {}),
          ...(mode !== device.mode ? { mode } : {}),
          ...(n ? { note: n } : {}),
        }),
      );
    } catch (err: unknown) {
      setFormError(deviceErrorMessage(err, t));
      if (isVersionConflict(err)) onConflict();
    } finally {
      setSaving(false);
    }
  }

  return (
    <SidePanel
      open
      title={t('dev.replace_title', { label: device.label })}
      onClose={onClose}
      dismissible={!saving}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            {t('common.cancel')}
          </Button>
          <Button variant="danger" type="submit" form="dev-replace-form" busy={saving}>
            {t('dev.replace_submit')}
          </Button>
        </>
      }
    >
      <form
        id="dev-replace-form"
        className="dev-form"
        noValidate
        onSubmit={(e) => void onSubmit(e)}
      >
        <p>{t('dev.replace_body')}</p>
        {formError ? (
          <Banner tone="danger" icon="alert-circle" live="alert">
            {formError}
          </Banner>
        ) : null}
        <TextField
          label={t('dev.replace_label')}
          hint={t('dev.replace_label_hint')}
          optional
          maxLength={40}
          value={label}
          onChange={(e) => setLabel(e.currentTarget.value)}
          error={errors.label}
        />
        <RadioGroup
          legend={t('dev.mode')}
          name="replace-mode"
          value={mode}
          onChange={(v) => setMode(v as DeviceMode)}
          options={DEVICE_MODES.map((m) => ({ value: m, label: t(`dev.mode.${m}`) }))}
        />
        <TextField
          label={t('dev.revoke_note')}
          hint={t('dev.revoke_note_hint')}
          optional
          maxLength={160}
          value={note}
          onChange={(e) => setNote(e.currentTarget.value)}
          error={errors.note}
        />
      </form>
    </SidePanel>
  );
}
