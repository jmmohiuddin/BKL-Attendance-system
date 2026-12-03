import { useT } from '../../../shared/i18n/index.ts';
import { EmptyState, PageHeader } from '../../../shared/ui/index.ts';

/**
 * Routed page skeleton for /staff/today/* created by the web foundation (WP-F3).
 * The feature agent that owns src/staff/features/today/ replaces this module.
 */
export default function TodayPage() {
  const t = useT();
  return (
    <>
      <PageHeader title={t('stf.nav.today')} />
      <EmptyState icon="today" title={t('page.empty_title')} body={t('page.empty_body')} />
    </>
  );
}
