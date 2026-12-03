import type { FastifyPluginAsync } from 'fastify';
import type { ModuleDefinition } from '../registry.ts';

/**
 * Module 'reporting': Reports, monthly summaries and exports (owned by the reporting work package).
 * Registered (empty) by the API core so that the work package only fills in routes and jobs.
 */
// Routes are added by the owning work package.
const plugin: FastifyPluginAsync = () => Promise.resolve();

export const reportingModule: ModuleDefinition = { name: 'reporting', plugin };
