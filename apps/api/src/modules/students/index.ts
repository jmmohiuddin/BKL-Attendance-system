import type { FastifyPluginAsync } from 'fastify';
import type { ModuleDefinition } from '../registry.ts';
import { studentRoutes } from './routes.ts';

/**
 * Module 'students': student register, enrollments, center assignments, transfer, merge, search and
 * template import (WP-C5: FR-057..FR-063, FR-114, DATA-003, DATA-022; WP-C7: FR-092..FR-095, DATA-015).
 */
const plugin: FastifyPluginAsync = (app) => {
  studentRoutes(app);
  return Promise.resolve();
};

export const studentsModule: ModuleDefinition = { name: 'students', plugin };
