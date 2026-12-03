import { useT } from '../../../shared/i18n/index.ts';
import { EmptyState, PageHeader } from '../../../shared/ui/index.ts';

/**
 * Routed page skeleton for /staff/devices/* created by the web foundation (WP-F3).
 * The feature agent that owns src/staff/features/devices/ replaces this module.
 */
export default function DevicesPage() {
  const t = useT();
  return (
    <>
      <PageHeader title={t('stf.nav.devices')} />
      <EmptyState icon="station" title={t('page.empty_title')} body={t('page.empty_body')} />
    </>
  );
}
