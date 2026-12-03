import { DEFAULT_RULE_CONFIG } from '../src/config.ts';
import type { InterpretContext } from '../src/interpret.ts';
import type { RuleConfig } from '../src/types.ts';

/** A Date for a wall-clock time in Asia/Dhaka, e.g. dk('2026-12-01 16:05:00'). */
export function dk(local: string): Date {
  const [date, time = '00:00:00'] = local.split(' ');
  const t = time.length === 5 ? `${time}:00` : time;
  const d = new Date(`${date}T${t}+06:00`);
  if (Number.isNaN(d.getTime())) throw new Error(`bad fixture time ${local}`);
  return d;
}

/** Add seconds to a Date. */
export function plus(d: Date, seconds: number): Date {
  return new Date(d.getTime() + seconds * 1000);
}

export const CONFIG: RuleConfig = DEFAULT_RULE_CONFIG;

export function cfg(overrides: Partial<RuleConfig> = {}): RuleConfig {
  return { ...DEFAULT_RULE_CONFIG, ...overrides };
}

/** An eligible student scanning at their own center with no sessions, live (not offline). */
export function baseCtx(
  occurredAt: Date,
  overrides: Partial<InterpretContext> = {},
): InterpretContext {
  return {
    now: occurredAt,
    occurredAt,
    config: CONFIG,
    credential: { status: 'Active' },
    student: { status: 'Active', assignedToCenter: true, activeEnrollmentAtCenter: true },
    openSession: null,
    lastClosedSession: null,
    ...overrides,
  };
}
