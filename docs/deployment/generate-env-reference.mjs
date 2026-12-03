#!/usr/bin/env node
/**
 * Generate docs/deployment/environment-variables.md (WP-J3: "env vars table generated from
 * config.ts").
 *
 *   node docs/deployment/generate-env-reference.mjs           # write the file
 *   node docs/deployment/generate-env-reference.mjs --check   # exit 1 when it is stale
 *
 * The API variables, their requiredness, defaults and allowed values come from `envSchema` in
 * apps/api/src/config.ts. The other variables are found by scanning apps/api/src and scripts/ops for
 * `env.NAME` reads. Only the plain-language descriptions are written here. The script fails when a
 * variable has no description, or a description names a variable that is no longer read.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const API = join(ROOT, 'apps/api');
const OUT = join(HERE, 'environment-variables.md');

/** envSchema keys -> [description, secret?]. */
const API_VARS = {
  NODE_ENV: [
    '`production` on every server. It enables the production checks (https `BASE_URL`, Secure cookies, Swagger UI off).',
  ],
  PORT: ['TCP port the API listens on.'],
  HOST: [
    'Address the API binds to. Behind the edge proxy keep `0.0.0.0` inside the container network.',
  ],
  LOG_LEVEL: ['Log level of the structured JSON logs.'],
  BASE_URL: [
    'Public origin, for example `https://attendance.example.org`. Must be https in production. It is used for problem `type` URIs, the cookie `Secure` flag and the OpenAPI server.',
  ],
  TRUST_PROXY: [
    'Trust `X-Forwarded-*` from the edge proxy: `true`, a hop count, or a comma-separated list of addresses or CIDRs. Set it behind Caddy, or rate limits and logs see only the proxy address.',
  ],
  DATABASE_URL: [
    'Runtime connection, using the API login (for example `bkl_api`), which must be a member of `bkl_app`.',
    true,
  ],
  DATABASE_APP_ROLE: [
    'Role assumed with `SET ROLE` on every pooled connection, so row-level security applies. Empty only for diagnostics.',
  ],
  DATABASE_MIGRATION_URL: [
    'Owner connection (for example `bkl_owner`, CREATEROLE). Falls back to `DATABASE_URL`. Used by the migration runner and the one-off jobs `audit-chains` and `rotate-keys` ([deployment guide](README.md#audit-chains-per-center-hash-chains)). The API process opens it only for retention purges, so set it on the API only when the setting `retention_purge_enabled` is on.',
    true,
  ],
  DATABASE_APP_LOGIN_USER: [
    'Login that the migration runner grants `bkl_app` to (for example `bkl_api`).',
  ],
  DATABASE_POOL_MAX: ['Maximum database connections per API process.'],
  DATABASE_POOL_ACQUIRE_TIMEOUT_MS: [
    'Longest wait, in milliseconds, for a pooled database connection (including opening one) on scans, offline sync, other writes and background jobs. When it runs out the request is answered 503 with `Retry-After` and the station keeps the scan queued. Keep it well below the station and edge-proxy request timeouts.',
  ],
  DATABASE_POOL_READ_ACQUIRE_TIMEOUT_MS: [
    'Wait, in milliseconds, for a pooled database connection on interactive reads (GET and HEAD: Today, present list, history, reports). Shorter than the write value so staff screens answer 503 with `Retry-After` quickly when the pool is exhausted or the database is unreachable, instead of hanging. Never above `DATABASE_POOL_ACQUIRE_TIMEOUT_MS` (capped).',
  ],
  DATABASE_URL_TEST: [
    'Development only: a server on which the integration tests create throw-away databases. Never set it on servers.',
    true,
  ],
  SESSION_SECRET: [
    'At least 32 random bytes, base64. Signs CSRF tokens and other server-side MACs. Rotating it signs everyone out.',
    true,
  ],
  CREDENTIAL_PEPPER: [
    'At least 32 random bytes, base64. HMAC pepper for student code hashes; it is never stored in the database. Rotate it with the re-key job ([runbook](../runbooks/README.md#key-and-pepper-rotation)).',
    true,
  ],
  DATA_ENCRYPTION_KEY: [
    'Exactly 32 random bytes, base64. AES-256-GCM key for stored code values and MFA secrets. Losing it makes them unreadable; back it up with the key holders. Rotate it with the re-key job ([runbook](../runbooks/README.md#key-and-pepper-rotation)).',
    true,
  ],
  CREDENTIAL_PEPPER_PREVIOUS: [
    'Only during a pepper rotation: the pepper being replaced, so that code lookups still find codes the re-key job has not reached. Remove it after the rotation is verified and the grace period has passed ([runbook](../runbooks/README.md#key-and-pepper-rotation)).',
    true,
  ],
  DATA_ENCRYPTION_KEY_PREVIOUS: [
    'Only during a data key rotation: the key being replaced (exactly 32 bytes, base64), so that values not yet re-encrypted stay readable. Remove it after the rotation is verified ([runbook](../runbooks/README.md#key-and-pepper-rotation)).',
    true,
  ],
  API_DOCS_IN_PRODUCTION: [
    'Swagger UI at `/api/docs` in production, only for signed-in users with `ops.read`. Off by default.',
  ],
  JOBS_ENABLED: [
    'Run the background jobs (day close, sweeps, digests, retention, station watch) in this process. Jobs are coordinated through the database, so several API processes may keep this on.',
  ],
  BACKUP_S3_BUCKET: [
    'Not read by the API. Used by the backup container ([backup](../ops/backup/README.md)).',
  ],
  BACKUP_S3_REGION: ['Not read by the API. Used by the backup container.'],
  BACKUP_ENCRYPTION_RECIPIENT: [
    'Not read by the API. Used by the backup container (public key of the backup encryption).',
  ],
  BACKUP_RETENTION_DAILY: ['Not read by the API. Used by the backup retention script.'],
};

