import pg from 'pg';
import type { FastifyBaseLogger, FastifyReply, FastifyRequest } from 'fastify';
import type { Permission } from '@bkl/contracts';
import { deviceStillActive } from '../auth/device.ts';
import { sessionStillAuthorised } from '../auth/session.ts';
import type { Db } from '../db/pool.ts';
import { withTransaction, type TxScope } from '../db/tx.ts';
import { LIVE_CHANNEL, type LiveEvent } from './feed.ts';

/**
 * Server-Sent Events hub (IMP-012, API-010, FR-038).
 *  - One LISTEN connection per process receives committed live_feed notifications (multi-instance safe).
 *  - Subscribers are grouped per center; replay from live_feed after Last-Event-ID (24 h retention).
 *  - `event: heartbeat` every 15 s keeps proxies open and lets clients compute freshness.
 *  - If the LISTEN connection drops, it reconnects with backoff and every subscriber catches up
 *    from the database, so no committed event is lost while the process is up.
 *  - Every subscriber is re-authorised on each heartbeat: the stream is closed as soon as the staff
 *    session ends (sign-out, idle/absolute timeout, deactivation) or the user loses the permission
 *    at the center (SEC-008, DOC-040 AC-S5/AC-S8), so live presence is never streamed to a session
 *    that the REST API would already refuse.
 * Ordering:
 *  - Live delivery follows NOTIFY order, which PostgreSQL guarantees to be commit order. Notifications
 *    are processed strictly one at a time (a large event that is re-read first is not overtaken).
 *  - The initial replay after Last-Event-ID, and the catch-up after a LISTEN reconnect, are delivered
 *    in id order, and notifications that arrive while they run are merged into them by id
 *    (de-duplicated), so a client never sees a newer event before an older one that was already
 *    committed when the replay started.
 *  - ids are assigned at insert, so two concurrent transactions of one center can still commit out of
 *    id order (an id is visible only after a later one). Serialising live_feed inserts per center
 *    would hold a lock from the first publish to commit in every scan transaction, so the design keeps
 *    this window: the Today snapshot's last_event_id trails by 10 s (INTEGRATION_CONTRACTS §13) and
 *    clients refetch REST state on reconnect (§6).
 */

export const HEARTBEAT_MS = 15_000;
const REPLAY_LIMIT = 1000;
const RECENT_IDS = 512;
/** Streams re-authorised in parallel per heartbeat (each check uses one pool connection). */
export const RECHECK_CONCURRENCY = 4;

interface Subscriber {
  centerId: string;
  scope: TxScope;
  write: (chunk: string) => boolean;
  close: () => void;
  lastId: number;
  recent: Set<number>;
  recentOrder: number[];
  ready: boolean;
  pending: LiveEvent[];
  /** Resolves false when the principal may no longer receive this stream. */
  recheck: (() => Promise<boolean>) | null;
  rechecking: boolean;
}

/** Options of {@link LiveHub.stream}. */
export interface StreamOptions {
  /** Permission the caller checked before streaming; re-checked on every heartbeat. */
  permission?: Permission;
}

export function formatSse(event: { id?: number; event: string; data: unknown }): string {
  const lines: string[] = [];
  if (event.id !== undefined) lines.push(`id: ${event.id}`);
  lines.push(`event: ${event.event}`);
  for (const l of JSON.stringify(event.data).split('\n')) lines.push(`data: ${l}`);
  return `${lines.join('\n')}\n\n`;
}

export class LiveHub {
  private readonly subscribers = new Map<string, Set<Subscriber>>();
  private listener: pg.Client | null = null;
  private heartbeat: NodeJS.Timeout | null = null;
  private stopped = true;
  private reconnectDelay = 500;
  private reconnectTimer: NodeJS.Timeout | null = null;
  /**
   * Notifications are handled one after another: a large event is re-read from the database before
   * delivery, and a smaller notification behind it must not overtake it (NOTIFY order = commit order).
   */
  private notifications: Promise<void> = Promise.resolve();

