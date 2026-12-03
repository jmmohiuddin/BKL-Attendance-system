import type { FastifyPluginAsync } from 'fastify';
import type { ModuleDefinition } from '../registry.ts';

/**
 * Module 'integration' (WP-B2): dormant integration readiness. Phase one exposes NO integration
 * endpoints, clients, webhooks or delivery workers (API-014, API-016, FR-111): the stable event shape
 * (contracts `attendanceEventV1Schema`, written to `outbox` by the attendance module) and the
 * `external_identifier` table exist so that a later phase can enable delivery without a data migration.
 * The read helpers in external-identifiers.ts feed the access export (SEC-037). The module stays
 * registered so that its absence of routes is explicit and tested (TC-API-001, TC-API-004).
 */
const plugin: FastifyPluginAsync = () => Promise.resolve();

export const integrationModule: ModuleDefinition = { name: 'integration', plugin };
