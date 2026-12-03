import type { FastifyPluginAsync } from 'fastify';
import type { ModuleDefinition } from '../registry.ts';
import { HttpMetrics } from './http-metrics.ts';
import { opsRoutes } from './routes.ts';

/**
 * Module 'ops' (WP-C16): readiness including the job scheduler, detailed status, Prometheus metrics,
 * station fleet view, per-center scan latency and capture availability. The HTTP request recorder is
 * attached to the underlying Node server so it observes every module's requests.
 */
const plugin: FastifyPluginAsync = (app) => {
  const http = new HttpMetrics();
  let detach: (() => void) | null = null;
  app.addHook('onReady', () => {
    detach = http.attach(app.server);
    return Promise.resolve();
  });
  app.addHook('onClose', () => {
    detach?.();
    detach = null;
    return Promise.resolve();
  });
  opsRoutes(app, http);
  return Promise.resolve();
};

export const opsModule: ModuleDefinition = { name: 'ops', plugin };
