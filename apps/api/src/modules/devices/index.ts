import type { FastifyPluginAsync } from 'fastify';
import type { AppServices } from '../../core/services.ts';
import type { ModuleDefinition } from '../registry.ts';
import { deviceRoutes } from './routes.ts';
import { runStationWatch } from './watch.ts';

/**
 * Module 'devices' (WP-C8): station enrolment and pairing, credential rotation, revoke / replace,
 * heartbeat, roster, honest readiness and the station watch (silence, not connected, unsent,
 * storage and scanner alerts into the needs-attention queue).
 */
export const STATION_WATCH_JOB = 'devices.station_watch';
export const STATION_WATCH_EVERY_S = 30;

const plugin: FastifyPluginAsync = (app) => {
  deviceRoutes(app);
  return Promise.resolve();
};

function registerDeviceJobs(services: AppServices): void {
  const { db, settings, jobs, scheduler } = services;
  jobs.register(STATION_WATCH_JOB, async ({ log }) => {
    const r = await runStationWatch(db, settings, log);
    return { ...r };
  });
  scheduler.add({
    kind: 'interval',
    name: 'devices-station-watch',
    jobName: STATION_WATCH_JOB,
    everySeconds: STATION_WATCH_EVERY_S,
  });
}

export const devicesModule: ModuleDefinition = {
  name: 'devices',
  plugin,
  registerJobs: registerDeviceJobs,
};
