import type {
  Center,
  CredentialState,
  ScanReadinessIssue,
  StudentApiStatus,
  MessageKey,
} from '@bkl/contracts';
import { useT } from '../../../shared/i18n/index.ts';
import { useCenter } from '../../../app/providers/CenterProvider.tsx';
import { Badge, type BadgeTone } from '../../../shared/ui/index.ts';
import type { IconName } from '../../../shared/ui/index.ts';

/** Status chips: colour family + icon + words (DOC-010 §5; never colour alone, UX-018). */

const STUDENT_STATUS: Record<
  StudentApiStatus,
  { key: MessageKey; tone: BadgeTone; icon: IconName }
> = {
  active: { key: 'stu.status.active', tone: 'arrival', icon: 'check' },
  inactive: { key: 'stu.status.inactive', tone: 'neutral', icon: 'dot' },
  withdrawn: { key: 'stu.status.withdrawn', tone: 'neutral', icon: 'close' },
  draft: { key: 'stu.status.draft', tone: 'attention', icon: 'warning' },
  merged: { key: 'stu.status.merged', tone: 'info', icon: 'info' },
};

export function StudentStatusBadge({ status }: { status: StudentApiStatus }) {
  const t = useT();
  const s = STUDENT_STATUS[status];
  return (
    <Badge tone={s.tone} icon={s.icon}>
      {t(s.key)}
    </Badge>
  );
}

export const studentStatusKey = (s: StudentApiStatus): MessageKey => STUDENT_STATUS[s].key;

const CREDENTIAL_STATE: Record<
  CredentialState,
  { key: MessageKey; tone: BadgeTone; icon: IconName }
> = {
  registered: { key: 'cred.state.registered', tone: 'info', icon: 'info' },
  active: { key: 'cred.state.active', tone: 'arrival', icon: 'check' },
  suspended: { key: 'cred.state.suspended', tone: 'attention', icon: 'warning' },
  revoked: { key: 'cred.state.revoked', tone: 'danger', icon: 'close' },
  retired: { key: 'cred.state.retired', tone: 'neutral', icon: 'dot' },
};

export function CredentialStateBadge({ state }: { state: CredentialState }) {
  const t = useT();
  const s = CREDENTIAL_STATE[state];
  return (
    <Badge tone={s.tone} icon={s.icon}>
      {t(s.key)}
    </Badge>
  );
}

export const READINESS_KEY: Record<ScanReadinessIssue, MessageKey> = {
  not_active: 'stu.readiness.not_active',
  no_home_center: 'stu.readiness.no_home_center',
  no_active_enrollment: 'stu.readiness.no_active_enrollment',
  no_active_credential: 'stu.readiness.no_active_credential',
  consent_missing: 'stu.readiness.consent_missing',
};

/** 'Name (CODE)' of a center in the user's scope (plus `extra`, e.g. all centers for HQ). */
export function useCenterNames(extra: readonly Center[] = []) {
  const t = useT();
  const { centers } = useCenter();
  return (id: string): string => {
    const c = centers.find((x) => x.center_id === id) ?? extra.find((x) => x.center_id === id);
    return c ? `${c.name} (${c.center_code})` : t('stu.center_other');
  };
}