  private readonly db: Db;
  private readonly listenConnectionString: string;
  private readonly log: FastifyBaseLogger;

  constructor(db: Db, listenConnectionString: string, log: FastifyBaseLogger) {
    this.db = db;
    this.listenConnectionString = listenConnectionString;
    this.log = log;
  }

  get subscriberCount(): number {
    let n = 0;
    for (const s of this.subscribers.values()) n += s.size;
    return n;
  }

  async start(): Promise<void> {
    if (!this.stopped) return;
    this.stopped = false;
    await this.connectListener();
    this.heartbeat = setInterval(() => this.sendHeartbeats(), HEARTBEAT_MS);
    this.heartbeat.unref();
  }

  async stop(): Promise<void> {
    this.stopped = true;
    if (this.heartbeat) clearInterval(this.heartbeat);
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.heartbeat = null;
    for (const set of this.subscribers.values()) for (const s of set) s.close();
    this.subscribers.clear();
    const l = this.listener;
    this.listener = null;
    if (l) await l.end().catch(() => undefined);
  }

  private async connectListener(): Promise<void> {
    const client = new pg.Client({
      connectionString: this.listenConnectionString,
      application_name: 'bkl-live',
    });
    client.on('notification', (msg) => {
      if (msg.channel !== LIVE_CHANNEL || !msg.payload) return;
      const payload = msg.payload;
      this.notifications = this.notifications
        .then(() => this.onNotification(payload))
        .catch((err: unknown) => {
          this.log.warn({ err: { message: (err as Error).message } }, 'live notification failed');
        });
    });
    client.on('error', (err) => {
      this.log.warn({ err: { message: err.message } }, 'live listener error');
      this.scheduleReconnect();
    });
    client.on('end', () => this.scheduleReconnect());
    try {
      await client.connect();
      await client.query(`LISTEN ${LIVE_CHANNEL}`);
      this.listener = client;
      this.reconnectDelay = 500;
    } catch (err) {
      this.log.warn({ err: { message: (err as Error).message } }, 'live listener connect failed');
      await client.end().catch(() => undefined);
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    if (this.stopped || this.reconnectTimer) return;
    this.listener = null;
    const delay = this.reconnectDelay;
    this.reconnectDelay = Math.min(this.reconnectDelay * 2, 30_000);
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      void this.connectListener().then(() => this.catchUpAll());
    }, delay);
    this.reconnectTimer.unref();
  }

  private async catchUpAll(): Promise<void> {
    for (const set of this.subscribers.values()) {
      for (const s of set) {
        // A subscriber that is still in its initial replay is not ready; its replay delivers it.
        if (s.ready) await this.catchUp(s).catch(() => undefined);
      }
    }
  }

  private async onNotification(payload: string): Promise<void> {
    let msg: {
      id: number;
      center_id: string;
      type: LiveEvent['type'];
      at: string;
      data?: Record<string, unknown>;
    };
    try {
      msg = JSON.parse(payload) as typeof msg;
    } catch {
      return;
    }
    const subs = this.subscribers.get(msg.center_id);
    if (!subs || subs.size === 0) return;
    let event: LiveEvent;
    if (msg.data) {
      event = { id: msg.id, centerId: msg.center_id, type: msg.type, data: msg.data, at: msg.at };
    } else {
      const first = subs.values().next().value as Subscriber;
      const rows = await this.fetch(first.scope, msg.center_id, msg.id - 1, 1);
      // Only the announced row: never deliver a different (later) event under this notification.
      if (rows[0]?.id !== msg.id) return;
      event = rows[0];
    }
    for (const s of subs) this.deliver(s, event);
  }

  private deliver(s: Subscriber, event: LiveEvent): void {
    if (!s.ready) {
      s.pending.push(event);
      return;
    }
    if (s.recent.has(event.id)) return;
    s.recent.add(event.id);
    s.recentOrder.push(event.id);
    if (s.recentOrder.length > RECENT_IDS) s.recent.delete(s.recentOrder.shift()!);
    s.lastId = Math.max(s.lastId, event.id);
    s.write(formatSse({ id: event.id, event: event.type, data: event.data }));
  }

  private async fetch(
    scope: TxScope,
    centerId: string,
    afterId: number,
    limit: number,
  ): Promise<LiveEvent[]> {
    return withTransaction(
      this.db,
      scope,
      async (tx) => {
        const { rows } = await tx.query<{
          id: number;
          event_type: LiveEvent['type'];
          data: Record<string, unknown>;
          created_at: Date;
        }>(
          `SELECT id, event_type, data, created_at FROM live_feed
            WHERE center_id = $1 AND id > $2 ORDER BY id LIMIT $3`,
          [centerId, afterId, limit],
        );
        return rows.map((r) => ({
          id: r.id,
          centerId,
          type: r.event_type,
          data: { ...r.data, at: r.created_at.toISOString() },
          at: r.created_at.toISOString(),
        }));
      },
      { readOnly: true },
    );
  }

  /**
   * Catch a ready subscriber up from the database after a LISTEN reconnect. The subscriber is held
   * (not ready) while the backlog is read, so notifications from the new LISTEN connection are merged
   * into the backlog by id instead of overtaking it, and the paging cursor is the backlog itself (a
   * live event delivered meanwhile cannot move it past rows not read yet).
   */
  private async catchUp(s: Subscriber): Promise<void> {
    s.ready = false;
    let backlog: LiveEvent[] = [];
    try {
      backlog = await this.collectReplay(s, s.lastId);
    } finally {
      this.release(s, backlog);
    }
  }

  /** Mark a held subscriber ready and deliver its backlog plus the notifications held meanwhile. */
  private release(s: Subscriber, backlog: LiveEvent[]): void {
    s.ready = true;
    const merged = backlog.concat(s.pending.splice(0));
    merged.sort((a, b) => a.id - b.id);
    for (const e of merged) this.deliver(s, e);
  }

  /** Events after `afterId` for a subscriber that is not ready yet (initial Last-Event-ID replay). */
  private async collectReplay(s: Subscriber, afterId: number): Promise<LiveEvent[]> {
    const out: LiveEvent[] = [];
    let cursor = afterId;
    for (;;) {
      const rows = await this.fetch(s.scope, s.centerId, cursor, REPLAY_LIMIT);
      out.push(...rows);
      if (rows.length < REPLAY_LIMIT) break;
      cursor = rows[rows.length - 1]!.id;
    }
    return out;
  }

  private sendHeartbeats(): void {
    const at = new Date().toISOString();
    for (const [centerId, set] of this.subscribers) {
      for (const s of set) {
        if (s.ready) s.write(formatSse({ event: 'heartbeat', data: { center_id: centerId, at } }));
      }
    }
    void this.recheckSubscribers();
  }

  /**
   * Re-authorise every open stream (called with each heartbeat). Streams whose session or device
   * is no longer valid, or whose principal lost the permission at the center, are closed; the client
   * reconnects and receives 401/403/404 from the route. Returns the number of streams closed.
   */
  async recheckSubscribers(): Promise<number> {
    let closed = 0;
    const all = [...this.subscribers.values()].flatMap((set) => [...set]);
    // Bounded concurrency: each re-check takes a pool connection, and hundreds of open streams must
    // not exhaust the pool every heartbeat (REST requests would queue behind them, and pool acquire
    // timeouts would fail-close healthy streams).
    let next = 0;
    const worker = async (): Promise<void> => {
      while (next < all.length) await check(all[next++]!);
    };
    const check = async (s: Subscriber): Promise<void> => {
      if (!s.recheck || s.rechecking) return;
      s.rechecking = true;
      try {
        if (!(await s.recheck())) {
          s.close();
          closed++;
        }
      } catch (err) {
        // Fail closed: a stream that cannot be re-authorised is ended.
        this.log.warn({ err: { message: (err as Error).message } }, 'live re-authorisation failed');
        s.close();
        closed++;
      } finally {
        s.rechecking = false;
      }
    };
    await Promise.all(
      Array.from({ length: Math.min(RECHECK_CONCURRENCY, all.length) }, () => worker()),
    );
    return closed;
  }

  /**
   * Stream a center's live feed to an SSE client. The caller must already have authorised the
   * principal for the center (requirePermission('today.view', { centerId })). Resolves when the
   * client disconnects.
   */
  async stream(
    request: FastifyRequest,
    reply: FastifyReply,
    centerId: string,
    scope: TxScope,
    options: StreamOptions = {},
  ): Promise<void> {
    const permission = options.permission ?? 'today.view';
    const principal = request.principal;
    const recheck: Subscriber['recheck'] =
      principal?.kind === 'user'
        ? () =>
            sessionStillAuthorised(this.db, principal, (access) => {
              const p = access.permissions.get(permission);
              return p === 'all' || (p !== undefined && p.has(centerId));
            })
        : principal?.kind === 'device'
          ? async () =>
              principal.centerId === centerId &&
              (await deviceStillActive(this.db, principal.deviceId))
          : null;
    const header = request.headers['last-event-id'];
    const query = (request.query ?? {}) as Record<string, unknown>;
    const raw =
      typeof header === 'string'
        ? header
        : typeof query.last_event_id === 'string'
          ? query.last_event_id
          : '';
    const lastId = /^\d{1,18}$/.test(raw) ? Number(raw) : null;

    reply.hijack();
    const res = reply.raw;
    res.writeHead(200, {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-store, no-transform',
      connection: 'keep-alive',
      'x-accel-buffering': 'no',
      'x-request-id': String(request.id),
    });
    res.write('retry: 3000\n\n');

    let closed = false;
    const sub: Subscriber = {
      centerId,
      scope,
      write: (chunk) => (closed ? false : res.write(chunk)),
      close: () => {
        if (!closed) {
          closed = true;
          res.end();
        }
      },
      lastId: lastId ?? 0,
      recent: new Set(),
      recentOrder: [],
      ready: false,
      pending: [],
      recheck,
      rechecking: false,
    };
    let set = this.subscribers.get(centerId);
    if (!set) {
      set = new Set();
      this.subscribers.set(centerId, set);
    }
    set.add(sub);

    const done = new Promise<void>((resolve) => {
      const cleanup = () => {
        closed = true;
        set.delete(sub);
        if (set.size === 0) this.subscribers.delete(centerId);
        resolve();
      };
      request.raw.on('close', cleanup);
      res.on('close', cleanup);
    });

    let backlog: LiveEvent[] = [];
    try {
      if (lastId === null) {
        // New client: start from the current end of the feed (no history replay).
        const cur = await withTransaction(
          this.db,
          scope,
          async (tx) =>
            (
              await tx.query<{ max: number | null }>(
                'SELECT max(id) AS max FROM live_feed WHERE center_id = $1',
                [centerId],
              )
            ).rows[0]?.max ?? 0,
          { readOnly: true },
        );
        sub.lastId = cur;
      } else {
        backlog = await this.collectReplay(sub, lastId);
      }
    } catch (err) {
      this.log.warn({ err: { message: (err as Error).message } }, 'live replay failed');
    }
    // Replayed rows and the notifications that arrived meanwhile, merged in id order: a notification
    // can overtake the replay query, and must not be written before the older replayed events.
    this.release(sub, backlog);
    sub.write(
      formatSse({
        event: 'heartbeat',
        data: { center_id: centerId, at: new Date().toISOString() },
      }),
    );
    await done;
  }
}
