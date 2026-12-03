import { createHash } from 'node:crypto';
import type { AttentionKind, STATION_CONDITION_KINDS, STATION_EVENT_KINDS } from '@bkl/contracts';
import { writeAudit, type AuditEntry } from '../../core/audit/writer.ts';
import type { Tx } from '../../core/db/tx.ts';
import { publishLive } from '../../core/live/feed.ts';

/**
 * Writers of the needs-attention queue (FR-040) used by the station watch and the heartbeat (devices
 * module) and by staff actions (live module). Every change is audited and announced on the live
 * feed (`attention.changed`) in the caller's transaction.
 *
 *  - Station conditions (source `station_watch`): one current row per center, kind and device; raised
 *    when the condition starts, cleared (resolution `cleared`) when it ends. A later episode is a new
 *    row, so the history of each episode is kept.
 *  - Station events (source `station_event`): one row per event the station reported, deduplicated
 *    by a deterministic subject id, so a heartbeat resent after a lost response adds nothing.
 */

export type StationConditionKind = (typeof STATION_CONDITION_KINDS)[number];
export type StationEventKind = (typeof STATION_EVENT_KINDS)[number];

type AuditActor = Pick<AuditEntry, 'actorType' | 'actorId' | 'ipOrDevice' | 'requestId'>;

export const SYSTEM_AUDIT_ACTOR: AuditActor = {
  actorType: 'system',
  actorId: null,
  ipOrDevice: null,
  requestId: null,
};

export function itemKey(kind: AttentionKind, subjectId: string): string {
  return `${kind}:${subjectId}`;
}

/** Deterministic UUID (version 8 layout) for a station event, so resends deduplicate. */
export function stationEventSubjectId(deviceId: string, type: string, at: string): string {
  const h = createHash('sha256').update(`bkl:station-event:v1:${deviceId}|${type}|${at}`).digest();
  h[6] = (h[6]! & 0x0f) | 0x80;
  h[8] = (h[8]! & 0x3f) | 0x80;
  const hex = h.subarray(0, 16).toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

export interface RaiseConditionInput {
  centerId: string;
  deviceId: string;
  kind: StationConditionKind;
  detail: Record<string, unknown>;
  actor?: AuditActor;
}

/**
 * Raise a station condition (idempotent). Returns true when a new item was opened; an open item has
 * its detail refreshed silently when it changed (no audit, no live event).
 */
export async function raiseStationCondition(tx: Tx, input: RaiseConditionInput): Promise<boolean> {
  const { rows } = await tx.query<{ item_id: string; created: boolean }>(
    `INSERT INTO attention_item (center_id, kind, source, subject_id, device_id, detail)
     VALUES ($1, $2, 'station_watch', $3, $3, $4)
     ON CONFLICT (center_id, kind, subject_id) WHERE source = 'station_watch' AND status <> 'resolved'
     DO UPDATE SET detail = EXCLUDED.detail
       WHERE attention_item.detail IS DISTINCT FROM EXCLUDED.detail
     RETURNING item_id, (xmax = 0) AS created`,
    [input.centerId, input.kind, input.deviceId, JSON.stringify(input.detail)],
  );
  const row = rows[0];
  if (!row?.created) return false;
  await publishLive(tx, input.centerId, 'attention.changed', {
    item_key: itemKey(input.kind, input.deviceId),
    kind: input.kind,
    device_id: input.deviceId,
    status: 'open',
    change: 'raised',
  });
  await writeAudit(tx, {
    ...(input.actor ?? SYSTEM_AUDIT_ACTOR),
    action: 'attention.raised',
    objectType: 'attention_item',
    objectId: row.item_id,
    centerId: input.centerId,
    after: { kind: input.kind, device_id: input.deviceId, ...input.detail },
  });
  return true;
}

/** Clear a station condition that ended. Returns true when an item was cleared. */
export async function clearStationCondition(
  tx: Tx,
  input: { centerId: string; deviceId: string; kind: StationConditionKind; actor?: AuditActor },
): Promise<boolean> {
  const { rows } = await tx.query<{ item_id: string; status: string }>(
    `UPDATE attention_item
        SET status = 'resolved', resolved_at = now(), resolution = 'cleared'
      WHERE center_id = $1 AND kind = $2 AND subject_id = $3
        AND source = 'station_watch' AND status <> 'resolved'
      RETURNING item_id`,
    [input.centerId, input.kind, input.deviceId],
  );
  const row = rows[0];
  if (!row) return false;
  await publishLive(tx, input.centerId, 'attention.changed', {
    item_key: itemKey(input.kind, input.deviceId),
    kind: input.kind,
    device_id: input.deviceId,
    status: 'resolved',
    change: 'cleared',
  });
  await writeAudit(tx, {
    ...(input.actor ?? SYSTEM_AUDIT_ACTOR),
    action: 'attention.cleared',
    objectType: 'attention_item',
    objectId: row.item_id,
    centerId: input.centerId,
    after: { kind: input.kind, device_id: input.deviceId, resolution: 'cleared' },
  });
  return true;
}

/** Clear every open condition of a station (revocation: a retired station needs no attention). */
export async function clearAllStationConditions(
  tx: Tx,
  centerId: string,
  deviceId: string,
  actor: AuditActor,
): Promise<number> {
  const { rows } = await tx.query<{ kind: StationConditionKind }>(
    `SELECT kind FROM attention_item
      WHERE center_id = $1 AND subject_id = $2 AND source = 'station_watch' AND status <> 'resolved'
      ORDER BY kind`,
    [centerId, deviceId],
  );
  let n = 0;
  for (const r of rows) {
    if (await clearStationCondition(tx, { centerId, deviceId, kind: r.kind, actor })) n++;
  }
  return n;
}

export interface StationEventInput {
  centerId: string;
  deviceId: string;
  kind: StationEventKind;
  subjectId: string;
  raisedAt: Date;
  detail: Record<string, unknown>;
  actor: AuditActor;
}

/** Record a station-reported event as an attention item (deduplicated). True when it is new. */
export async function recordStationEvent(tx: Tx, input: StationEventInput): Promise<boolean> {
  const { rows } = await tx.query<{ item_id: string }>(
    `INSERT INTO attention_item (center_id, kind, source, subject_id, device_id, raised_at, detail)
     VALUES ($1, $2, 'station_event', $3, $4, $5, $6)
     ON CONFLICT (center_id, kind, subject_id) WHERE source <> 'station_watch' DO NOTHING
     RETURNING item_id`,
    [
      input.centerId,
      input.kind,
      input.subjectId,
      input.deviceId,
      input.raisedAt,
      JSON.stringify(input.detail),
    ],
  );
  const row = rows[0];
  if (!row) return false;
  await publishLive(tx, input.centerId, 'attention.changed', {
    item_key: itemKey(input.kind, input.subjectId),
    kind: input.kind,
    device_id: input.deviceId,
    status: 'open',
    change: 'raised',
  });
  await writeAudit(tx, {
    ...input.actor,
    action: 'attention.raised',
    objectType: 'attention_item',
    objectId: row.item_id,
    centerId: input.centerId,
    after: { kind: input.kind, device_id: input.deviceId, ...input.detail },
  });
  return true;
}
