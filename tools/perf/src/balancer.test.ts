import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { startBalancer, startApiCluster, type Balancer, type PerfRun } from './run-env.ts';

/**
 * The perf harness's round-robin balancer (NFR-010, NFR-063, BIZ-012 horizontal-scaling runs): every
 * new connection goes to the next API process, bytes pass through unchanged, and closing it frees the
 * port. No database is used.
 */

const servers: Server[] = [];
let balancer: Balancer | null = null;

afterEach(async () => {
  await balancer?.close();
  balancer = null;
  await Promise.all(servers.splice(0).map((s) => new Promise<void>((r) => s.close(() => r()))));
});

async function backend(name: string): Promise<number> {
  const s = createServer((req, res) => {
    let body = '';
    req.on('data', (d: Buffer) => (body += d.toString('utf8')));
    req.on('end', () => {
      res.setHeader('connection', 'close');
      res.end(`${name}:${body}`);
    });
  });
  servers.push(s);
  await new Promise<void>((r) => s.listen(0, '127.0.0.1', () => r()));
  return (s.address() as AddressInfo).port;
}

async function freePort(): Promise<number> {
  const s = createServer();
  await new Promise<void>((r) => s.listen(0, '127.0.0.1', () => r()));
  const port = (s.address() as AddressInfo).port;
  await new Promise<void>((r) => s.close(() => r()));
  return port;
}

describe('NFR-010 / NFR-063 / BIZ-012 perf harness balancer', () => {
  it('NFR-010 spreads connections round-robin over the API processes and passes bodies through', async () => {
    const ports = [await backend('a'), await backend('b'), await backend('c')];
    balancer = await startBalancer(await freePort(), ports);
    const seen: string[] = [];
    for (let i = 0; i < 6; i++) {
      const res = await fetch(`http://127.0.0.1:${balancer.port}/x`, {
        method: 'POST',
        body: `scan-${i}`,
        headers: { connection: 'close' },
      });
      seen.push(await res.text());
    }
    expect(seen).toEqual(['a:scan-0', 'b:scan-1', 'c:scan-2', 'a:scan-3', 'b:scan-4', 'c:scan-5']);
    expect(balancer.counts()).toEqual([2, 2, 2]);
  });

  it('NFR-010 closing the balancer frees its port', async () => {
    const port = await freePort();
    balancer = await startBalancer(port, [await backend('a')]);
    await balancer.close();
    balancer = null;
    const again = await startBalancer(port, [await backend('b')]);
    await again.close();
  });

  it('NFR-010 refuses a balancer without backends and a cluster size outside 1..8', async () => {
    await expect(startBalancer(await freePort(), [])).rejects.toThrow(/at least one backend/);
    const run = { apiPort: await freePort() } as PerfRun;
    await expect(startApiCluster(run, 0)).rejects.toThrow(/from 1 to 8/);
    await expect(startApiCluster(run, 9)).rejects.toThrow(/from 1 to 8/);
  });
});
