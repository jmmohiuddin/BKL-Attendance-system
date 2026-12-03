/**
 * External synthetic checks (WP-I3: OPS-007, NFR-102, NFR-103, NFR-019, OPS-014; TC-NFR-048,
 * TC-NFR-049, TC-OPS-007, TC-OPS-011).
 *
 *   node scripts/ops/synthetic-check.mts --base-url https://attendance.example.org \
 *     [--device-id <uuid> --device-token-file /run/secrets/synthetic_device_token \
 *      --test-card-file /run/secrets/synthetic_test_card] \
 *     [--hours 08:00-21:00 --tz Asia/Dhaka] [--metrics-file /var/lib/node_exporter/textfile/bkl_synthetic.prom] \
 *     [--loop] [--interval-s 60] [--scan-every-s 300] [--scan-budget-ms 1000] [--force-scan]
 *
 * Every run checks /health, /ready and /api/v1/ops/version and, for https, the certificate's days to
 * expiry. Inside operating hours (or with --force-scan) it also submits a SYNTHETIC SCAN: the
 * synthetic station of the synthetic test center scans that center's reserved test card. The API
 * logs it as a readiness check and creates no attendance (FR-010), so the check exercises the full
 * scan path (device auth, idempotency, transaction, audit) without touching real records.
 *
 * Results go to stdout (one JSON line per run) and, with --metrics-file, to a Prometheus textfile
 * (bkl_synthetic_*) that the alert rules in infra/monitoring use. Secrets are read from files and
 * never printed. Exit code (single run): 0 all checks passed, 1 a check failed, 2 usage error.
 */
import { randomBytes } from 'node:crypto';
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { isIP } from 'node:net';
import { connect } from 'node:tls';
import { parseArgs } from 'node:util';

interface CheckResult {
  check: string;
  ok: boolean;
  duration_s: number;
  detail?: string;
}

interface Options {
  baseUrl: string;
  deviceId: string | undefined;
  deviceToken: string | undefined;
  testCard: string | undefined;
  hours: { from: number; to: number } | null;
  tz: string;
  metricsFile: string | undefined;
  scanBudgetMs: number;
  timeoutMs: number;
  forceScan: boolean;
}

function uuidv7(): string {
  const b = randomBytes(16);
  const ms = BigInt(Date.now());
  for (let i = 0; i < 6; i++) b[i] = Number((ms >> BigInt(8 * (5 - i))) & 0xffn);
  b[6] = (b[6]! & 0x0f) | 0x70;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const h = b.toString('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

function parseHours(v: string | undefined): { from: number; to: number } | null {
  if (!v) return null;
  const m = /^([01]\d|2[0-3]):([0-5]\d)-([01]\d|2[0-4]):([0-5]\d)$/.exec(v);
  if (!m) throw new Error('--hours must look like 08:00-21:00');
  return { from: Number(m[1]) * 60 + Number(m[2]), to: Number(m[3]) * 60 + Number(m[4]) };
}

/** Minutes since local midnight in the given IANA time zone. */
function localMinutes(tz: string, at = new Date()): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: tz,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(at);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? '0');
  return get('hour') * 60 + get('minute');
}

export function inOperatingHours(o: Pick<Options, 'hours' | 'tz'>, at = new Date()): boolean {
  if (!o.hours) return true;
  const m = localMinutes(o.tz, at);
  return o.hours.from <= o.hours.to
    ? m >= o.hours.from && m < o.hours.to
    : m >= o.hours.from || m < o.hours.to;
}

async function timed(check: string, fn: () => Promise<string | undefined>): Promise<CheckResult> {
  const t = performance.now();
  try {
    const detail = await fn();
    return {
      check,
      ok: true,
      duration_s: (performance.now() - t) / 1000,
      ...(detail ? { detail } : {}),
    };
  } catch (err) {
    return {
      check,
      ok: false,
      duration_s: (performance.now() - t) / 1000,
      detail: (err as Error).message,
    };
  }
}

async function getJson(o: Options, path: string): Promise<Record<string, unknown>> {
  const res = await fetch(new URL(path, o.baseUrl), { signal: AbortSignal.timeout(o.timeoutMs) });
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return body;
}

