import type { RosterItem } from '@bkl/contracts';
import {
  emptyMeta,
  WriteAbortedError,
  type OutboxRecord,
  type QueueStats,
  type RosterMeta,
  type StationMeta,
  type StationStore,
} from '../storage/types.ts';

/**
 * In-memory StationStore for unit tests only (pipeline, sync, controller). Lets a test delay or
 * fail the durable write to exercise the 3 s / 5 s rules (TC-CHD-004/005, TC-RES-012) without a
 * real browser. Production always uses IndexedDbStationStore.
 */
export class MemoryStationStore implements StationStore {
  meta: StationMeta = emptyMeta();
  readonly events = new Map<string, OutboxRecord>();
  readonly roster = new Map<string, RosterItem>();
  /** Delay before addEvent commits (ms, real or fake timers). */
  addDelayMs = 0;
  /** When set, addEvent / updateEvents / putMeta reject with this error. */
  failWith: Error | null = null;
  closed = false;

  private async gate(): Promise<void> {
    if (this.failWith) throw this.failWith;
  }

  async loadMeta(): Promise<StationMeta> {
    await this.gate();
    return structuredClone(this.meta);
  }

  async putMeta(patch: Partial<StationMeta>): Promise<void> {
    await this.gate();
    this.meta = { ...this.meta, ...structuredClone(patch) };
  }

  addEvent(record: OutboxRecord, signal?: AbortSignal): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      if (this.failWith) {
        reject(this.failWith);
        return;
      }
      const commit = () => {
        if (signal?.aborted) {
          reject(new WriteAbortedError());
          return;
        }
        this.events.set(record.event_id, { ...record });
        this.meta.sequence = Math.max(this.meta.sequence, record.sequence);
        resolve();
      };
      if (this.addDelayMs <= 0) {
        queueMicrotask(commit);
        return;
      }
      const timer = setTimeout(commit, this.addDelayMs);
      signal?.addEventListener('abort', () => {
        clearTimeout(timer);
        reject(new WriteAbortedError());
      });
    });
  }

  async updateEvents(records: readonly OutboxRecord[]): Promise<void> {
    await this.gate();
    for (const r of records) if (this.events.has(r.event_id)) this.events.set(r.event_id, { ...r });
  }

  async getEvent(eventId: string): Promise<OutboxRecord | undefined> {
    return this.events.get(eventId);
  }

  private sorted(): OutboxRecord[] {
    return [...this.events.values()].sort(
      (a, b) => a.occurred_at.localeCompare(b.occurred_at) || a.sequence - b.sequence,
    );
  }

  async listPending(limit: number): Promise<OutboxRecord[]> {
    return this.sorted()
      .filter((r) => r.state === 'pending')
      .slice(0, limit);
  }

  async listSince(sinceIso: string): Promise<OutboxRecord[]> {
    return this.sorted().filter((r) => r.occurred_at >= sinceIso);
  }

  async queueStats(): Promise<QueueStats> {
    const all = this.sorted();
    const pending = all.filter((r) => r.state === 'pending');
    return {
      pending: pending.length,
      oldestPendingAt: pending[0]?.occurred_at ?? null,
      sentKept: all.filter((r) => r.state === 'sent').length,
      rejected: all.filter((r) => r.state === 'rejected').length,
    };
  }

  async maxSequence(): Promise<number> {
    let max = this.meta.sequence;
    for (const r of this.events.values()) max = Math.max(max, r.sequence);
    return max;
  }

  async purgeSentBefore(cutoffIso: string): Promise<number> {
    let n = 0;
    for (const [id, r] of this.events) {
      if (r.state !== 'pending' && r.created_at < cutoffIso) {
        this.events.delete(id);
        n += 1;
      }
    }
    return n;
  }

  async applyRoster(
    meta: RosterMeta,
    items: readonly RosterItem[],
    mode: 'full' | 'delta',
    removed: readonly string[] = [],
  ): Promise<void> {
    await this.gate();
    if (mode === 'full') this.roster.clear();
    for (const h of removed) this.roster.delete(h);
    for (const item of items) this.roster.set(item.value_hash, item);
    this.meta.rosterMeta = meta;
  }

  async getRosterItem(valueHash: string): Promise<RosterItem | undefined> {
    return this.roster.get(valueHash);
  }

  async rosterSize(): Promise<number> {
    return this.roster.size;
  }

  async clearAll(): Promise<void> {
    this.meta = emptyMeta();
    this.events.clear();
    this.roster.clear();
  }

  close(): void {
    this.closed = true;
  }
}
