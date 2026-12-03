import { useRef, useState, type FormEvent } from 'react';
import {
  LOCALES,
  PASSWORD_MIN_LENGTH_WITH_MFA,
  PASSWORD_MIN_LENGTH_WITHOUT_MFA,
  roleRequiresMfa,
  type Locale,
  type StaffUser,
} from '@bkl/contracts';
import { useT } from '../../../shared/i18n/index.ts';
import { Button, Select, SidePanel, TextField } from '../../../shared/ui/index.ts';
import { useCenter } from '../../../app/providers/CenterProvider.tsx';
import { fieldErrorsOf, FormError } from '../admin/common.tsx';
import { usersApi } from './api.ts';
import {
  emptyGrant,
  GrantFields,
  grantErrors,
  PasswordField,
  passwordError,
  toRoleGrant,
} from './fields.tsx';

/**
 * Create a staff account (FR-071, FR-072, FR-076): login, name, language, an initial password the
 * user must change at first sign-in, and a first role with dates. Accounts are personal: no shared
 * logins (FR-071).
 */
export function CreateUserPanel({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (user: StaffUser) => void;
}) {
  const t = useT();
  const { centers } = useCenter();
  const loginRef = useRef<HTMLInputElement>(null);
  const [login, setLogin] = useState('');
  const [name, setName] = useState('');
  const [locale, setLocale] = useState<Locale>('bn');
  const [password, setPassword] = useState('');
  const [grant, setGrant] = useState(emptyGrant);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const server = fieldErrorsOf(t, error);
  const g = grantErrors(t, grant);

  const local = {
    login: /^[a-z0-9][a-z0-9._@-]{2,63}$/.test(login.trim().toLowerCase())
      ? undefined
      : t('usr.login_hint'),
    display_name: name.trim() === '' ? t('set.required') : undefined,
    // Same rule as the server (FR-076): 8+ when the first role requires two-step sign-in, else 15+.
    initial_password: passwordError(t, password, grant.role !== '' && roleRequiresMfa(grant.role)),
  };
  const err = (k: keyof typeof local) => (touched ? local[k] : undefined) ?? server[k];

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    setTouched(true);
    if (Object.values(local).some(Boolean) || Object.values(g).some(Boolean) || busy) return;
    setBusy(true);
    setError(null);
    usersApi
      .create({
        login: login.trim().toLowerCase(),
        display_name: name.trim(),
        locale,
        initial_password: password,
        roles: [toRoleGrant(grant)],
      })
      .then(onCreated)
      .catch((ex: unknown) => {
        setBusy(false);
        setError(ex);
      });
  };

  return (
    <SidePanel
      open
      title={t('usr.add')}
      onClose={onClose}
      dismissible={!busy}
      initialFocus={loginRef}
      footer={
        <div className="adm-actions adm-actions--end">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            {t('common.cancel')}
          </Button>
          <Button variant="primary" busy={busy} onClick={() => submit()}>
            {t('usr.create')}
          </Button>
        </div>
      }
    >
      <form className="adm-stack" onSubmit={submit} noValidate>
        <p className="adm-muted">{t('usr.add_intro')}</p>
        <FormError error={error} />
        <TextField
          ref={loginRef}
          label={t('usr.login')}
          hint={t('usr.login_hint')}
          required
          maxLength={64}
          autoCapitalize="none"
          autoComplete="off"
          spellCheck={false}
          value={login}
          error={err('login')}
          onChange={(e) => setLogin(e.currentTarget.value)}
        />
        <TextField
          label={t('usr.display_name')}
          required
          maxLength={120}
          value={name}
          error={err('display_name')}
          onChange={(e) => setName(e.currentTarget.value)}
        />
        <Select
          label={t('usr.locale')}
          value={locale}
          onChange={(e) => setLocale(e.currentTarget.value as Locale)}
          options={LOCALES.map((l) => ({
            value: l,
            label: t(l === 'bn' ? 'usr.locale_bn' : 'usr.locale_en'),
          }))}
        />
        <PasswordField
          label={t('usr.initial_password')}
          hint={t('usr.initial_password_hint', {
            min: PASSWORD_MIN_LENGTH_WITHOUT_MFA,
            min_mfa: PASSWORD_MIN_LENGTH_WITH_MFA,
          })}
          value={password}
          onChange={setPassword}
          error={err('initial_password')}
        />
        <fieldset className="adm-fieldset">
          <legend>{t('usr.first_role')}</legend>
          <GrantFields
            value={grant}
            onChange={setGrant}
            centers={centers}
            errors={{
              role: (touched ? g.role : undefined) ?? server['roles.0.role'],
              center: (touched ? g.center : undefined) ?? server['roles.0.center_id'],
              to: (touched ? g.to : undefined) ?? server['roles.0.valid_to'],
              from: server['roles.0.valid_from'],
            }}
          />
        </fieldset>
      </form>
    </SidePanel>
  );
}
