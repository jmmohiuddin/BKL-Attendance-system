import type { IncomingMessage, Server, ServerResponse } from 'node:http';

/**
 * In-process HTTP request metrics for Prometheus (NFR-018 server error rate, NFR-108 latency). The
 * recorder listens on the HTTP server itself, so it sees every request of every module (and health
 * probes) without touching another module's routes. Labels carry no personal data: method, a route
 * template (ids and numbers replaced) and the status class. Distinct routes are capped so that random
 * URLs (scanners, probes) cannot explode the label set.
 */

export const HTTP_DURATION_BUCKETS_S = [0.025, 0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10] as const;
const MAX_ROUTES = 200;

interface Series {
  method: string;
  route: string;
  statusClass: string;
  count: number;
}

interface DurationSeries {
  method: string;
  route: string;
  buckets: number[];
  sum: number;
  count: number;
}

const UUID_SEGMENT = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Route template of a raw URL: query removed, ids/numbers/long tokens replaced by ':id'. */
export function routeTemplate(url: string | undefined): string {
  const path = (url ?? '/').split('?')[0] ?? '/';
  const segments = path
    .split('/')
    .slice(0, 8)
    .map((s) => {
      if (s === '') return s;
      if (UUID_SEGMENT.test(s) || /^\d+$/.test(s) || s.length > 40) return ':id';
      return /^[A-Za-z0-9._-]+$/.test(s) ? s : ':x';
    });
  return segments.join('/') || '/';
}

export class HttpMetrics {
  private readonly requests = new Map<string, Series>();
  private readonly durations = new Map<string, DurationSeries>();
  private readonly routes = new Set<string>();
  readonly startedAt = Date.now();

  observe(method: string, url: string | undefined, status: number, seconds: number): void {
    let route = routeTemplate(url);
    if (!this.routes.has(route)) {
      if (this.routes.size >= MAX_ROUTES) route = 'other';
      else this.routes.add(route);
    }
    const m = /^[A-Z]{3,7}$/.test(method) ? method : 'OTHER';
    const statusClass = `${Math.floor(status / 100)}xx`;
    const rk = `${m} ${route} ${statusClass}`;
    const s = this.requests.get(rk);
    if (s) s.count++;
    else this.requests.set(rk, { method: m, route, statusClass, count: 1 });
    const dk = `${m} ${route}`;
    let d = this.durations.get(dk);
    if (!d) {
      d = { method: m, route, buckets: HTTP_DURATION_BUCKETS_S.map(() => 0), sum: 0, count: 0 };
      this.durations.set(dk, d);
    }
    for (let i = 0; i < HTTP_DURATION_BUCKETS_S.length; i++) {
      if (seconds <= HTTP_DURATION_BUCKETS_S[i]!) d.buckets[i]!++;
    }
    d.sum += seconds;
    d.count++;
  }

  /** Attach to an HTTP server; returns the detach function. */
  attach(server: Server): () => void {
    const onRequest = (req: IncomingMessage, res: ServerResponse) => {
      const start = process.hrtime.bigint();
      res.once('finish', () => {
        const seconds = Number(process.hrtime.bigint() - start) / 1e9;
        this.observe(req.method ?? 'OTHER', req.url, res.statusCode, seconds);
      });
    };
    server.on('request', onRequest);
    return () => server.off('request', onRequest);
  }

  totals(): { requests: number; serverErrors: number } {
    let requests = 0;
    let serverErrors = 0;
    for (const s of this.requests.values()) {
      requests += s.count;
      if (s.statusClass === '5xx') serverErrors += s.count;
    }
    return { requests, serverErrors };
  }

  render(out: PromWriter): void {
    out.header(
      'bkl_http_requests_total',
      'counter',
      'HTTP requests by method, route and status class',
    );
    for (const s of [...this.requests.values()].sort(bySeries)) {
      out.sample(
        'bkl_http_requests_total',
        { method: s.method, route: s.route, status_class: s.statusClass },
        s.count,
      );
    }
    out.header(
      'bkl_http_request_duration_seconds',
      'histogram',
      'HTTP request duration by method and route',
    );
    for (const d of [...this.durations.values()].sort(bySeries)) {
      const labels = { method: d.method, route: d.route };
      HTTP_DURATION_BUCKETS_S.forEach((le, i) =>
        out.sample(
          'bkl_http_request_duration_seconds_bucket',
          { ...labels, le: String(le) },
          d.buckets[i]!,
        ),
      );
      out.sample('bkl_http_request_duration_seconds_bucket', { ...labels, le: '+Inf' }, d.count);
      out.sample('bkl_http_request_duration_seconds_sum', labels, d.sum);
      out.sample('bkl_http_request_duration_seconds_count', labels, d.count);
    }
  }
}

function bySeries(a: { method: string; route: string }, b: { method: string; route: string }) {
  return a.route === b.route ? a.method.localeCompare(b.method) : a.route.localeCompare(b.route);
}

/** Prometheus text exposition format 0.0.4 writer. */
export class PromWriter {
  private readonly lines: string[] = [];
  private readonly declared = new Set<string>();

  header(name: string, type: 'counter' | 'gauge' | 'histogram' | 'summary', help: string): void {
    if (this.declared.has(name)) return;
    this.declared.add(name);
    this.lines.push(`# HELP ${name} ${help.replace(/\\/g, '\\\\').replace(/\n/g, '\\n')}`);
    this.lines.push(`# TYPE ${name} ${type}`);
  }

  sample(name: string, labels: Record<string, string>, value: number): void {
    const entries = Object.entries(labels);
    const l = entries.length
      ? `{${entries.map(([k, v]) => `${k}="${escapeLabel(v)}"`).join(',')}}`
      : '';
    this.lines.push(`${name}${l} ${formatValue(value)}`);
  }

  toString(): string {
    return `${this.lines.join('\n')}\n`;
  }
}

function escapeLabel(v: string): string {
  return v.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n');
}

function formatValue(v: number): string {
  if (Number.isNaN(v)) return 'NaN';
  if (v === Infinity) return '+Inf';
  if (v === -Infinity) return '-Inf';
  return Number.isInteger(v) ? String(v) : String(Number(v.toFixed(6)));
}
