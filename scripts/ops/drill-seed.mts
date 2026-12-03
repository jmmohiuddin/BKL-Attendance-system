/**
 * Load SYNTHETIC attendance data into a scratch drill database (WP-H4 restore drills, WP-E2 data
 * rules: synthetic only, never production data, DOC-022 §5).
 *
 *   node scripts/ops/drill-seed.mts --database-url postgres://postgres@/bkl_drill_src_x?host=/tmp \
 *     --centers 3 --students 40 [--tag A]
 *
 * The data goes through the real API code paths: centers, staff, stations, students and credentials
 * are created with the API's own factories, then every student's arrival and departure is submitted
 * as station scans (POST /api/v1/scans through Fastify inject) so raw scans, attendance events,
 * sessions, outbox, live feed and the hash-chained audit log are written exactly as in production.
 *
 * Safety: refuses any database whose name does not start with "bkl_drill_" so it can never touch a
 * real database. Secrets are random per run (the drill never needs to decrypt the values again).
 */
import { randomBytes, randomUUID } from 'node:crypto';
import { parseArgs } from 'node:util';
import { buildApp } from '../../apps/api/src/app.ts';
import { loadConfig } from '../../apps/api/src/config.ts';
import { Db } from '../../apps/api/src/core/db/pool.ts';
import {
  createCenter,
  createCredential,
  createDevice,
  createStudent,
  createUser,
} from '../../apps/api/src/core/testing/factories.ts';

/** RFC 9562 UUIDv7 (48-bit unix ms + random), as stations generate event ids (IMP-016). */
export function uuidv7(at: Date): string {
  const b = randomBytes(16);
  const ms = BigInt(at.getTime());
  for (let i = 0; i < 6; i++) b[i] = Number((ms >> BigInt(8 * (5 - i))) & 0xffn);
  b[6] = (b[6]! & 0x0f) | 0x70;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const h = b.toString('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** Database name of a libpq URL, including socket forms such as postgresql://user@/db?host=/tmp. */
function databaseName(url: string): string {
  const m = /^postgres(?:ql)?:\/\/[^/]*\/([^?#]*)/.exec(url);
  return m ? decodeURIComponent(m[1] ?? '') : '';
}

async function main(): Promise<number> {
  const { values } = parseArgs({
    options: {
      'database-url': { type: 'string' },
      centers: { type: 'string', default: '3' },
      students: { type: 'string', default: '40' },
      tag: { type: 'string', default: 'A' },
    },
  });
  const url = values['database-url'];
  if (!url) {
    console.error(
      'usage: drill-seed.mts --database-url <url> [--centers N] [--students N] [--tag X]',
    );
    return 2;
  }
  const dbName = databaseName(url);
  if (!dbName.startsWith('bkl_drill_')) {
    console.error(
      'refusing to seed: database name must start with bkl_drill_ (scratch drills only)',
    );
    return 2;
  }
  const centers = Math.max(1, Math.min(50, Number(values.centers)));
  const studentsPerCenter = Math.max(1, Math.min(500, Number(values.students)));
  const tag =
    (values.tag ?? 'A')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 4) || 'A';

  const secret = () => randomBytes(32).toString('base64');
  const config = loadConfig({
    NODE_ENV: 'test',
    BASE_URL: 'http://localhost:3000',
    LOG_LEVEL: 'silent',
    DATABASE_URL: url,
    DATABASE_APP_ROLE: 'bkl_app',
    SESSION_SECRET: secret(),
    CREDENTIAL_PEPPER: secret(),
    DATA_ENCRYPTION_KEY: secret(),
    JOBS_ENABLED: 'false',
  });
  const owner = new Db({
    connectionString: url,
    appRole: null,
    max: 2,
    applicationName: 'bkl-drill-seed',
  });
  const app = await buildApp({ config, logger: false });
  await app.ready();
  let scans = 0;
  const outcomes: Record<string, number> = {};
  try {
    const admin = await createUser(owner, config, {
      login: `drill.admin.${tag.toLowerCase()}.${randomBytes(3).toString('hex')}`,
      displayName: 'Drill Administrator',
      roles: [{ role: 'hq_admin' }],
      mfa: true,
    });
    const now = Date.now();
    for (let c = 0; c < centers; c++) {
      const { centerId } = await createCenter(owner, {
        code: `DR${tag}${c + 1}${randomBytes(2).toString('hex')}`,
        name: `Drill Center ${tag}-${c + 1}`,
      });
      const station = await createDevice(owner, { centerId, label: 'Drill station' });
      let sequence = 0;
      for (let s = 0; s < studentsPerCenter; s++) {
        const { studentId } = await createStudent(owner, {
          centerId,
          createdBy: admin.userId,
          displayName: `Synthetic Learner ${tag}${c + 1}-${s + 1}`,
          shortName: `Learner ${s + 1}`,
        });
        const { value } = await createCredential(owner, config, {
          studentId,
          centerId,
          createdBy: admin.userId,
        });
        // Arrival 150-120 min ago and departure 40-10 min ago, synced as offline scans (FR-096).
        const arrival = new Date(now - (150 - (s % 30)) * 60_000);
        const departure = new Date(now - (40 - (s % 30)) * 60_000);
        for (const at of [arrival, departure]) {
          const eventId = uuidv7(at);
          const res = await app.inject({
            method: 'POST',
            url: '/api/v1/scans',
            headers: { authorization: `Bearer ${station.token}`, 'idempotency-key': eventId },
            payload: {
              event_id: eventId,
              station_id: station.deviceId,
              occurred_at: at.toISOString(),
              sequence: sequence++,
              value,
              offline: true,
            },
          });
          if (res.statusCode !== 200) {
            console.error(`scan rejected with HTTP ${res.statusCode}: ${res.body.slice(0, 300)}`);
            return 1;
          }
          const outcome = (res.json<{ outcome: string }>().outcome ?? 'unknown').toString();
          outcomes[outcome] = (outcomes[outcome] ?? 0) + 1;
          scans++;
        }
      }
    }
    process.stdout.write(
      `${JSON.stringify({ tag, centers, students: centers * studentsPerCenter, scans, outcomes, run: randomUUID() })}\n`,
    );
    return 0;
  } finally {
    await app.close();
    await owner.close();
  }
}

main().then(
  (code) => process.exit(code),
  (err: unknown) => {
    console.error(`drill seed failed: ${(err as Error).message}`);
    process.exit(1);
  },
);
