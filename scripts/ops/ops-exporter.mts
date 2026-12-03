/**
 * BKL ops exporter (WP-I3 / WP-H5): publishes database-derived operational and security signals for
 * the node_exporter textfile collector, to complement the API's own /api/v1/ops/metrics.
 *
 *   node scripts/ops/ops-exporter.mts --database-url postgres://bkl_monitor@db/bkl \
 *     --metrics-file /var/lib/node_exporter/textfile/bkl_ops.prom \
 *     [--station-manifest infra/release/station-versions.json] [--loop --interval-s 60]
 *
 * Published (labels never carry personal data - center codes, attention kinds, audit action names
 * and station device ids only):
 *   bkl_attention_open{center,kind}                 open needs-attention items raised by the API's
 *                                                   station watch / ledger (NFR-104..NFR-106)
 *   bkl_station_heartbeat_age_seconds{center,device}
 *   bkl_station_oldest_unsent_age_seconds{center,device}   (from the last heartbeat)
 *   bkl_station_persistence_granted{center,device}
 *   bkl_station_version_supported{center,device,version}  (NFR-094, with --station-manifest)
 *   bkl_security_events{action,window}              audit_event counts over 10m / 1h / 24h windows
 *                                                   (SEC-028, SEC-044)
 *   bkl_ops_exporter_last_success_timestamp_seconds, bkl_ops_exporter_duration_seconds,
 *   bkl_ops_exporter_up
 *
 * Runs with a read-only login (infra/monitoring/sql/monitor-role.sql) inside an all-centers read
 * transaction, so row-level security sees every center. The connection string is never printed.
 * Exit codes (single run): 0 ok, 1 query failed (metrics still written with up=0), 2 usage error.
 */
import { setTimeout as sleep } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { Db } from '../../apps/api/src/core/db/pool.ts';
import { SYSTEM_SCOPE, withReadTransaction } from '../../apps/api/src/core/db/tx.ts';
import { TextfileWriter } from './lib/prom-textfile.mts';
import { isSupported, loadManifest, type StationManifest } from './lib/station-manifest.mts';

/** Audit actions that matter for security review (DOC-024 §8, SEC-028, SEC-044). */
export const SECURITY_ACTIONS = [
  'auth.sign_in_failed',
  'auth.mfa_failed',
  'auth.account_locked',
  'auth.password_change_failed',
  'break_glass.activated',
  'break_glass.revoked',
  'audit.chain_alert',
  'audit.exported',
  'user.role_granted',
  'user.role_ended',
  'user.bootstrap_admin_created',
  'export.created',
  'export.downloaded',
  'privacy.access_exported',
  'credential.revealed',
  'device.pairing_failed',
  'device.revoked',
  'scan.event_id_conflict',
  'settings.changed',
  'period.unlocked',
] as const;

const WINDOWS = [
  ['10m', '10 minutes'],
  ['1h', '1 hour'],
  ['24h', '24 hours'],
] as const;

interface StationRow {
  center_code: string;
  device_id: string;
  heartbeat_age: number | null;
  unsent_age: number | null;
  persistence_granted: boolean | null;
  app_version: string | null;
}

