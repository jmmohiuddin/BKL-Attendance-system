import { describe, expect, it } from 'vitest';
import { evaluateScalingTriggers, longestBreach, type DailyP95 } from './scaling.ts';

const days = (start: string, n: number, p95Ms: number, metric = 'NFR-003'): DailyP95[] =>
  Array.from({ length: n }, (_, i) => ({
    date: new Date(Date.parse(`${start}T00:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10),
    metric,
    p95Ms,
    targetMs: 200,
  }));

describe('TC-NFR-029 NFR-066 scaling triggers of the monthly capacity review', () => {
  it('TC-NFR-029 NFR-066 counts consecutive breach days per metric (gaps reset the run)', () => {
    const series = [
      ...days('2026-11-01', 5, 250),
      ...days('2026-11-06', 1, 150),
      ...days('2026-11-07', 9, 260),
    ];
    expect(longestBreach(series, 'NFR-003')).toBe(9);
    // Across a month boundary, duplicates ignored, other metrics separate.
    const cross = [...days('2026-10-25', 10, 300), ...days('2026-10-30', 2, 300)];
    expect(longestBreach(cross, 'NFR-003')).toBe(10);
    expect(longestBreach(cross, 'NFR-005')).toBe(0);
  });

  it('TC-NFR-029 NFR-066 Blocked - BKL decision pending: proposed limits 14 days, 60% CPU, 100 centers', () => {
    const quiet = evaluateScalingTriggers({
      dailyP95: days('2026-11-01', 13, 250),
      dbCpuPeakPct: 60,
      activeCenters: 100,
    });
    expect(quiet).toEqual({ triggered: [], notMeasured: [] });

    const all = evaluateScalingTriggers({
      dailyP95: [...days('2026-11-01', 14, 250), ...days('2026-11-01', 30, 40, 'NFR-005')],
      dbCpuPeakPct: 61,
      activeCenters: 101,
    });
    expect(all.triggered.map((t) => t.trigger)).toEqual(['p95-breach', 'db-cpu', 'centers']);
    expect(all.triggered[0]!.detail).toContain('NFR-003');
  });

  it('TC-NFR-029 NFR-066 an unmeasured input is reported, never assumed fine', () => {
    expect(evaluateScalingTriggers({ dailyP95: [], dbCpuPeakPct: null, activeCenters: 3 })).toEqual(
      { triggered: [], notMeasured: ['daily p95', 'database CPU at peak'] },
    );
  });
});
