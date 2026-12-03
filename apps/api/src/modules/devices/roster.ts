import {
  STUDENT_SYMBOLS,
  type RosterItem,
  type RosterResponse,
  type StudentSymbol,
} from '@bkl/contracts';
import type { AppConfig } from '../../config.ts';
import { rosterValueHash } from '../../core/crypto/index.ts';
import type { Tx } from '../../core/db/tx.ts';
import type { SettingsService } from '../../core/settings/service.ts';
import { localDate } from '../../core/time/index.ts';
import { revealValue } from '../credentials/values.ts';

/**
 * Station roster (INTEGRATION_CONTRACTS §5, FR-016, FR-017, DATA-023, SEC-012, TC-OFF-003).
 *
 * The roster is the minimal list a station needs to resolve scans offline: for every code that the
 * server would accept at this center today, the HMAC-SHA256 of the normalised value with the
 * per-center roster salt (never the storage pepper), the student id, the short display name and the
 * personal symbol (FR-034 confirmation mode 'symbol'; null when none is set).
 *
 * It is materialised per center (roster_snapshot + roster_entry) so that:
 *  - stations can ask for a delta since the version they hold (`since_version`), including the hashes
 *    that are no longer scannable (`removed`);
 *  - the version only moves when the content changes, so stations do not refetch for nothing.
 *
 * Inclusion mirrors the online scan rules (bkl_scan_student_facts / BR-ATT-003, BR-ATT-004, FR-114):
 * the code is Active and assigned to the student at this center now; the student is Active, assigned
 * to this center today, has an enrollment at this center covering today, and - while the consent gate
 * is on - has a consent reference. Revoked, suspended or retired codes, inactive / withdrawn / merged
 * students, students of other centers and consent-blocked students are never listed (TC-DATA-008).
 *
 * The snapshot is rebuilt (under a row lock, so concurrent heartbeats build it once) when the roster
 * source version moved (credentials / students modules bump it on every relevant change), the
 * attendance day changed (date-bounded assignments and enrollments), the salt or the consent gate
 * changed, or it is older than roster_refresh_s.
 */

/** Tombstones are kept this long; a station that has not refreshed for longer gets a full roster. */
export const ROSTER_TOMBSTONE_DAYS = 7;

export interface RosterDeps {
  config: AppConfig;
  settings: SettingsService;
}

export interface RosterSnapshot {
  version: number;
  deltaFloor: number;
  saltId: string;
  salt: Buffer;
}

interface SnapshotRow {
  version: string;
  source_version: string;
  built_for: string | null;
  salt_id: string | null;
  consent_gate: boolean | null;
  delta_floor: string;
  built_at: Date | null;
}

interface Inputs {
  sourceVersion: number;
  today: string;
  saltId: string;
  salt: Buffer;
  consentGate: boolean;
  refreshS: number;
}

async function loadInputs(
  tx: Tx,
  settings: SettingsService,
  centerId: string,
  now: Date,
): Promise<Inputs> {
  const resolved = await settings.resolve(tx, centerId);
  const { rows } = await tx.query<{
    time_zone: string;
    source_version: string;
    salt_id: string;
    salt: Buffer;
  }>(
    `SELECT c.time_zone, rv.version AS source_version, rs.salt_id, rs.salt
       FROM center c
       JOIN roster_version rv ON rv.center_id = c.center_id
       JOIN roster_secret rs ON rs.center_id = c.center_id AND rs.retired_at IS NULL
      WHERE c.center_id = $1`,
    [centerId],
  );
  const row = rows[0];
  if (!row) throw new Error(`Roster inputs missing for center ${centerId}`);
  return {
    sourceVersion: Number(row.source_version),
    today: localDate(now, row.time_zone),
    saltId: row.salt_id,
    salt: row.salt,
    consentGate: resolved.values.consent_gate,
    refreshS: resolved.values.roster_refresh_s,
  };
}

function isFresh(s: SnapshotRow | undefined, inputs: Inputs, now: Date): s is SnapshotRow {
  return (
    s !== undefined &&
    s.built_at !== null &&
    Number(s.source_version) === inputs.sourceVersion &&
    s.built_for === inputs.today &&
    s.salt_id === inputs.saltId &&
    s.consent_gate === inputs.consentGate &&
    now.getTime() - s.built_at.getTime() < inputs.refreshS * 1000
  );
}

const SNAPSHOT_COLUMNS = `version, source_version, to_char(built_for, 'YYYY-MM-DD') AS built_for,
  salt_id, consent_gate, delta_floor, built_at`;

interface Candidate {
  credential_id: string;
  value_enc: Buffer;
  student_id: string;
  short_display_name: string;
  symbol: string | null;
}

interface EntryRow {
  credential_id: string;
  value_hash: string;
  student_id: string;
  short_display_name: string;
  symbol: string | null;
  removed: boolean;
}

