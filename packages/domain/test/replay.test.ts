import { describe, expect, it } from 'vitest';
import {
  compareCaptureOrder,
  replayScans,
  type ReplayEnvelope,
  type ReplaySession,
} from '../src/replay.ts';
import { openSession } from '../src/session.ts';
import { CONFIG, cfg, dk } from './helpers.ts';

const SYNC_AT = dk('2026-12-01 19:00');
let seq = 0;

function env(
  eventId: string,
  studentId: string | null,
  at: string,
  over: Partial<ReplayEnvelope> = {},
): ReplayEnvelope {
  seq += 1;
  return {
    eventId,
    stationId: 'st-A',
    sequence: seq,
    occurredAt: dk(at),
    offline: true,
    studentId,
    credential: studentId === null ? null : { status: 'Active' },
    student:
      studentId === null
        ? null
        : { status: 'Active', assignedToCenter: true, activeEnrollmentAtCenter: true },
    ...over,
  };
}

describe('offline replay (BR-ATT-032, FR-098, TC-OFF-001)', () => {
  it('TC-OFF-001 AC-32 buffered scans are re-applied in capture order and confirm the provisional outcomes', () => {
    // Delivered out of order; capture order is E1 < E2 < E3 < E4.
    const events = [
      env('E3', 'S-1002', '2026-12-01 16:10', { provisionalOutcome: 'arrival' }),
      env('E1', 'S-1001', '2026-12-01 16:05', { provisionalOutcome: 'arrival' }),
      env('E4', 'S-1001', '2026-12-01 16:52', { provisionalOutcome: 'departure' }),
      env('E2', 'S-1001', '2026-12-01 16:05:40', { provisionalOutcome: 'ignored_repeat' }),
    ];
    const out = replayScans({
      now: SYNC_AT,
      config: CONFIG,
      initialSessions: [],
      previousSessions: [],
      events,
    });
    expect(out.results.map((r) => [r.eventId, r.outcome])).toEqual([
      ['E1', 'arrival'],
      ['E2', 'ignored_repeat'],
      ['E3', 'arrival'],
      ['E4', 'departure'],
    ]);
    expect(out.results.every((r) => !r.outcomeChanged)).toBe(true);
    expect(out.changedSessionIds).toEqual([]);
    const s1001 = out.sessions.find((s) => s.studentId === 'S-1001')!;
    expect(s1001).toMatchObject({
      id: 'scan:E1',
      state: 'Closed',
      durationSeconds: 47 * 60,
      openedByEventId: 'E1',
    });
    expect(s1001.flags).toContain('late_sync');
    const s1002 = out.sessions.find((s) => s.studentId === 'S-1002')!;
    expect(s1002.state).toBe('Open');
    expect([...out.createdSessionIds].sort()).toEqual(['scan:E1', 'scan:E3']);
  });

  it('BR-ATT-017 duplicate event IDs are dropped (first copy wins)', () => {
    const a = env('E1', 'S-1001', '2026-12-01 16:05');
    const out = replayScans({
      now: SYNC_AT,
      config: CONFIG,
      initialSessions: [],
      events: [a, { ...a }, a],
    });
    expect(out.results).toHaveLength(1);
    expect(out.droppedDuplicateEventIds).toEqual(['E1', 'E1']);
    expect(out.sessions).toHaveLength(1);
  });

  it('FR-004 same capture time on one station is ordered by the station sequence number', () => {
    const t = '2026-12-01 16:05:00';
    const second = env('B', 'S-1001', t, { sequence: 11 });
    const first = env('A', 'S-1001', t, { sequence: 10 });
    expect(compareCaptureOrder(first, second)).toBeLessThan(0);
    const out = replayScans({
      now: SYNC_AT,
      config: cfg({ arrivalGuardS: 0 }),
      initialSessions: [],
      events: [second, first],
    });
    expect(out.results.map((r) => r.eventId)).toEqual(['A', 'B']);
  });

  it('BR-ATT-032 a scan that was accepted provisionally with a code revoked meanwhile is re-evaluated and reported', () => {
    const e = env('E1', 'S-1001', '2026-12-01 16:05', {
      credential: { status: 'Revoked' },
      provisionalOutcome: 'arrival',
    });
    const out = replayScans({
      now: SYNC_AT,
      config: CONFIG,
      initialSessions: [],
      previousSessions: [],
      events: [e],
    });
    expect(out.results[0]).toMatchObject({
      outcome: 'revoked',
      provisionalOutcome: 'arrival',
      outcomeChanged: true,
      sessionId: null,
    });
    expect(out.sessions).toEqual([]);
  });

  it('BR-ATT-032 a student unknown to the stale station roster is accepted on sync', () => {
    const e = env('E1', 'S-1009', '2026-12-01 16:05', { provisionalOutcome: 'unknown' });
    const out = replayScans({
      now: SYNC_AT,
      config: CONFIG,
      initialSessions: [],
      previousSessions: [],
      events: [e],
    });
    expect(out.results[0]).toMatchObject({
      outcome: 'arrival',
      outcomeChanged: true,
      sessionId: 'scan:E1',
    });
    expect(out.changedSessionIds).toEqual(['scan:E1']);
    expect(out.sessions[0]!.flags).toEqual(['late_sync', 'sync_conflict', 'needs_review']);
  });

  it('AC-32 an earlier offline arrival re-pairs a later online scan: changed sessions flagged, stale one superseded', () => {
    // Online station B recorded an arrival at 16:30 (server outcome 'arrival', session P).
    const stored: ReplaySession = {
      ...openSession({ id: 'P', arrivalAt: dk('2026-12-01 16:30') }),
      studentId: 'S-1001',
      openedByEventId: 'E2',
    };
    const offlineArrival = env('E1', 'S-1001', '2026-12-01 16:05', {
      provisionalOutcome: 'arrival',
    });
    const onlineScan = env('E2', 'S-1001', '2026-12-01 16:30', {
      stationId: 'st-B',
      offline: false,
      receivedAt: dk('2026-12-01 16:30'),
      provisionalOutcome: 'arrival',
    });
    const out = replayScans({
      now: SYNC_AT,
      config: CONFIG,
      initialSessions: [],
      previousSessions: [stored],
      events: [onlineScan, offlineArrival],
    });
    expect(out.results.map((r) => [r.eventId, r.outcome, r.outcomeChanged])).toEqual([
      ['E1', 'arrival', false],
      ['E2', 'departure', true],
    ]);
    expect(out.sessions).toHaveLength(1);
    expect(out.sessions[0]).toMatchObject({
      id: 'scan:E1',
      state: 'Closed',
      durationSeconds: 25 * 60,
    });
    expect(out.sessions[0]!.flags).toEqual(
      expect.arrayContaining(['late_sync', 'sync_conflict', 'needs_review']),
    );
    expect(out.changedSessionIds).toEqual(['scan:E1']);
    expect(out.supersededSessionIds).toEqual(['P']);
    expect(out.createdSessionIds).toEqual(['scan:E1']);
  });

  it('BR-ATT-032 stored session IDs are reused when the same scan still opens the session', () => {
    const stored: ReplaySession = {
      ...openSession({ id: 'S-STORED', arrivalAt: dk('2026-12-01 16:05') }),
      studentId: 'S-1001',
      openedByEventId: 'E1',
    };
    const out = replayScans({
      now: SYNC_AT,
      config: CONFIG,
      initialSessions: [],
      previousSessions: [stored],
      events: [
        env('E1', 'S-1001', '2026-12-01 16:05', { provisionalOutcome: 'arrival', offline: false }),
        env('E2', 'S-1001', '2026-12-01 16:52', { provisionalOutcome: 'departure' }),
      ],
    });
    expect(out.sessions.map((s) => s.id)).toEqual(['S-STORED']);
    expect(out.createdSessionIds).toEqual([]);
    expect(out.modifiedSessionIds).toEqual(['S-STORED']);
    expect(out.changedSessionIds).toEqual([]);
  });

  it('BR-ATT-015 TC-DAY-002 replay across midnight: yesterday stays Incomplete, today opens a new session', () => {
    const events = [
      env('E1', 'S-1001', '2026-12-01 16:00'),
      env('E2', 'S-1001', '2026-12-02 16:00'),
    ];
    const out = replayScans({
      now: dk('2026-12-02 18:00'),
      config: CONFIG,
      initialSessions: [],
      events,
    });
    expect(out.results.map((r) => r.outcome)).toEqual(['arrival', 'arrival']);
    const [y, t] = out.sessions;
    expect(y).toMatchObject({
      businessDate: '2026-12-01',
      state: 'Incomplete',
      departureAt: null,
      durationSeconds: null,
    });
    expect(y!.flags).toEqual(expect.arrayContaining(['needs_review', 'departure_not_recorded']));
    expect(t).toMatchObject({ businessDate: '2026-12-02', state: 'Open' });
  });

  it('BR-ATT-015 sessions still open when their day has closed by `now` are made Incomplete at the end', () => {
    const out = replayScans({
      now: dk('2026-12-02 00:30'),
      config: CONFIG,
      initialSessions: [],
      events: [env('E1', 'S-1001', '2026-12-01 16:00')],
    });
    expect(out.sessions[0]!.state).toBe('Incomplete');
  });

  it('BR-ATT-032 replay starts from the supplied initial state (e.g. a staff arrival earlier that day)', () => {
    const manual: ReplaySession = {
      ...openSession({ id: 'M', arrivalAt: dk('2026-12-01 16:00'), flags: ['manual'] }),
      studentId: 'S-1001',
      openedByEventId: null,
    };
    const out = replayScans({
      now: SYNC_AT,
      config: CONFIG,
      initialSessions: [manual],
      previousSessions: [manual],
      events: [env('E1', 'S-1001', '2026-12-01 16:45', { provisionalOutcome: 'arrival' })],
    });
    expect(out.results[0]).toMatchObject({
      outcome: 'departure',
      sessionId: 'M',
      outcomeChanged: true,
    });
    expect(out.sessions[0]).toMatchObject({ id: 'M', state: 'Closed', durationSeconds: 45 * 60 });
    expect(out.changedSessionIds).toEqual(['M']);
    expect(out.modifiedSessionIds).toEqual(['M']);
  });

  it('BR-ATT-011 replay honours the multi-visit policy (P1 rejects the second visit, P3 merges)', () => {
    const events = [
      env('E1', 'S-1001', '2026-12-01 16:00'),
      env('E2', 'S-1001', '2026-12-01 16:30'),
      env('E3', 'S-1001', '2026-12-01 16:40'),
    ];
    const p1 = replayScans({
      now: SYNC_AT,
      config: cfg({ multiVisitPolicy: 'P1' }),
      initialSessions: [],
      events,
    });
    expect(p1.results.map((r) => r.outcome)).toEqual(['arrival', 'departure', 'checked_out_today']);
    const p3 = replayScans({
      now: SYNC_AT,
      config: cfg({ multiVisitPolicy: 'P3' }),
      initialSessions: [],
      events,
    });
    expect(p3.results.map((r) => r.action)).toEqual(['open', 'close', 'reopen']);
    expect(p3.sessions).toHaveLength(1);
    expect(p3.sessions[0]).toMatchObject({ state: 'Open', lastReentryAt: dk('2026-12-01 16:40') });
  });

  it('BR-ATT-001 unresolvable values are replayed as rejections without touching sessions', () => {
    const out = replayScans({
      now: SYNC_AT,
      config: CONFIG,
      initialSessions: [],
      events: [env('E1', null, '2026-12-01 16:00', { provisionalOutcome: 'unknown' })],
    });
    expect(out.results[0]).toMatchObject({
      outcome: 'unknown',
      outcomeChanged: false,
      studentId: null,
    });
    expect(out.sessions).toEqual([]);
  });
});
