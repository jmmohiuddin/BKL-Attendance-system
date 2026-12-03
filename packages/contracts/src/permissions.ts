import type { Role } from './enums.ts';

/**
 * Permission catalogue and role -> permission matrix (FR-072, deny by default).
 *
 * Mapping sources (provisional role set, DOC-030 OQ-012 / OQ-037):
 *   - DOC-017 §9 "Role permissions" capability table (View history, Manual missed scan, Correct,
 *     Students and codes, Export, Devices, Audit log).
 *   - DOC-008 §8 "Role-dependent views" (Today/present list, Students view, Import, History,
 *     Reports, Users, Devices, Settings).
 *   - DOC-004 / DOC-003 FR-034, FR-069, FR-073, FR-077, FR-078, FR-104 and BR-ATT-026 (correction
 *     authority by role and record age; the *age* limits are enforced by the corrections module,
 *     the matrix only grants the capability).
 *   - DOC-035 §7 test accounts (MFA: Center Lead required for exports/older corrections, HQ Admin,
 *     Technical Admin and Auditor required; Center Staff optional).
 *
 * Scope: a permission is held *per center* for center-scoped role assignments (center_id set) and
 * for *all centers* for HQ-wide assignments (center_id null). The server computes the scope from
 * role_assignment rows; the request never supplies it (DOC-017 §8).
 *
 * "Items enabled only if BKL allows" in DOC-008 (Center Lead user management, Center Lead import)
 * are NOT granted by default.
 */
