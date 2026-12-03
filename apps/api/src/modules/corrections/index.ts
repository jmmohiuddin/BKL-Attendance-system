import type { FastifyPluginAsync } from 'fastify';
import type { ModuleDefinition } from '../registry.ts';
import { registerPeriodJobs } from './periods.ts';
import { correctionsRoutes } from './routes.ts';

/**
 * Module 'corrections' (WP-C10, WP-C11): corrections with the authority matrix and approvals,
 * reversal and undo, reporting-period locks and the paper-fallback back-entry tool.
 */
const plugin: FastifyPluginAsync = (app) => {
  correctionsRoutes(app);
  return Promise.resolve();
};

export const correctionsModule: ModuleDefinition = {
  name: 'corrections',
  plugin,
  registerJobs: registerPeriodJobs,
};
