import type { FastifyPluginAsync } from 'fastify';
import type { ModuleDefinition } from '../registry.ts';

/**
 * Module 'attendance': Scan capture, interpretation, sessions and day close (owned by the attendance work package).
 * Registered (empty) by the API core so that the work package only fills in routes and jobs.
 */
// Routes are added by the owning work package.
const plugin: FastifyPluginAsync = () => Promise.resolve();

export const attendanceModule: ModuleDefinition = { name: 'attendance', plugin };
