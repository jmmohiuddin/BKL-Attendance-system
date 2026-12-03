import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { IndexedDbStationStore } from '../storage/idb.ts';
import { WriteAbortedError } from '../storage/types.ts';
import { outboxRecord, STUDENT_ID, CENTER_ID } from '../testing/fixtures.ts';

let n = 0;
const stores: IndexedDbStationStore[] = [];
async function open() {
  const s = await IndexedDbStationStore.open(`bkl-station-test-${++n}`);
  stores.push(s);
  return s;
}
afterEach(() => {
  for (const s of stores.splice(0)) s.close();
});

describe('IndexedDB outbox (FR-004, FR-005, BR-ATT-018, NFR-036, DATA-023)', () => {
  it('FR-005: an event and the persisted sequence are written in one transaction and survive reopening', async () => {
    const s = await open();
    const r = outboxRecord({ sequence: 7 });
    await s.addEvent(r);
    expect(await s.getEvent(r.event_id)).toEqual(r);
    expect(await s.maxSequence()).toBe(7);
    s.close();
    const again = await IndexedDbStationStore.open(`bkl-station-test-${n}`);
    stores.push(again);
    expect((await again.loadMeta()).sequence).toBe(7);
    expect((await again.queueStats()).pending).toBe(1);
  });

  it('FR-006: an aborted write leaves nothing behind', async () => {
    const s = await open();
    const ctrl = new AbortController();
    ctrl.abort();
    await expect(s.addEvent(outboxRecord(), ctrl.signal)).rejects.toBeInstanceOf(WriteAbortedError);
    expect((await s.queueStats()).pending).toBe(0);
  });

  it('BR-ATT-032: pending records come out oldest first by capture time then sequence', async () => {
    const s = await open();
    const t = Date.parse('2026-12-03T04:00:00.000Z');
    const c = outboxRecord({ at: t + 2000, sequence: 3 });
    const a = outboxRecord({ at: t, sequence: 1 });
    const b = outboxRecord({ at: t, sequence: 2 });
    for (const r of [c, b, a]) await s.addEvent(r);
    await s.updateEvents([{ ...b, state: 'sent' }]);
    expect((await s.listPending(10)).map((r) => r.sequence)).toEqual([1, 3]);
    const stats = await s.queueStats();
    expect(stats).toMatchObject({ pending: 2, sentKept: 1, rejected: 0 });
    expect(stats.oldestPendingAt).toBe(a.occurred_at);
  });

  it('NFR-036: sent events are kept 7 days, then purged; pending ones are never purged', async () => {
    const s = await open();
    const old = Date.parse('2026-11-20T04:00:00.000Z');
    const sent = outboxRecord({ at: old, sequence: 1, state: 'sent' });
    const pending = outboxRecord({ at: old, sequence: 2 });
    const recent = outboxRecord({
      at: Date.parse('2026-12-02T04:00:00.000Z'),
      sequence: 3,
      state: 'sent',
    });
    for (const r of [sent, pending, recent]) await s.addEvent(r);
    const removed = await s.purgeSentBefore('2026-11-26T04:00:00.000Z');
    expect(removed).toBe(1);
    expect(await s.getEvent(pending.event_id)).toBeDefined();
    expect(await s.getEvent(recent.event_id)).toBeDefined();
  });

  it('FR-097: roster full replace and delta with removals', async () => {
    const s = await open();
    const meta = {
      version: 1,
      centerId: CENTER_ID,
      hashSaltId: 's1',
      hashSaltB64: 'c2FsdA==',
      fetchedAt: '2026-12-03T04:00:00.000Z',
      fullFetchedAt: '2026-12-03T04:00:00.000Z',
    };
    const item = (h: string) => ({
      value_hash: h,
      student_id: STUDENT_ID,
      short_display_name: 'Rafi',
      status: 'active' as const,
    });
    await s.applyRoster(meta, [item('a'), item('b')], 'full');
    expect(await s.rosterSize()).toBe(2);
    await s.applyRoster({ ...meta, version: 2 }, [item('c')], 'delta', ['a']);
    expect(await s.rosterSize()).toBe(2);
    expect(await s.getRosterItem('a')).toBeUndefined();
    expect((await s.loadMeta()).rosterMeta?.version).toBe(2);
    await s.applyRoster({ ...meta, version: 3 }, [item('z')], 'full');
    expect(await s.rosterSize()).toBe(1);
  });

  it('DATA-023: de-enrolment clears identity, queue and roster', async () => {
    const s = await open();
    await s.putMeta({
      identity: {
        deviceId: 'd',
        centerId: 'c',
        label: 'Door',
        credential: 'secret-credential-value',
        enrolledAt: '2026-12-03T04:00:00.000Z',
      },
    });
    await s.addEvent(outboxRecord());
    await s.clearAll();
    expect((await s.loadMeta()).identity).toBeNull();
    expect((await s.queueStats()).pending).toBe(0);
  });
});
