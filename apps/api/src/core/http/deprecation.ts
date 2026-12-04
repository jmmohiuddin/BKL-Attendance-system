import type { FastifyInstance } from 'fastify';

/**
 * API retirement signalling (API-009, DOC-015 §5 "Versioning", docs/api/governance.md).
 *
 * Breaking changes go to /api/v2 side by side. While an operation of the old version is still served
 * after its replacement exists, every response from it carries:
 *   - `Deprecation: @<epoch seconds>` (RFC 9745 structured-field date of the deprecation),
 *   - `Sunset: <HTTP-date>` (RFC 8594: when the operation stops being served),
 *   - `Link: <migration note>; rel="deprecation"` (RFC 9745 §3) and the same note as rel="sunset".
 *
 * Phase one deprecates nothing, so DEPRECATED_ROUTES is empty: the hook only adds headers to the
 * routes listed there (route URL patterns exactly as registered, e.g. '/api/v1/reports/daily').
 */

export interface DeprecationNotice {
  /** When the operation was deprecated (its replacement became available). */
  deprecatedAt: Date;
  /** When the operation stops being served; never before `deprecatedAt`. */
  sunsetAt: Date;
  /** Absolute URL of the migration note. */
  link: string;
}

/** Deprecated operations keyed by `${METHOD} ${route pattern}`. Empty in phase one. */
export const DEPRECATED_ROUTES: ReadonlyMap<string, DeprecationNotice> = new Map();

function assertNotice(key: string, n: DeprecationNotice): void {
  if (Number.isNaN(n.deprecatedAt.getTime()) || Number.isNaN(n.sunsetAt.getTime())) {
    throw new Error(`Deprecation of ${key}: invalid date`);
  }
  if (n.sunsetAt.getTime() < n.deprecatedAt.getTime()) {
    throw new Error(`Deprecation of ${key}: the sunset is before the deprecation`);
  }
  if (!/^https?:\/\/[^\s<>"]+$/.test(n.link)) {
    throw new Error(`Deprecation of ${key}: the link must be an absolute http(s) URL`);
  }
}

/** The response headers announcing one deprecated operation (RFC 9745, RFC 8594). */
export function deprecationHeaders(n: DeprecationNotice): Record<string, string> {
  return {
    deprecation: `@${Math.floor(n.deprecatedAt.getTime() / 1000)}`,
    sunset: n.sunsetAt.toUTCString(),
    link: `<${n.link}>; rel="deprecation", <${n.link}>; rel="sunset"`,
  };
}

/**
 * Add the deprecation headers to every response of a listed operation, error responses included
 * (a client must learn about the retirement whatever the outcome). Notices are validated at start-up.
 */
export function registerDeprecation(
  app: FastifyInstance,
  routes: ReadonlyMap<string, DeprecationNotice> = DEPRECATED_ROUTES,
): void {
  for (const [key, notice] of routes) assertNotice(key, notice);
  if (routes.size === 0) return;
  app.addHook('onSend', async (request, reply, payload) => {
    const url = request.routeOptions.url;
    if (url === undefined) return payload;
    const notice = routes.get(`${request.method} ${url}`);
    if (!notice) return payload;
    for (const [name, value] of Object.entries(deprecationHeaders(notice))) {
      const existing = reply.getHeader(name);
      reply.header(
        name,
        name === 'link' && typeof existing === 'string' && existing
          ? `${existing}, ${value}`
          : value,
      );
    }
    return payload;
  });
}
