/**
 * Sized data scenarios (DOC-035 §8 data sets D-1, D-2, D-6; DOC-039 §3 workload model H-1..H-6).
 * Every volume is hypothetical until BKL confirms center counts and attendance (OQ-005, OQ-017);
 * change the numbers here, never the generator.
 */

export interface Scenario {
  name: string;
  description: string;
  centers: number;
  studentsPerCenter: number;
  /** H-3: stations per center, chosen per center in [min, max]. */
  devicesPerCenter: readonly [number, number];
  /** Months of scan history ending yesterday (H-6 history online). 0 = reference data only. */
  historyMonths: number;
  /**
   * Total scan credentials to create across all students (>= one active code per student). The
   * extra codes are retired/revoked earlier codes of the same children (lost, damaged, replaced),
   * which is what a long-running center accumulates (NFR-005: 50,000 synthetic credentials).
   */
  credentialsTotal?: number;
  /** DOC-039 §3: share of students attending on an operating day (Track 20: 50%). */
  attendanceRate: number;
  /** Raw repeat scans per visit (DOC-039 §3: 2.5 raw scans per visit includes repeats). */
  repeatRate: number;
  /** Visits without a departure scan (closed as Incomplete by day close, BR-ATT-015). */
  missingDepartureRate: number;
  /** Unknown-code scans per visit (FR-014). */
  unknownRate: number;
  /** Share of students inactive / withdrawn at generation time (BR-ATT-003 test cases). */
  inactiveRate: number;
  withdrawnRate: number;
  /** Write a hash-chained `scan.recorded` audit row per historical scan (as the live pipeline does). */
  auditHistory: boolean;
}

const COMMON = {
  devicesPerCenter: [1, 2] as const,
  attendanceRate: 0.5,
  repeatRate: 0.5,
  missingDepartureRate: 0.02,
  unknownRate: 0.005,
  inactiveRate: 0.02,
  withdrawnRate: 0.01,
};

export const SCENARIOS = {
  /** D-1: two centers, a few students, one station per center, one account per role. */
  d1: {
    ...COMMON,
    name: 'd1',
    description: 'DOC-035 D-1 integration set: 2 centers x 12 students, reference data only',
    centers: 2,
    studentsPerCenter: 12,
    devicesPerCenter: [1, 1],
    historyMonths: 0,
    auditHistory: true,
  },
  /** Small center for functional / UAT walkthroughs with a month of history. */
  small: {
    ...COMMON,
    name: 'small',
    description:
      'Small center: 1 center x 60 students (H-1 up to 60 visits a day), 1 month history',
    centers: 1,
    studentsPerCenter: 60,
    historyMonths: 1,
    auditHistory: true,
  },
  /** UAT: three centers, three months, every record type represented. */
  uat: {
    ...COMMON,
    name: 'uat',
    description: 'UAT set: 3 centers x 120 students, 3 months history',
    centers: 3,
    studentsPerCenter: 120,
    historyMonths: 3,
    auditHistory: true,
  },
  /**
   * D-6 large: 25 centers x 300 students with 12 months of history and 50,000 credentials
   * (NFR-005, NFR-008 "12 months of synthetic data at the large scenario").
   */
  large: {
    ...COMMON,
    name: 'large',
    description: 'D-6 large: 25 centers x 300 students, 12 months history, 50,000 credentials',
    centers: 25,
    studentsPerCenter: 300,
    historyMonths: 12,
    credentialsTotal: 50_000,
    auditHistory: false,
  },
  /** H-6: three years online at the large scenario (capacity review, PERF-07 data growth). */
  capacity: {
    ...COMMON,
    name: 'capacity',
    description: 'H-6 capacity: 25 centers x 300 students, 36 months history, 50,000 credentials',
    centers: 25,
    studentsPerCenter: 300,
    historyMonths: 36,
    credentialsTotal: 50_000,
    auditHistory: false,
  },
  /** H-5: 50 centers on one server (PERF-08 same opening time), reference data + one month. */
  h5: {
    ...COMMON,
    name: 'h5',
    description: 'H-5: 50 centers x 300 students (15,000), 1 month history',
    centers: 50,
    studentsPerCenter: 300,
    historyMonths: 1,
    auditHistory: false,
  },
} satisfies Record<string, Scenario>;

export type ScenarioName = keyof typeof SCENARIOS;

export function isScenarioName(v: string): v is ScenarioName {
  return Object.hasOwn(SCENARIOS, v);
}

export function scenario(name: string, overrides: Partial<Scenario> = {}): Scenario {
  if (!isScenarioName(name)) {
    throw new Error(`unknown scenario "${name}" (known: ${Object.keys(SCENARIOS).join(', ')})`);
  }
  const s: Scenario = { ...SCENARIOS[name], ...overrides };
  if (s.centers < 1 || s.studentsPerCenter < 1)
    throw new Error('scenario needs centers and students');
  if (s.credentialsTotal !== undefined && s.credentialsTotal < s.centers * s.studentsPerCenter) {
    throw new Error('credentialsTotal must be at least one credential per student');
  }
  for (const k of [
    'attendanceRate',
    'repeatRate',
    'missingDepartureRate',
    'unknownRate',
    'inactiveRate',
    'withdrawnRate',
  ] as const) {
    if (!(s[k] >= 0 && s[k] <= 1)) throw new Error(`${k} must be within [0, 1]`);
  }
  return s;
}
