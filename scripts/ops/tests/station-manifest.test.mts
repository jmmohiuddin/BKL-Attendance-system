/** node --test scripts/ops/tests/*.test.mts  (WP-I4 manifest rules, NFR-094, OPS-015). */
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { TextfileWriter } from '../lib/prom-textfile.mts';
import { compareSemver, parseSemver } from '../lib/semver.mts';
import { isSupported, validateManifest, type StationManifest } from '../lib/station-manifest.mts';

const repoManifest = JSON.parse(
  readFileSync(new URL('../../../infra/release/station-versions.json', import.meta.url), 'utf8'),
) as StationManifest;

function variant(change: (m: StationManifest) => void): StationManifest {
  const m = structuredClone(repoManifest);
  change(m);
  return m;
}

void test('the committed manifest is valid', () => {
  assert.deepEqual(validateManifest(repoManifest), []);
});

void test('an update window inside operating hours is refused (OPS-015)', () => {
  const m = variant((x) => (x.update_windows = [{ days: ['mon'], from: '12:00', to: '13:00' }]));
  assert.match(validateManifest(m).join('\n'), /overlaps operating hours/);
});

void test('a window wrapping midnight that touches 08:00 is refused', () => {
  const m = variant((x) => (x.update_windows = [{ days: ['sun'], from: '22:00', to: '08:01' }]));
  assert.match(validateManifest(m).join('\n'), /overlaps operating hours/);
});

void test('min_supported newer than stable is refused (would block every station)', () => {
  const m = variant((x) => {
    x.min_supported = '9.0.0';
    x.history.push({ version: '9.0.0', released_at: '2026-12-03', channel: 'pilot', notes: 'x' });
  });
  assert.match(validateManifest(m).join('\n'), /min_supported is newer than the stable version/);
});

void test('pilot older than stable, wildcard pilot and missing history are refused', () => {
  const m = variant((x) => {
    x.channels.pilot = { version: '0.0.1', released_at: '2026-12-01', centers: ['*'] };
  });
  const errors = validateManifest(m).join('\n');
  assert.match(errors, /pilot version must not be older than stable/);
  assert.match(errors, /explicit center codes/);
  assert.match(errors, /version 0.0.1 has no history entry/);
});

void test('isSupported gates versions at min_supported; unknown versions are not supported', () => {
  const m = variant((x) => (x.min_supported = '1.2.0'));
  assert.equal(isSupported(m, '1.2.0'), true);
  assert.equal(isSupported(m, '1.10.0'), true);
  assert.equal(isSupported(m, '1.1.9'), false);
  assert.equal(isSupported(m, '1.2.0-rc.1'), false);
  assert.equal(isSupported(m, null), false);
  assert.equal(isSupported(m, 'garbage'), false);
});

void test('semver ordering', () => {
  const v = (s: string) => parseSemver(s)!;
  assert.ok(compareSemver(v('1.10.0'), v('1.9.9')) > 0);
  assert.ok(compareSemver(v('1.0.0-rc.1'), v('1.0.0')) < 0);
  assert.equal(compareSemver(v('2.0.0+build.5'), v('2.0.0')), 0);
  assert.equal(parseSemver('01.0.0'), null);
});

void test('NFR-094 pre-release identifiers follow semver precedence (rc.9 < rc.10)', () => {
  const v = (s: string) => parseSemver(s)!;
  assert.ok(compareSemver(v('1.0.0-rc.9'), v('1.0.0-rc.10')) < 0);
  assert.ok(compareSemver(v('1.0.0-rc.10'), v('1.0.0-rc.9')) > 0);
  assert.ok(compareSemver(v('1.0.0-alpha'), v('1.0.0-alpha.1')) < 0);
  assert.ok(compareSemver(v('1.0.0-1'), v('1.0.0-alpha')) < 0);
  assert.ok(compareSemver(v('1.0.0-beta.2'), v('1.0.0-beta.11')) < 0);
  assert.equal(compareSemver(v('1.0.0-rc.1'), v('1.0.0-rc.1')), 0);
  const m = variant((x) => (x.min_supported = '2.0.0-rc.10'));
  assert.equal(isSupported(m, '2.0.0-rc.9'), false);
  assert.equal(isSupported(m, '2.0.0-rc.11'), true);
});

void test('OPS-015 malformed operating hours are reported instead of hanging the check', () => {
  for (const hours of ['8-21', '08:00', '25:00-07:00', '08:00-08:00']) {
    assert.match(
      validateManifest(repoManifest, hours).join('\n'),
      /operating hours must look like/,
    );
  }
});

void test('textfile writer escapes labels and writes atomically', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bkl-prom-'));
  const w = new TextfileWriter();
  w.header('bkl_x', 'gauge', 'help')
    .sample('bkl_x', { a: 'q"u\\o\nte' }, 1)
    .sample('bkl_x', {}, Number.NaN);
  await w.write(join(dir, 'x.prom'));
  const text = readFileSync(join(dir, 'x.prom'), 'utf8');
  assert.match(text, /bkl_x\{a="q\\"u\\\\o\\nte"\} 1/);
  assert.match(text, /^bkl_x 0$/m);
  assert.match(text, /# TYPE bkl_x gauge/);
});
