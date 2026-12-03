import { useT } from '../../../shared/i18n/index.ts';
import { EmptyState, PageHeader } from '../../../shared/ui/index.ts';

/**
 * Routed page skeleton for /staff/reports/* created by the web foundation (WP-F3).
 * The feature agent that owns src/staff/features/reports/ replaces this module.
 */
export default function ReportsPage() {
  const t = useT();
  return (
    <>
      <PageHeader title={t('stf.nav.reports')} />
      <EmptyState icon="reports" title={t('page.empty_title')} body={t('page.empty_body')} />
    </>
  );
}
