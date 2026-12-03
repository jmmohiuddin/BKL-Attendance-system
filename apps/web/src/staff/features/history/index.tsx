import { useT } from '../../../shared/i18n/index.ts';
import { EmptyState, PageHeader } from '../../../shared/ui/index.ts';

/**
 * Routed page skeleton for /staff/history/* created by the web foundation (WP-F3).
 * The feature agent that owns src/staff/features/history/ replaces this module.
 */
export default function HistoryPage() {
  const t = useT();
  return (
    <>
      <PageHeader title={t('stf.nav.history')} />
      <EmptyState icon="history" title={t('page.empty_title')} body={t('page.empty_body')} />
    </>
  );
}
