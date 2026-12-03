import { describe, expect, it } from 'vitest';
import { CsvLogReader, TxAssembler } from './commit-profile.ts';

/**
 * NFR-004 / TC-NFR-002 commit-time profile: the csvlog reader and the transaction assembler that turn
 * PostgreSQL statement-duration records into per-transaction COMMIT and BEGIN..COMMIT times.
 */

/** One csvlog record (26 columns, PostgreSQL 13+); only log_time, session_id and message matter. */
function record(time: string, session: string, message: string): string {
  const q = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const cols = Array.from({ length: 26 }, () => '');
  cols[0] = `2026-12-03 21:00:${time} UTC`;
  cols[1] = 'postgres';
  cols[2] = 'bkl_scratch';
  cols[3] = '100';
  cols[5] = session;
  cols[11] = 'LOG';
  cols[12] = '00000';
  cols[13] = q(message);
  return `${cols.join(',')}\n`;
}

function parse(text: string, chunk = 7): TxAssembler {
  const asm = new TxAssembler();
  const reader = new CsvLogReader((r) => asm.add(r));
  for (let i = 0; i < text.length; i += chunk) reader.push(text.slice(i, i + chunk));
  return asm;
}

describe('NFR-004 commit profile (TC-NFR-002)', () => {
  it('TC-NFR-002 NFR-004 splits scan and other transactions and times COMMIT and BEGIN..COMMIT', () => {
    const log = [
      record('00.000', 'a', 'duration: 0.100 ms  statement: BEGIN'),
      record(
        '00.004',
        'a',
        'duration: 0.300 ms  parse <unnamed>: INSERT INTO raw_scan_event (scan_id) VALUES ($1)',
      ),
      record(
        '00.005',
        'a',
        'duration: 0.100 ms  bind <unnamed>: INSERT INTO raw_scan_event (scan_id) VALUES ($1)',
      ),
      record(
        '00.010',
        'a',
        'duration: 2.000 ms  execute <unnamed>: INSERT INTO raw_scan_event (scan_id) VALUES ($1)',
      ),
      // A second backend interleaves a read-only transaction.
      record('00.011', 'b', 'duration: 0.040 ms  statement: BEGIN READ ONLY'),
      record('00.012', 'b', 'duration: 0.500 ms  execute <unnamed>: SELECT 1'),
      record('00.013', 'b', 'duration: 0.020 ms  statement: COMMIT'),
      record('00.030', 'a', 'duration: 4.000 ms  statement: COMMIT'),
      // Rolled back scan: not a commit.
      record('00.040', 'a', 'duration: 0.050 ms  statement: BEGIN'),
      record(
        '00.041',
        'a',
        'duration: 0.500 ms  execute <unnamed>: INSERT INTO raw_scan_event VALUES ($1)',
      ),
      record('00.042', 'a', 'duration: 0.010 ms  statement: ROLLBACK'),
      // Statement outside a transaction and a non-duration message are ignored.
      record('00.050', 'c', 'duration: 1.000 ms  statement: SELECT 1'),
      record('00.051', 'c', 'connection authorized: user=postgres'),
    ].join('');
    const asm = parse(log);
    const scan = asm.summary('scan');
    expect(scan.transactions).toBe(1);
    expect(scan.commitMs.p50).toBe(4);
    // BEGIN started 0.1 ms before 00.000; COMMIT ended at 00.030: 30.1 ms.
    expect(scan.txMs.p50).toBe(30.1);
    expect(scan.busyMs.p50).toBe(6.5);
    expect(scan.statementsPerTx).toBe(1);
    const other = asm.summary('other');
    expect(other.transactions).toBe(1);
    expect(other.commitMs.p50).toBe(0);
    expect(asm.rolledBack).toBe(1);
    expect(asm.records).toBe(13);
    expect(asm.commits).toEqual([0.02, 4]);
  });

  it('TC-NFR-002 NFR-004 threshold mode counts slow COMMITs even without their BEGIN', () => {
    // With log_min_duration_statement = 50 only the slow statements reach the log.
    const log =
      record('02.000', 'x', 'duration: 61.000 ms  statement: COMMIT') +
      record('02.100', 'y', 'duration: 151.500 ms  statement: COMMIT') +
      record('02.200', 'y', 'duration: 75.000 ms  execute <unnamed>: SELECT pg_sleep(0.075)');
    const asm = parse(log);
    expect(asm.commits).toEqual([61, 151.5]);
    expect(asm.summary('scan').transactions).toBe(0);
  });

  it('NFR-004 quoted fields with commas, doubled quotes and newlines survive chunk boundaries', () => {
    const msg =
      'duration: 1.500 ms  execute <unnamed>: INSERT INTO raw_scan_event (a, b)\nVALUES (\'x,"y"\')';
    const log =
      record('01.000', 's', 'duration: 0.010 ms  statement: BEGIN') +
      record('01.002', 's', msg) +
      record('01.010', 's', 'duration: 1.000 ms  statement: COMMIT');
    for (const chunk of [1, 3, 64, 4096]) {
      const scan = parse(log, chunk).summary('scan');
      expect(scan.transactions).toBe(1);
      expect(scan.commitMs.p50).toBe(1);
    }
  });
});
