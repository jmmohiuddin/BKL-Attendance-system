/**
 * API process entry point: load configuration, refuse an unknown or outdated database schema,
 * start background work (live LISTEN, job workers, scheduler), listen, and shut down gracefully on
 * SIGTERM/SIGINT (in-flight requests finish; workers stop claiming jobs).
 */
import { buildApp } from './app.ts';
import { ConfigError, loadConfig } from './config.ts';
import { schemaStatus } from './core/db/migrate.ts';

async function main(): Promise<void> {
  const config = loadConfig();
  const app = await buildApp({ config });
  const { db, live, jobs, scheduler } = app.services;

  const status = await schemaStatus((sql) =>
    db.query<{ version: string; name: string; checksum: string }>(sql),
  );
  if (!status.current) {
    app.log.fatal(
      { problem: status.problem, pending: status.pending },
      'database schema is not current; run migrations',
    );
    await app.close();
    process.exit(1);
  }

  await live.start();
  if (config.jobsEnabled) {
    jobs.start();
    scheduler.start();
  }

  let closing = false;
  const shutdown = (signal: string) => {
    if (closing) return;
    closing = true;
    app.log.info({ signal }, 'shutting down');
    const timer = setTimeout(() => process.exit(1), 25_000);
    timer.unref();
    app
      .close()
      .then(() => process.exit(0))
      .catch((err: unknown) => {
        app.log.error({ err: { message: (err as Error).message } }, 'shutdown failed');
        process.exit(1);
      });
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  await app.listen({ port: config.port, host: config.host });
}

main().catch((err: unknown) => {
  if (err instanceof ConfigError) console.error(err.message);
  else console.error(err);
  process.exit(1);
});
