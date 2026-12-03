import type { LiveEventType } from '@bkl/contracts';
import type { Tx } from '../db/tx.ts';

/**
 * Live feed writer (IMP-012, INTEGRATION_CONTRACTS §6). Call inside the business transaction: the row
 * and the NOTIFY become visible only on commit, so subscribers never see uncommitted changes.
 * `data` must contain IDs, masked values and times only (no names: staff screens refetch via REST).
 */

export const LIVE_CHANNEL = 'bkl_live';

export interface LiveEvent {
  id: number;
  centerId: string;
  type: Exclude<LiveEventType, 'heartbeat'>;
  data: Record<string, unknown>;
  at: string;
}

export async function publishLive(
  tx: Tx,
  centerId: string,
  type: Exclude<LiveEventType, 'heartbeat'>,
  data: Record<string, unknown>,
): Promise<LiveEvent> {
  const { rows } = await tx.query<{ id: number; created_at: Date }>(
    `INSERT INTO live_feed (center_id, event_type, data) VALUES ($1, $2, $3) RETURNING id, created_at`,
    [centerId, type, JSON.stringify({ ...data, center_id: centerId })],
  );
  const row = rows[0]!;
  const event: LiveEvent = {
    id: row.id,
    centerId,
    type,
    data: { ...data, center_id: centerId, at: row.created_at.toISOString() },
    at: row.created_at.toISOString(),
  };
  const payload = JSON.stringify({
    id: event.id,
    center_id: centerId,
    type,
    at: event.at,
    data: event.data,
  });
  // NOTIFY payloads are limited to 8000 bytes; large events are announced by id and re-read.
  const small = Buffer.byteLength(payload) < 7500;
  await tx.query('SELECT pg_notify($1, $2)', [
    LIVE_CHANNEL,
    small ? payload : JSON.stringify({ id: event.id, center_id: centerId, type, at: event.at }),
  ]);
  return event;
}

/** Housekeeping: delete live_feed rows older than the retention (default 24 h). */
export async function purgeLiveFeed(tx: Tx, retentionHours: number): Promise<number> {
  const r = await tx.query(
    `DELETE FROM live_feed WHERE created_at < now() - make_interval(hours => $1)`,
    [retentionHours],
  );
  return r.rowCount ?? 0;
}
