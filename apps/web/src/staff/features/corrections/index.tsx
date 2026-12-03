import { useT } from '../../../shared/i18n/index.ts';
import { EmptyState, PageHeader } from '../../../shared/ui/index.ts';

/**
 * Routed page skeleton for /staff/corrections/* created by the web foundation (WP-F3).
 * The feature agent that owns src/staff/features/corrections/ replaces this module.
 */
export default function CorrectionsPage() {
  const t = useT();
  return (
    <>
      <PageHeader title={t('stf.nav.corrections')} />
      <EmptyState icon="corrections" title={t('page.empty_title')} body={t('page.empty_body')} />
    </>
  );
}
