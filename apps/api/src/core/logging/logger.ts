import { randomUUID } from 'node:crypto';
import type { FastifyServerOptions, FastifyRequest } from 'fastify';

/**
 * Structured JSON logging (pino via Fastify). Logs carry request id, user or device id and center id
 * only; never names, passwords, cookies, tokens or full codes (API-017, SEC-030, T-18).
 */

/** Paths removed from every log line, wherever they appear. */
export const REDACT_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers["x-csrf-token"]',
  'res.headers["set-cookie"]',
  'headers.authorization',
  'headers.cookie',
  '*.password',
  '*.current_password',
  '*.new_password',
  '*.initial_password',
  '*.reset_password',
  '*.value',
  '*.secret',
  '*.token',
  '*.credential',
  '*.display_name',
  '*.short_display_name',
  '*.name',
  'body',
];

const REQUEST_ID_RE = /^[A-Za-z0-9._-]{8,64}$/;

/** Accept a well-formed upstream X-Request-Id (reverse proxy) or generate a UUID. */
export function genRequestId(req: {
  headers: Record<string, string | string[] | undefined>;
}): string {
  const incoming = req.headers['x-request-id'];
  if (typeof incoming === 'string' && REQUEST_ID_RE.test(incoming)) return incoming;
  return randomUUID();
}

export function loggerOptions(level: string, pretty: boolean): FastifyServerOptions['logger'] {
  return {
    level,
    redact: { paths: REDACT_PATHS, censor: '[redacted]' },
    base: { service: 'bkl-api' },
    timestamp: () => `,"time":"${new Date().toISOString()}"`,
    serializers: {
      req(req: FastifyRequest) {
        // Path only: query strings may contain search terms (student names).
        return {
          method: req.method,
          url: (req.url ?? '').split('?')[0],
          request_id: req.id,
        };
      },
      res(reply: { statusCode: number }) {
        return { statusCode: reply.statusCode };
      },
    },
    ...(pretty
      ? {
          transport: {
            target: 'pino-pretty',
            options: { translateTime: 'SYS:standard', singleLine: true },
          },
        }
      : {}),
  };
}