function certDaysLeft(o: Options): Promise<number> {
  const u = new URL(o.baseUrl);
  return new Promise((resolve, reject) => {
    const socket = connect(
      {
        host: u.hostname,
        port: Number(u.port || 443),
        ...(isIP(u.hostname) ? {} : { servername: u.hostname }),
        timeout: o.timeoutMs,
      },
      () => {
        const cert = socket.getPeerCertificate();
        socket.end();
        if (!cert?.valid_to) return reject(new Error('no peer certificate'));
        if (!socket.authorized)
          return reject(new Error(`certificate not trusted: ${String(socket.authorizationError)}`));
        resolve((new Date(cert.valid_to).getTime() - Date.now()) / 86_400_000);
      },
    );
    socket.on('error', reject);
    socket.on('timeout', () => socket.destroy(new Error('TLS timeout')));
  });
}

/**
 * Station sequence numbers must be contiguous: the day-close reconciliation (NFR-029, OPS-021)
 * reports any gap as a station mismatch. Seed from the clock once (always above earlier runs) and
 * count up by one per synthetic scan, so a long-running `--loop` probe leaves no gaps.
 */
let nextSequence = Date.now();

async function syntheticScan(o: Options): Promise<string> {
  const eventId = uuidv7();
  const sequence = nextSequence++;
  const res = await fetch(new URL('/api/v1/scans', o.baseUrl), {
    method: 'POST',
    signal: AbortSignal.timeout(o.timeoutMs),
    headers: {
      authorization: `Bearer ${o.deviceToken ?? ''}`,
      'content-type': 'application/json',
      'idempotency-key': eventId,
    },
    body: JSON.stringify({
      event_id: eventId,
      station_id: o.deviceId,
      occurred_at: new Date().toISOString(),
      sequence,
      value: o.testCard,
    }),
  });
  const body = (await res.json().catch(() => ({}))) as {
    outcome?: string;
    readiness_check?: boolean;
  };
  if (res.status !== 200) throw new Error(`HTTP ${res.status}`);
  if (body.readiness_check !== true) {
    throw new Error(`not recognised as the test card (outcome ${body.outcome ?? 'none'})`);
  }
  return `outcome ${body.outcome ?? 'none'}, readiness_check`;
}

function writeMetrics(o: Options, results: CheckResult[], extra: Record<string, number>): void {
  if (!o.metricsFile) return;
  const host = new URL(o.baseUrl).host;
  const lines = [
    '# HELP bkl_synthetic_up 1 when the synthetic check passed on its last run.',
    '# TYPE bkl_synthetic_up gauge',
    ...results.map((r) => `bkl_synthetic_up{check="${r.check}",target="${host}"} ${r.ok ? 1 : 0}`),
    '# HELP bkl_synthetic_duration_seconds Duration of the synthetic check on its last run.',
    '# TYPE bkl_synthetic_duration_seconds gauge',
    ...results.map(
      (r) =>
        `bkl_synthetic_duration_seconds{check="${r.check}",target="${host}"} ${r.duration_s.toFixed(4)}`,
    ),
    '# HELP bkl_synthetic_last_run_timestamp_seconds Unix time of the last synthetic run.',
    '# TYPE bkl_synthetic_last_run_timestamp_seconds gauge',
    `bkl_synthetic_last_run_timestamp_seconds{target="${host}"} ${Math.floor(Date.now() / 1000)}`,
  ];
  for (const [name, value] of Object.entries(extra)) {
    lines.push(`# TYPE ${name} gauge`, `${name}{target="${host}"} ${value}`);
  }
  const tmp = `${o.metricsFile}.${process.pid}.tmp`;
  writeFileSync(tmp, `${lines.join('\n')}\n`, { mode: 0o644 });
  renameSync(tmp, o.metricsFile);
}

let lastScanAt = 0;
let lastScanMetrics: Record<string, number> = {};

