/**
 * NFR-066 scaling triggers for the monthly capacity review (TC-NFR-029, DOC-039, DOC-018):
 * "p95 breach 2 weeks, DB CPU > 60% at peak, or > 100 centers triggers review".
 *
 * The thresholds are "Proposed - awaiting BKL approval" (REG-002). They are named constants here so
 * the review and its tests change in one place when BKL decides; tests that assert them carry the
 * 'Blocked - BKL decision pending' marker (TEST-002).
 */

export const NFR_066_PROPOSED = {
  /** Consecutive days with an NFR p95 above its target. */
  p95BreachDays: 14,
  /** Database CPU at the daily peak, percent. */
  dbCpuPeakPct: 60,
  /** Active centers. */
  centers: 100,
} as const;

export interface DailyP95 {
  /** Business date YYYY-MM-DD (Asia/Dhaka). */
  date: string;
  /** Which NFR target, e.g. NFR-003 scan response. */
  metric: string;
  p95Ms: number;
  targetMs: number;
}

export interface ScalingInput {
  /** Daily p95 per metric over (at least) the review month. */
  dailyP95: readonly DailyP95[];
  /** Highest daily-peak database CPU in the review month, percent (null when not measured). */
  dbCpuPeakPct: number | null;
  activeCenters: number;
}

export interface ScalingTrigger {
  trigger: 'p95-breach' | 'db-cpu' | 'centers';
  detail: string;
}

export interface ScalingReview {
  triggered: ScalingTrigger[];
  /** Inputs that could not be judged (e.g. CPU not measured): the review must record them. */
  notMeasured: string[];
}

const DAY_MS = 86_400_000;
const dayNumber = (date: string) => Math.round(Date.parse(`${date}T00:00:00Z`) / DAY_MS);

/** Longest run of consecutive calendar days on which `metric` breached its target. */
export function longestBreach(days: readonly DailyP95[], metric: string): number {
  const breached = [
    ...new Set(
      days.filter((d) => d.metric === metric && d.p95Ms > d.targetMs).map((d) => dayNumber(d.date)),
    ),
  ].sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  for (let i = 0; i < breached.length; i++) {
    run = i > 0 && breached[i] === breached[i - 1]! + 1 ? run + 1 : 1;
    best = Math.max(best, run);
  }
  return best;
}

export function evaluateScalingTriggers(
  input: ScalingInput,
  limits: typeof NFR_066_PROPOSED = NFR_066_PROPOSED,
): ScalingReview {
  const triggered: ScalingTrigger[] = [];
  const notMeasured: string[] = [];
  for (const metric of [...new Set(input.dailyP95.map((d) => d.metric))].sort()) {
    const days = longestBreach(input.dailyP95, metric);
    if (days >= limits.p95BreachDays) {
      triggered.push({
        trigger: 'p95-breach',
        detail: `${metric} p95 above target for ${days} consecutive days (limit ${limits.p95BreachDays})`,
      });
    }
  }
  if (input.dailyP95.length === 0) notMeasured.push('daily p95');
  if (input.dbCpuPeakPct === null) notMeasured.push('database CPU at peak');
  else if (input.dbCpuPeakPct > limits.dbCpuPeakPct) {
    triggered.push({
      trigger: 'db-cpu',
      detail: `database CPU ${input.dbCpuPeakPct}% at peak (limit ${limits.dbCpuPeakPct}%)`,
    });
  }
  if (input.activeCenters > limits.centers) {
    triggered.push({
      trigger: 'centers',
      detail: `${input.activeCenters} active centers (limit ${limits.centers})`,
    });
  }
  return { triggered, notMeasured };
}
