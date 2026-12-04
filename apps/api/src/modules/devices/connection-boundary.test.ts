import { describe, expect, it } from 'vitest';
import { SETTINGS } from '@bkl/contracts';
import { connectionOf, type StatusContext } from './status.ts';

/**
 * FR-079 / NFR-017 timing at the boundary, with a fixed clock (no waiting). 'Not connected' is
 * derived at read time from the last heartbeat and station_stale_after_s.
 *
 * The PRD text ("warning within 1 minute of a missed heartbeat") and its acceptance criterion
 * ("unplugging shows 'Not connected' within 60 s") differ; which one applies is a BKL decision
 * (recorded as pending). The defaults (heartbeat 60 s, stale after 120 s, both provisional) meet the
 * text: one missed heartbeat plus at most 60 s. A center that must meet the acceptance criterion
 * sets heartbeat_interval_s 30 and station_stale_after_s 60; both are global settings, no code change.
 */

const ctx = (now: Date, staleAfterS: number): StatusContext => ({
  now,
  staleAfterS,
  testCardValidMin: 240,
  timeZone: 'Asia/Dhaka',
});

describe('FR-079 NFR-017 Not connected boundary', () => {
  const unplugged = new Date('2026-12-01T09:00:00.000Z');
  const after = (s: number) => new Date(unplugged.getTime() + s * 1000);

  it('FR-079 NFR-017 default (stale after 120 s, provisional): online at 120 s, Not connected after 120 s', () => {
    const stale = SETTINGS.station_stale_after_s.default;
    expect(stale).toBe(120);
    expect(SETTINGS.heartbeat_interval_s.default).toBe(60);
    // Last heartbeat at the moment of unplugging: the next one (60 s) is missed; the warning shows
    // no later than one minute after that missed heartbeat.
    expect(connectionOf(unplugged, ctx(after(119), stale))).toBe('online');
    expect(connectionOf(unplugged, ctx(after(120), stale))).toBe('online');
    expect(connectionOf(unplugged, ctx(after(121), stale))).toBe('not_connected');
    const missedHeartbeatAt = SETTINGS.heartbeat_interval_s.default;
    expect(stale - missedHeartbeatAt).toBeLessThanOrEqual(60);
  });

  it('FR-079 acceptance configuration (heartbeat 30 s, stale after 60 s): Not connected within 60 s of unplugging', () => {
    expect(SETTINGS.heartbeat_interval_s.schema.safeParse(30).success).toBe(true);
    expect(SETTINGS.station_stale_after_s.schema.safeParse(60).success).toBe(true);
    // Worst case: unplugged right after a heartbeat.
    expect(connectionOf(unplugged, ctx(after(59), 60))).toBe('online');
    expect(connectionOf(unplugged, ctx(after(60), 60))).toBe('online');
    expect(connectionOf(unplugged, ctx(after(60.001), 60))).toBe('not_connected');
  });

  it('FR-079 a station that never sent a heartbeat is never shown as online', () => {
    expect(connectionOf(null, ctx(after(0), 120))).toBe('never_seen');
  });
});
