import { useT } from '../../../shared/i18n/index.ts';
import { EmptyState, PageHeader } from '../../../shared/ui/index.ts';

/**
 * Routed page skeleton for /staff/audit/* created by the web foundation (WP-F3).
 * The feature agent that owns src/staff/features/audit/ replaces this module.
 */
export default function AuditPage() {
  const t = useT();
  return (
    <>
      <PageHeader title={t('stf.nav.audit')} />
      <EmptyState icon="audit" title={t('page.empty_title')} body={t('page.empty_body')} />
    </>
  );
}