const SYMBOLS = new Set<string>(STUDENT_SYMBOLS);

/** Only documented symbol codes reach a station (a value outside the set is sent as null). */
function rosterSymbol(value: string | null): StudentSymbol | null {
  return value !== null && SYMBOLS.has(value) ? (value as StudentSymbol) : null;
}

async function rebuild(
  tx: Tx,
  config: AppConfig,
  centerId: string,
  snapshot: SnapshotRow,
  inputs: Inputs,
  now: Date,
): Promise<void> {
  const saltChanged = snapshot.salt_id !== null && snapshot.salt_id !== inputs.saltId;
  if (saltChanged) {
    // Every hash changes with the salt: stations must take a full roster from the next version.
    await tx.query('DELETE FROM roster_entry WHERE center_id = $1', [centerId]);
  }

  const { rows: candidates } = await tx.query<Candidate>(
    `SELECT c.credential_id, c.value_enc, ca.student_id, s.short_display_name, s.symbol
       FROM credential_assignment ca
       JOIN scan_credential c ON c.credential_id = ca.credential_id
       JOIN student s ON s.student_id = ca.student_id
      WHERE ca.center_id = $1
        AND ca.valid_from <= $3 AND (ca.valid_to IS NULL OR ca.valid_to > $3)
        AND c.status = 'active'
        AND s.status = 'active'
        AND (NOT $4::boolean OR s.consent_reference IS NOT NULL)
        AND EXISTS (SELECT 1 FROM student_center_assignment a
                     WHERE a.student_id = s.student_id AND a.center_id = $1
                       AND a.valid_from <= $2::date AND (a.valid_to IS NULL OR a.valid_to > $2::date))
        AND EXISTS (SELECT 1 FROM program_enrollment e
                     WHERE e.student_id = s.student_id AND e.center_id = $1
                       AND e.start_date <= $2::date AND (e.end_date IS NULL OR e.end_date >= $2::date)
                       AND (e.status = 'active' OR e.end_date IS NOT NULL))
      ORDER BY c.credential_id`,
    [centerId, inputs.today, now, inputs.consentGate],
  );
  const { rows: existingRows } = await tx.query<EntryRow>(
    `SELECT credential_id, value_hash, student_id, short_display_name, symbol, removed
       FROM roster_entry WHERE center_id = $1`,
    [centerId],
  );
  const existing = new Map(existingRows.map((e) => [e.credential_id, e]));

  const upserts: Array<{
    id: string;
    hash: string;
    student: string;
    name: string;
    symbol: string | null;
  }> = [];
  const seen = new Set<string>();
  for (const c of candidates) {
    seen.add(c.credential_id);
    const prev = existing.get(c.credential_id);
    if (
      prev &&
      !prev.removed &&
      prev.student_id === c.student_id &&
      prev.short_display_name === c.short_display_name &&
      prev.symbol === rosterSymbol(c.symbol)
    ) {
      continue;
    }
    // The stored value is the normalised value (FR-013); it never changes for a credential, so a
    // hash computed with the current salt can be reused.
    const hash = prev
      ? prev.value_hash
      : rosterValueHash(inputs.salt, revealValue(config, c.value_enc));
    upserts.push({
      id: c.credential_id,
      hash,
      student: c.student_id,
      name: c.short_display_name,
      symbol: rosterSymbol(c.symbol),
    });
  }
  const removals = existingRows
    .filter((e) => !e.removed && !seen.has(e.credential_id))
    .map((e) => e.credential_id);

  const changed = upserts.length > 0 || removals.length > 0 || saltChanged;
  const current = Number(snapshot.version);
  const next = changed ? current + 1 : current;

  if (upserts.length > 0) {
    await tx.query(
      `INSERT INTO roster_entry
              (center_id, credential_id, value_hash, student_id, short_display_name, symbol, removed,
               changed_version, changed_at)
       SELECT $1, u.id, u.hash, u.student, u.name, u.symbol, false, $6, $7
         FROM unnest($2::uuid[], $3::text[], $4::uuid[], $5::text[], $8::text[])
              AS u (id, hash, student, name, symbol)
       ON CONFLICT (center_id, credential_id) DO UPDATE
          SET value_hash = EXCLUDED.value_hash, student_id = EXCLUDED.student_id,
              short_display_name = EXCLUDED.short_display_name, symbol = EXCLUDED.symbol,
              removed = false, changed_version = EXCLUDED.changed_version,
              changed_at = EXCLUDED.changed_at`,
      [
        centerId,
        upserts.map((u) => u.id),
        upserts.map((u) => u.hash),
        upserts.map((u) => u.student),
        upserts.map((u) => u.name),
        next,
        now,
        upserts.map((u) => u.symbol),
      ],
    );
  }
  if (removals.length > 0) {
    await tx.query(
      `UPDATE roster_entry
          SET removed = true, short_display_name = '', symbol = NULL, changed_version = $3,
              changed_at = $4
        WHERE center_id = $1 AND credential_id = ANY($2::uuid[])`,
      [centerId, removals, next, now],
    );
  }
  // Old tombstones go; stations older than the newest purged tombstone get a full roster.
  const { rows: purged } = await tx.query<{ floor: string | null }>(
    `WITH gone AS (
       DELETE FROM roster_entry
        WHERE center_id = $1 AND removed AND changed_at < $2::timestamptz - make_interval(days => $3)
       RETURNING changed_version)
     SELECT max(changed_version) AS floor FROM gone`,
    [centerId, now, ROSTER_TOMBSTONE_DAYS],
  );
  let floor = Number(snapshot.delta_floor);
  if (purged[0]?.floor) floor = Math.max(floor, Number(purged[0].floor));
  if (saltChanged) floor = next;

  await tx.query(
    `UPDATE roster_snapshot
        SET version = $2, source_version = $3, built_for = $4::date, salt_id = $5,
            consent_gate = $6, delta_floor = $7, built_at = $8
      WHERE center_id = $1`,
    [
      centerId,
      next,
      inputs.sourceVersion,
      inputs.today,
      inputs.saltId,
      inputs.consentGate,
      floor,
      now,
    ],
  );
}

