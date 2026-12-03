/**
 * Station / API version compatibility (NFR-094 "outdated stations blocked from submitting
 * incompatible data", OPS-004 semantic versions, OPS-015 station updates; Track 20 NFR-MNT-002:
 * "A station refuses to send with a version older than the minimum supported, and shows 'please
 * reload'").
 *
 *  - Every station request carries its build version in the `X-BKL-Station-Version` header.
 *  - The minimum supported station version is the global setting `station_min_version` (reaches the
 *    station in every heartbeat response; changed by HQ / technical administrators, audited).
 *  - The API refuses state-changing station requests (scans) from an older station with 426
 *    `station-outdated`; the heartbeat stays open so the fleet view keeps seeing the station.
 *  - The station keeps every refused scan in its durable outbox and sends it after the update.
 *
 * Shared by the API gate and the station so both compare versions in exactly the same way.
 */

/** Request header carrying the station build version (semantic version). */
export const STATION_VERSION_HEADER = 'X-BKL-Station-Version';

/** Problem `code` of the 426 refusal (problem type slug `station-outdated`). */
export const STATION_OUTDATED_CODE = 'station_outdated';

/** HTTP status of the refusal (RFC 9110 §15.5.22 Upgrade Required). */
export const STATION_OUTDATED_STATUS = 426;

/** Semantic version 2.0.0 (major.minor.patch, optional pre-release and build metadata). */
export const SEMVER_RE =
  /^(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;

export interface SemVer {
  readonly major: number;
  readonly minor: number;
  readonly patch: number;
  /** Pre-release identifiers (empty for a release). Build metadata is ignored for ordering. */
  readonly prerelease: readonly string[];
}

export function parseSemver(value: string): SemVer | null {
  if (value.length > 40) return null;
  const m = SEMVER_RE.exec(value.trim());
  if (!m) return null;
  return {
    major: Number(m[1]),
    minor: Number(m[2]),
    patch: Number(m[3]),
    prerelease: m[4] ? m[4].split('.') : [],
  };
}

export function isSemver(value: string): boolean {
  return parseSemver(value) !== null;
}

function compareIdentifier(a: string, b: string): number {
  const an = /^\d+$/.test(a);
  const bn = /^\d+$/.test(b);
  if (an && bn) return Math.sign(Number(a) - Number(b));
  if (an) return -1;
  if (bn) return 1;
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Semantic-version precedence: negative when a < b, 0 when equal, positive when a > b. */
export function compareSemver(a: SemVer, b: SemVer): number {
  for (const k of ['major', 'minor', 'patch'] as const) {
    if (a[k] !== b[k]) return Math.sign(a[k] - b[k]);
  }
  // A pre-release has lower precedence than the release (1.0.0-rc.1 < 1.0.0).
  if (a.prerelease.length === 0 || b.prerelease.length === 0) {
    return Math.sign(b.prerelease.length - a.prerelease.length);
  }
  const n = Math.max(a.prerelease.length, b.prerelease.length);
  for (let i = 0; i < n; i += 1) {
    const x = a.prerelease[i];
    const y = b.prerelease[i];
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    const c = compareIdentifier(x, y);
    if (c !== 0) return c;
  }
  return 0;
}

export type StationVersionStatus = 'supported' | 'outdated' | 'unknown';

/**
 * Is `version` allowed to submit, given the minimum `minSupported`? 'unknown' when either value is
 * not a semantic version (the gate cannot prove the station outdated, and an invalid minimum must
 * never block the whole fleet).
 */
export function stationVersionStatus(
  version: string | null | undefined,
  minSupported: string | null | undefined,
): StationVersionStatus {
  if (!version || !minSupported) return 'unknown';
  const v = parseSemver(version);
  const min = parseSemver(minSupported);
  if (!v || !min) return 'unknown';
  return compareSemver(v, min) < 0 ? 'outdated' : 'supported';
}

// --- Update window (OPS-015 "never during operating hours") -------------------------------------

const HHMM_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

function minutesOf(hhmm: string): number | null {
  const m = HHMM_RE.exec(hhmm);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/** Local minutes after midnight of `instant` in `timeZone` (IANA). */
export function localMinutes(instant: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(instant));
  const h = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
  const min = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  return (h % 24) * 60 + min;
}

/**
 * True when `instant` falls in the local window [from, to) of `timeZone`. A window whose end is
 * before its start spans midnight (21:30-07:30). from === to means "no window" (never).
 */
export function inUpdateWindow(
  instant: number,
  timeZone: string,
  from: string,
  to: string,
): boolean {
  const f = minutesOf(from);
  const t = minutesOf(to);
  if (f === null || t === null || f === t) return false;
  const m = localMinutes(instant, timeZone);
  return f < t ? m >= f && m < t : m >= f || m < t;
}
