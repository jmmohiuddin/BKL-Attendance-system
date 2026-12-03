import { useState, type FormEvent } from 'react';
import { DEVICE_MODES, type DeviceMode, type DevicePairingCodeResponse } from '@bkl/contracts';
import { isProblem } from '../../../shared/api/index.ts';
import { useT } from '../../../shared/i18n/index.ts';
import { Banner, Button, RadioGroup, SidePanel, TextField } from '../../../shared/ui/index.ts';
import { devicesApi } from './api.ts';

/**
 * Enrol a station (FR-078): name + scanner type -> the server creates a pending station and
 * returns its one-time pairing code, which the parent shows once (PairingCodeDialog).
 */
export interface EnrolPanelProps {
  centerId: string;
  centerName: string;
  onClose: () => void;
  onEnrolled: (res: DevicePairingCodeResponse) => void;
}

export function EnrolPanel({ centerId, centerName, onClose, onEnrolled }: EnrolPanelProps) {
  const t = useT();
  const [label, setLabel] = useState('');
  const [mode, setMode] = useState<DeviceMode>('keyboard_wedge');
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
    setSaving(true);
    setFormError(null);
    try {
      onEnrolled(await devicesApi.enrol({ center_id: centerId, label: trimmed, mode }));
    } catch (err: unknown) {
      setFormError(isProblem(err) ? t(err.messageKey) : t('err.unknown'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <SidePanel
      open
      title={t('dev.enrol_title')}
      onClose={onClose}
      dismissible={!saving}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            {t('common.cancel')}
          </Button>
          <Button variant="primary" type="submit" form="dev-enrol-form" busy={saving}>
            {t('dev.enrol_submit')}
          </Button>
        </>
      }
    >
      <form id="dev-enrol-form" className="dev-form" noValidate onSubmit={(e) => void onSubmit(e)}>
        <p>{t('dev.enrol_intro')}</p>
        <p className="dev-muted">{t('shell.center_scope', { center: centerName })}</p>
        {formError ? (
          <Banner tone="danger" icon="alert-circle" live="alert">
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
