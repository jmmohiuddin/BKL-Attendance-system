import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';

/**
 * Helpers for the security suites in src/security-tests (WP-H1, WP-H2). Test-only: this folder is
 * excluded from the production build.
 */

/**
 * Every registered route as "METHOD /path" (Fastify path syntax, e.g. /api/v1/users/:id), parsed
 * from `printRoutes({ commonPrefix: false })`. HEAD is left out: Fastify adds it to every GET.
 */
export function routeKeys(tree: string): string[] {
  const keys: string[] = [];
  const stack: string[] = [];
  for (const line of tree.split('\n')) {
    const m = /^((?:[│ ] {3})*)[├└]── (.*?)(?: \(([A-Z, ]+)\))?$/u.exec(line);
    if (!m) continue;
    const depth = m[1]!.length / 4;
    stack.length = depth;
    const path = (stack[depth - 1] ?? '') + m[2]!;
    stack[depth] = path;
    for (const method of (m[3] ?? '').split(',').map((s) => s.trim())) {
      if (method && method !== 'HEAD') keys.push(`${method} ${path}`);
    }
  }
  return [...new Set(keys)].sort();
}

/** Registered routes of an app (see routeKeys). */
export function registeredRoutes(app: FastifyInstance): Array<{ method: string; path: string }> {
  return routeKeys(app.printRoutes({ commonPrefix: false })).map((k) => {
    const i = k.indexOf(' ');
    return { method: k.slice(0, i), path: k.slice(i + 1) };
  });
}

/** Fill path parameters with syntactically valid values that name no existing object. */
export function fillPath(path: string): string {
  return path
    .replace(/:month\b/g, '2026-01')
    .replace(/:kind\b/g, 'assistance')
    .replace(/\*$/, 'x')
    .replace(/:[A-Za-z_]+/g, () => randomUUID());
}

/** Unsafe (state-changing) HTTP methods: CSRF protection applies to these (SEC-008). */
export const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
