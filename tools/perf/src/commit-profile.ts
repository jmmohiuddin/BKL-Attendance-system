import { Db } from '../../../apps/api/src/core/db/pool.ts';
import { summarise, type LatencySummary } from '../../testdata/src/api-load.ts';
import { scratchName } from './run-env.ts';

/**
 * NFR-004 commit-time profile (database commit time of one scan transaction: p95 <= 50 ms,
 * p99 <= 150 ms, "validation: database statement statistics under load test").
 *
 * `pg_stat_statements` reports only mean, max and standard deviation per statement, not
 * percentiles. This profiler therefore takes the server's own per-statement timing: for the run it
 * sets `log_min_duration_statement = 0` on the SCRATCH database only (ALTER DATABASE; new sessions
 * pick it up, so it is set before the API starts) with `log_parameter_max_length = 0`, so bind
 * parameters (scan values, credentials) are never written to the server log. It then reads the
 * server's CSV log through `pg_read_binary_file` (superuser of a disposable cluster) and rebuilds
 * every transaction of every backend:
 *
 *  - commitMs:  duration of the COMMIT statement itself (WAL flush, deferred triggers, NOTIFY queue)
 *  - txMs:      BEGIN start to COMMIT end on the server (includes the waits for the API between
 *               statements; the stricter reading of "commit time of one scan transaction")
 *  - busyMs:    sum of the statement durations inside the transaction (server work only)
 *
 * A scan transaction is one that inserts into raw_scan_event. When the server preloads
 * pg_stat_statements, the per-statement means and maxima are added for cross-checking.
 *
 * Requirements on the server (disposable test cluster only): log_destination includes csvlog and
 * logging_collector = on. Statement logging adds its own cost to every statement, so latencies
 * measured with the profile on are pessimistic.
 */

export interface TxSummary {
  transactions: number;
  commitMs: LatencySummary;
  txMs: LatencySummary;
  busyMs: LatencySummary;
  statementsPerTx: number;
}

export interface CommitReport {
  scanTransactions: TxSummary;
  otherTransactions: TxSummary;
  rolledBack: number;
  logBytes: number;
  logRecords: number;
  statements: Array<{
    query: string;
    calls: number;
    meanMs: number;
    maxMs: number;
    stddevMs: number;
  }> | null;
  /**
   * Threshold mode (`thresholdMs` > 0): only statements at or over the threshold are logged, so the
   * load runs almost unperturbed. Every logged COMMIT is counted against the number of scan
   * transactions (raw_scan_event inserts from pg_stat_statements). Read-only transactions commit
   * without a WAL flush, so slow COMMITs are attributed to writing transactions: the shares are an
   * upper bound for scan transactions.
   */
  threshold: {
    thresholdMs: number;
    commitsAtOrOver: number;
    commitsOver150Ms: number;
    slowestCommitsMs: number[];
    scanTransactions: number | null;
    commitsTotal: number | null;
    shareAtOrOverPct: number | null;
    shareOver150Pct: number | null;
  } | null;
  note: string;
}

type Offsets = Map<string, number>;

const SETTING_NAMES = [
  'log_min_duration_statement',
  'log_parameter_max_length',
  'log_parameter_max_length_on_error',
] as const;

/** Minimal RFC 4180 reader for PostgreSQL csvlog, fed in chunks (records may span chunks). */
export class CsvLogReader {
  private field = '';
  private record: string[] = [];
  private quoted = false;
  private pendingQuote = false;
  private readonly onRecord: (r: string[]) => void;
  constructor(onRecord: (r: string[]) => void) {
    this.onRecord = onRecord;
  }

  push(text: string): void {
    for (let i = 0; i < text.length; i++) {
      const ch = text[i]!;
      if (this.pendingQuote) {
        this.pendingQuote = false;
        if (ch === '"') {
          this.field += '"';
          continue;
        }
        this.quoted = false;
      }
      if (this.quoted) {
        if (ch === '"') this.pendingQuote = true;
        else this.field += ch;
        continue;
      }
      if (ch === '"') this.quoted = true;
      else if (ch === ',') {
        this.record.push(this.field);
        this.field = '';
      } else if (ch === '\n') {
        this.record.push(this.field);
        this.field = '';
        this.onRecord(this.record);
        this.record = [];
      } else if (ch !== '\r') this.field += ch;
    }
  }
}

// csvlog columns (PostgreSQL 13+): 0 log_time, 5 session_id, 13 message.
const COL_TIME = 0;
const COL_SESSION = 5;
const COL_MESSAGE = 13;

const DURATION_RE =
  /^duration: ([\d.]+) ms {2}(statement|execute [^:]*|parse [^:]*|bind [^:]*): ([\s\S]*)$/;

interface OpenTx {
  startMs: number;
  busyMs: number;
  statements: number;
  scan: boolean;
}

