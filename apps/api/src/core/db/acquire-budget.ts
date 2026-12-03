import type { FastifyInstance, FastifyRequest } from 'fastify';
import { runWithAcquireTimeout } from './pool.ts';

/**
 * Connection-acquire budget per HTTP request (resilience finding R-2, performance finding F-2).
 *
 * Interactive reads (GET/HEAD: Today, present list, history, reports) wait at most
 * `readTimeoutMs` for a pooled connection; everything else (scans, offline sync, heartbeats,
 * corrections and other writes) keeps the longer `writeTimeoutMs`, so a scan is not given up
 * while the pool is only briefly busy. When the budget runs out the request is answered 503
 * service-unavailable with Retry-After (core/errors/handler.ts) instead of hanging.
 *
 * The budget is held in AsyncLocalStorage. It is entered in onRequest and entered again in
 * preHandler, because a request body is parsed in the socket's own async context.
 */

const BUDGET = Symbol('bklAcquireBudget');

type BudgetRequest = FastifyRequest & { [BUDGET]?: number };

export interface AcquireBudgetOptions {
  readTimeoutMs: number;
  writeTimeoutMs: number;
}

export function acquireBudgetFor(method: string, opts: AcquireBudgetOptions): number {
  return method === 'GET' || method === 'HEAD'
    ? Math.min(opts.readTimeoutMs, opts.writeTimeoutMs)
    : opts.writeTimeoutMs;
}

export function registerAcquireBudget(app: FastifyInstance, opts: AcquireBudgetOptions): void {
  app.addHook('onRequest', (request, _reply, done) => {
    const budget = acquireBudgetFor(request.method, opts);
    (request as BudgetRequest)[BUDGET] = budget;
    runWithAcquireTimeout(budget, done);
  });
  app.addHook('preHandler', (request, _reply, done) => {
    const budget = (request as BudgetRequest)[BUDGET] ?? acquireBudgetFor(request.method, opts);
    runWithAcquireTimeout(budget, done);
  });
}
