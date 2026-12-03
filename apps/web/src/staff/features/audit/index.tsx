import { Route, Routes } from 'react-router';
import { NotFoundPage } from '../../../app/pages/SystemPages.tsx';
import { AuditPage } from './AuditPage.tsx';

/**
 * Audit feature (WP-D8 audit viewer; FR-102..FR-104), mounted at /staff/audit/*: search with
 * filters, entry detail with masked before/after, CSV export (audit.export with MFA), hash-chain
 * verification and stored digests (audit.verify).
 */
export default function AuditFeature() {
  return (
    <Routes>
      <Route index element={<AuditPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