/** Variables read outside envSchema -> [where, description, secret?]. */
const OTHER_VARS = {
  OPS_METRICS_TOKEN: [
    'API',
    'At least 32 characters. A Prometheus scraper presenting `Authorization: Bearer <token>` may read `/api/v1/ops/metrics`. Unset or shorter: only signed-in staff with `ops.read` may.',
    true,
  ],
  APP_VERSION: [
    'API',
    'Release version reported by `/api/v1/ops/version`. Set in the image at build time.',
  ],
  GIT_COMMIT: ['API', 'Commit reported by `/api/v1/ops/version`. Set in the image at build time.'],
  npm_package_version: [
    'API',
    'Set by pnpm when the API is started through a package script; takes precedence over `APP_VERSION`.',
  ],
  BOOTSTRAP_ADMIN_LOGIN: ['bootstrap:admin', 'Login of the first HQ Administrator (or `--login`).'],
  BOOTSTRAP_ADMIN_DISPLAY_NAME: [
    'bootstrap:admin',
    'Display name of the first HQ Administrator (or `--display-name`).',
  ],
  BOOTSTRAP_ADMIN_PASSWORD: [
    'bootstrap:admin',
    'Initial password. When unset it is read from standard input. Remove it from the environment after use.',
    true,
  ],
  OPENAPI_SERVER_URL: [
    'openapi:generate',
    'Server URL written into `openapi.json`. Leave unset so the committed file stays stable.',
  ],
  BKL_TEST_NS: [
    'tests',
    'Development only: namespace of the throw-away test databases, so parallel test runs do not collide.',
  ],
  BKL_VERIFY_DATABASE_URL: [
    'scripts/ops/verify-audit-chain.mts',
    'Read-only connection for the daily audit chain check (or `--database-url`).',
    true,
  ],
  BKL_MONITOR_DATABASE_URL: [
    'scripts/ops/ops-exporter.mts',
    'Monitoring connection of the ops exporter (or `--database-url`).',
    true,
  ],
  BKL_SYNTHETIC_BASE_URL: [
    'scripts/ops/synthetic-check.mts',
    'Public URL probed by the synthetic check.',
  ],
  BKL_SYNTHETIC_DEVICE_ID: ['scripts/ops/synthetic-check.mts', 'Station id of the probe station.'],
  BKL_SYNTHETIC_DEVICE_TOKEN_FILE: [
    'scripts/ops/synthetic-check.mts',
    'File holding the probe station credential.',
    true,
  ],
  BKL_SYNTHETIC_TEST_CARD_FILE: [
    'scripts/ops/synthetic-check.mts',
    'File holding the test-card value scanned by the probe.',
    true,
  ],
  BKL_SYNTHETIC_HOURS: [
    'scripts/ops/synthetic-check.mts',
    'Hours in which the probe scans the test card.',
  ],
  BKL_SYNTHETIC_METRICS_FILE: [
    'scripts/ops/synthetic-check.mts',
    'Textfile-collector output of the probe.',
  ],
};

