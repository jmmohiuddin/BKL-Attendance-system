import { useState } from 'react';
import {
  CENTER_SCOPED_ROLES,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH_WITH_MFA,
  PASSWORD_MIN_LENGTH_WITHOUT_MFA,
  ROLES,
  type MessageKey,
  type Role,
  type RoleGrant,
  type StaffUser,
} from '@bkl/contracts';
import { todayBusinessDate } from '../../../shared/format/index.ts';
import { useT, type TFunction } from '../../../shared/i18n/index.ts';
import { Badge, DateInput, IconButton, Select, TextField } from '../../../shared/ui/index.ts';
import type { MeCenter } from '../../../app/providers/CenterProvider.tsx';
import { endOfDay, startOfDay } from './api.ts';

/** Shared bits of the users screens: role labels, password field, role grant fields. */

export const roleKey = (role: Role): MessageKey => `role.${role}`;

export function UserStatusBadge({ user }: { user: StaffUser }) {
  const t = useT();
  const locked = user.locked_until !== null && new Date(user.locked_until).getTime() > Date.now();
  return (
    <span className="adm-actions">
      <Badge tone={user.status === 'active' ? 'arrival' : 'neutral'}>
        {t(user.status === 'active' ? 'usr.status.active' : 'usr.status.deactivated')}
      </Badge>
      {locked ? (
        <Badge tone="danger" icon="lock">
          {t('usr.locked')}
        </Badge>
      ) : null}
    </span>
  );
}

export function isCenterScoped(role: Role): boolean {
  return (CENTER_SCOPED_ROLES as readonly string[]).includes(role);
}

/** Password rule hint (FR-076): longer without two-step sign-in. */
export function passwordMin(mfa: boolean): number {
  return mfa ? PASSWORD_MIN_LENGTH_WITH_MFA : PASSWORD_MIN_LENGTH_WITHOUT_MFA;
}

export function passwordError(t: TFunction, value: string, mfa: boolean): string | undefined {
  const min = passwordMin(mfa);
  if (value.length < min || value.length > PASSWORD_MAX_LENGTH) {
    return t('usr.password_length', { min, max: PASSWORD_MAX_LENGTH });
  }
  return undefined;
}

export function PasswordField({
  label,
  value,
  onChange,
  error,
  hint,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string | undefined;
  hint: string;
}) {
  const t = useT();
  const [shown, setShown] = useState(false);
  return (
    <TextField
      label={label}
      hint={hint}
      required
      type={shown ? 'text' : 'password'}
      autoComplete="new-password"
      spellCheck={false}
      maxLength={PASSWORD_MAX_LENGTH}
      value={value}
      error={error}
      onChange={(e) => onChange(e.currentTarget.value)}
      endAdornment={
        <IconButton
          icon={shown ? 'eye-off' : 'eye'}
          label={shown ? t('usr.password_hide') : t('usr.password_show')}
          aria-pressed={shown}
          onClick={() => setShown((s) => !s)}
        />
      }
    />
  );
}

export interface GrantDraft {
  role: Role | '';
  centerId: string;
  from: string;
  to: string;
}

export const emptyGrant = (): GrantDraft => ({ role: '', centerId: '', from: '', to: '' });

export function grantErrors(t: TFunction, g: GrantDraft) {
  return {
    role: g.role === '' ? t('usr.role_required') : undefined,
    center:
      g.role !== '' && isCenterScoped(g.role) && g.centerId === ''
        ? t('usr.center_required')
        : undefined,
    to: g.to !== '' && g.from !== '' && g.to < g.from ? t('usr.to_before_from') : undefined,
  };
}

export function toRoleGrant(g: GrantDraft): RoleGrant {
  const role = g.role as Role;
  return {
    role,
    center_id: isCenterScoped(role) ? g.centerId : null,
    ...(g.from ? { valid_from: startOfDay(g.from) } : {}),
    ...(g.to ? { valid_to: endOfDay(g.to) } : {}),
  };
}

/** Role, center (for center roles) and validity dates (FR-072: roles have start and end dates). */
export function GrantFields({
  value,
  onChange,
  centers,
  errors,
}: {
  value: GrantDraft;
  onChange: (g: GrantDraft) => void;
  centers: readonly MeCenter[];
  errors: Partial<Record<'role' | 'center' | 'to' | 'from', string | undefined>>;
}) {
  const t = useT();
  const today = todayBusinessDate(new Date(), 'Asia/Dhaka');
  return (
    <div className="adm-stack">
      <div className="adm-row">
        <Select
          label={t('usr.role')}
          required
          placeholder
          value={value.role}
          error={errors.role}
          onChange={(e) => onChange({ ...value, role: e.currentTarget.value as Role | '' })}
          options={ROLES.map((r) => ({ value: r, label: t(roleKey(r)) }))}
        />
        {value.role !== '' && isCenterScoped(value.role) ? (
          <Select
            label={t('usr.role_center')}
            required
            placeholder
            value={value.centerId}
            error={errors.center}
            onChange={(e) => onChange({ ...value, centerId: e.currentTarget.value })}
            options={centers.map((c) => ({
              value: c.center_id,
              label: `${c.name} (${c.center_code})`,
            }))}
          />
        ) : null}
      </div>
      {value.role !== '' && !isCenterScoped(value.role) ? (
        <p className="adm-muted">{t('usr.role_all_centers')}</p>
      ) : null}
      <div className="adm-row">
        <DateInput
          label={t('usr.valid_from')}
          hint={t('usr.valid_from_hint')}
          optional
          min={today}
          value={value.from}
          error={errors.from}
          onChange={(from) => onChange({ ...value, from })}
        />
        <DateInput
          label={t('usr.valid_to')}
          hint={t('usr.valid_to_hint')}
          optional
          min={value.from || today}
          value={value.to}
          error={errors.to}
          onChange={(to) => onChange({ ...value, to })}
        />
      </div>
    </div>
  );
}
