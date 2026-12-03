import { z } from 'zod';
import { CENTER_STATUSES } from './enums.ts';
import { boundedText, instantSchema, timeZoneSchema, uuidSchema, versionSchema } from './common.ts';
import { SETTING_KEYS } from './settings.ts';

/** Centers, programs and per-center settings (FR-069, FR-034, DOC-013 21.1/21.2/21.18). */

export const centerCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .min(2)
  .max(16)
  .regex(/^[A-Z0-9]+(-[A-Z0-9]+)*$/, 'Upper-case letters and digits (hyphen allowed between)');

export const centerSchema = z.object({
  center_id: uuidSchema,
  center_code: z.string(),
  name: z.string(),
  time_zone: timeZoneSchema,
  status: z.enum(CENTER_STATUSES),
  created_at: instantSchema,
  updated_at: instantSchema,
  version: z.number().int(),
});
export type Center = z.infer<typeof centerSchema>;

export const centersListQuerySchema = z.strictObject({
  limit: z.coerce.number().int().min(1).max(200).default(50),
  cursor: z.string().min(1).max(512).optional(),
  status: z.enum(CENTER_STATUSES).optional(),
});

export const createCenterBodySchema = z.strictObject({
  center_code: centerCodeSchema,
  name: boundedText(1, 120),
  time_zone: timeZoneSchema.default('Asia/Dhaka'),
  status: z.enum(CENTER_STATUSES).default('active'),
});
export type CreateCenterBody = z.infer<typeof createCenterBodySchema>;

export const updateCenterBodySchema = z.strictObject({
  version: versionSchema.optional(),
  name: boundedText(1, 120).optional(),
  time_zone: timeZoneSchema.optional(),
  status: z.enum(CENTER_STATUSES).optional(),
});
export type UpdateCenterBody = z.infer<typeof updateCenterBodySchema>;

export const programSchema = z.object({
  program_id: uuidSchema,
  program_code: z.string(),
  name: z.string(),
});
export type Program = z.infer<typeof programSchema>;

const settingKeyEnum = z.enum(SETTING_KEYS as [string, ...string[]]);

export const settingEntrySchema = z.object({
  key: settingKeyEnum,
  value: z.unknown(),
  /** 'center' when overridden for this center, otherwise 'global' (or 'default' if never configured). */
  origin: z.enum(['center', 'global', 'default']),
  version: z.number().int(),
  effective_from: instantSchema.nullable(),
  changed_by: uuidSchema.nullable(),
  editable: z.boolean(),
  scope: z.enum(['center', 'global']),
  provisional: z.boolean(),
});
export type SettingEntry = z.infer<typeof settingEntrySchema>;

export const centerSettingsResponseSchema = z.object({
  center_id: uuidSchema,
  config_version: z.number().int(),
  settings: z.array(settingEntrySchema),
});
export type CenterSettingsResponse = z.infer<typeof centerSettingsResponseSchema>;

/**
 * PATCH /centers/{id}/settings. `values` is validated per key against SETTINGS[key].schema by the
 * server (range checks). `expected_config_version` gives optimistic locking (FR-053).
 */
export const updateCenterSettingsBodySchema = z
  .strictObject({
    values: z.partialRecord(settingKeyEnum, z.unknown()).default({}),
    /** Center overrides are ended (value falls back to the global default) for these keys. */
    reset: z.array(settingKeyEnum).max(64).default([]),
    expected_config_version: z.number().int().min(0).optional(),
    reason: boundedText(3, 200),
    effective_from: instantSchema.optional(),
  })
  .refine((b) => Object.keys(b.values).length > 0 || b.reset.length > 0, {
    message: 'At least one setting value or reset key is required',
    path: ['values'],
  });
export type UpdateCenterSettingsBody = z.infer<typeof updateCenterSettingsBodySchema>;

/** PATCH /settings/global (HQ admin / technical admin for system keys). */
export const updateGlobalSettingsBodySchema = z.strictObject({
  values: z.partialRecord(settingKeyEnum, z.unknown()).refine((v) => Object.keys(v).length > 0, {
    message: 'At least one setting is required',
  }),
  expected_config_version: z.number().int().min(0).optional(),
  reason: boundedText(3, 200),
});
