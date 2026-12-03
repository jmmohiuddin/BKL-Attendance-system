import { describe, expect, it } from 'vitest';
import { Rng } from './rng.ts';
import { syntheticName } from './names.ts';
import {
  assertSafeTarget,
  checkApiUrl,
  checkDatabaseUrl,
  isScratchDatabase,
  redactUrl,
} from './safety.ts';
import { scenario } from './scenarios.ts';

describe('TC-SEC-038 SEC-042 production guard of the synthetic data tools', () => {
  it.each([
    'postgres://u:p@db.internal:5432/bkl',
    'postgres://localhost:5432/bkl',
    'postgres://u:test@db.internal:5432/bkl',
    'postgres://u:p@prod-db.internal:5432/bkl_test',
    'postgres://u:p@localhost:5432/bkl_production_test',
    'postgres://u:p@localhost:5432/bkl_live_scratch',
    'mysql://localhost/bkl_test',
    // A marker inside a longer word is not a marker (bug fix: substring match accepted these).
    'postgres://u:p@db.internal:5432/bkl_attestation',
    'postgres://u:p@db.internal:5432/contest_results',
    'postgres://u:p@db.internal:5432/bkl_latest',
    'postgres://u:p@localhost:5432/bkl_prd_test',
    'not a url',
    '',
  ])('refuses %s', (url) => {
    expect(checkDatabaseUrl(url).ok).toBe(false);
    expect(() => assertSafeTarget({ databaseUrl: url }, {})).toThrow();
  });

  it.each([
    'postgres://postgres@localhost:5432/bkl_test',
    'postgres://u:p@localhost:5432/bkl_scratch_perf',
    'postgresql://u:p@db.staging.internal:5432/bkl',
    'postgres://u:p@10.0.0.5:5432/bkl_local',
    'postgres://postgres@localhost/bkl_test_w_nsqa_1_ab',
  ])('accepts marked target %s', (url) => {
    expect(checkDatabaseUrl(url).ok).toBe(true);
    expect(() => assertSafeTarget({ databaseUrl: url }, {})).not.toThrow();
  });

  it('refuses everything when NODE_ENV=production, even a marked database', () => {
    expect(() =>
      assertSafeTarget(
        { databaseUrl: 'postgres://localhost/bkl_test' },
        { NODE_ENV: 'production' },
      ),
    ).toThrow(/production/);
  });

  it('API targets: loopback or marked hosts only', () => {
    expect(checkApiUrl('http://localhost:3000').ok).toBe(true);
    expect(checkApiUrl('http://127.0.0.1:3000').ok).toBe(true);
    expect(checkApiUrl('https://staging.attendance.example.org').ok).toBe(true);
    expect(checkApiUrl('https://attendance.example.org').ok).toBe(false);
    expect(checkApiUrl('https://prod.staging.example.org').ok).toBe(false);
    expect(checkApiUrl('https://latest.example.org').ok).toBe(false);
    expect(checkApiUrl('https://api-test.example.org').ok).toBe(true);
  });

  it('TC-SEC-038 only a scratch database may be dropped and re-created (e2e start-up)', () => {
    expect(isScratchDatabase('bkl_e2e_scratch')).toBe(true);
    expect(isScratchDatabase('bkl_scratch_qa_small')).toBe(true);
    for (const name of ['bkl_test', 'bkl_staging', 'bkl_local', 'scratchpad', 'bkl_prod_scratch']) {
      expect(isScratchDatabase(name), name).toBe(false);
    }
  });

  it('never echoes credentials of a refused URL', () => {
    const url = 'postgres://admin:S3cret-Pass@db.internal:5432/bkl';
    const check = checkDatabaseUrl(url);
    expect(check.reason).not.toContain('S3cret');
    expect(redactUrl(url)).toBe('postgres://db.internal:5432/bkl');
  });
});

describe('TC-TEST-008 TEST-016 synthetic names and TC-TEST-006 TEST-011 scenarios', () => {
  it('names are reproducible from the seed and cover both scripts', () => {
    const a = new Rng('seed-1', 'names');
    const b = new Rng('seed-1', 'names');
    const names = Array.from({ length: 300 }, () => syntheticName(a));
    expect(Array.from({ length: 300 }, () => syntheticName(b))).toEqual(names);
    const bangla = /[ঀ-৿]/;
    expect(names.some((n) => bangla.test(n.displayName))).toBe(true);
    expect(names.some((n) => !bangla.test(n.displayName))).toBe(true);
    // Conjunct-heavy names (virama U+09CD) are present (DOC-035 §8 rendering and search).
    expect(names.some((n) => n.displayName.includes('্') || n.displayNameAlt.includes('্'))).toBe(
      true,
    );
    for (const n of names) {
      expect([...n.shortDisplayName].length).toBeLessThanOrEqual(20);
      expect(n.displayName.length).toBeGreaterThan(0);
    }
  });

  it('H-1..H-6 workload scenarios are defined with the DOC-039 parameters', () => {
    const large = scenario('large');
    expect(large.centers * large.studentsPerCenter).toBe(7500);
    expect(large.credentialsTotal).toBe(50_000);
    expect(large.historyMonths).toBe(12);
    expect(scenario('capacity').historyMonths).toBe(36); // H-6 three years online
    expect(scenario('h5').centers).toBe(50); // H-5 centers on one server
    expect(large.attendanceRate).toBe(0.5); // DOC-039 §3: 50% attend
    expect(large.devicesPerCenter).toEqual([1, 2]); // H-3
    expect(() => scenario('nope')).toThrow(/unknown scenario/);
    expect(() => scenario('small', { attendanceRate: 2 })).toThrow();
  });
});
