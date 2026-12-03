import type { FastifyPluginAsync } from 'fastify';
import type { AppServices } from '../core/services.ts';
import { accessModule } from './access/index.ts';
import { attendanceModule } from './attendance/index.ts';
import { auditModule } from './audit/index.ts';
import { centersModule } from './centers/index.ts';
import { correctionsModule } from './corrections/index.ts';
import { credentialsModule } from './credentials/index.ts';
import { devicesModule } from './devices/index.ts';
import { integrationModule } from './integration/index.ts';
import { liveModule } from './live/index.ts';
import { opsModule } from './ops/index.ts';
import { privacyModule } from './privacy/index.ts';
import { reportingModule } from './reporting/index.ts';
import { studentsModule } from './students/index.ts';

/**
 * Module registry (IMP-002). Every module is a Fastify plugin mounted under /api/v1 and may register
 * background jobs/schedules. Modules communicate through their exported service functions, never by
 * reaching into another module's tables directly (DOC-012 module boundaries).
 */
export interface ModuleDefinition {
  name: string;
  plugin: FastifyPluginAsync;
  /** Register job handlers and schedules (called once at build time). */
  registerJobs?: (services: AppServices) => void;
}

export const MODULES: readonly ModuleDefinition[] = [
  accessModule,
  centersModule,
  studentsModule,
  credentialsModule,
  devicesModule,
  attendanceModule,
  liveModule,
  correctionsModule,
  reportingModule,
  auditModule,
  privacyModule,
  integrationModule,
  opsModule,
];