/** Rebuilds transactions per backend session from statement duration records. */
export class TxAssembler {
  readonly scan = { commit: [] as number[], tx: [] as number[], busy: [] as number[], stmts: 0 };
  readonly other = { commit: [] as number[], tx: [] as number[], busy: [] as number[], stmts: 0 };
  rolledBack = 0;
  records = 0;
  /** Every COMMIT duration logged, inside a rebuilt transaction or not (threshold mode). */
  readonly commits: number[] = [];
  private readonly open = new Map<string, OpenTx>();

  add(r: string[]): void {
    if (r.length <= COL_MESSAGE) return;
    this.records++;
    const m = DURATION_RE.exec(r[COL_MESSAGE]!);
    if (!m) return;
    const duration = Number(m[1]);
    const kind = m[2]!;
    const text = m[3]!.trim();
    const endMs = Date.parse(r[COL_TIME]!.replace(' UTC', 'Z').replace(' ', 'T'));
    const session = r[COL_SESSION]!;
    if (kind === 'statement' && /^COMMIT\b/i.test(text)) this.commits.push(duration);
    if (kind === 'statement' && /^BEGIN\b/i.test(text)) {
      this.open.set(session, {
        startMs: endMs - duration,
        busyMs: duration,
        statements: 0,
        scan: false,
      });
      return;
    }
    const tx = this.open.get(session);
    if (!tx) return;
    if (kind === 'statement' && /^COMMIT\b/i.test(text)) {
      this.open.delete(session);
      const bucket = tx.scan ? this.scan : this.other;
      bucket.commit.push(duration);
      bucket.tx.push(Math.max(duration, endMs - tx.startMs));
      bucket.busy.push(tx.busyMs + duration);
      bucket.stmts += tx.statements;
      return;
    }
    if (kind === 'statement' && /^ROLLBACK\b/i.test(text)) {
      this.open.delete(session);
      this.rolledBack++;
      return;
    }
    tx.busyMs += duration;
    if (!kind.startsWith('parse') && !kind.startsWith('bind')) tx.statements++;
    if (/INSERT\s+INTO\s+raw_scan_event\b/i.test(text)) tx.scan = true;
  }

  summary(which: 'scan' | 'other'): TxSummary {
    const b = this[which];
    return {
      transactions: b.commit.length,
      commitMs: summarise(b.commit),
      txMs: summarise(b.tx),
      busyMs: summarise(b.busy),
      statementsPerTx: b.commit.length ? Math.round((b.stmts / b.commit.length) * 10) / 10 : 0,
    };
  }
}

export class CommitProfiler {
  private readonly db: Db;
  private readonly dbName: string;
  private readonly logDir: string;
  private readonly statementsAvailable: boolean;
  private readonly thresholdMs: number;
  private constructor(
    db: Db,
    dbName: string,
    logDir: string,
    statementsAvailable: boolean,
    thresholdMs: number,
  ) {
    this.db = db;
    this.dbName = dbName;
    this.logDir = logDir;
    this.statementsAvailable = statementsAvailable;
    this.thresholdMs = thresholdMs;
  }

  /** Turn statement logging on for the scratch database. Call BEFORE the API opens connections. */
  static async start(databaseUrl: string, thresholdMs = 0): Promise<CommitProfiler> {
    if (!Number.isInteger(thresholdMs) || thresholdMs < 0) {
      throw new Error('--commit-threshold must be a whole number of milliseconds');
    }
    const dbName = scratchName(databaseUrl);
    const db = new Db({ connectionString: databaseUrl, appRole: null, max: 1 });
    try {
      const { rows } = await db.query<{ name: string; setting: string }>(
        `SELECT name, setting FROM pg_settings
          WHERE name IN ('log_destination', 'logging_collector', 'log_directory', 'shared_preload_libraries')`,
      );
      const s = new Map(rows.map((r) => [r.name, r.setting]));
      if (
        !(s.get('log_destination') ?? '').includes('csvlog') ||
        s.get('logging_collector') !== 'on'
      ) {
        throw new Error(
          '--commit-profile needs a disposable server with log_destination = csvlog and logging_collector = on',
        );
      }
      let statementsAvailable = false;
      if ((s.get('shared_preload_libraries') ?? '').includes('pg_stat_statements')) {
        await db.query('CREATE EXTENSION IF NOT EXISTS pg_stat_statements');
        statementsAvailable = true;
      }
      if (thresholdMs > 0 && !statementsAvailable) {
        throw new Error('--commit-threshold needs pg_stat_statements in shared_preload_libraries');
      }
      const values = [String(thresholdMs), '0', '0'];
      for (const [i, k] of SETTING_NAMES.entries()) {
        await db.query(`ALTER DATABASE "${dbName}" SET ${k} = ${values[i]!}`);
      }
      return new CommitProfiler(
        db,
        dbName,
        s.get('log_directory') ?? 'log',
        statementsAvailable,
        thresholdMs,
      );
    } catch (err) {
      await db.close();
      throw err;
    }
  }

