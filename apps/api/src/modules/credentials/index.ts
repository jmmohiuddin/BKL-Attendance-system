import type { FastifyPluginAsync } from 'fastify';
import type { ModuleDefinition } from '../registry.ts';
import { credentialRoutes } from './routes.ts';

/**
 * Module 'credentials': scan credentials, assignment history, lifecycle and the station roster
 * version (WP-C6: FR-064..FR-068, DATA-004, SEC-005).
 */
const plugin: FastifyPluginAsync = (app) => {
  credentialRoutes(app);
  return Promise.resolve();
};

export const credentialsModule: ModuleDefinition = { name: 'credentials', plugin };

export { bumpRosterVersion, bumpRosterForStudent, rosterCentersOfStudent } from './roster.ts';
export { moveStudentCredentials, suspendStudentCredentials } from './service.ts';
export {
  CREDENTIAL_VALUE_AAD,
  hashValue,
  normaliseValue,
  patternFromSettings,
  protectValue,
} from './values.ts';
