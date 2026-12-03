// Environment files match the API configuration (R-2 env vars, OPS-012, SEC-022; WP-I1 ops checks).
//
//   node --test infra/compose/tests/*.test.mts
//
// Runs a COPY of infra/compose/generate-secrets.sh in a temporary folder (never writes into the
// repository) and checks that what it writes, and .env.example, agree with `envSchema` in
// apps/api/src/config.ts: every variable is documented, the generated api.env loads through
// loadConfig in both environments, the pool budgets (R-2) and the scrape token are present, the key
// rotation window variables stay unset, and the owner connection stays out of api.env.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { ConfigError, envSchema, loadConfig } from '../../../apps/api/src/config.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../../..');
const GENERATOR = join(ROOT, 'infra/compose/generate-secrets.sh');

/** KEY=VALUE lines of an env file (comments and blank lines skipped; no quoting, like compose). */
type EnvMap = Record<string, string>;

function parseEnv(text: string): EnvMap {
  const out: EnvMap = {};
  for (const line of text.split('\n')) {
    const m = /^([A-Z][A-Z0-9_]*)=(.*)$/.exec(line);
    if (m?.[1] !== undefined) out[m[1]] = m[2] ?? '';
  }
  return out;
}
/** Names mentioned as `KEY=` or commented `# KEY=` / `#KEY=`. */
function mentioned(text: string): Set<string> {
  return new Set([...text.matchAll(/^#?\s?([A-Z][A-Z0-9_]*)=/gm)].map((m) => m[1] ?? ''));
}

interface Generated {
  dir: string;
  apiText: string;
  api: EnvMap;
  migrate: EnvMap;
}

let work = '';
const generated: Record<'local' | 'staging', Generated> = {} as Record<
  'local' | 'staging',
  Generated
>;

function generate(env: string, args: string[] = []) {
  return spawnSync('bash', [join(work, 'generate-secrets.sh'), env, ...args], {
    encoding: 'utf8',
  });
}

before(() => {
  work = mkdtempSync(join(tmpdir(), 'bkl-env-files-'));
  copyFileSync(GENERATOR, join(work, 'generate-secrets.sh'));
  const envs: Array<['local' | 'staging', string[]]> = [
    ['local', []],
    ['staging', ['--domain', 'staging.invalid', '--acme-email', 'ops@staging.invalid']],
  ];
  for (const [env, args] of envs) {
    const r = generate(env, args);
    assert.equal(r.status, 0, r.stderr);
    const dir = join(work, 'secrets', env);
    generated[env] = {
      dir,
      apiText: readFileSync(join(dir, 'api.env'), 'utf8'),
      api: parseEnv(readFileSync(join(dir, 'api.env'), 'utf8')),
      migrate: parseEnv(readFileSync(join(dir, 'migrate.env'), 'utf8')),
    };
  }
});

after(() => {
  if (work) rmSync(work, { recursive: true, force: true });
});

void describe('R-2 environment variables in every environment file', () => {
  void it('R-2 SEC-022 .env.example names every envSchema variable', () => {
    const example = mentioned(readFileSync(join(ROOT, '.env.example'), 'utf8'));
    const missing = Object.keys(envSchema.shape).filter((k) => !example.has(k));
    assert.deepEqual(missing, []);
    for (const k of ['OPS_METRICS_TOKEN', 'JOBS_ENABLED']) assert.ok(example.has(k), k);
  });

  void it('R-2 SEC-022 .env.example placeholders are refused by loadConfig without echoing them', () => {
    const text = readFileSync(join(ROOT, '.env.example'), 'utf8');
    const env = parseEnv(text);
    assert.throws(
      () => loadConfig(env),
      (err: unknown) => {
        assert.ok(err instanceof ConfigError);
        assert.match(err.message, /SESSION_SECRET: placeholder value/);
        assert.doesNotMatch(err.message, new RegExp((env.SESSION_SECRET ?? 'x').slice(0, 20)));
        return true;
      },
    );
  });

  for (const name of ['local', 'staging'] as const) {
    void it(`R-2 OPS-012 generated ${name} api.env loads through loadConfig with the pool budgets`, () => {
      const { api } = generated[name];
      const c = loadConfig(api);
      assert.equal(c.isProduction, name === 'staging');
      assert.equal(api.DATABASE_POOL_ACQUIRE_TIMEOUT_MS, '10000');
      assert.equal(api.DATABASE_POOL_READ_ACQUIRE_TIMEOUT_MS, '3000');
      assert.equal(c.database.acquireTimeoutMs, 10_000);
      assert.equal(c.database.readAcquireTimeoutMs, 3_000);
      assert.equal(c.database.appRole, 'bkl_app');
      assert.equal(c.jobsEnabled, true);
      if (name === 'staging') assert.equal(c.baseUrl, 'https://staging.invalid');
    });

    void it(`R-2 SEC-022 generated ${name} api.env: scrape token, rotation window unset, no owner connection`, () => {
      const { api, apiText, dir, migrate } = generated[name];
      // OPS_METRICS_TOKEN: at least 32 characters (shorter is ignored by the API) and the same value
      // Prometheus reads from the metrics_token secret.
      assert.ok((api.OPS_METRICS_TOKEN ?? '').length >= 32);
      assert.equal(readFileSync(join(dir, 'metrics_token'), 'utf8'), api.OPS_METRICS_TOKEN);
      // Rotation window variables are documented (commented) but not set.
      assert.match(apiText, /^#CREDENTIAL_PEPPER_PREVIOUS=$/m);
      assert.match(apiText, /^#DATA_ENCRYPTION_KEY_PREVIOUS=$/m);
      assert.equal(api.CREDENTIAL_PEPPER_PREVIOUS, undefined);
      assert.equal(api.DATA_ENCRYPTION_KEY_PREVIOUS, undefined);
      // The API runs as bkl_api; the owner URL lives only in migrate.env.
      assert.equal(api.DATABASE_MIGRATION_URL, undefined);
      assert.match(api.DATABASE_URL ?? '', /^postgres:\/\/bkl_api:/);
      assert.match(migrate.DATABASE_MIGRATION_URL ?? '', /^postgres:\/\/bkl_owner:/);
      // Secrets are unique per generated environment and never shared with the owner job file.
      for (const k of ['SESSION_SECRET', 'CREDENTIAL_PEPPER', 'DATA_ENCRYPTION_KEY']) {
        assert.equal(migrate[k], undefined, k);
      }
      for (const f of ['api.env', 'migrate.env']) {
        assert.equal(
          statSync(join(dir, f)).mode & 0o077,
          0,
          `${f} must not be group/world readable`,
        );
      }
    });
  }

  void it('R-2 the one-off owner jobs get what they need: audit-chains from migrate.env, rotate-keys from api.env + owner URL', () => {
    const { api, migrate } = generated.staging;
    // audit-chains reads only DATABASE_MIGRATION_URL (fallback DATABASE_URL).
    assert.ok(migrate.DATABASE_MIGRATION_URL);
    // rotate-keys validates the API environment; migrate.env alone is not enough (documented).
    assert.throws(() => loadConfig(migrate), /SESSION_SECRET/);
    const c = loadConfig({ ...api, DATABASE_MIGRATION_URL: migrate.DATABASE_MIGRATION_URL });
    assert.equal(c.database.migrationUrl, migrate.DATABASE_MIGRATION_URL);
  });

  void it('R-2 generated secrets differ between environments and the generator never overwrites', () => {
    assert.notEqual(generated.local.api.SESSION_SECRET, generated.staging.api.SESSION_SECRET);
    assert.notEqual(generated.local.api.OPS_METRICS_TOKEN, generated.staging.api.OPS_METRICS_TOKEN);
    const before = readFileSync(join(generated.local.dir, 'api.env'), 'utf8');
    const r = generate('local');
    assert.equal(r.status, 1);
    assert.match(r.stderr, /refusing to overwrite/);
    assert.equal(readFileSync(join(generated.local.dir, 'api.env'), 'utf8'), before);
  });
});
