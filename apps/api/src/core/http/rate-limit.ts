import rateLimit from '@fastify/rate-limit';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { AppError } from '../errors/problem.ts';

/**
 * Rate limits per device and per user (API-011, SEC-017): 429 problem with Retry-After. Keys are the
 * authenticated principal (user or device id) or, for anonymous requests, the client address.
 * Runs as a preHandler so the principal is known. Limits are per process (edge/WAF limiting is the
 * outer layer, SEC-023).
 */

export interface RateLimitOptions {
  userPerMinute: number;
  devicePerMinute: number;
  anonymousPerMinute: number;
  signInPerMinute: number;
}

export const DEFAULT_RATE_LIMITS: RateLimitOptions = {
  userPerMinute: 600,
  devicePerMinute: 600,
  anonymousPerMinute: 120,
  signInPerMinute: 20,
};

export function principalKey(request: FastifyRequest): string {
  const p = request.principal;
  if (p?.kind === 'user') return `user:${p.userId}`;
  if (p?.kind === 'device') return `device:${p.deviceId}`;
  return `ip:${request.ip}`;
}

export async function registerRateLimit(
  app: FastifyInstance,
  limits: RateLimitOptions,
): Promise<void> {
  await app.register(rateLimit, {
    global: true,
    hook: 'preHandler',
    timeWindow: 60_000,
    max: (request: FastifyRequest) => {
      const p = request.principal;
      if (p?.kind === 'user') return limits.userPerMinute;
      if (p?.kind === 'device') return limits.devicePerMinute;
      return limits.anonymousPerMinute;
    },
    keyGenerator: principalKey,
    errorResponseBuilder: (_request, context) =>
      new AppError('rate-limited', {
        headers: { 'retry-after': String(Math.max(1, Math.ceil(context.ttl / 1000))) },
      }),
  });
}

/** Route-level config for sign-in (per address). */
export function signInRateLimit(limits: RateLimitOptions) {
  return {
    max: limits.signInPerMinute,
    timeWindow: 60_000,
    keyGenerator: (request: FastifyRequest) => `signin:${request.ip}`,
  };
}