  private async files(): Promise<Array<{ name: string; size: number }>> {
    const { rows } = await this.db.query<{ name: string; size: string }>(
      `SELECT name, size FROM pg_ls_logdir() WHERE name LIKE '%.csv' ORDER BY name`,
    );
    return rows.map((r) => ({ name: r.name, size: Number(r.size) }));
  }

  /** Current end of every log file and a fresh pg_stat_statements window. */
  async mark(): Promise<Offsets> {
    if (this.statementsAvailable) await this.db.query('SELECT pg_stat_statements_reset()');
    return new Map((await this.files()).map((f) => [f.name, f.size]));
  }

  /** Read the log written since `mark` and summarise the transactions it contains. */
  async collect(mark: Offsets): Promise<CommitReport> {
    // Let the collector flush the last records of the scenario.
    await new Promise((r) => setTimeout(r, 1000));
    const asm = new TxAssembler();
    const reader = new CsvLogReader((rec) => asm.add(rec));
    const decoder = new TextDecoder('utf-8');
    const CHUNK = 8 * 1024 * 1024;
    let bytes = 0;
    for (const f of await this.files()) {
      let offset = mark.get(f.name) ?? 0;
      const path = `${this.logDir}/${f.name}`;
      while (offset < f.size) {
        const len = Math.min(CHUNK, f.size - offset);
        const { rows } = await this.db.query<{ b: Buffer }>(
          'SELECT pg_read_binary_file($1, $2, $3) AS b',
          [path, offset, len],
        );
        const buf = rows[0]!.b;
        reader.push(decoder.decode(buf, { stream: true }));
        offset += buf.length;
        bytes += buf.length;
        if (buf.length === 0) break;
      }
    }
    reader.push(decoder.decode());
    let statements: CommitReport['statements'] = null;
    if (this.statementsAvailable) {
      const { rows } = await this.db.query<{
        query: string;
        calls: string;
        mean: number;
        max: number;
        stddev: number;
      }>(
        `SELECT left(regexp_replace(query, '\\s+', ' ', 'g'), 120) AS query, calls,
                mean_exec_time AS mean, max_exec_time AS max, stddev_exec_time AS stddev
           FROM pg_stat_statements s JOIN pg_database d ON d.oid = s.dbid
          WHERE d.datname = $1
          ORDER BY total_exec_time DESC LIMIT 25`,
        [this.dbName],
      );
      const r2 = (v: number) => Math.round(v * 100) / 100;
      statements = rows.map((r) => ({
        query: r.query,
        calls: Number(r.calls),
        meanMs: r2(r.mean),
        maxMs: r2(r.max),
        stddevMs: r2(r.stddev),
      }));
    }
    let threshold: CommitReport['threshold'] = null;
    if (this.thresholdMs > 0) {
      const { rows } = await this.db.query<{ scans: string | null; commits: string | null }>(
        `SELECT sum(calls) FILTER (WHERE query ILIKE 'INSERT INTO raw_scan_event%') AS scans,
                sum(calls) FILTER (WHERE upper(btrim(query)) = 'COMMIT') AS commits
           FROM pg_stat_statements s JOIN pg_database d ON d.oid = s.dbid
          WHERE d.datname = $1`,
        [this.dbName],
      );
      const count = (v: string | null | undefined) =>
        v === null || v === undefined ? null : Number(v);
      const scans = count(rows[0]?.scans);
      const commits = count(rows[0]?.commits);
      const over = asm.commits.length;
      const over150 = asm.commits.filter((d) => d > 150).length;
      const pct = (n: number) => (scans ? Math.round((n / scans) * 10000) / 100 : null);
      threshold = {
        thresholdMs: this.thresholdMs,
        commitsAtOrOver: over,
        commitsOver150Ms: over150,
        slowestCommitsMs: [...asm.commits].sort((a, b) => b - a).slice(0, 10),
        scanTransactions: scans,
        commitsTotal: commits,
        shareAtOrOverPct: pct(over),
        shareOver150Pct: pct(over150),
      };
    }
    return {
      threshold,
      scanTransactions: asm.summary('scan'),
      otherTransactions: asm.summary('other'),
      rolledBack: asm.rolledBack,
      logBytes: bytes,
      logRecords: asm.records,
      statements,
      note:
        this.thresholdMs > 0
          ? `Threshold mode: only statements >= ${this.thresholdMs} ms were logged; see threshold. Transaction summaries are empty by design.`
          : 'Server-side timings from log_min_duration_statement = 0 (statement logging on, so pessimistic). commitMs = COMMIT statement; txMs = BEGIN start to COMMIT end; busyMs = sum of statement durations.',
    };
  }

  /** Remove the logging settings from the scratch database. */
  async stop(): Promise<void> {
    try {
      for (const k of SETTING_NAMES) {
        await this.db.query(`ALTER DATABASE "${this.dbName}" RESET ${k}`);
      }
    } finally {
      await this.db.close();
    }
  }
}
