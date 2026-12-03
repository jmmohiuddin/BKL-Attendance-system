import type { FastifyPluginAsync } from 'fastify';
import type { ModuleDefinition } from '../registry.ts';

/**
 * Module 'live': Live room view and SSE stream (owned by the live work package).
 * Registered (empty) by the API core so that the work package only fills in routes and jobs.
 */
// Routes are added by the owning work package.
const plugin: FastifyPluginAsync = () => Promise.resolve();

export const liveModule: ModuleDefinition = { name: 'live', plugin };
