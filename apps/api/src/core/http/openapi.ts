import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import type { FastifyInstance } from 'fastify';
import { jsonSchemaTransform } from 'fastify-type-provider-zod';
import type { AppConfig } from '../../config.ts';
import { forbidden, unauthenticated } from '../errors/problem.ts';
import { hasPermission } from '../rbac/authorize.ts';

/**
 * OpenAPI 3.1 generated from the zod route schemas (IMP-004, API-001, API-009). The committed
 * apps/api/openapi.json is produced by `pnpm --filter @bkl/api openapi:generate`; CI compares it with
 * the running service. Swagger UI at /api/docs: open outside production; in production only when
 * API_DOCS_IN_PRODUCTION=true and the caller is signed in with ops.read.
 */
export async function registerOpenApi(app: FastifyInstance, config: AppConfig): Promise<void> {
  await app.register(swagger, {
    openapi: {
      openapi: '3.1.0',
      info: {
        title: 'BKL Student Attendance API',
        version: '1.0.0',
        description:
          'Internal HTTP API of the BKL Student Attendance System (phase one). Errors use RFC 9457 ' +
          'application/problem+json; lists use cursor pagination; all instants are ISO-8601 with offset.',
      },
      servers: [{ url: config.baseUrl }],
      tags: [
        { name: 'auth', description: 'Staff sign-in, MFA, sessions' },
        { name: 'users', description: 'Staff accounts and role assignments' },
        { name: 'break-glass', description: 'Time-limited support access' },
        { name: 'centers', description: 'Centers, programs and settings' },
        { name: 'ops', description: 'Health and version' },
      ],
      components: {
        securitySchemes: {
          staffSession: { type: 'apiKey', in: 'cookie', name: 'bkl_sid' },
          csrfToken: { type: 'apiKey', in: 'header', name: 'X-CSRF-Token' },
          stationCredential: { type: 'http', scheme: 'bearer' },
        },
      },
    },
    transform: jsonSchemaTransform,
  });

  if (config.isProduction && !config.apiDocsInProduction) return;

  await app.register(swaggerUi, {
    routePrefix: '/api/docs',
    staticCSP: true,
    uiConfig: { docExpansion: 'list', deepLinking: false },
    uiHooks: {
      onRequest: (request, _reply, done) => {
        if (!config.isProduction) return done();
        if (!request.principal) return done(unauthenticated());
        if (!hasPermission(request.principal, 'ops.read')) return done(forbidden());
        return done();
      },
    },
  });
}