/** Defaults applied by a transform, which JSON Schema cannot express. */
const IMPLIED_DEFAULTS = {
  TRUST_PROXY: 'off',
  API_DOCS_IN_PRODUCTION: 'off',
  JOBS_ENABLED: 'on',
  DATABASE_MIGRATION_URL: '`DATABASE_URL`',
};

/** Process-level variables that are not configuration. */
const IGNORED = new Set(['PATH', 'HOME', 'CI']);

const cell = (s) => String(s).replace(/\|/g, '\\|').replace(/\n/g, ' ');

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      if (name !== 'node_modules' && name !== 'tests') walk(full, out);
    } else if (/\.(ts|mts)$/.test(name) && !/\.test\.[cm]?ts$/.test(name)) out.push(full);
  }
  return out;
}

/** name -> files reading it, outside envSchema. */
function scanReads() {
  const reads = new Map();
  for (const file of [...walk(join(API, 'src')), ...walk(join(ROOT, 'scripts/ops'))]) {
    if (file.endsWith(join('src', 'config.ts'))) {
      // config.ts reads its schema keys through envSchema; only the extra reads matter here.
      const text = readFileSync(file, 'utf8').split('export interface AppConfig')[1] ?? '';
      for (const m of text.matchAll(/\benv\.([A-Za-z_][A-Za-z0-9_]*)/g)) add(reads, m[1], file);
      continue;
    }
    const text = readFileSync(file, 'utf8');
    for (const m of text.matchAll(/\benv\.([A-Z][A-Z0-9_]*)\b/g)) add(reads, m[1], file);
  }
  return reads;
}

function add(map, name, file) {
  if (IGNORED.has(name)) return;
  if (!map.has(name)) map.set(name, new Set());
  map.get(name).add(relative(ROOT, file));
}

function describeSchema(js) {
  if (js.enum)
    return js.enum
      .filter((v) => v !== '')
      .map((v) => `\`${v}\``)
      .join(', ');
  if (js.anyOf) return js.anyOf.map(describeSchema).filter(Boolean).join(' or ');
  if (js.type === 'integer' || js.type === 'number') {
    const max = js.maximum >= Number.MAX_SAFE_INTEGER ? undefined : js.maximum;
    return max !== undefined ? `${js.minimum} to ${max}` : `≥ ${js.minimum}`;
  }
  if (js.format === 'uri') return 'URL';
  if (js.pattern) return 'role name';
  if (js.const === '') return '';
  return 'text';
}

