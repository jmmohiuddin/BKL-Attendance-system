import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { AppConfig } from '../../config.ts';
import type { Db } from '../db/pool.ts';
import { schemaStatus } from '../db/migrate.ts';

/**
 * Liveness, readiness and version (OPS). /health never touches the database; /ready checks the
 * database and that the schema matches this build (the app refuses an unknown schema, DOC-013 §20).
 */
export async function healthRoutes(
  app: FastifyInstance,
  deps: { db: Db; config: AppConfig },
): Promise<void> {
  const r = app.withTypeProvider<ZodTypeProvider>();

  r.get(
    '/health',
    {
      config: { auth: 'public', rateLimit: false },
      schema: {
        tags: ['ops'],
        summary: 'Liveness probe',
        response: { 200: z.object({ status: z.literal('ok') }) },
      },
    },
    async () => ({ status: 'ok' as const }),
  );

  r.get(
    '/ready',
    {
      config: { auth: 'public', rateLimit: false },
      schema: {
        tags: ['ops'],
        summary: 'Readiness probe (database and schema version)',
        response: {
          200: z.object({ status: z.literal('ready'), schema_version: z.string().nullable() }),
          503: z.object({ status: z.literal('not_ready'), reason: z.string() }),
        },
      },
    },
    async (_request, reply) => {
      try {
        const status = await schemaStatus((sql) =>
          deps.db.query<{ version: string; name: string; checksum: string }>(sql),
        );
        if (!status.current) {
          return reply
            .code(503)
            .send({ status: 'not_ready' as const, reason: status.problem ?? 'schema not current' });
        }
        return { status: 'ready' as const, schema_version: status.latestApplied };
      } catch {
        return reply
          .code(503)
          .send({ status: 'not_ready' as const, reason: 'database unavailable' });
      }
    },
  );

  r.get(
    '/api/v1/ops/version',
    {
      config: { auth: 'public' },
      schema: {
        tags: ['ops'],
        summary: 'Service version',
        response: {
          200: z.object({
            service: z.literal('bkl-api'),
            version: z.string(),
            commit: z.string().nullable(),
            api_version: z.literal('v1'),
            schema_version: z.string().nullable(),
          }),
        },
      },
    },
    async () => {
      let schemaVersion: string | null = null;
      try {
        const s = await schemaStatus((sql) =>
          deps.db.query<{ version: string; name: string; checksum: string }>(sql),
        );
        schemaVersion = s.latestApplied;
      } catch {
        schemaVersion = null;
      }
      return {
        service: 'bkl-api' as const,
        version: deps.config.version,
        commit: deps.config.commit,
        api_version: 'v1' as const,
        schema_version: schemaVersion,
      };
    },
  );
}
