import { beforeAll, describe, expect, it } from 'vitest';
import pino from 'pino';
import { useTestDatabase } from './testing/app.ts';
import { createCenter, createUser } from './testing/factories.ts';
import { testConfig } from './testing/app.ts';
import { SYSTEM_SCOPE, withTransaction } from './db/tx.ts';
import { claimIdempotencyKey, completeIdempotencyKey } from './idempotency/store.ts';
import { JobQueue } from './jobs/queue.ts';
import { Scheduler } from './jobs/scheduler.ts';
import { registerCoreJobs } from './jobs/housekeeping.ts';
import { SettingsService } from './settings/service.ts';
import { LiveHub } from './live/hub.ts';
import { DEFAULT_RATE_LIMITS } from './http/rate-limit.ts';
import { isAppError } from './errors/problem.ts';
import type { AppServices } from './services.ts';

/** Idempotency store, job queue/scheduler and settings resolution. */
describe('platform services', () => {
  const ctx = useTestDatabase();
  const log = pino({ level: 'silent' });
  let services: AppServices;

  beforeAll(() => {
    const config = testConfig(ctx.database.url);
    services = {
      config,
      db: ctx.appDb,
      settings: new SettingsService(ctx.appDb),
      live: new LiveHub(ctx.appDb, ctx.database.url, log),
      jobs: new JobQueue(ctx.appDb, log),
      scheduler: new Scheduler(ctx.appDb, log),
      rateLimits: DEFAULT_RATE_LIMITS,
    };
    registerCoreJobs(services);
  });

  describe('idempotency', () => {
    const id = {
      principalType: 'device' as const,
      principal: '0190a6d5-0000-7000-8000-000000000001',
      key: 'scan-0001',
    };

    it('replays a completed request and rejects a different payload', async () => {
      const first = await withTransaction(ctx.appDb, SYSTEM_SCOPE, async (tx) => {
        const claim = await claimIdempotencyKey(tx, { ...id, payload: { a: 1 }, ttlHours: 24 });
        expect(claim.kind).toBe('new');
        if (claim.kind === 'new') await completeIdempotencyKey(tx, claim, 201, { result: 'ok' });
        return claim.kind;
      });
      expect(first).toBe('new');
      const replay = await withTransaction(ctx.appDb, SYSTEM_SCOPE, (tx) =>
        claimIdempotencyKey(tx, { ...id, payload: { a: 1 }, ttlHours: 24 }),
      );
      expect(replay).toMatchObject({ kind: 'replay', status: 201, result: { result: 'ok' } });
      const mismatch = await withTransaction(ctx.appDb, SYSTEM_SCOPE, (tx) =>
        claimIdempotencyKey(tx, { ...id, payload: { a: 2 }, ttlHours: 24 }),
      ).catch((e: unknown) => e);
      expect(isAppError(mismatch) && mismatch.slug).toBe('idempotency-key-mismatch');
    });

    it('reports a concurrent duplicate as in progress', async () => {
      const key = { ...id, key: 'scan-0002' };
      const client = await ctx.appDb.connect();
      try {
        await client.query('BEGIN');
        await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [
          `idem:device:${id.principal}:scan-0002`,
        ]);
        const err = await withTransaction(ctx.appDb, SYSTEM_SCOPE, (tx) =>
          claimIdempotencyKey(tx, { ...key, payload: {}, ttlHours: 24 }),
        ).catch((e: unknown) => e);
        expect(isAppError(err) && err.slug).toBe('request-in-progress');
      } finally {
        await client.query('ROLLBACK');
        client.release();
      }
    });
  });

  describe('jobs', () => {
    it('runs housekeeping: idle sessions are ended and expired keys purged', async () => {
      const u = await createUser(ctx.ownerDb, services.config);
      await ctx.ownerDb.query(
        `INSERT INTO staff_session (token_hash, user_id, mfa_state, absolute_expires_at, last_seen_at, created_at)
         VALUES (sha256('t1'::bytea), $1, 'not_required', now() + interval '1 hour', now() - interval '1 hour', now() - interval '2 hours')`,
        [u.userId],
      );
      await ctx.ownerDb.query(
        `INSERT INTO idempotency_key (principal_type, principal, key, fingerprint, state, response_status, result, completed_at, expires_at, created_at)
         VALUES ('user', '0190a6d5-0000-7000-8000-000000000002', 'old', sha256('x'::bytea), 'completed', 200, '{}'::jsonb,
                 now() - interval '2 days', now() - interval '1 hour', now() - interval '2 days')`,
      );
      await services.jobs.enqueue({
        name: 'core.session_cleanup',
        dedupeKey: 'test:session_cleanup',
      });
      await services.jobs.enqueue({ name: 'core.idempotency_expiry', dedupeKey: 'test:idem' });
      // Duplicate enqueue with the same dedupe key is a no-op.
      expect(
        await services.jobs.enqueue({ name: 'core.idempotency_expiry', dedupeKey: 'test:idem' }),
      ).toBeNull();
      const ran = await services.jobs.runAvailable(10);
      expect(ran).toBe(2);
      const s = await ctx.ownerDb.query<{ end_reason: string }>(
        'SELECT end_reason FROM staff_session WHERE user_id = $1',
        [u.userId],
      );
      expect(s.rows[0]!.end_reason).toBe('idle_timeout');
      const k = await ctx.ownerDb.query(`SELECT 1 FROM idempotency_key WHERE key = 'old'`);
      expect(k.rowCount).toBe(0);
      const jobs = await ctx.ownerDb.query<{ status: string }>(
        `SELECT status FROM job WHERE dedupe_key LIKE 'test:%'`,
      );
      expect(jobs.rows.map((j) => j.status)).toEqual(['succeeded', 'succeeded']);
    });

    it('schedules interval jobs once per bucket', async () => {
      const first = await services.scheduler.tick(new Date('2026-12-03T10:00:00Z'));
      const again = await services.scheduler.tick(new Date('2026-12-03T10:00:30Z'));
      expect(first).toBeGreaterThan(0);
      expect(again).toBe(0);
    });
  });

  describe('settings', () => {
    it('resolves center override -> global -> default and tracks the config version', async () => {
      const { centerId } = await createCenter(ctx.ownerDb);
      const admin = await createUser(ctx.ownerDb, services.config);
      const base = await services.settings.forCenter(centerId);
      expect(base.values.volume).toBe(60);
      expect(base.entries.get('volume')!.origin).toBe('global');
      await ctx.ownerDb.query(
        `INSERT INTO configuration (center_id, key, value, changed_by, reason) VALUES ($1, 'volume', '25', $2, 'test')`,
        [centerId, admin.userId],
      );
      const over = await services.settings.forCenter(centerId);
      expect(over.values.volume).toBe(25);
      expect(over.entries.get('volume')!.origin).toBe('center');
      expect(over.configVersion).toBeGreaterThan(base.configVersion);
      // Global-only keys ignore center rows.
      await ctx.ownerDb.query(
        `INSERT INTO configuration (center_id, key, value, changed_by, reason) VALUES ($1, 'lockout_threshold', '9', $2, 'test')`,
        [centerId, admin.userId],
      );
      expect((await services.settings.forCenter(centerId)).values.lockout_threshold).toBe(5);
      // A NULL center row ends the override.
      await ctx.ownerDb.query(
        `INSERT INTO configuration (center_id, key, value, changed_by, reason) VALUES ($1, 'volume', NULL, $2, 'test')`,
        [centerId, admin.userId],
      );
      expect((await services.settings.forCenter(centerId)).values.volume).toBe(60);
    });
  });
});