export const PERMISSIONS = {
  // Centers, programs, settings (FR-069, FR-034)
  'centers.read': { description: 'View centers in scope and programs', requiresMfa: false },
  'centers.manage': { description: 'Create and edit centers (HQ)', requiresMfa: true },
  'settings.read': { description: 'View center settings', requiresMfa: false },
  'settings.write_limited': {
    description: 'Change lead-editable center settings within HQ limits (FR-034)',
    requiresMfa: false,
  },
  'settings.write': {
    description: 'Change all center and global settings (FR-069)',
    requiresMfa: true,
  },
  'settings.system': {
    description: 'Change technical/system settings (Technical Administrator, DOC-008 "System")',
    requiresMfa: true,
  },

  // Today / live presence (FR-035..FR-041)
  'today.view': { description: 'Today screen, present list and live stream', requiresMfa: false },
  'stations.status': {
    description: 'Station/scanner readiness and fleet status',
    requiresMfa: false,
  },

  // Attendance history and manual entry
  'attendance.read': {
    description:
      'Read sessions and events (Center Staff limited to the last 30 days by the module)',
    requiresMfa: false,
  },
  'attendance.manual_entry': {
    description: 'Add a missing arrival/departure for today (flagged manual)',
    requiresMfa: false,
  },
  'attendance.day_close': {
    description: 'Close the day / resolve open sessions',
    requiresMfa: false,
  },

  // Corrections (BR-ATT-026)
  'corrections.propose': { description: 'Propose a correction for approval', requiresMfa: false },
  'corrections.create': {
    description: 'Make corrections in the current and previous month',
    requiresMfa: false,
  },
  'corrections.approve': {
    description: 'Approve or reject corrections (older changes need a different person)',
    requiresMfa: true,
  },
  'periods.read': { description: 'View reporting periods', requiresMfa: false },
  'periods.lock': { description: 'Lock or unlock a reporting month', requiresMfa: false },

  // Students and credentials (FR-057..FR-068)
  'students.read': { description: 'View the student register', requiresMfa: false },
  'students.write': { description: 'Add, edit and deactivate students', requiresMfa: false },
  'students.import': {
    description: 'Import students (dry run, commit, reverse)',
    requiresMfa: true,
  },
  'students.transfer': { description: 'Transfer a student between centers', requiresMfa: false },
  'students.merge': { description: 'Merge duplicate student records', requiresMfa: true },
  'credentials.read': { description: 'View credentials (masked)', requiresMfa: false },
  'credentials.manage': {
    description: 'Link, replace, suspend and revoke codes',
    requiresMfa: false,
  },
  'credentials.reveal': {
    description: 'See an unmasked credential value (DOC-013 21.6: masked except to center lead)',
    requiresMfa: false,
  },

  // Reporting and exports (FR-084..FR-095, SEC-009)
  'reports.daily': { description: 'Daily register report', requiresMfa: false },
  'reports.read': { description: 'All center reports', requiresMfa: false },
  'reports.aggregate': {
    description: 'Aggregate-only HQ views (if BKL approves)',
    requiresMfa: false,
  },
  'exports.create': { description: 'Export personal data (logged, expiring)', requiresMfa: true },

  // Audit (FR-102..FR-104)
  'audit.read': { description: 'View the audit log', requiresMfa: false },
  'audit.export': { description: 'Export the audit log', requiresMfa: true },
  'audit.verify': { description: 'Run audit hash-chain verification', requiresMfa: false },

  // Devices (FR-078..FR-083)
  'devices.read': { description: 'View stations', requiresMfa: false },
  'devices.enrol': {
    description: 'Enrol a station with a one-time pairing code',
    requiresMfa: false,
  },
  'devices.manage': { description: 'Rename a station / change its mode', requiresMfa: false },
  'devices.revoke': { description: 'Revoke a station credential', requiresMfa: false },
  'devices.diagnose': { description: 'Technical diagnostics of stations', requiresMfa: false },

  // Users, roles and access (FR-071..FR-077)
  'users.read': { description: 'View staff accounts and role assignments', requiresMfa: true },
  'users.manage': { description: 'Create, edit and deactivate staff accounts', requiresMfa: true },
  'roles.assign': { description: 'Grant and end role assignments', requiresMfa: true },
  'break_glass.activate': {
    description: 'Activate time-limited, reasoned break-glass access (FR-077)',
    requiresMfa: true,
  },
  'break_glass.review': {
    description: 'See break-glass activations (reported to BKL)',
    requiresMfa: false,
  },

  // Privacy (FR-113, SEC-037)
  'privacy.manage': { description: 'Data-subject requests and anonymisation', requiresMfa: true },

  // Operations
  'ops.read': { description: 'Operational health, metrics and job status', requiresMfa: false },
  'ops.manage': {
    description: 'Run operational jobs (e.g. rebuild-and-compare)',
    requiresMfa: true,
  },
} as const satisfies Record<string, { description: string; requiresMfa: boolean }>;

export type Permission = keyof typeof PERMISSIONS;
export const PERMISSION_KEYS = Object.keys(PERMISSIONS) as Permission[];

