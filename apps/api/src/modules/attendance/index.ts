import type { FastifyPluginAsync } from 'fastify';
import type { ModuleDefinition } from '../registry.ts';
import { registerAttendanceJobs } from './jobs.ts';
import { attendanceRoutes } from './routes.ts';

/**
 * Module 'attendance' (WP-C1..C4): scan ingestion, sessions, day close, offline sync and the daily
 * integrity checks.
 */
const plugin: FastifyPluginAsync = (app) => {
  attendanceRoutes(app);
  return Promise.resolve();
};

export const attendanceModule: ModuleDefinition = {
  name: 'attendance',
  plugin,
  registerJobs: registerAttendanceJobs,
};
