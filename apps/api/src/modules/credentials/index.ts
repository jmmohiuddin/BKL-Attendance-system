import type { FastifyPluginAsync } from 'fastify';
import type { ModuleDefinition } from '../registry.ts';

/**
 * Module 'credentials': Scan credentials, assignment, lifecycle and roster (owned by the credentials work package).
 * Registered (empty) by the API core so that the work package only fills in routes and jobs.
 */
// Routes are added by the owning work package.
const plugin: FastifyPluginAsync = () => Promise.resolve();

export const credentialsModule: ModuleDefinition = { name: 'credentials', plugin };
