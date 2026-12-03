import type { ScanOutcome, ScanResult } from '@bkl/contracts';
import { createUuidV7Generator } from '../core/uuid.ts';
import type { OutboxRecord } from '../storage/types.ts';

/** Test-only builders for station records and server answers. */

export const STATION_ID = '0190a7c2-0000-7000-8000-00000000a001';
export const CENTER_ID = '0190a7c2-0000-7000-8000-00000000c001';
export const STUDENT_ID = '0190a7c2-0000-7000-8000-00000000d001';

const gen = createUuidV7Generator();

export function outboxRecord(
  overrides: Partial<OutboxRecord> & { at?: number } = {},
): OutboxRecord {
  const at = overrides.at ?? Date.parse('2026-12-03T04:00:00.000Z');
  const occurred = new Date(at).toISOString();
  const { at: _at, ...rest } = overrides;
  return {
    event_id: gen(at),
    station_id: STATION_ID,
    center_id: CENTER_ID,
    occurred_at: occurred,
    sequence: 1,
    value: 'BKL-0042',
    state: 'pending',
    provisional_outcome: 'arrival',
    server_outcome: null,
    student_id: STUDENT_ID,
    offline: false,
    created_at: occurred,
    sent_at: null,
    attempts: 0,
    last_error: null,
    readiness_check: false,
    ...rest,
  };
}

export function scanResult(eventId: string, outcome: ScanOutcome = 'arrival'): ScanResult {
  const family =
    outcome === 'arrival'
      ? 'youre_in'
      : outcome === 'departure'
        ? 'goodbye'
        : outcome === 'ignored_repeat' || outcome === 'suppressed'
          ? 'already_done'
          : 'ask_teacher';
  return {
    event_id: eventId,
    outcome,
    display: { family },
    recorded_at: '2026-12-03T04:00:00.500Z',
  };
}

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

export function problem(
  status: number,
  slug: string,
  extra: Record<string, unknown> = {},
): Response {
  return new Response(
    JSON.stringify({
      type: `https://bkl.example/problems/${slug}`,
      title: slug,
      status,
      ...extra,
    }),
    { status, headers: { 'Content-Type': 'application/problem+json' } },
  );
}
