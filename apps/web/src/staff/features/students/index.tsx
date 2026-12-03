import { useT } from '../../../shared/i18n/index.ts';
import { EmptyState, PageHeader } from '../../../shared/ui/index.ts';

/**
 * Routed page skeleton for /staff/students/* created by the web foundation (WP-F3).
 * The feature agent that owns src/staff/features/students/ replaces this module.
 */
export default function StudentsPage() {
  const t = useT();
  return (
    <>
      <PageHeader title={t('stf.nav.students')} />
      <EmptyState icon="students" title={t('page.empty_title')} body={t('page.empty_body')} />
    </>
  );
}
