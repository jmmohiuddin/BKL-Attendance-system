import { describe, expect, it } from 'vitest';
import { schemaStatus } from './migrate.ts';

/** schemaStatus tells "not migrated" apart from "database unavailable" (API-002, /ready, ops status). */
describe('schemaStatus error classification', () => {
  it('TC-API-002 OPS-003 a missing schema_migration table (42P01) is reported as not current', async () => {
    const status = await schemaStatus(() =>
      Promise.reject(
        Object.assign(new Error('relation "schema_migration" does not exist'), { code: '42P01' }),
      ),
    );
    expect(status.current).toBe(false);
    expect(status.problem).toBe('schema_migration table missing');
    expect(status.pending.length).toBeGreaterThan(0);
  });

  it('TC-API-002 TC-INT-003 a refused connection is rethrown, not reported as a missing table', async () => {
    const refused = Object.assign(new Error('connect ECONNREFUSED 127.0.0.1:5432'), {
      code: 'ECONNREFUSED',
    });
    await expect(schemaStatus(() => Promise.reject(refused))).rejects.toBe(refused);
  });

  it('TC-API-002 a permission error is rethrown', async () => {
    const denied = Object.assign(new Error('permission denied for table schema_migration'), {
      code: '42501',
    });
    await expect(schemaStatus(() => Promise.reject(denied))).rejects.toBe(denied);
  });
});
