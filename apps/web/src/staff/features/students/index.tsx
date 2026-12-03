import { Route, Routes } from 'react-router';
import { NotFoundPage } from '../../../app/pages/SystemPages.tsx';
import { StudentDetailPage } from './StudentDetailPage.tsx';
import { StudentListPage } from './StudentListPage.tsx';

/**
 * Students feature (WP-D6; DOC-008 S-04/S-05, DOC-009 W12/W13/W17), mounted at /staff/students/*:
 *   /staff/students          search and list, add student (side panel), investigate a code
 *   /staff/students/:id      profile: status, programs, center history, codes, transfer, merge
 */
export default function StudentsPage() {
  return (
    <Routes>
      <Route index element={<StudentListPage />} />
      <Route path=":id" element={<StudentDetailPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
