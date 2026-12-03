/**
 * `pnpm --filter @bkl/api migrate` - apply pending migrations with the owner connection
 * (DATABASE_MIGRATION_URL, falling back to DATABASE_URL). Exit code 1 on any error.
 */
import { migrate, MigrationError } from './migrate.ts';

async function main(): Promise<void> {
  const connectionString = process.env.DATABASE_MIGRATION_URL || process.env.DATABASE_URL;
  if (!connectionString) {
    console.error('DATABASE_MIGRATION_URL or DATABASE_URL must be set');
    process.exit(1);
  }
  const appLoginUser = process.env.DATABASE_APP_LOGIN_USER || undefined;
  const result = await migrate({
    connectionString,
    appLoginUser,
    log: (m) => console.warn(`[migrate] ${m}`),
  });
  console.warn(
    `[migrate] done: ${result.applied.length} applied, ${result.skipped.length} already applied`,
  );
}

main().catch((err: unknown) => {
  console.error(err instanceof MigrationError ? err.message : err);
  process.exit(1);
});