/** Make sure the center's roster snapshot is current; returns its version and salt. */
export async function ensureRoster(
  tx: Tx,
  deps: RosterDeps,
  centerId: string,
  now: Date = new Date(),
): Promise<RosterSnapshot> {
  const inputs = await loadInputs(tx, deps.settings, centerId, now);
  const read = async (lock: boolean) =>
    (
      await tx.query<SnapshotRow>(
        `SELECT ${SNAPSHOT_COLUMNS} FROM roster_snapshot WHERE center_id = $1${lock ? ' FOR UPDATE' : ''}`,
        [centerId],
      )
    ).rows[0];

  let snap = await read(false);
  if (!isFresh(snap, inputs, now)) {
    await tx.query(
      'INSERT INTO roster_snapshot (center_id) VALUES ($1) ON CONFLICT (center_id) DO NOTHING',
      [centerId],
    );
    snap = await read(true);
    if (!snap) throw new Error(`Roster snapshot missing for center ${centerId}`);
    // Re-check under the lock: a concurrent request may have rebuilt it meanwhile.
    if (!isFresh(snap, inputs, now)) {
      await rebuild(tx, deps.config, centerId, snap, inputs, now);
      snap = await read(false);
    }
  }
  return {
    version: Number(snap!.version),
    deltaFloor: Number(snap!.delta_floor),
    saltId: inputs.saltId,
    salt: inputs.salt,
  };
}

/**
 * GET /devices/{id}/roster?since_version= (INTEGRATION_CONTRACTS §5). Without since_version, with
 * one older than the delta floor or newer than the current version (station restored from an old
 * backup / server restore), the full roster is returned. Otherwise only entries changed after
 * since_version, plus the hashes removed since then.
 */
export async function rosterFor(
  tx: Tx,
  deps: RosterDeps,
  centerId: string,
  sinceVersion: number | undefined,
  now: Date = new Date(),
): Promise<RosterResponse> {
  const snap = await ensureRoster(tx, deps, centerId, now);
  const full =
    sinceVersion === undefined || sinceVersion < snap.deltaFloor || sinceVersion > snap.version;
  const base = {
    version: snap.version,
    center_id: centerId,
    full,
    hash_salt_id: snap.saltId,
    hash_salt: snap.salt.toString('base64'),
  };
  if (!full && sinceVersion === snap.version) return { ...base, items: [], removed: [] };

  const { rows } = await tx.query<{
    value_hash: string;
    student_id: string;
    short_display_name: string;
    symbol: string | null;
    removed: boolean;
  }>(
    `SELECT value_hash, student_id, short_display_name, symbol, removed FROM roster_entry
      WHERE center_id = $1 AND ($2::bigint IS NULL OR changed_version > $2)
        AND ($2::bigint IS NOT NULL OR NOT removed)
      ORDER BY value_hash`,
    [centerId, full ? null : sinceVersion],
  );
  const items: RosterItem[] = [];
  const removed: string[] = [];
  for (const r of rows) {
    if (r.removed) removed.push(r.value_hash);
    else
      items.push({
        value_hash: r.value_hash,
        student_id: r.student_id,
        short_display_name: r.short_display_name,
        status: 'active',
        symbol: rosterSymbol(r.symbol),
      });
  }
  return full ? { ...base, items } : { ...base, items, removed };
}
