/**
 * Station version manifest tool (WP-I4: NFR-094, OPS-015).
 *
 *   node scripts/ops/station-manifest.mts check [--manifest infra/release/station-versions.json]
 *       [--operating-hours 08:00-21:00]
 *   node scripts/ops/station-manifest.mts supported --version 0.1.0   (exit 0 supported, 1 not)
 *
 * `check` runs in CI on every change; `supported` lets the release runbook confirm a build.
 */
import { parseArgs } from 'node:util';
import { isSupported, loadManifest, validateManifest } from './lib/station-manifest.mts';

async function main(): Promise<number> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      manifest: { type: 'string', default: 'infra/release/station-versions.json' },
      'operating-hours': { type: 'string', default: '08:00-21:00' },
      version: { type: 'string' },
    },
  });
  const command = positionals[0];
  const manifest = await loadManifest(values.manifest ?? 'infra/release/station-versions.json');
  if (command === 'check') {
    const errors = validateManifest(manifest, values['operating-hours']);
    for (const e of errors) console.error(`station manifest: ${e}`);
    if (errors.length === 0) {
      console.warn(
        `station manifest OK: stable ${manifest.channels.stable.version}, pilot ${manifest.channels.pilot.version}, min_supported ${manifest.min_supported}`,
      );
    }
    return errors.length === 0 ? 0 : 1;
  }
  if (command === 'supported') {
    if (!values.version) {
      console.error('usage: station-manifest.mts supported --version X.Y.Z');
      return 2;
    }
    const ok = isSupported(manifest, values.version);
    console.warn(
      `${values.version} is ${ok ? '' : 'NOT '}supported (min_supported ${manifest.min_supported})`,
    );
    return ok ? 0 : 1;
  }
  console.error('usage: station-manifest.mts check|supported [--manifest path]');
  return 2;
}

main().then(
  (code) => process.exit(code),
  (err: unknown) => {
    console.error(`station manifest error: ${(err as Error).message}`);
    process.exit(2);
  },
);
