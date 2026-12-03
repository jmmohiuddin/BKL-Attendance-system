import { Route, Routes } from 'react-router';
import { NotFoundPage } from '../../../app/pages/SystemPages.tsx';
import { ExportLog } from './ExportLog.tsx';
import { PrintView } from './PrintView.tsx';
import { ReportsHome } from './ReportsHome.tsx';
import './reports.css';

/**
 * Reports feature (WP-D7; DOC-009 W19, DOC-019, FR-084..FR-090), mounted at /staff/reports/*:
 *   /staff/reports            report tabs with filters, totals, table, export and print actions
 *   /staff/reports/print      print view of the report given by the same query parameters
 *   /staff/reports/exports    the user's exports with expiring download links
 */
export default function ReportsPage() {
  return (
    <Routes>
      <Route index element={<ReportsHome />} />
      <Route path="print" element={<PrintView />} />
      <Route path="exports" element={<ExportLog />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
