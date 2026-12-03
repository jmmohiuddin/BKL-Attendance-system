import { request as httpRequest, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';
import Fastify, { type FastifyInstance } from 'fastify';
import pino from 'pino';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { useTestDatabase } from '../testing/app.ts';
import { createCenter } from '../testing/factories.ts';
import { scopeFor, withTransaction } from '../db/tx.ts';
import { publishLive } from './feed.ts';
import { LiveHub, formatSse } from './hub.ts';

/** Live feed + SSE hub (IMP-012): replay from Last-Event-ID, live delivery via LISTEN/NOTIFY. */

interface SseClient {
  events: Array<{ id?: string; event?: string; data?: string }>;
  waitFor(
    pred: (e: { id?: string; event?: string; data?: string }) => boolean,
    ms?: number,
  ): Promise<void>;
  close(): void;
}

function connect(
  port: number,
  path: string,
  headers: Record<string, string> = {},
): Promise<SseClient> {
  return new Promise((resolve, reject) => {
    const req = httpRequest({ host: '127.0.0.1', port, path, headers }, (res: IncomingMessage) => {
      const events: SseClient['events'] = [];
      const waiters: Array<() => void> = [];
      let buf = '';
      res.setEncoding('utf8');
      res.on('data', (chunk: string) => {
        buf += chunk;
        let idx;
        while ((idx = buf.indexOf('\n\n')) >= 0) {
          const block = buf.slice(0, idx);
          buf = buf.slice(idx + 2);
          const e: { id?: string; event?: string; data?: string } = {};
          for (const line of block.split('\n')) {
            const [k, ...rest] = line.split(': ');
            const v = rest.join(': ');
            if (k === 'id') e.id = v;
            if (k === 'event') e.event = v;
            if (k === 'data') e.data = v;
          }
          if (e.event) events.push(e);
          for (const w of waiters.splice(0)) w();
        }
      });
      resolve({
        events,
        close: () => req.destroy(),
        waitFor: (pred, ms = 5000) =>
          new Promise<void>((ok, fail) => {
            const deadline = setTimeout(
              () => fail(new Error(`timeout; got ${JSON.stringify(events)}`)),
              ms,
            );
            const check = () => {
              if (events.some(pred)) {
                clearTimeout(deadline);
                ok();
              } else waiters.push(check);
            };
            check();
          }),
      });
    });
    req.on('error', reject);
    req.end();
  });
}

describe('live hub', () => {
  const ctx = useTestDatabase();
  let hub: LiveHub;
  let app: FastifyInstance;
  let port: number;
  let centerId: string;

  beforeAll(async () => {
    centerId = (await createCenter(ctx.ownerDb)).centerId;
    hub = new LiveHub(ctx.appDb, ctx.database.url, pino({ level: 'silent' }));
    await hub.start();
    app = Fastify();
    app.get('/live/:center', async (request, reply) => {
      const c = (request.params as { center: string }).center;
      await hub.stream(request, reply, c, scopeFor([c], 'test'));
    });
    await app.listen({ port: 0, host: '127.0.0.1' });
    port = (app.server.address() as AddressInfo).port;
  });

  afterAll(async () => {
    await hub.stop();
    await app.close();
  });

  it('formats SSE frames', () => {
    expect(formatSse({ id: 7, event: 'scan', data: { a: 1 } })).toBe(
      'id: 7\nevent: scan\ndata: {"a":1}\n\n',
    );
  });

  it('replays missed events after Last-Event-ID and delivers new ones live', async () => {
    const first = await withTransaction(ctx.appDb, scopeFor([centerId], 'test'), (tx) =>
      publishLive(tx, centerId, 'scan', { scan_id: 's1', outcome: 'arrival' }),
    );
    await withTransaction(ctx.appDb, scopeFor([centerId], 'test'), (tx) =>
      publishLive(tx, centerId, 'session.opened', { session_id: 'x1' }),
    );
    const client = await connect(port, `/live/${centerId}`, {
      'last-event-id': String(first.id - 1),
    });
    try {
      await client.waitFor((e) => e.event === 'session.opened');
      expect(client.events.filter((e) => e.event !== 'heartbeat').map((e) => e.event)).toEqual([
        'scan',
        'session.opened',
      ]);

      const live = await withTransaction(ctx.appDb, scopeFor([centerId], 'test'), (tx) =>
        publishLive(tx, centerId, 'station.status', { device_id: 'd1', readiness: 'ready' }),
      );
      await client.waitFor((e) => e.id === String(live.id));
      const delivered = client.events.find((e) => e.id === String(live.id))!;
      expect(JSON.parse(delivered.data!)).toMatchObject({ device_id: 'd1', center_id: centerId });
    } finally {
      client.close();
    }
  });

  it('does not deliver uncommitted events', async () => {
    const client = await connect(port, `/live/${centerId}`);
    try {
      await new Promise((r) => setTimeout(r, 100));
      await withTransaction(ctx.appDb, scopeFor([centerId], 'test'), async (tx) => {
        await publishLive(tx, centerId, 'scan', { scan_id: 'rolled-back' });
        throw new Error('rollback');
      }).catch(() => undefined);
      const committed = await withTransaction(ctx.appDb, scopeFor([centerId], 'test'), (tx) =>
        publishLive(tx, centerId, 'scan', { scan_id: 'committed' }),
      );
      await client.waitFor((e) => e.id === String(committed.id));
      expect(client.events.some((e) => e.data?.includes('rolled-back'))).toBe(false);
    } finally {
      client.close();
    }
  });
});
