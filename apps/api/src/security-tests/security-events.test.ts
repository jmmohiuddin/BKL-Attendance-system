import type { FastifyBaseLogger, FastifyRequest } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  SECURITY_EVENT_ACTIONS,
  securityEventAlerts,
  setSecurityEventLogger,
  writeAudit,
} from '../core/audit/index.ts';
import type { UserPrincipal } from '../core/auth/types.ts';
import { SYSTEM_SCOPE, withTransaction } from '../core/db/tx.ts';
import { redactErrorMessage } from '../core/errors/handler.ts';
import { LiveHub, RECHECK_CONCURRENCY } from '../core/live/hub.ts';
import { computeAccess, requirePermission, scopedCenters } from '../core/rbac/authorize.ts';
import { useTestApp } from '../core/testing/app.ts';
import { createCenter, createUser, type TestUser } from '../core/testing/factories.ts';

/**
 * WP-H1 security event log (SEC-028 "security event log with alerts", TC-AUD-001, Track 19 section
 * 13), the PostgreSQL error-message redaction (SEC-030, NFR-059) and the bounded live re-check
 * (availability of F-01). The production-process view of the same events is in log-redaction.test.ts.
 */

interface Line {
  level: 'info' | 'warn';
  obj: Record<string, unknown>;
}

function captureLogger(lines: Line[]): FastifyBaseLogger {
  const noop = () => undefined;
  const logger = {
    level: 'info',
    info: (obj: Record<string, unknown>) => lines.push({ level: 'info', obj }),
    warn: (obj: Record<string, unknown>) => lines.push({ level: 'warn', obj }),
    error: noop,
    fatal: noop,
    debug: noop,
    trace: noop,
    silent: noop,
    child: () => logger,
  };
  return logger;
}

describe('WP-H1 security event log (SEC-028, TC-AUD-001)', () => {
  const ctx = useTestApp();
  const lines: Line[] = [];
  let centerA: string;
  let centerB: string;
  let lead: TestUser;

  beforeAll(async () => {
    centerA = (await createCenter(ctx.ownerDb)).centerId;
    centerB = (await createCenter(ctx.ownerDb)).centerId;
    lead = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'center_lead', centerId: centerA }],
      displayName: 'Quillon Marrowfield',
    });
    setSecurityEventLogger(captureLogger(lines));
  });
  afterAll(() => setSecurityEventLogger(null));

  const events = (name: string) => lines.filter((l) => l.obj.security_event === name);

  it('TC-AUD-001 SEC-028 a failed sign-in is copied to the security event log with ids only', async () => {
    lines.length = 0;
    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/sign-in',
      payload: { login: lead.login, password: 'Wrong-Password-Entirely-77' },
    });
    expect(res.statusCode).toBe(401);
    const failed = events('auth.sign_in_failed');
    expect(failed).toHaveLength(1);
    expect(failed[0]!.level).toBe('info');
    expect(failed[0]!.obj).toMatchObject({ alert: false, actor_type: expect.any(String) });
    const text = JSON.stringify(lines);
    expect(text).not.toContain(lead.login);
    expect(text).not.toContain('Wrong-Password-Entirely-77');
    expect(text).not.toContain('Quillon');
  });

  it('SEC-028 lockout, break-glass, device and audit-chain events alert; privileged role changes alert', () => {
    for (const action of [
      'auth.account_locked',
      'break_glass.activated',
      'break_glass.revoked',
      'device.enrolled',
      'device.credential_rotated',
      'device.revoked',
      'audit.chain_alert',
      'access.cross_center_denied',
    ]) {
      expect(securityEventAlerts({ action }), action).toBe(true);
    }
    expect(securityEventAlerts({ action: 'user.role_granted', role: 'technical_admin' })).toBe(
      true,
    );
    expect(securityEventAlerts({ action: 'user.role_ended', role: 'hq_admin' })).toBe(true);
    expect(securityEventAlerts({ action: 'user.role_granted', role: 'center_staff' })).toBe(false);
    expect(securityEventAlerts({ action: 'auth.sign_in_failed' })).toBe(false);
    expect(securityEventAlerts({ action: 'export.created' })).toBe(false);
    // Every Track 19 category is copied.
    for (const action of [
      'auth.sign_in_failed',
      'auth.account_locked',
      'export.created',
      'break_glass.activated',
      'user.role_granted',
      'device.enrolled',
      'device.revoked',
      'audit.chain_alert',
    ]) {
      expect(SECURITY_EVENT_ACTIONS.has(action), action).toBe(true);
    }
  });

  it('SEC-028 a committed privileged role grant alerts (warn) and carries no summary text', async () => {
    lines.length = 0;
    await withTransaction(ctx.ownerDb, SYSTEM_SCOPE, async (tx) => {
      await writeAudit(tx, {
        actorType: 'user',
        actorId: lead.userId,
        action: 'user.role_granted',
        objectType: 'role_assignment',
        objectId: '0190c1a0-0000-7000-8000-000000000001',
        centerId: null,
        after: { user_id: lead.userId, role: 'technical_admin', note: 'Quillon Marrowfield' },
        reason: 'Granted to Quillon Marrowfield',
      });
    });
    const granted = events('user.role_granted');
    expect(granted).toHaveLength(1);
    expect(granted[0]!.level).toBe('warn');
    expect(granted[0]!.obj).toMatchObject({ alert: true, role: 'technical_admin' });
    expect(JSON.stringify(granted)).not.toContain('Quillon');
  });

  it('SEC-028 a rolled-back change emits no security event (copied only after commit)', async () => {
    lines.length = 0;
    await expect(
      withTransaction(ctx.ownerDb, SYSTEM_SCOPE, async (tx) => {
        await writeAudit(tx, {
          actorType: 'system',
          actorId: null,
          action: 'device.revoked',
          objectType: 'device',
        });
        throw new Error('rolled back');
      }),
    ).rejects.toThrow('rolled back');
    expect(events('device.revoked')).toEqual([]);
  });

  it('SEC-028 TC-SEC-002 a request naming another center is denied with 404 and logged as an alert', () => {
    const own: Line[] = [];
    const principal = {
      kind: 'user',
      userId: lead.userId,
      sessionId: '0190c1a0-0000-7000-8000-0000000000aa',
      mfaState: 'not_required',
      mustChangePassword: false,
      access: computeAccess([{ role: 'center_lead', centerId: centerA }] as never, null),
    } as unknown as UserPrincipal;
    const request = {
      id: 'req-cross-center-1',
      principal,
      log: captureLogger(own),
    } as unknown as FastifyRequest;
    expect(() => requirePermission(request, 'students.read', { centerId: centerB })).toThrow(
      expect.objectContaining({ status: 404 }),
    );
    expect(own).toEqual([
      {
        level: 'warn',
        obj: expect.objectContaining({
          security_event: 'access.cross_center_denied',
          alert: true,
          actor_id: lead.userId,
          center_id: centerB,
          permission: 'students.read',
          request_id: 'req-cross-center-1',
        }),
      },
    ]);
    // Own center: no event.
    own.length = 0;
    requirePermission(request, 'students.read', { centerId: centerA });
    expect(own).toEqual([]);

    // List filters naming another center (center switcher) are reported the same way.
    lines.length = 0;
    expect(() => scopedCenters(principal, 'students.read', centerB)).toThrow(
      expect.objectContaining({ status: 404 }),
    );
    expect(events('access.cross_center_denied')).toHaveLength(1);
  });

  it('SEC-028 an id-like field that is not a UUID is not echoed into the log line (log injection)', async () => {
    const own: Line[] = [];
    const principal = {
      kind: 'user',
      userId: lead.userId,
      access: computeAccess([{ role: 'center_lead', centerId: centerA }] as never, null),
      mfaState: 'not_required',
    } as unknown as UserPrincipal;
    const request = { id: 'r', principal, log: captureLogger(own) } as unknown as FastifyRequest;
    expect(() =>
      requirePermission(request, 'students.read', { centerId: 'Rahim Uddin\n{"forged":1}' }),
    ).toThrow();
    expect(own[0]!.obj.center_id).toBeNull();
  });
});

