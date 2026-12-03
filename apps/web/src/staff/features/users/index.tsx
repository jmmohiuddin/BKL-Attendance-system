import { useT } from '../../../shared/i18n/index.ts';
import { EmptyState, PageHeader } from '../../../shared/ui/index.ts';

/**
 * Routed page skeleton for /staff/users/* created by the web foundation (WP-F3).
 * The feature agent that owns src/staff/features/users/ replaces this module.
 */
export default function UsersPage() {
  const t = useT();
  return (
    <>
      <PageHeader title={t('stf.nav.users')} />
      <EmptyState icon="user-shield" title={t('page.empty_title')} body={t('page.empty_body')} />
    </>
  );
}
