import { Route, Routes, useNavigate, useParams } from 'react-router';
import { NotFoundPage } from '../../../app/pages/SystemPages.tsx';
import { useCenterTimeZone } from '../../../app/providers/CenterProvider.tsx';
import { useT } from '../../../shared/i18n/index.ts';
import { Button, PageHeader } from '../../../shared/ui/index.ts';
import '../corrections/corrections.css';
import { HistoryPage } from './HistoryPage.tsx';
import { SessionDetail } from './SessionDetail.tsx';

/**
 * History feature (WP-D5; DOC-008 S-10/S-11, DOC-009 W14/W16), mounted at /staff/history/*:
 *   /staff/history                 Sessions, Corrections and Activity log tabs (?tab=, filters in
 *                                  the address so a view can be shared and reloaded)
 *   /staff/history/sessions/:id    session detail page with the original evidence (deep link
 *                                  used by approvals, close the day and the audit log)
 */
export default function HistoryFeature() {
  return (
    <Routes>
      <Route index element={<HistoryPage />} />
      <Route path="sessions/:id" element={<SessionPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

function SessionPage() {
  const t = useT();
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const timeZone = useCenterTimeZone();
  return (
    <>
      <PageHeader
        title={t('hist.detail.title')}
        actions={
          <Button
            variant="secondary"
            icon="chevron-left"
            onClick={() => void navigate('/staff/history')}
          >
            {t('hist.back')}
          </Button>
        }
      />
      <SessionDetail key={id} sessionId={id} timeZone={timeZone} />
    </>
  );
}
