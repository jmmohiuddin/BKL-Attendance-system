import { useT } from '../../../shared/i18n/index.ts';
import { EmptyState, PageHeader } from '../../../shared/ui/index.ts';

/**
 * Routed page skeleton for /staff/imports/* created by the web foundation (WP-F3).
 * The feature agent that owns src/staff/features/imports/ replaces this module.
 */
export default function ImportsPage() {
  const t = useT();
  return (
    <>
      <PageHeader title={t('stf.nav.imports')} />
      <EmptyState icon="upload" title={t('page.empty_title')} body={t('page.empty_body')} />
    </>
  );
}