export async function collect(
  db: Db,
  manifest: StationManifest | null,
  out: TextfileWriter,
): Promise<void> {
  await withReadTransaction(db, SYSTEM_SCOPE, async (tx) => {
    const attention = await tx.query<{ center_code: string; kind: string; n: number }>(
      `SELECT c.center_code, a.kind, count(*)::int AS n
         FROM attention_item a JOIN center c ON c.center_id = a.center_id
        WHERE a.status IN ('open', 'acknowledged')
        GROUP BY c.center_code, a.kind ORDER BY c.center_code, a.kind`,
    );
    out.header(
      'bkl_attention_open',
      'gauge',
      'Open or acknowledged needs-attention items by center and kind.',
    );
    for (const r of attention.rows) {
      out.sample('bkl_attention_open', { center: r.center_code, kind: r.kind }, r.n);
    }

    const stations = await tx.query<StationRow>(
      `SELECT c.center_code, d.device_id::text AS device_id,
              extract(epoch FROM now() - d.last_seen_at)::float8 AS heartbeat_age,
              CASE WHEN coalesce(d.queue_depth, 0) > 0 AND d.oldest_queued_at IS NOT NULL
                   THEN extract(epoch FROM now() - d.oldest_queued_at)::float8 ELSE 0 END AS unsent_age,
              d.persistence_granted, d.app_version
         FROM device d JOIN center c ON c.center_id = d.center_id
        WHERE d.status = 'active' AND c.status = 'active'
        ORDER BY c.center_code, d.device_id`,
    );
    out.header(
      'bkl_station_heartbeat_age_seconds',
      'gauge',
      'Seconds since the station last sent a heartbeat (-1 = never).',
    );
    out.header(
      'bkl_station_oldest_unsent_age_seconds',
      'gauge',
      'Age of the oldest scan queued on the station at its last heartbeat (0 = none).',
    );
    out.header(
      'bkl_station_persistence_granted',
      'gauge',
      '1 when the browser granted persistent storage, 0 when refused (absent = unknown).',
    );
    if (manifest) {
      out.header(
        'bkl_station_version_supported',
        'gauge',
        '1 when the station version is at or above min_supported in the version manifest.',
      );
    }
    for (const s of stations.rows) {
      const labels = { center: s.center_code, device: s.device_id };
      out.sample('bkl_station_heartbeat_age_seconds', labels, s.heartbeat_age ?? -1);
      out.sample('bkl_station_oldest_unsent_age_seconds', labels, s.unsent_age ?? 0);
      if (s.persistence_granted !== null) {
        out.sample('bkl_station_persistence_granted', labels, s.persistence_granted ? 1 : 0);
      }
      if (manifest && s.app_version !== null) {
        out.sample(
          'bkl_station_version_supported',
          { ...labels, version: s.app_version.slice(0, 40) },
          isSupported(manifest, s.app_version) ? 1 : 0,
        );
      }
    }

    out.header(
      'bkl_security_events',
      'gauge',
      'Security-relevant audit events in the trailing window, by action.',
    );
    for (const [label, interval] of WINDOWS) {
      const res = await tx.query<{ action: string; n: number }>(
        `SELECT a.action, count(e.audit_id)::int AS n
           FROM unnest($1::text[]) AS a(action)
           LEFT JOIN audit_event e
             ON e.action = a.action AND e.occurred_at > now() - $2::interval
          GROUP BY a.action ORDER BY a.action`,
        [SECURITY_ACTIONS, interval],
      );
      for (const r of res.rows)
        out.sample('bkl_security_events', { action: r.action, window: label }, r.n);
    }
  });
}

async function runOnce(
  db: Db,
  manifestPath: string | undefined,
  metricsFile: string | undefined,
): Promise<boolean> {
  const started = Date.now();
  const out = new TextfileWriter();
  let ok = true;
  try {
    const manifest = manifestPath ? await loadManifest(manifestPath) : null;
    await collect(db, manifest, out);
  } catch (err) {
    ok = false;
    console.error(`ops exporter: collection failed: ${(err as Error).message}`);
  }
  const now = Math.floor(Date.now() / 1000);
  out.header('bkl_ops_exporter_up', 'gauge', '1 when the last collection succeeded.');
  out.sample('bkl_ops_exporter_up', {}, ok ? 1 : 0);
  out.header('bkl_ops_exporter_duration_seconds', 'gauge', 'Duration of the last collection.');
  out.sample('bkl_ops_exporter_duration_seconds', {}, (Date.now() - started) / 1000);
  if (ok) {
    out.header(
      'bkl_ops_exporter_last_success_timestamp_seconds',
      'gauge',
      'Unix time of the last successful collection.',
    );
    out.sample('bkl_ops_exporter_last_success_timestamp_seconds', {}, now);
  }
  if (metricsFile) await out.write(metricsFile);
  else process.stdout.write(out.toString());
  return ok;
}

async function main(): Promise<number> {
  const { values } = parseArgs({
    options: {
      'database-url': { type: 'string' },
      'metrics-file': { type: 'string' },
      'station-manifest': { type: 'string' },
      loop: { type: 'boolean', default: false },
      'interval-s': { type: 'string', default: '60' },
    },
  });
  const url = values['database-url'] ?? process.env.BKL_MONITOR_DATABASE_URL;
  if (!url) {
    console.error(
      'usage: ops-exporter.mts --database-url <url> [--metrics-file f] [--station-manifest f] [--loop]',
    );
    return 2;
  }
  const interval = Math.max(15, Number(values['interval-s']) || 60) * 1000;
  const db = new Db({
    connectionString: url,
    appRole: null,
    max: 1,
    applicationName: 'bkl-ops-exporter',
    statementTimeoutMs: 30_000,
  });
  let stop = false;
  for (const sig of ['SIGINT', 'SIGTERM'] as const) process.once(sig, () => (stop = true));
  try {
    if (!values.loop)
      return (await runOnce(db, values['station-manifest'], values['metrics-file'])) ? 0 : 1;
    while (!stop) {
      const t = Date.now();
      await runOnce(db, values['station-manifest'], values['metrics-file']);
      const wait = interval - (Date.now() - t);
      if (wait > 0 && !stop) await sleep(wait);
    }
    return 0;
  } finally {
    await db.close();
  }
}

main().then(
  (code) => process.exit(code),
  (err: unknown) => {
    console.error(`ops exporter error: ${(err as Error).message}`);
    process.exit(2);
  },
);
