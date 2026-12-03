/**
 * Station fleet version manifest (WP-I4: NFR-094, OPS-015). The manifest
 * (infra/release/station-versions.json) is the single record of which station build each channel
 * runs, the minimum version still allowed to submit scans, and the local time windows in which a
 * station may apply an update. Policy: docs/ops/release/station-update-channel.md.
 */
import { readFile } from 'node:fs/promises';
import { compareSemver, parseSemver } from './semver.mts';

export interface UpdateWindow {
  days: string[];
  from: string;
  to: string;
}

export interface Channel {
  version: string;
  released_at: string;
  centers: string[];
}

export interface StationManifest {
  schema_version: number;
  timezone: string;
  min_supported: string;
  update_windows: UpdateWindow[];
  channels: { pilot: Channel; stable: Channel };
  history: { version: string; released_at: string; channel: string; notes: string }[];
}

const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const HHMM = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function minutes(hhmm: string): number {
  const m = HHMM.exec(hhmm);
  return m ? Number(m[1]) * 60 + Number(m[2]) : -1;
}

/** Minutes of the day [from, to) covered by a window that may wrap past midnight (empty if invalid). */
function windowMinutes(w: UpdateWindow): Set<number> {
  const out = new Set<number>();
  const a = minutes(w.from);
  const b = minutes(w.to);
  if (a < 0 || b < 0) return out;
  for (let t = a; t !== b; t = (t + 1) % 1440) out.add(t);
  return out;
}

/**
 * Validate a manifest. `operatingHours` is the service operating window ("08:00-21:00" until BKL
 * confirms center hours, OQ-054): no update window may overlap it (OPS-015: never during hours).
 */
export function validateManifest(raw: unknown, operatingHours = '08:00-21:00'): string[] {
  const errors: string[] = [];
  const m = raw as Partial<StationManifest>;
  if (typeof m !== 'object' || m === null) return ['manifest is not a JSON object'];
  if (m.schema_version !== 1) errors.push('schema_version must be 1');
  if (m.timezone !== 'Asia/Dhaka')
    errors.push('timezone must be Asia/Dhaka (all centers, DOC-013)');
  const min = typeof m.min_supported === 'string' ? parseSemver(m.min_supported) : null;
  if (!min) errors.push('min_supported must be a semantic version');
  const pilot = m.channels?.pilot;
  const stable = m.channels?.stable;
  for (const [name, ch] of [
    ['pilot', pilot],
    ['stable', stable],
  ] as const) {
    if (!ch) {
      errors.push(`channels.${name} is missing`);
      continue;
    }
    if (!parseSemver(ch.version ?? ''))
      errors.push(`channels.${name}.version is not a semantic version`);
    if (!DATE.test(ch.released_at ?? ''))
      errors.push(`channels.${name}.released_at must be YYYY-MM-DD`);
    if (!Array.isArray(ch.centers) || ch.centers.some((c) => typeof c !== 'string' || c === '')) {
      errors.push(`channels.${name}.centers must be a list of center codes (or "*")`);
    }
  }
  const pv = pilot ? parseSemver(pilot.version) : null;
  const sv = stable ? parseSemver(stable.version) : null;
  if (min && sv && compareSemver(min, sv) > 0) {
    errors.push('min_supported is newer than the stable version: every station would be blocked');
  }
  if (pv && sv && compareSemver(pv, sv) < 0)
    errors.push('pilot version must not be older than stable');
  if (stable && !stable.centers?.includes('*'))
    errors.push('stable channel must cover all other centers ("*")');
  if (pilot?.centers?.includes('*'))
    errors.push('pilot channel must list explicit center codes, not "*"');
  const overlapping = (pilot?.centers ?? []).filter((c) => stable?.centers?.includes(c));
  if (overlapping.length) errors.push(`centers in both channels: ${overlapping.join(', ')}`);

  const [opFrom, opTo] = operatingHours.split('-');
  if (!HHMM.test(opFrom ?? '') || !HHMM.test(opTo ?? '') || opFrom === opTo) {
    errors.push(`operating hours must look like 08:00-21:00, got "${operatingHours}"`);
  }
  const op = windowMinutes({ days: [], from: opFrom ?? '', to: opTo ?? '' });
  if (!Array.isArray(m.update_windows) || m.update_windows.length === 0) {
    errors.push('update_windows must list at least one window');
  } else {
    m.update_windows.forEach((w, i) => {
      if (!HHMM.test(w.from) || !HHMM.test(w.to) || w.from === w.to) {
        errors.push(`update_windows[${i}] needs from/to as distinct HH:MM`);
        return;
      }
      if (!Array.isArray(w.days) || w.days.length === 0 || w.days.some((d) => !DAYS.includes(d))) {
        errors.push(`update_windows[${i}].days must be from ${DAYS.join(',')}`);
      }
      const clash = [...windowMinutes(w)].some((t) => op.has(t));
      if (clash)
        errors.push(`update_windows[${i}] overlaps operating hours ${operatingHours} (OPS-015)`);
    });
  }
  const versions = new Set((m.history ?? []).map((h) => h.version));
  for (const v of [pilot?.version, stable?.version, m.min_supported]) {
    if (v && !versions.has(v)) errors.push(`version ${v} has no history entry`);
  }
  return errors;
}

export async function loadManifest(path: string): Promise<StationManifest> {
  return JSON.parse(await readFile(path, 'utf8')) as StationManifest;
}

/** True when the station version may submit scans (>= min_supported). Unknown versions are not. */
export function isSupported(manifest: StationManifest, version: string | null): boolean {
  const v = version ? parseSemver(version) : null;
  const min = parseSemver(manifest.min_supported);
  return v !== null && min !== null && compareSemver(v, min) >= 0;
}
