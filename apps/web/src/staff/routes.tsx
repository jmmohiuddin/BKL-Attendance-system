import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import type { MessageKey, Permission } from '@bkl/contracts';
import type { IconName } from '../shared/ui/index.ts';

/**
 * Staff feature registry (DOC-008 §5, §8; INTEGRATION_CONTRACTS §1). Owned by the web foundation;
 * feature agents own the page modules under ./features/<id>/ and may add nested routes inside
 * their page with <Routes> (each feature is mounted at `/staff/<path>/*`).
 *
 * A feature is visible in navigation and reachable when the user holds ANY of `permissions`
 * (deny by default, FR-072). The server enforces the same permissions on every API call.
 */
export type NavGroup = 'daily' | 'admin';

export interface StaffFeature {
  id: string;
  /** URL segment under /staff. */
  path: string;
  labelKey: MessageKey;
  icon: IconName;
  permissions: readonly Permission[];
  group: NavGroup;
  /** Shown in the phone bottom bar (DOC-010 §17: five items incl. "More"). */
  mobile: boolean;
  Component: LazyExoticComponent<ComponentType>;
}

export const STAFF_FEATURES: readonly StaffFeature[] = [
  {
    id: 'today',
    path: 'today',
    labelKey: 'stf.nav.today',
    icon: 'today',
    // Technical Administrator sees station status only (DOC-008 §8 "Today: Status only").
    permissions: ['today.view', 'stations.status'],
    group: 'daily',
    mobile: true,
    Component: lazy(() => import('./features/today/index.tsx')),
  },
  {
    id: 'students',
    path: 'students',
    labelKey: 'stf.nav.students',
    icon: 'students',
    permissions: ['students.read'],
    group: 'daily',
    mobile: true,
    Component: lazy(() => import('./features/students/index.tsx')),
  },
  {
    id: 'history',
    path: 'history',
    labelKey: 'stf.nav.history',
    icon: 'history',
    permissions: ['attendance.read'],
    group: 'daily',
    mobile: true,
    Component: lazy(() => import('./features/history/index.tsx')),
  },
  {
    id: 'corrections',
    path: 'corrections',
    labelKey: 'stf.nav.corrections',
    icon: 'corrections',
    permissions: ['corrections.propose', 'corrections.create', 'corrections.approve'],
    group: 'daily',
    mobile: false,
    Component: lazy(() => import('./features/corrections/index.tsx')),
  },
  {
    id: 'reports',
    path: 'reports',
    labelKey: 'stf.nav.reports',
    icon: 'reports',
    permissions: ['reports.daily', 'reports.read', 'reports.aggregate'],
    group: 'daily',
    mobile: true,
    Component: lazy(() => import('./features/reports/index.tsx')),
  },
  {
    id: 'imports',
    path: 'imports',
    labelKey: 'stf.nav.imports',
    icon: 'upload',
    permissions: ['students.import'],
    group: 'admin',
    mobile: false,
    Component: lazy(() => import('./features/imports/index.tsx')),
  },
  {
    id: 'devices',
    path: 'devices',
    labelKey: 'stf.nav.devices',
    icon: 'station',
    permissions: ['devices.read'],
    group: 'admin',
    mobile: false,
    Component: lazy(() => import('./features/devices/index.tsx')),
  },
  {
    id: 'users',
    path: 'users',
    labelKey: 'stf.nav.users',
    icon: 'user-shield',
    permissions: ['users.read', 'break_glass.activate', 'break_glass.review'],
    group: 'admin',
    mobile: false,
    Component: lazy(() => import('./features/users/index.tsx')),
  },
  {
    id: 'settings',
    path: 'settings',
    labelKey: 'stf.nav.settings',
    icon: 'settings',
    permissions: ['settings.read', 'centers.manage', 'settings.system'],
    group: 'admin',
    mobile: false,
    Component: lazy(() => import('./features/settings/index.tsx')),
  },
  {
    id: 'audit',
    path: 'audit',
    labelKey: 'stf.nav.audit',
    icon: 'audit',
    permissions: ['audit.read', 'break_glass.review'],
    group: 'admin',
    mobile: false,
    Component: lazy(() => import('./features/audit/index.tsx')),
  },
  {
    id: 'privacy',
    path: 'privacy',
    labelKey: 'stf.nav.privacy',
    icon: 'lock',
    permissions: ['privacy.manage'],
    group: 'admin',
    mobile: false,
    Component: lazy(() => import('./features/privacy/index.tsx')),
  },
  {
    id: 'ops',
    path: 'ops',
    labelKey: 'stf.nav.ops',
    icon: 'globe',
    permissions: ['ops.read'],
    group: 'admin',
    mobile: false,
    Component: lazy(() => import('./features/ops/index.tsx')),
  },
];

/** Features the user may open, in navigation order. */
export function permittedFeatures(hasAny: (ps: readonly Permission[]) => boolean): StaffFeature[] {
  return STAFF_FEATURES.filter((f) => hasAny(f.permissions));
}

/** Start page after sign-in: the first permitted feature (Today for center roles). */
export function homePath(hasAny: (ps: readonly Permission[]) => boolean): string | null {
  const first = permittedFeatures(hasAny)[0];
  return first ? `/staff/${first.path}` : null;
}
