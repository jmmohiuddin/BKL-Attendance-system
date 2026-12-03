/**
 * Write apps/api/openapi.json from the route schemas (IMP-004, API-001). No database connection is
 * opened: the app is built with a lazy pool and closed without serving requests.
 *
 *   pnpm --filter @bkl/api openapi:generate          # write the file
 *   pnpm --filter @bkl/api openapi:generate --check  # exit 1 when the committed file is stale
 */
import { randomBytes } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildApp } from '../app.ts';
import { loadConfig } from '../config.ts';

const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '../../openapi.json');

async function main(): Promise<number> {
  const secret = () => randomBytes(32).toString('base64');
  // Only route schemas matter here; connection strings are never used (pg pools connect lazily).
  const config = loadConfig({
    NODE_ENV: 'development',
    BASE_URL: process.env.OPENAPI_SERVER_URL ?? 'https://attendance.invalid',
    DATABASE_URL: 'postgres://openapi-generator@127.0.0.1:1/none',
    SESSION_SECRET: secret(),
    CREDENTIAL_PEPPER: secret(),
    DATA_ENCRYPTION_KEY: secret(),
    LOG_LEVEL: 'silent',
    JOBS_ENABLED: 'false',
  });
  const app = await buildApp({ config, logger: false });
  await app.ready();
  const spec = app.swagger();
  await app.close();
  const text = `${JSON.stringify(spec, null, 2)}\n`;
  if (process.argv.includes('--check')) {
    const current = await readFile(OUT, 'utf8').catch(() => '');
    if (current !== text) {
      console.error('openapi.json is out of date; run pnpm --filter @bkl/api openapi:generate');
      return 1;
    }
    console.warn('openapi.json is up to date');
    return 0;
  }
  await writeFile(OUT, text);
  console.warn(`wrote ${OUT}`);
  return 0;
}

main()
  .then((code) => process.exit(code))
  .catch((err: unknown) => {
    console.error(err);
    process.exit(1);
  });
