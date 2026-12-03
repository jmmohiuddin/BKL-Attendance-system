import { describe, expect, it } from 'vitest';
import { stationConfigFromSettings, scanValidatorOf } from '../core/config.ts';
import { interpretProvisionally, LocalPresence } from '../core/presence.ts';
import { outboxRecord, STUDENT_ID } from '../testing/fixtures.ts';

const config = stationConfigFromSettings({ confirmation_mode: 'short_name' });
const validate = scanValidatorOf(config);
const item = {
  value_hash: 'h',
  student_id: STUDENT_ID,
  short_display_name: 'Rafi',
  status: 'active' as const,
};

describe('Offline provisional interpretation (FR-097, FR-098, TC-OFF-001, TC-OFF-002)', () => {
  const t0 = Date.parse('2026-12-03T04:00:00.000Z');

  it('TC-OFF-001: an offline scan of a cached student is a provisional arrival, then a departure', () => {
    const presence = new LocalPresence(config.timeZone, t0);
    const first = interpretProvisionally({
      config,
      occurredAt: t0,
      now: t0,
      validation: validate('BKL-0042'),
      rosterItem: item,
      presence,
    });
    expect(first).toMatchObject({ outcome: 'arrival', family: 'youre_in', shortName: 'Rafi' });
    presence.record(outboxRecord({ at: t0, provisional_outcome: 'arrival' }));
    const later = t0 + 2 * 3_600_000;
    const second = interpretProvisionally({
      config,
      occurredAt: later,
      now: later,
      validation: validate('BKL-0042'),
      rosterItem: item,
      presence,
    });
    expect(second.outcome).toBe('departure');
  });

  it('BR-ATT-007: a quick second scan after arrival is an ignored repeat (Already done), no name', () => {
    const presence = new LocalPresence(config.timeZone, t0);
    presence.record(outboxRecord({ at: t0, provisional_outcome: 'arrival' }));
    const r = interpretProvisionally({
      config,
      occurredAt: t0 + 10_000,
      now: t0 + 10_000,
      validation: validate('BKL-0042'),
      rosterItem: item,
      presence,
    });
    expect(r).toMatchObject({ outcome: 'ignored_repeat', family: 'already_done', shortName: null });
  });

  it('TC-OFF-002: a code missing from the cached roster asks for the teacher', () => {
    const presence = new LocalPresence(config.timeZone, t0);
    const r = interpretProvisionally({
      config,
      occurredAt: t0,
      now: t0,
      validation: validate('ZZZ-9999'),
      rosterItem: undefined,
      presence,
    });
    expect(r).toMatchObject({ outcome: 'unknown', family: 'ask_teacher', showName: false });
  });

  it('FR-032: the name is never offered unless the center chose short_name', () => {
    const generic = stationConfigFromSettings({ confirmation_mode: 'generic' });
    const r = interpretProvisionally({
      config: generic,
      occurredAt: t0,
      now: t0,
      validation: validate('BKL-0042'),
      rosterItem: item,
      presence: new LocalPresence(generic.timeZone, t0),
    });
    expect(r.outcome).toBe('arrival');
    expect(r.shortName).toBeNull();
  });

  it('FR-035 / FR-008: a refused record (shown Not saved, or refused by the server) never counts', () => {
    const presence = new LocalPresence(config.timeZone, t0);
    const refused = outboxRecord({ at: t0, provisional_outcome: 'arrival', state: 'rejected' });
    presence.rebuild([refused], t0);
    expect(presence.presentCount()).toBe(0);
    const next = interpretProvisionally({
      config,
      occurredAt: t0 + 2 * 3_600_000,
      now: t0 + 2 * 3_600_000,
      validation: validate('BKL-0042'),
      rosterItem: item,
      presence,
    });
    expect(next.outcome).toBe('arrival');
    // A provisional arrival that the server later refuses is taken out again.
    const offline = outboxRecord({ at: t0 + 60_000, provisional_outcome: 'arrival' });
    presence.record(offline);
    expect(presence.presentCount()).toBe(1);
    presence.record({ ...offline, state: 'rejected', last_error: 'station-mismatch' });
    expect(presence.presentCount()).toBe(0);
  });
});