/** Role -> permissions (deny by default). */
export const ROLE_PERMISSIONS: Readonly<Record<Role, readonly Permission[]>> = {
  // DOC-017 §9 / DOC-008 §8 "Center Staff (Assistant)"
  center_staff: [
    'centers.read',
    'today.view',
    'stations.status',
    'attendance.read', // own center, last 30 days (module rule)
    'attendance.manual_entry', // today, flagged
    'attendance.day_close',
    'corrections.propose', // "Correct: Propose only"
    'periods.read',
    'students.read', // DOC-008 "Students: view: Yes"
    'reports.daily', // DOC-008 "Reports: Daily Register"
    'devices.read', // DOC-008 "Devices: View"
  ],
  // "Center Lead (Instructor / Center Manager)"
  center_lead: [
    'centers.read',
    'settings.read',
    'settings.write_limited', // "Settings: Within limits" (FR-034)
    'today.view',
    'stations.status',
    'attendance.read',
    'attendance.manual_entry',
    'attendance.day_close',
    'corrections.propose',
    'corrections.create', // current and previous month (BR-ATT-026)
    'corrections.approve', // single-staff self-approval and proposals from staff (BR-ATT-026)
    'periods.read',
    'periods.lock', // FR-051
    'students.read',
    'students.write',
    'credentials.read',
    'credentials.manage',
    'credentials.reveal',
    'reports.daily',
    'reports.read',
    'exports.create', // "Own center with MFA"
    'audit.read', // "Own center" (FR-104)
    'devices.read',
    'devices.enrol', // FR-078
    'devices.manage', // "Rename, revoke"
    'devices.revoke',
  ],
  // "HQ Viewer: aggregates only, if BKL approves"
  hq_viewer: ['centers.read', 'reports.aggregate'],
  // "HQ Administrator"
  hq_admin: [
    'centers.read',
    'centers.manage',
    'settings.read',
    'settings.write_limited',
    'settings.write',
    'today.view',
    'stations.status',
    'attendance.read',
    'attendance.day_close',
    'corrections.approve', // "Approve older (different person)"
    'periods.read',
    'periods.lock',
    'students.read',
    'students.write',
    'students.import',
    'students.transfer',
    'students.merge',
    'credentials.read',
    'credentials.manage',
    'credentials.reveal',
    'reports.daily',
    'reports.read',
    'reports.aggregate',
    'exports.create',
    'audit.read',
    'audit.export',
    'audit.verify',
    'devices.read',
    'devices.enrol',
    'devices.manage',
    'devices.revoke',
    'users.read',
    'users.manage',
    'roles.assign',
    'break_glass.review',
    'privacy.manage',
    'ops.read',
  ],
  // "Technical Administrator (Nimikh)": system status, devices, backups; no routine personal data.
  technical_admin: [
    'centers.read',
    'settings.read',
    'settings.system',
    'stations.status', // DOC-008 "Today: Status only"
    'audit.read', // DOC-008 "Audit log: Read"
    'audit.verify',
    'devices.read',
    'devices.enrol', // DOC-008 "Devices: Enrol, diagnose"
    'devices.revoke',
    'devices.diagnose',
    'break_glass.activate',
    'ops.read',
    'ops.manage',
  ],
  // "Auditor": read-only reports and audit log; may export only the audit log (FR-104).
  auditor: [
    'centers.read',
    'attendance.read', // DOC-017 "View history: All (read)"
    'periods.read',
    'reports.daily',
    'reports.read',
    'audit.read',
    'audit.export',
    'audit.verify',
    'break_glass.review',
  ],
};

/**
 * Permissions a Technical Administrator gains, inside the grant's center scope, while a break-glass
 * grant is active (FR-077). Read-only access to personal data; never write access to attendance.
 */
export const BREAK_GLASS_PERMISSIONS: readonly Permission[] = [
  'today.view',
  'attendance.read',
  'students.read',
  'credentials.read',
  'reports.daily',
  'reports.read',
];

/** Roles that may hold a break-glass grant. */
export const BREAK_GLASS_ROLES: readonly Role[] = ['technical_admin'];

/** Maximum break-glass duration in minutes (provisional; configuration key break_glass_max_min). */
export const BREAK_GLASS_MAX_MINUTES = 240;

/**
 * MFA is mandatory at sign-in (FR-073, SEC-011, SEC-014) for HQ Administrator, Technical
 * Administrator and every role that holds a permission flagged `requiresMfa` (export, approval of
 * older corrections, user management). With the matrix above this is: center_lead, hq_admin,
 * technical_admin, auditor. Center Staff and HQ Viewer may enrol voluntarily.
 */
export function roleRequiresMfa(role: Role): boolean {
  if (role === 'hq_admin' || role === 'technical_admin') return true;
  return ROLE_PERMISSIONS[role].some((p) => PERMISSIONS[p].requiresMfa);
}

export function roleHasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function permissionsForRoles(roles: readonly Role[]): Permission[] {
  const set = new Set<Permission>();
  for (const r of roles) for (const p of ROLE_PERMISSIONS[r]) set.add(p);
  return PERMISSION_KEYS.filter((p) => set.has(p));
}
