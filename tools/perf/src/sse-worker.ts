import { type ClientRequest, request as httpRequest, Agent } from 'node:http';
import { parentPort, workerData } from 'node:worker_threads';

/**
 * Staff dashboard simulator (worker_threads): holds N Server-Sent-Event streams of
 * GET /api/v1/centers/{id}/stream with a staff session cookie, as open Today screens do (FR-038,
 * NFR-006, NFR-010). For every `scan` event it records the scan-to-screen delay: the event's scan_id is
 * the station's UUIDv7 event id, whose first 48 bits are the epoch milliseconds at which the load
 * generator created the scan just before sending it.
 */

export interface Subscriber {
  centerId: string;
  cookie: string;
}

interface Input {
  apiUrl: string;
  subscribers: Subscriber[];
}

export interface SseResult {
  connected: number;
  /** Streams that ended while the run was going (server closed, error). */
  dropped: number;
  dropReasons: Record<string, number>;
  heartbeats: number;
  /** Scan events received per subscriber index. */
  received: number[];
  /** Scan-to-screen delays in ms (all subscribers, all scan events). */
  delays: Float64Array;
}

const input = workerData as Input;
const agent = new Agent({ keepAlive: false, maxSockets: Infinity });

function uuidV7Ms(id: string): number | null {
  const hex = id.replace(/-/g, '');
  if (hex.length !== 32 || hex[12] !== '7') return null;
  return parseInt(hex.slice(0, 12), 16);
}

let delays = new Float64Array(1 << 16);
let nDelays = 0;
function addDelay(ms: number): void {
  if (nDelays === delays.length) {
    const next = new Float64Array(delays.length * 2);
    next.set(delays);
    delays = next;
  }
  delays[nDelays++] = ms;
}

const received = input.subscribers.map(() => 0);
const dropReasons: Record<string, number> = {};
let heartbeats = 0;
let connected = 0;
let dropped = 0;
let stopping = false;
const requests: ClientRequest[] = [];

function open(index: number, sub: Subscriber): Promise<void> {
  return new Promise((resolve) => {
    const url = new URL(`/api/v1/centers/${sub.centerId}/stream`, input.apiUrl);
    const req = httpRequest(
      url,
      { agent, headers: { cookie: sub.cookie, accept: 'text/event-stream' } },
      (res) => {
        if (res.statusCode !== 200) {
          dropReasons[`http_${res.statusCode}`] = (dropReasons[`http_${res.statusCode}`] ?? 0) + 1;
          dropped++;
          res.resume();
          resolve();
          return;
        }
        connected++;
        resolve();
        res.setEncoding('utf8');
        let buf = '';
        res.on('data', (chunk: string) => {
          buf += chunk;
          let idx: number;
          while ((idx = buf.indexOf('\n\n')) >= 0) {
            const block = buf.slice(0, idx);
            buf = buf.slice(idx + 2);
            let event = '';
            let data = '';
            for (const line of block.split('\n')) {
              if (line.startsWith('event: ')) event = line.slice(7);
              else if (line.startsWith('data: ')) data += line.slice(6);
            }
            if (event === 'heartbeat') heartbeats++;
            else if (event === 'scan') {
              const now = Date.now();
              try {
                const scanId = (JSON.parse(data) as { scan_id?: string }).scan_id;
                const sent = scanId ? uuidV7Ms(scanId) : null;
                if (sent !== null) {
                  received[index]!++;
                  addDelay(now - sent);
                }
              } catch {
                // malformed data line: not counted
              }
            }
          }
        });
        res.on('end', () => {
          if (!stopping) {
            dropped++;
            dropReasons.server_closed = (dropReasons.server_closed ?? 0) + 1;
          }
        });
      },
    );
    req.on('error', (err) => {
      if (!stopping) {
        dropped++;
        dropReasons[err.message] = (dropReasons[err.message] ?? 0) + 1;
      }
      resolve();
    });
    req.end();
    requests.push(req);
  });
}

async function main(): Promise<void> {
  // Open in small waves (a real morning opens screens over minutes, not in one millisecond).
  for (let i = 0; i < input.subscribers.length; i += 20) {
    await Promise.all(input.subscribers.slice(i, i + 20).map((s, j) => open(i + j, s)));
  }
  parentPort!.postMessage({ type: 'ready', connected, dropped });
  parentPort!.on('message', (msg: { type: string }) => {
    if (msg.type !== 'stop') return;
    stopping = true;
    for (const r of requests) r.destroy();
    const result: SseResult = {
      connected,
      dropped,
      dropReasons,
      heartbeats,
      received,
      delays: delays.slice(0, nDelays),
    };
    parentPort!.postMessage({ type: 'result', result });
  });
}

void main();
