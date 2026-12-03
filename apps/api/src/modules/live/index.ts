import type { FastifyPluginAsync } from 'fastify';
import type { ModuleDefinition } from '../registry.ts';
import { liveRoutes } from './routes.ts';

/**
 * Module 'live' (WP-C9): the Today screen, arrivals and departures feed, needs-attention queue with
 * acknowledge / dismiss, and the SSE stream of a center (core/live hub).
 */
const plugin: FastifyPluginAsync = (app) => {
  liveRoutes(app);
  return Promise.resolve();
};

export const liveModule: ModuleDefinition = { name: 'live', plugin };
