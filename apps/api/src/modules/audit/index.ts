import type { FastifyPluginAsync } from 'fastify';
import type { ModuleDefinition } from '../registry.ts';
import { registerAuditJobs } from './digest.ts';
import { auditRoutes } from './routes.ts';

/**
 * Module 'audit' (WP-C12): audit viewer and export, hash-chain verification and the daily digest.
 */
const plugin: FastifyPluginAsync = (app) => {
  auditRoutes(app);
  return Promise.resolve();
};

export const auditModule: ModuleDefinition = {
  name: 'audit',
  plugin,
  registerJobs: registerAuditJobs,
};
