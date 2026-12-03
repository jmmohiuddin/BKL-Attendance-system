import { useT } from '../../../shared/i18n/index.ts';
import { EmptyState, PageHeader } from '../../../shared/ui/index.ts';

/**
 * Routed page skeleton for /staff/settings/* created by the web foundation (WP-F3).
 * The feature agent that owns src/staff/features/settings/ replaces this module.
 */
export default function SettingsPage() {
  const t = useT();
  return (
    <>
      <PageHeader title={t('stf.nav.settings')} />
      <EmptyState icon="settings" title={t('page.empty_title')} body={t('page.empty_body')} />
    </>
  );
}
