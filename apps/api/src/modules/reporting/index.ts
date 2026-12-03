import type { FastifyPluginAsync } from 'fastify';
import type { ModuleDefinition } from '../registry.ts';
import { registerReportingJobs } from './jobs.ts';
import { reportingRoutes } from './routes.ts';

/**
 * Module 'reporting' (WP-C13, WP-C14): attendance history and search, session evidence, the daily
 * reports, the monthly student summary (attendance-summaries API) with its regeneration job, and safe
 * exports with the purge of expired export files.
 */
const plugin: FastifyPluginAsync = (app) => {
  reportingRoutes(app);
  return Promise.resolve();
};

export { enqueueMonthlySummary } from './monthly.ts';

export const reportingModule: ModuleDefinition = {
  name: 'reporting',
  plugin,
  registerJobs: registerReportingJobs,
};
