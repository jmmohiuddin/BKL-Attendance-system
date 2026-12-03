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

  it('API-010 FR-038 a notification that overtakes the Last-Event-ID replay is delivered in id order', async () => {
    // Deterministic form of a race seen under load: the LISTEN connection hands the hub a committed
    // event's notification while the replay query of a resuming client is still running. The hub used
    // to queue replayed rows behind that notification, so the client got the newer event first.
    const scope = scopeFor([centerId], 'test');
    const older = await withTransaction(ctx.appDb, scope, (tx) =>
      publishLive(tx, centerId, 'scan', { scan_id: 'race-1', outcome: 'arrival' }),
    );
    const newer = await withTransaction(ctx.appDb, scope, (tx) =>
      publishLive(tx, centerId, 'session.opened', { session_id: 'race-2' }),
    );
    const racing = new LiveHub(ctx.appDb, ctx.database.url, pino({ level: 'silent' }));
    await racing.start();
    const internals = racing as unknown as {
      fetch: (s: unknown, c: string, after: number, limit: number) => Promise<unknown[]>;
      onNotification: (payload: string) => Promise<void>;
    };
    const fetchRows = internals.fetch.bind(racing);
    internals.fetch = async (s, c, after, limit) => {
      const rows = await fetchRows(s, c, after, limit);
      // The notification of the newer event arrives before the replay rows are handed back.
      await internals.onNotification(
        JSON.stringify({
          id: newer.id,
          center_id: centerId,
          type: newer.type,
          at: newer.at,
          data: newer.data,
        }),
      );
      return rows;
    };
    const raceApp = Fastify();
    raceApp.get('/live/:center', async (request, reply) => {
      const c = (request.params as { center: string }).center;
      await racing.stream(request, reply, c, scopeFor([c], 'test'));
    });
    await raceApp.listen({ port: 0, host: '127.0.0.1' });
    const racePort = (raceApp.server.address() as AddressInfo).port;
    const client = await connect(racePort, `/live/${centerId}`, {
      'last-event-id': String(older.id - 1),
    });
    try {
      await client.waitFor((e) => e.event === 'heartbeat');
      const ids = client.events.filter((e) => e.event !== 'heartbeat').map((e) => Number(e.id));
      expect(ids).toEqual([older.id, newer.id]);
    } finally {
      client.close();
      await racing.stop();
      await raceApp.close();
    }
  });

  it('API-010 FR-038 a large event re-read from the database is not overtaken by a later small one', async () => {
    // A payload over the NOTIFY limit is announced by id and re-read before delivery. The hub used to
    // handle notifications concurrently, so a small event committed right after it was written first.
    const slow = new LiveHub(ctx.appDb, ctx.database.url, pino({ level: 'silent' }));
    await slow.start();
    const internals = slow as unknown as {
      fetch: (s: unknown, c: string, after: number, limit: number) => Promise<unknown[]>;
    };
    const fetchRows = internals.fetch.bind(slow);
    internals.fetch = async (s, c, after, limit) => {
      await new Promise((r) => setTimeout(r, 200));
      return fetchRows(s, c, after, limit);
    };
    const slowApp = Fastify();
    slowApp.get('/live/:center', async (request, reply) => {
      const c = (request.params as { center: string }).center;
      await slow.stream(request, reply, c, scopeFor([c], 'test'));
    });
    await slowApp.listen({ port: 0, host: '127.0.0.1' });
    const slowPort = (slowApp.server.address() as AddressInfo).port;
    const client = await connect(slowPort, `/live/${centerId}`);
    try {
      await client.waitFor((e) => e.event === 'heartbeat');
      const scope = scopeFor([centerId], 'test');
      const large = await withTransaction(ctx.appDb, scope, (tx) =>
        publishLive(tx, centerId, 'session.updated', { note: 'x'.repeat(8000) }),
      );
      const small = await withTransaction(ctx.appDb, scope, (tx) =>
        publishLive(tx, centerId, 'scan', { scan_id: 'after-large' }),
      );
      await client.waitFor((e) => e.id === String(small.id));
      await client.waitFor((e) => e.id === String(large.id));
      const ids = client.events.filter((e) => e.event !== 'heartbeat').map((e) => Number(e.id));
      expect(ids).toEqual([large.id, small.id]);
    } finally {
      client.close();
      await slow.stop();
      await slowApp.close();
    }
  });

  it('API-010 FR-038 the catch-up after a LISTEN reconnect is delivered in id order', async () => {
    // Events committed while the LISTEN connection was down are read back from live_feed. A
    // notification from the new connection used to be written while that read was still running, so
    // the client saw the newest event before the ones it had missed.
    const hub2 = new LiveHub(ctx.appDb, ctx.database.url, pino({ level: 'silent' }));
    await hub2.start();
    const internals = hub2 as unknown as {
      listener: { query: (sql: string) => Promise<unknown> };
      fetch: (s: unknown, c: string, after: number, limit: number) => Promise<unknown[]>;
      onNotification: (payload: string) => Promise<void>;
      catchUpAll: () => Promise<void>;
    };
    const app2 = Fastify();
    app2.get('/live/:center', async (request, reply) => {
      const c = (request.params as { center: string }).center;
      await hub2.stream(request, reply, c, scopeFor([c], 'test'));
    });
    await app2.listen({ port: 0, host: '127.0.0.1' });
    const port2 = (app2.server.address() as AddressInfo).port;
    const client = await connect(port2, `/live/${centerId}`);
    try {
      await client.waitFor((e) => e.event === 'heartbeat');
      // The connection is "down": these two commits are not announced to this hub.
      await internals.listener.query('UNLISTEN bkl_live');
      const scope = scopeFor([centerId], 'test');
      const missed1 = await withTransaction(ctx.appDb, scope, (tx) =>
        publishLive(tx, centerId, 'scan', { scan_id: 'missed-1' }),
      );
      const missed2 = await withTransaction(ctx.appDb, scope, (tx) =>
        publishLive(tx, centerId, 'scan', { scan_id: 'missed-2' }),
      );
      const fresh = await withTransaction(ctx.appDb, scope, (tx) =>
        publishLive(tx, centerId, 'scan', { scan_id: 'fresh' }),
      );
      const fetchRows = internals.fetch.bind(hub2);
      let injected = false;
      internals.fetch = async (s, c, after, limit) => {
        const rows = await fetchRows(s, c, after, limit);
        if (!injected) {
          injected = true;
          // The reconnected listener announces the newest commit while the catch-up read runs.
          await internals.onNotification(
            JSON.stringify({
              id: fresh.id,
              center_id: centerId,
              type: fresh.type,
              at: fresh.at,
              data: fresh.data,
            }),
          );
        }
        return rows;
      };
      await internals.catchUpAll();
      await client.waitFor((e) => e.id === String(fresh.id));
      const ids = client.events.filter((e) => e.event !== 'heartbeat').map((e) => Number(e.id));
      expect(ids).toEqual([missed1.id, missed2.id, fresh.id]);
    } finally {
      client.close();
      await hub2.stop();
      await app2.close();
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
