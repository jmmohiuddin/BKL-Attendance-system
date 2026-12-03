import { describe, expect, it } from 'vitest';
import {
  BREAK_GLASS_PERMISSIONS,
  PERMISSIONS,
  PERMISSION_KEYS,
  ROLE_PERMISSIONS,
  permissionsForRoles,
  roleHasPermission,
  roleRequiresMfa,
} from './permissions.ts';
import { ROLES } from './enums.ts';
import { SETTINGS, SETTING_KEYS, defaultSettings } from './settings.ts';
import { PROBLEM_CATALOGUE, PROBLEM_SLUGS } from './problems.ts';

describe('role permission matrix (DOC-017 §9)', () => {
  it('only references known permissions and has no duplicates', () => {
    for (const role of ROLES) {
      const perms = ROLE_PERMISSIONS[role];
      expect(new Set(perms).size, role).toBe(perms.length);
      for (const p of perms) expect(PERMISSION_KEYS, `${role}:${p}`).toContain(p);
    }
  });

  it('requires MFA exactly for center lead, HQ admin, technical admin and auditor (FR-073)', () => {
    expect(ROLES.filter(roleRequiresMfa).sort()).toEqual([
      'auditor',
      'center_lead',
      'hq_admin',
      'technical_admin',
    ]);
  });

  it('keeps separation of duties', () => {
    // Technical administrators get no routine personal data and no attendance writes.
    for (const p of [
      'students.read',
      'attendance.read',
      'attendance.manual_entry',
      'credentials.reveal',
    ] as const) {
      expect(roleHasPermission('technical_admin', p), p).toBe(false);
    }
    // HQ viewer: aggregates only.
    expect(ROLE_PERMISSIONS.hq_viewer).toEqual(['centers.read', 'reports.aggregate']);
    // Auditor is read-only.
    for (const p of ROLE_PERMISSIONS.auditor)
      expect(p).toMatch(/\.(read|export|verify|daily|review)$/);
    // Only HQ administrators manage users.
    expect(ROLES.filter((r) => roleHasPermission(r, 'users.manage'))).toEqual(['hq_admin']);
  });

  it('limits break-glass to read permissions', () => {
    for (const p of BREAK_GLASS_PERMISSIONS) expect(p).toMatch(/\.(read|view|daily)$/);
  });

  it('merges permissions of several roles in catalogue order', () => {
    const merged = permissionsForRoles(['center_staff', 'auditor']);
    expect(merged).toContain('attendance.manual_entry');
    expect(merged).toContain('audit.export');
    expect(merged).toEqual(PERMISSION_KEYS.filter((p) => merged.includes(p)));
    expect(Object.keys(PERMISSIONS)).toEqual(PERMISSION_KEYS);
  });
});

describe('settings catalogue', () => {
  it('has defaults that satisfy their own schemas', () => {
    const defaults = defaultSettings();
    for (const key of SETTING_KEYS) {
      const r = SETTINGS[key].schema.safeParse(defaults[key]);
      expect(r.success, key).toBe(true);
    }
  });

  it('returns independent copies of defaults', () => {
    const a = defaultSettings();
    a.allowed_confirmation_modes.push('generic');
    expect(defaultSettings().allowed_confirmation_modes).toEqual(
      SETTINGS.allowed_confirmation_modes.default,
    );
  });

  it('keeps HQ-limit defaults consistent with the limited settings', () => {
    const d = defaultSettings();
    expect(d.long_stay_min).toBeGreaterThanOrEqual(d.long_stay_min_range.min);
    expect(d.long_stay_min).toBeLessThanOrEqual(d.long_stay_min_range.max);
    expect(d.silence_min).toBeGreaterThanOrEqual(d.silence_min_range.min);
    expect(d.silence_min).toBeLessThanOrEqual(d.silence_min_range.max);
    expect(d.volume).toBeLessThanOrEqual(d.volume_max);
    expect(d.allowed_confirmation_modes).toContain(d.confirmation_mode);
  });
});

describe('problem catalogue', () => {
  it('uses HTTP error statuses', () => {
    for (const slug of PROBLEM_SLUGS) {
      expect(PROBLEM_CATALOGUE[slug].status, slug).toBeGreaterThanOrEqual(400);
      expect(PROBLEM_CATALOGUE[slug].status, slug).toBeLessThan(600);
    }
  });
});