describe('WP-H1 PostgreSQL error messages are masked before logging (SEC-030, NFR-059)', () => {
  it('TC-SEC-014 values echoed by PostgreSQL are redacted, constraint names kept', () => {
    expect(redactErrorMessage('invalid input syntax for type uuid: "Rahim Uddin"')).toBe(
      'invalid input syntax for type uuid: "[redacted]"',
    );
    expect(
      redactErrorMessage('invalid input value for enum student_status: "WS7QX4ZP9K"\n    at x'),
    ).toBe('invalid input value for enum student_status: "[redacted]"\n    at x');
    expect(redactErrorMessage('Key (login)=(rahim.uddin) already exists.')).toBe(
      'Key (login)=([redacted]) already exists.',
    );
    expect(
      redactErrorMessage(
        'new row for relation "student" violates check constraint "c1" Failing row contains (1, Rahim).',
      ),
    ).toBe(
      'new row for relation "student" violates check constraint "c1" Failing row contains ([redacted]).',
    );
    const plain = 'duplicate key value violates unique constraint "student_pkey"';
    expect(redactErrorMessage(plain)).toBe(plain);
  });
});

describe('WP-H1 live stream re-authorisation is bounded (F-01 availability)', () => {
  it('SEC-008 re-checks run at most RECHECK_CONCURRENCY at a time and fail closed', async () => {
    const hub = new LiveHub(null as never, 'postgres://unused', captureLogger([]));
    let inFlight = 0;
    let peak = 0;
    const closed: number[] = [];
    const subs = new Set<Record<string, unknown>>();
    for (let i = 0; i < 25; i++) {
      subs.add({
        centerId: 'c',
        rechecking: false,
        close: () => closed.push(i),
        recheck: async () => {
          inFlight++;
          peak = Math.max(peak, inFlight);
          await new Promise((r) => setTimeout(r, 5));
          inFlight--;
          if (i === 3) throw new Error('pool timeout');
          return i % 5 !== 0;
        },
      });
    }
    (hub as unknown as { subscribers: Map<string, Set<unknown>> }).subscribers.set('c', subs);
    const n = await hub.recheckSubscribers();
    expect(peak).toBeLessThanOrEqual(RECHECK_CONCURRENCY);
    expect(peak).toBeGreaterThan(1);
    // i % 5 === 0 -> 0, 5, 10, 15, 20 refused; 3 failed (fail closed).
    expect(closed.sort((a, b) => a - b)).toEqual([0, 3, 5, 10, 15, 20]);
    expect(n).toBe(6);
  });
});
