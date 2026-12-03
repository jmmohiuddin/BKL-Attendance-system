import {
  SETTINGS,
  SETTING_KEYS,
  defaultSettings,
  type SettingKey,
  type SettingValue,
  type SettingValues,
} from '@bkl/contracts';
import type { Db } from '../db/pool.ts';
import { SYSTEM_SCOPE, withTransaction, type Tx } from '../db/tx.ts';

/**
 * Effective configuration (DOC-013 21.18, FR-069). Resolution per key: latest effective center row
 * (value not null) -> latest effective global row -> contract default. `configVersion` is the highest
 * configuration.seq that is effective for the center (or globally), so stations can detect changes.
 */

export interface ResolvedSetting {
  key: SettingKey;
  value: unknown;
  origin: 'center' | 'global' | 'default';
  seq: number;
  effectiveFrom: Date | null;
  changedBy: string | null;
}

export interface ResolvedSettings {
  centerId: string | null;
  configVersion: number;
  values: SettingValues;
  entries: Map<SettingKey, ResolvedSetting>;
}

interface Row {
  key: string;
  center_id: string | null;
  value: unknown;
  seq: number;
  effective_from: Date;
  changed_by: string | null;
}

const GLOBAL_CACHE_MS = 15_000;

export class SettingsService {
  private globalCache: { at: number; value: ResolvedSettings } | null = null;

  private readonly db: Db;

  constructor(db: Db) {
    this.db = db;
  }

  /** Resolve every setting for a center (or global only when centerId is null) inside `tx`. */
  async resolve(tx: Tx, centerId: string | null): Promise<ResolvedSettings> {
    const { rows } = await tx.query<Row>(
      `SELECT DISTINCT ON (key, center_id IS NULL)
              key, center_id, value, seq, effective_from, changed_by
         FROM configuration
        WHERE (center_id IS NULL OR center_id = $1)
          AND effective_from <= now()
        ORDER BY key, center_id IS NULL, effective_from DESC, seq DESC`,
      [centerId],
    );
    const values = defaultSettings() as Record<SettingKey, unknown>;
    const entries = new Map<SettingKey, ResolvedSetting>();
    let configVersion = 0;
    const byKey = new Map<string, { center?: Row; global?: Row }>();
    for (const r of rows) {
      configVersion = Math.max(configVersion, r.seq);
      const slot = byKey.get(r.key) ?? {};
      if (r.center_id === null) slot.global = r;
      else slot.center = r;
      byKey.set(r.key, slot);
    }
    for (const key of SETTING_KEYS) {
      const def = SETTINGS[key];
      const slot = byKey.get(key);
      let chosen: { row: Row; origin: 'center' | 'global' } | null = null;
      if (def.scope === 'center' && slot?.center && slot.center.value !== null) {
        chosen = { row: slot.center, origin: 'center' };
      } else if (slot?.global && slot.global.value !== null) {
        chosen = { row: slot.global, origin: 'global' };
      }
      if (chosen) {
        const parsed = def.schema.safeParse(chosen.row.value);
        if (parsed.success) {
          values[key] = parsed.data;
          entries.set(key, {
            key,
            value: parsed.data,
            origin: chosen.origin,
            seq: chosen.row.seq,
            effectiveFrom: chosen.row.effective_from,
            changedBy: chosen.row.changed_by,
          });
          continue;
        }
      }
      entries.set(key, {
        key,
        value: values[key],
        origin: 'default',
        seq: 0,
        effectiveFrom: null,
        changedBy: null,
      });
    }
    return { centerId, configVersion, values: values as SettingValues, entries };
  }

  /** Effective settings for a center using a short system-scope read transaction. */
  async forCenter(centerId: string): Promise<ResolvedSettings> {
    return withTransaction(this.db, SYSTEM_SCOPE, (tx) => this.resolve(tx, centerId), {
      readOnly: true,
    });
  }

  /** Global settings, cached briefly in-process (used on hot paths such as session validation). */
  async global(): Promise<ResolvedSettings> {
    const now = Date.now();
    if (this.globalCache && now - this.globalCache.at < GLOBAL_CACHE_MS)
      return this.globalCache.value;
    const value = await withTransaction(this.db, SYSTEM_SCOPE, (tx) => this.resolve(tx, null), {
      readOnly: true,
    });
    this.globalCache = { at: now, value };
    return value;
  }

  async globalValue<K extends SettingKey>(key: K): Promise<SettingValue<K>> {
    return (await this.global()).values[key];
  }

  /** Drop cached values after a settings change in this process. */
  invalidate(): void {
    this.globalCache = null;
  }
}
