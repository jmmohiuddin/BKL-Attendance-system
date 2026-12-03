import { Route, Routes } from 'react-router';
import { NotFoundPage } from '../../../app/pages/SystemPages.tsx';
import { DeviceDetailPage } from './DeviceDetailPage.tsx';
import { DeviceListPage } from './DeviceListPage.tsx';

/**
 * /staff/devices/* (S-16, W21; WP-D8 devices): the station list of the selected center and one
 * station's detail. Route access (devices.read) is enforced by the staff route table; each action
 * is additionally gated by its own permission and by the server.
 */
export default function DevicesPage() {
  return (
    <Routes>
      <Route index element={<DeviceListPage />} />
      <Route path=":id" element={<DeviceDetailPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
