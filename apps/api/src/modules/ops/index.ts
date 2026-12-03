import type { FastifyPluginAsync } from 'fastify';
import type { ModuleDefinition } from '../registry.ts';

/**
 * Module 'ops': Operational status, jobs and diagnostics (owned by the ops work package).
 * Registered (empty) by the API core so that the work package only fills in routes and jobs.
 */
// Routes are added by the owning work package.
const plugin: FastifyPluginAsync = () => Promise.resolve();

export const opsModule: ModuleDefinition = { name: 'ops', plugin };
