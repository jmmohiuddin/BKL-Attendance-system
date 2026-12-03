/**
 * Production guard for the synthetic data tools (SEC-042, TEST-016, DOC-035 §4/§8: synthetic data only
 * outside pilot and production; production data is never copied into test and test data never goes
 * into production).
 *
 * A target is accepted only when it is explicitly marked as a non-production environment:
 *  - database URL: the database name, or one DNS label of the host, contains one of the markers
 *    `test`, `staging`, `local`, `scratch` (e.g. `bkl_test`, `bkl_scratch_perf`, `db.staging.internal`);
 *    a bare `localhost` host does not count (a tunnel to production also looks like localhost);
 *  - API URL: the host is a loopback address, or one DNS label carries a marker;
 *  - neither may contain `prod`/`production`/`live`, and NODE_ENV must not be `production`.
 * Credentials embedded in a URL are never inspected or echoed (a password containing "test" must not
 * unlock anything, and error messages must not leak it).
 */

export const ENV_MARKERS = ['test', 'staging', 'local', 'scratch'] as const;
const MARKER_RE = /(test|staging|local|scratch)/i;
const PRODUCTION_RE = /(^|[^a-z])(prod|production|live)([^a-z]|$)/i;
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

export class UnsafeTargetError extends Error {
  override readonly name = 'UnsafeTargetError';
}

/** URL with user and password removed (safe for logs and manifests). */
export function redactUrl(raw: string): string {
  try {
    const u = new URL(raw);
    u.username = '';
    u.password = '';
    u.search = '';
    return u.toString();
  } catch {
    return '<unparseable url>';
  }
}

function hostLabels(host: string): string[] {
  return host.toLowerCase().split('.').filter(Boolean);
}

export interface TargetCheck {
  ok: boolean;
  reason: string;
}

export function checkDatabaseUrl(raw: string | undefined): TargetCheck {
  if (!raw) return { ok: false, reason: 'no database URL given (DATABASE_URL or --database-url)' };
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return { ok: false, reason: 'database URL is not a valid URL' };
  }
  if (!/^postgres(ql)?:$/.test(u.protocol)) {
    return { ok: false, reason: 'database URL must use postgres:// or postgresql://' };
  }
  const database = decodeURIComponent(u.pathname.replace(/^\//, ''));
  // libpq allows host in the query string (?host=/tmp); include it so a socket path is judged too.
  const host = (u.hostname || u.searchParams.get('host') || '').toLowerCase();
  if (!database) return { ok: false, reason: 'database URL names no database' };
  if (PRODUCTION_RE.test(database) || hostLabels(host).some((l) => PRODUCTION_RE.test(l))) {
    return { ok: false, reason: `target ${redactUrl(raw)} looks like production` };
  }
  if (MARKER_RE.test(database))
    return { ok: true, reason: `database name "${database}" is marked` };
  const markedLabel = hostLabels(host).find((l) => l !== 'localhost' && MARKER_RE.test(l));
  if (markedLabel) return { ok: true, reason: `host label "${markedLabel}" is marked` };
  return {
    ok: false,
    reason:
      `database "${database}" on ${host || 'default host'} carries no environment marker ` +
      `(${ENV_MARKERS.join('|')}); refusing to write synthetic data to a database that may be production`,
  };
}

export function checkApiUrl(raw: string | undefined): TargetCheck {
  if (!raw) return { ok: false, reason: 'no API URL given (--api-url)' };
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return { ok: false, reason: 'API URL is not a valid URL' };
  }
  const host = u.hostname.toLowerCase();
  if (hostLabels(host).some((l) => PRODUCTION_RE.test(l))) {
    return { ok: false, reason: `API ${redactUrl(raw)} looks like production` };
  }
  if (LOOPBACK_HOSTS.has(host)) return { ok: true, reason: 'loopback API' };
  const markedLabel = hostLabels(host).find((l) => MARKER_RE.test(l));
  if (markedLabel) return { ok: true, reason: `host label "${markedLabel}" is marked` };
  return {
    ok: false,
    reason: `API host ${host} carries no environment marker (${ENV_MARKERS.join('|')}) and is not loopback`,
  };
}

/** Throw unless every given target is a marked non-production environment. */
export function assertSafeTarget(
  targets: { databaseUrl?: string | undefined; apiUrl?: string | undefined },
  env: NodeJS.ProcessEnv = process.env,
): void {
  if (env.NODE_ENV === 'production') {
    throw new UnsafeTargetError(
      'NODE_ENV=production: synthetic data tools never run in production',
    );
  }
  if (targets.databaseUrl === undefined && targets.apiUrl === undefined) {
    throw new UnsafeTargetError('no target given');
  }
  if (targets.databaseUrl !== undefined) {
    const c = checkDatabaseUrl(targets.databaseUrl);
    if (!c.ok) throw new UnsafeTargetError(c.reason);
  }
  if (targets.apiUrl !== undefined) {
    const c = checkApiUrl(targets.apiUrl);
    if (!c.ok) throw new UnsafeTargetError(c.reason);
  }
}
