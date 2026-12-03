import { Suspense, lazy } from 'react';
import { Navigate, Outlet, type RouteObject } from 'react-router';
import { I18nProvider } from '../shared/i18n/index.ts';
import { ToastProvider } from '../shared/ui/index.ts';
import { STAFF_FEATURES } from '../staff/routes.tsx';
import { RequireAuth, RequirePermission, StaffHome } from './auth/guards.tsx';
import { SignInPage } from './auth/SignInPage.tsx';
import { StaffLayout } from './layout/StaffLayout.tsx';
import { FullPageSpinner, HelpPage, NotFoundPage, RouteErrorPage } from './pages/SystemPages.tsx';
import { AuthProvider } from './providers/AuthProvider.tsx';
import { CenterProvider } from './providers/CenterProvider.tsx';
import { LiveProvider } from './providers/LiveProvider.tsx';

/**
 * Route map (DOC-008 §5, IMP-014):
 *   /                 -> /staff
 *   /station/*        kiosk PWA (station agent; no staff session, device credential)
 *   /staff/sign-in    sign-in, MFA, enrolment, password change
 *   /staff            authenticated shell; index -> first permitted page
 *   /staff/<feature>/*  feature pages guarded by permission (staff/routes.tsx)
 *   /staff/help       help (all staff)
 *   anything else     404
 */
const StationApp = lazy(() => import('../station/StationApp.tsx'));

/** Providers for every non-station route. */
function StaffRoot() {
  return (
    <I18nProvider>
      <ToastProvider>
        <AuthProvider>
          <Outlet />
        </AuthProvider>
      </ToastProvider>
    </I18nProvider>
  );
}

function AuthenticatedShell() {
  return (
    <RequireAuth>
      <CenterProvider>
        <LiveProvider>
          <StaffLayout />
        </LiveProvider>
      </CenterProvider>
    </RequireAuth>
  );
}

export const routes: RouteObject[] = [
  {
    path: '/station/*',
    element: (
      <Suspense fallback={null}>
        <StationApp />
      </Suspense>
    ),
  },
  {
    element: <StaffRoot />,
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: <Navigate to="/staff" replace /> },
      { path: 'staff/sign-in', element: <SignInPage /> },
      {
        path: 'staff',
        element: <AuthenticatedShell />,
        children: [
          { index: true, element: <StaffHome /> },
          ...STAFF_FEATURES.map<RouteObject>((feature) => ({
            path: `${feature.path}/*`,
            element: (
              <RequirePermission anyOf={feature.permissions}>
                <Suspense fallback={<FullPageSpinner />}>
                  <feature.Component />
                </Suspense>
              </RequirePermission>
            ),
          })),
          { path: 'help', element: <HelpPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
