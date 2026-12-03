import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { RosterItem } from '@bkl/contracts';
import {
  emptyMeta,
  META_KEYS,
  WriteAbortedError,
  type MetaKey,
  type OutboxRecord,
  type QueueStats,
  type RosterMeta,
  type StationMeta,
  type StationStore,
} from './types.ts';

/**
 * IndexedDB station store (FR-096, NFR-026, IMP-014).
 *
 * - Every write transaction is opened with `{ durability: 'strict' }` so `complete` fires only
 *   after the data is flushed to disk (survives a power cut immediately after the confirmation,
 *   NFR-024, TC-RES-006).
 * - The event and the advanced sequence number are written in the same transaction, so a crash can
 *   never leave a used sequence number unrecorded (FR-004).
 * - Indexes keep "oldest pending first" cheap for sync (FR-099).
 */

export const STATION_DB_NAME = 'bkl-station';
export const STATION_DB_VERSION = 1;

interface StationDb extends DBSchema {
  meta: { key: string; value: unknown };
  outbox: {
    key: string;
    value: OutboxRecord;
    indexes: {
      by_state_time: [string, string, number];
      by_created: string;
    };
  };
  roster: { key: string; value: RosterItem };
}

const STRICT = { durability: 'strict' } as const;

function byStateTimeRange(state: string): IDBKeyRange {
  return IDBKeyRange.bound([state, '', 0], [state, '￿', Number.MAX_SAFE_INTEGER]);
}

export class IndexedDbStationStore implements StationStore {
  private readonly db: IDBPDatabase<StationDb>;

  private constructor(db: IDBPDatabase<StationDb>) {
    this.db = db;
  }

  static async open(name = STATION_DB_NAME): Promise<IndexedDbStationStore> {
    const db = await openDB<StationDb>(name, STATION_DB_VERSION, {
      upgrade(database, oldVersion) {
        if (oldVersion < 1) {
          database.createObjectStore('meta');
          const outbox = database.createObjectStore('outbox', { keyPath: 'event_id' });
          outbox.createIndex('by_state_time', ['state', 'occurred_at', 'sequence']);
          outbox.createIndex('by_created', 'created_at');
          database.createObjectStore('roster', { keyPath: 'value_hash' });
        }
      },
      blocking() {
        // A newer version of the station app wants to upgrade the database: let it.
        db.close();
      },
    });
    return new IndexedDbStationStore(db);
  }

  async loadMeta(): Promise<StationMeta> {
    const tx = this.db.transaction('meta', 'readonly');
    const meta = emptyMeta();
    const target = meta as unknown as Record<MetaKey, unknown>;
    for (const key of META_KEYS) {
      const value = await tx.store.get(key);
      if (value !== undefined) target[key] = value;
    }
    await tx.done;
    return meta;
  }

  async putMeta(patch: Partial<StationMeta>): Promise<void> {
    const tx = this.db.transaction('meta', 'readwrite', STRICT);
    for (const [key, value] of Object.entries(patch)) {
      if ((META_KEYS as readonly string[]).includes(key)) void tx.store.put(value, key);
    }
    await tx.done;
  }

  async addEvent(record: OutboxRecord, signal?: AbortSignal): Promise<void> {
    if (signal?.aborted) throw new WriteAbortedError();
    const tx = this.db.transaction(['outbox', 'meta'], 'readwrite', STRICT);
    let aborted = false;
    const onAbort = () => {
      aborted = true;
      try {
        tx.abort();
      } catch {
        // Already committed: the write is durable, which is the safe direction.
      }
    };
    signal?.addEventListener('abort', onAbort, { once: true });
    try {
      const meta = tx.objectStore('meta');
      const current = (await meta.get('sequence')) as number | undefined;
      void tx.objectStore('outbox').add(record);
      void meta.put(Math.max(current ?? 0, record.sequence), 'sequence');
      await tx.done;
    } catch (err) {
      if (aborted) throw new WriteAbortedError();
      throw err;
    } finally {
      signal?.removeEventListener('abort', onAbort);
    }
  }

