import type { FastifyPluginAsync } from 'fastify';
import type { ModuleDefinition } from '../registry.ts';

/**
 * Module 'devices': Station enrolment, pairing, heartbeat and readiness (owned by the devices work package).
 * Registered (empty) by the API core so that the work package only fills in routes and jobs.
 */
// Routes are added by the owning work package.
const plugin: FastifyPluginAsync = () => Promise.resolve();

export const devicesModule: ModuleDefinition = { name: 'devices', plugin };