async function runOnce(o: Options, scanEveryS: number): Promise<boolean> {
  const results: CheckResult[] = [];
  results.push(
    await timed('health', async () => {
      const b = await getJson(o, '/health');
      if (b.status !== 'ok') throw new Error('status is not ok');
      return undefined;
    }),
  );
  results.push(
    await timed('ready', async () => {
      const b = await getJson(o, '/ready');
      return `schema ${String(b.schema_version)}`;
    }),
  );
  results.push(
    await timed('version', async () => {
      const b = await getJson(o, '/api/v1/ops/version');
      return `version ${String(b.version)}`;
    }),
  );
  const extra: Record<string, number> = {};
  if (new URL(o.baseUrl).protocol === 'https:') {
    let days = -1;
    results.push(
      await timed('tls', async () => {
        days = await certDaysLeft(o);
        return `${days.toFixed(1)} days to expiry`;
      }),
    );
    extra.bkl_synthetic_tls_cert_expiry_days = Number(days.toFixed(2));
  }
  const scanConfigured = Boolean(o.deviceId && o.deviceToken && o.testCard);
  const due = Date.now() - lastScanAt >= scanEveryS * 1000;
  if (scanConfigured && due && (o.forceScan || inOperatingHours(o))) {
    const r = await timed('scan', () => syntheticScan(o));
    if (r.ok && r.duration_s * 1000 > o.scanBudgetMs) {
      r.ok = false;
      r.detail = `${r.detail ?? ''}; ${Math.round(r.duration_s * 1000)} ms exceeds budget ${o.scanBudgetMs} ms`;
    }
    results.push(r);
    lastScanAt = Date.now();
    lastScanMetrics = {
      bkl_synthetic_scan_success: r.ok ? 1 : 0,
      bkl_synthetic_scan_duration_seconds: Number(r.duration_s.toFixed(4)),
      bkl_synthetic_scan_last_timestamp_seconds: Math.floor(lastScanAt / 1000),
    };
  }
  Object.assign(extra, lastScanMetrics, {
    bkl_synthetic_in_operating_hours: inOperatingHours(o) ? 1 : 0,
  });
  writeMetrics(o, results, extra);
  const ok = results.every((r) => r.ok);
  process.stdout.write(`${JSON.stringify({ at: new Date().toISOString(), ok, results })}\n`);
  return ok;
}

function readSecret(file: string | undefined): string | undefined {
  if (!file) return undefined;
  return readFileSync(file, 'utf8').trim() || undefined;
}

async function main(): Promise<number> {
  const { values } = parseArgs({
    options: {
      'base-url': { type: 'string' },
      'device-id': { type: 'string' },
      'device-token-file': { type: 'string' },
      'test-card-file': { type: 'string' },
      hours: { type: 'string' },
      tz: { type: 'string', default: 'Asia/Dhaka' },
      'metrics-file': { type: 'string' },
      loop: { type: 'boolean', default: false },
      'interval-s': { type: 'string', default: '60' },
      'scan-every-s': { type: 'string', default: '300' },
      'scan-budget-ms': { type: 'string', default: '1000' },
      'timeout-ms': { type: 'string', default: '10000' },
      'force-scan': { type: 'boolean', default: false },
    },
  });
  const baseUrl = values['base-url'] ?? process.env.BKL_SYNTHETIC_BASE_URL;
  if (!baseUrl) {
    console.error('usage: synthetic-check.mts --base-url <url> [options]; see the file header');
    return 2;
  }
  const o: Options = {
    baseUrl,
    deviceId: values['device-id'] ?? process.env.BKL_SYNTHETIC_DEVICE_ID,
    deviceToken: readSecret(
      values['device-token-file'] ?? process.env.BKL_SYNTHETIC_DEVICE_TOKEN_FILE,
    ),
    testCard: readSecret(values['test-card-file'] ?? process.env.BKL_SYNTHETIC_TEST_CARD_FILE),
    hours: parseHours(values.hours ?? process.env.BKL_SYNTHETIC_HOURS),
    tz: values.tz ?? 'Asia/Dhaka',
    metricsFile: values['metrics-file'] ?? process.env.BKL_SYNTHETIC_METRICS_FILE,
    scanBudgetMs: Number(values['scan-budget-ms']),
    timeoutMs: Number(values['timeout-ms']),
    forceScan: values['force-scan'] ?? false,
  };
  const intervalS = Math.max(10, Number(values['interval-s']));
  const scanEveryS = Math.max(60, Number(values['scan-every-s']));
  if (!values.loop) return (await runOnce(o, scanEveryS)) ? 0 : 1;
  for (;;) {
    const started = Date.now();
    await runOnce(o, scanEveryS).catch((err: unknown) => {
      console.error(`synthetic run failed: ${(err as Error).message}`);
    });
    await new Promise((r) =>
      setTimeout(r, Math.max(1000, intervalS * 1000 - (Date.now() - started))),
    );
  }
}

main().then(
  (code) => process.exit(code),
  (err: unknown) => {
    console.error((err as Error).message);
    process.exit(2);
  },
);
