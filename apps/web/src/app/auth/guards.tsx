import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import type { Permission } from '@bkl/contracts';
import { useAuth } from '../providers/AuthProvider.tsx';
import { homePath } from '../../staff/routes.tsx';
import {
  ForbiddenPage,
  FullPageSpinner,
  NoAccessPage,
  OfflinePage,
} from '../pages/SystemPages.tsx';

export const SIGN_IN_PATH = '/staff/sign-in';

/** Only same-app staff paths are accepted as a post-sign-in target (no open redirect). */
export function safeNextPath(next: string | null | undefined): string | null {
  if (!next) return null;
  if (!next.startsWith('/staff/') && next !== '/staff') return null;
  if (next.startsWith('//') || next.includes('\\') || next.startsWith(SIGN_IN_PATH)) return null;
  return next;
}

/** Authenticated area: anonymous or half-finished sessions go to sign-in with a return path. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { status, refresh } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <FullPageSpinner />;
  if (status === 'offline') return <OfflinePage onRetry={() => void refresh()} />;
  if (status !== 'authenticated') {
    const next = `${location.pathname}${location.search}`;
    return <Navigate to={`${SIGN_IN_PATH}?next=${encodeURIComponent(next)}`} replace />;
  }
  return <>{children}</>;
}

/** Route guard by permission (deny by default, FR-072): any of `anyOf` grants access. */
export function RequirePermission({
  anyOf,
  children,
}: {
  anyOf: readonly Permission[];
  children: ReactNode;
}) {
  const { hasAnyPermission } = useAuth();
  if (!hasAnyPermission(anyOf)) return <ForbiddenPage />;
  return <>{children}</>;
}

/** /staff index: go to the first page the user may open. */
export function StaffHome() {
  const { hasAnyPermission } = useAuth();
  const path = homePath(hasAnyPermission);
  return path ? <Navigate to={path} replace /> : <NoAccessPage />;
}