export async function render() {
  const requireApi = createRequire(join(API, 'package.json'));
  const { z } = await import(pathToFileURL(requireApi.resolve('zod')).href);
  const { envSchema } = await import(pathToFileURL(join(API, 'src/config.ts')).href);
  const js = z.toJSONSchema(envSchema, { io: 'input', unrepresentable: 'any' });
  const keys = Object.keys(envSchema.shape);
  const required = new Set(js.required ?? []);

  const problems = [];
  for (const k of keys) if (!API_VARS[k]) problems.push(`envSchema key ${k} has no description`);
  for (const k of Object.keys(API_VARS))
    if (!keys.includes(k)) problems.push(`${k} is not in envSchema`);
  const reads = scanReads();
  for (const [name, files] of reads) {
    if (!keys.includes(name) && !OTHER_VARS[name]) {
      problems.push(`${name} (read in ${[...files].join(', ')}) has no description`);
    }
  }
  for (const k of Object.keys(OTHER_VARS)) {
    if (!reads.has(k)) problems.push(`${k} is documented but no longer read`);
  }
  if (problems.length) {
    throw new Error(
      `environment variables and descriptions differ:\n  ${problems.join('\n  ')}\n` +
        'edit docs/deployment/generate-env-reference.mjs',
    );
  }

  const lines = [
    '# Environment variables',
    '',
    '<!-- GENERATED by docs/deployment/generate-env-reference.mjs from apps/api/src/config.ts. Do not edit by hand. -->',
    '',
    'Read the [deployment guide](README.md) first.',
    '',
    '- The API validates its variables once at start-up (`envSchema` in `apps/api/src/config.ts`).',
    '- A missing or invalid value stops the process with a message that names the variable but never',
    '  its value.',
    '- Secret values that look like placeholders (`replace`, `change-me`, `example`) are refused.',
    '- Secrets come only from the environment or the secret manager, never from files in the',
    '  repository.',
    '- `infra/compose/generate-secrets.sh` creates them for the compose environments.',
    '',
    '## API (`envSchema`)',
    '',
    '| Variable | Required | Default | Values | Secret | Description |',
    '| --- | --- | --- | --- | --- | --- |',
  ];
  for (const k of keys) {
    const p = js.properties[k] ?? {};
    const def = p.default !== undefined ? `\`${p.default}\`` : (IMPLIED_DEFAULTS[k] ?? '');
    const values = describeSchema(p);
    const [description, secret] = API_VARS[k];
    lines.push(
      `| \`${k}\` | ${required.has(k) ? 'yes' : 'no'} | ${def} | ${cell(values)} | ${secret ? 'yes' : ''} | ${cell(description)} |`,
    );
  }
  lines.push(
    '',
    'Special rules from `loadConfig`:',
    '',
    '- `BASE_URL` must start with `https://` when `NODE_ENV=production`.',
    '- `SESSION_SECRET` and `CREDENTIAL_PEPPER` must decode to at least 32 bytes.',
    '- `DATA_ENCRYPTION_KEY` must decode to exactly 32 bytes.',
    '- `API_DOCS_IN_PRODUCTION` is on only for `true` or `1`.',
    '- `JOBS_ENABLED` is on unless it is `false` or `0`.',
    '',
    '## Other variables',
    '',
    'Read outside `envSchema`, by the API itself or by the command named in the first column.',
    '',
    '| Variable | Read by | Secret | Description |',
    '| --- | --- | --- | --- |',
  );
  for (const [k, [where, description, secret]] of Object.entries(OTHER_VARS)) {
    lines.push(`| \`${k}\` | ${cell(where)} | ${secret ? 'yes' : ''} | ${cell(description)} |`);
  }
  lines.push(
    '',
    '`WEB_DIST_DIR` is set in the image but is not read by the API: the edge proxy serves the web',
    'build (see [serving the web app](README.md#serving-the-web-app-and-the-station-service-worker)).',
    'The compose files also use their own variables (`BKL_IMAGE`, `BKL_DOMAIN`, `ACME_EMAIL`); these are',
    'described in `docker-compose.staging.yml` and `infra/compose/generate-secrets.sh`.',
    '',
  );
  const text = `${lines.join('\n')}\n`;
  const prettier = await import('prettier');
  const options = (await prettier.resolveConfig(OUT)) ?? {};
  return prettier.format(text, { ...options, parser: 'markdown', filepath: OUT });
}

async function main() {
  const text = await render();
  if (process.argv.includes('--check')) {
    const current = await readFile(OUT, 'utf8').catch(() => '');
    if (current !== text) {
      console.error(
        'docs/deployment/environment-variables.md is out of date; run node docs/deployment/generate-env-reference.mjs',
      );
      return 1;
    }
    console.warn('docs/deployment/environment-variables.md is up to date');
    return 0;
  }
  await writeFile(OUT, text);
  console.warn(`wrote ${OUT}`);
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then(
    (c) => process.exit(c),
    (err) => {
      console.error(err.message ?? err);
      process.exit(1);
    },
  );
}
