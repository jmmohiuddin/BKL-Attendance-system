/**
 * Production guard for the synthetic data tools (SEC-042, TEST-016, DOC-035 §4/§8: synthetic data only
 * outside pilot and production; production data is never copied into test and test data never goes
 * into production).
 *
 * A target is accepted only when it is explicitly marked as a non-production environment:
 *  - database URL: the database name, or the host name, has one of the markers `test`, `staging`,
 *    `local`, `scratch` as a whole word (words are split at any non-letter: `bkl_test`,
 *    `bkl_scratch_perf`, `db.staging.internal`); a marker inside a longer word does not count
 *    (`bkl_attestation`, `contest`, `latest`), nor does a bare `localhost` host (a tunnel to production
 *    also looks like localhost);
 *  - API URL: the host is a loopback address, or one DNS label carries a marker;
 *  - neither may contain `prod`/`production`/`live`, and NODE_ENV must not be `production`.
 * Credentials embedded in a URL are never inspected or echoed (a password containing "test" must not
 * unlock anything, and error messages must not leak it).
 */

export const ENV_MARKERS = ['test', 'staging', 'local', 'scratch'] as const;
const MARKERS = new Set<string>(ENV_MARKERS);
const PRODUCTION_WORDS = new Set(['prod', 'production', 'prd', 'live']);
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

/** Words of a database or host name: split at every non-letter (`db-staging.int` -> db, staging, int). */
function words(name: string): string[] {
  return name
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean);
}
const isProduction = (name: string) => words(name).some((w) => PRODUCTION_WORDS.has(w));
const marker = (name: string) => words(name).find((w) => MARKERS.has(w));

/**
 * A database that tools may DROP and re-create (e2e start-up): its name has the word `scratch`.
 * `test`/`staging` are not enough: `bkl_test` is the test server's maintenance database and staging
 * holds UAT data.
 */
export function isScratchDatabase(name: string): boolean {
  return !isProduction(name) && words(name).includes('scratch');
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
  if (isProduction(database) || isProduction(host)) {
    return { ok: false, reason: `target ${redactUrl(raw)} looks like production` };
  }
  if (marker(database)) return { ok: true, reason: `database name "${database}" is marked` };
  const markedWord = marker(host);
  if (markedWord) return { ok: true, reason: `host word "${markedWord}" is marked` };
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
  if (isProduction(host)) {
    return { ok: false, reason: `API ${redactUrl(raw)} looks like production` };
  }
  if (LOOPBACK_HOSTS.has(host)) return { ok: true, reason: 'loopback API' };
  const markedWord = marker(host);
  if (markedWord) return { ok: true, reason: `host word "${markedWord}" is marked` };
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
