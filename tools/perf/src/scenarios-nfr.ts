import { randomBytes } from 'node:crypto';
import { Db } from '../../../apps/api/src/core/db/pool.ts';
import type { RunSecrets } from '../../testdata/src/generate.ts';
import { summarise, type LatencySummary } from '../../testdata/src/api-load.ts';
import type { StaffClient } from './staff.ts';

/**
 * Focused read benchmarks (WP-G3 follow-up; TC-PERF-005, TC-STF-003, TC-STF-004):
 *
 *  history   NFR-003 / NFR-008: 12-month history of a center (first page and the next page by
 *            cursor), search by worksheet code and search by name, `rounds` x every center,
 *            sequential (one staff member at a time) so the numbers are per-request latency
 *  lookup    NFR-005: POST /credentials/lookup against the 50,000-credential data set: codes of
 *            the center (found), well-formed codes that do not exist (unknown) and malformed values
 *            (invalid), sequential and then every center lead at once
 *
 * Both drive the BUILT API over HTTP with real staff sessions (password + TOTP, cookie, CSRF), like
 * the other scenarios. Numbers are client-side (request start to full response).
 */

type Leads = Map<string, StaffClient>;

interface Timed {
  timings: Record<string, number[]>;
  statuses: Record<string, Record<string, number>>;
  record(name: string, status: number, ms: number): void;
  summary(): Record<string, LatencySummary & { statuses: Record<string, number> }>;
}

function timed(): Timed {
  const t: Timed = {
    timings: {},
    statuses: {},
    record(name, status, ms) {
      (t.timings[name] ??= []).push(ms);
      const st = (t.statuses[name] ??= {});
      st[String(status)] = (st[String(status)] ?? 0) + 1;
    },
    summary() {
      const out: Record<string, LatencySummary & { statuses: Record<string, number> }> = {};
      for (const [name, list] of Object.entries(t.timings)) {
        out[name] = { ...summarise(list), statuses: t.statuses[name]! };
      }
      return out;
    },
  };
  return t;
}

interface HistoryPage {
  items?: Array<{ display_name?: string }>;
  next_cursor?: string | null;
}

/** First word of a display name with at least three characters (a realistic typed name search). */
function nameTerm(page: HistoryPage, k: number): string | null {
  const items = page.items ?? [];
  for (let i = 0; i < items.length; i++) {
    const name = items[(k + i) % items.length]?.display_name ?? '';
    const word = name.split(/\s+/).find((w) => w.length >= 3);
    if (word) return word;
  }
  return null;
}

export async function historyReads(
  leads: Leads,
  secrets: RunSecrets,
  window: { from: string; to: string },
  rounds: number,
) {
  const t = timed();
  const base = `/api/v1/history/sessions`;
  const range = `from=${window.from}&to=${window.to}`;
  let emptySearches = 0;
  for (let round = 0; round < rounds; round++) {
    for (const c of secrets.centers) {
      const lead = leads.get(c.centerId)!;
      const first = await lead.get(`${base}?center_id=${c.centerId}&${range}&limit=50`);
      t.record('history_12m', first.status, first.ms);
      const page = (first.body ?? {}) as HistoryPage;
      if (page.next_cursor) {
        const next = await lead.get(
          `${base}?center_id=${c.centerId}&${range}&limit=50&cursor=${encodeURIComponent(page.next_cursor)}`,
        );
        t.record('history_12m_next_page', next.status, next.ms);
      }
      const code = c.codes[(round * 37 + 11) % c.codes.length]!.value;
      const byCode = await lead.get(
        `${base}?center_id=${c.centerId}&${range}&q=${encodeURIComponent(code)}`,
      );
      t.record('history_search_code', byCode.status, byCode.ms);
      if (((byCode.body ?? {}) as HistoryPage).items?.length === 0) emptySearches++;
      const term = nameTerm(page, round * 7);
      if (term) {
        const byName = await lead.get(
          `${base}?center_id=${c.centerId}&${range}&q=${encodeURIComponent(term)}`,
        );
        t.record('history_search_name', byName.status, byName.ms);
      }
    }
  }
  return {
    summary: { sequential: t.summary(), codeSearchesWithoutResult: emptySearches },
    detail: { window, rounds, centers: secrets.centers.length },
  };
}

/** Well-formed (pattern-valid) value that is not issued: 24 random base32-like characters. */
function unknownCode(): string {
  return `ZQ${randomBytes(15)
    .toString('base64url')
    .replace(/[^A-Za-z0-9]/g, 'X')}`;
}

export async function credentialLookups(
  leads: Leads,
  secrets: RunSecrets,
  databaseUrl: string,
  perCenter: number,
  concurrentPerCenter: number,
) {
  // NFR-005 is specified "with 50,000 synthetic credentials": record what the database holds.
  const db = new Db({ connectionString: databaseUrl, appRole: null, max: 1 });
  let credentials = 0;
  let activeCredentials = 0;
  try {
    const { rows } = await db.query<{ total: string; active: string }>(
      `SELECT count(*) AS total, count(*) FILTER (WHERE status = 'active') AS active FROM scan_credential`,
    );
    credentials = Number(rows[0]?.total ?? 0);
    activeCredentials = Number(rows[0]?.active ?? 0);
  } finally {
    await db.close();
  }

  const kindOf = (i: number): 'found' | 'unknown' | 'invalid' =>
    i % 10 === 8 ? 'unknown' : i % 10 === 9 ? 'invalid' : 'found';
  const valueFor = (c: RunSecrets['centers'][number], i: number) => {
    const kind = kindOf(i);
    if (kind === 'unknown') return unknownCode();
    if (kind === 'invalid') return `!${i}`;
    return c.codes[(i * 53) % c.codes.length]!.value;
  };
  const t = timed();
  const results: Record<string, Record<string, number>> = {};
  const check = (kind: string, body: unknown) => {
    const got = (body as { result?: string } | null)?.result ?? 'error';
    const r = (results[kind] ??= {});
    r[got] = (r[got] ?? 0) + 1;
  };
  // Sequential: one staff member at a time, every center.
  for (let i = 0; i < perCenter; i++) {
    for (const c of secrets.centers) {
      const kind = kindOf(i);
      const r = await leads
        .get(c.centerId)!
        .post('/api/v1/credentials/lookup', { center_id: c.centerId, value: valueFor(c, i) });
      t.record(kind, r.status, r.ms);
      check(kind, r.body);
    }
  }
  // Concurrent: every center lead looks codes up at the same time (one request in flight each).
  const concurrent: number[] = [];
  const concStatus: Record<string, number> = {};
  const t0 = performance.now();
  await Promise.all(
    secrets.centers.map(async (c) => {
      const lead = leads.get(c.centerId)!;
      for (let i = 0; i < concurrentPerCenter; i++) {
        const r = await lead.post('/api/v1/credentials/lookup', {
          center_id: c.centerId,
          value: valueFor(c, i + 1000),
        });
        concurrent.push(r.ms);
        concStatus[String(r.status)] = (concStatus[String(r.status)] ?? 0) + 1;
      }
    }),
  );
  const wallS = (performance.now() - t0) / 1000;
  const all = Object.values(t.timings).flat();
  return {
    summary: {
      credentials,
      activeCredentials,
      sequential: { all: summarise(all), byKind: t.summary(), results },
      concurrent: {
        clients: secrets.centers.length,
        ...summarise(concurrent),
        statuses: concStatus,
        perSecond: Math.round((concurrent.length / wallS) * 10) / 10,
      },
    },
    detail: { perCenter, concurrentPerCenter, mix: '80% found, 10% unknown, 10% invalid' },
  };
}