  async updateEvents(records: readonly OutboxRecord[]): Promise<void> {
    if (records.length === 0) return;
    const tx = this.db.transaction('outbox', 'readwrite', STRICT);
    for (const r of records) {
      const existing = await tx.store.get(r.event_id);
      if (existing) void tx.store.put(r);
    }
    await tx.done;
  }

  async getEvent(eventId: string): Promise<OutboxRecord | undefined> {
    return this.db.get('outbox', eventId);
  }

  async listPending(limit: number): Promise<OutboxRecord[]> {
    const out: OutboxRecord[] = [];
    const tx = this.db.transaction('outbox', 'readonly');
    let cursor = await tx.store.index('by_state_time').openCursor(byStateTimeRange('pending'));
    while (cursor && out.length < limit) {
      out.push(cursor.value);
      cursor = await cursor.continue();
    }
    await tx.done;
    return out;
  }

  async listSince(sinceIso: string): Promise<OutboxRecord[]> {
    const all = await this.db.getAllFromIndex(
      'outbox',
      'by_created',
      IDBKeyRange.lowerBound(sinceIso),
    );
    return all.sort(compareCapture);
  }

  async queueStats(): Promise<QueueStats> {
    const tx = this.db.transaction('outbox', 'readonly');
    const index = tx.store.index('by_state_time');
    const pending = await index.count(byStateTimeRange('pending'));
    const sentKept = await index.count(byStateTimeRange('sent'));
    const rejected = await index.count(byStateTimeRange('rejected'));
    const first = await index.openCursor(byStateTimeRange('pending'));
    const oldestPendingAt = first ? first.value.occurred_at : null;
    await tx.done;
    return { pending, oldestPendingAt, sentKept, rejected };
  }

  async maxSequence(): Promise<number> {
    const tx = this.db.transaction(['outbox', 'meta'], 'readonly');
    let max = ((await tx.objectStore('meta').get('sequence')) as number | undefined) ?? 0;
    let cursor = await tx.objectStore('outbox').openCursor();
    while (cursor) {
      if (cursor.value.sequence > max) max = cursor.value.sequence;
      cursor = await cursor.continue();
    }
    await tx.done;
    return max;
  }

  async purgeSentBefore(cutoffIso: string): Promise<number> {
    const tx = this.db.transaction('outbox', 'readwrite', STRICT);
    let removed = 0;
    let cursor = await tx.store
      .index('by_created')
      .openCursor(IDBKeyRange.upperBound(cutoffIso, true));
    while (cursor) {
      if (cursor.value.state !== 'pending') {
        await cursor.delete();
        removed += 1;
      }
      cursor = await cursor.continue();
    }
    await tx.done;
    return removed;
  }

  async applyRoster(
    meta: RosterMeta,
    items: readonly RosterItem[],
    mode: 'full' | 'delta',
    removed: readonly string[] = [],
  ): Promise<void> {
    const tx = this.db.transaction(['roster', 'meta'], 'readwrite', STRICT);
    const roster = tx.objectStore('roster');
    if (mode === 'full') await roster.clear();
    for (const hash of removed) void roster.delete(hash);
    for (const item of items) void roster.put(item);
    void tx.objectStore('meta').put(meta, 'rosterMeta');
    await tx.done;
  }

  async getRosterItem(valueHash: string): Promise<RosterItem | undefined> {
    return this.db.get('roster', valueHash);
  }

  async rosterSize(): Promise<number> {
    return this.db.count('roster');
  }

  async clearAll(): Promise<void> {
    const tx = this.db.transaction(['meta', 'outbox', 'roster'], 'readwrite', STRICT);
    await Promise.all([
      tx.objectStore('meta').clear(),
      tx.objectStore('outbox').clear(),
      tx.objectStore('roster').clear(),
    ]);
    await tx.done;
  }

  close(): void {
    this.db.close();
  }
}

/** Capture order: occurred_at, then the per-station sequence (BR-ATT-032). */
export function compareCapture(a: OutboxRecord, b: OutboxRecord): number {
  const t = Date.parse(a.occurred_at) - Date.parse(b.occurred_at);
  return t !== 0 ? t : a.sequence - b.sequence;
}
