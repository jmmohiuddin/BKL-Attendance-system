/** node --test scripts/ops/tests/*.test.mts  (audit digest / chain head rules; SEC-029, PR-04). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkDigests, headProblem, type DigestRow } from '../lib/audit-digests.mts';

const h = (n: number) => Buffer.alloc(32, n);
const digest = (last_seq: number, last_hash: Buffer, row_hash: Buffer | null): DigestRow => ({
  digest_date: `2026-12-0${last_seq % 9}`,
  last_seq,
  last_hash,
  row_hash,
});
const chain = { ok: true, firstSeq: 100, lastSeq: 200 };

void test('SEC-029 a digest matching its chain row passes; a different hash fails', () => {
  const [ok, bad] = checkDigests(chain, [digest(150, h(1), h(1)), digest(160, h(1), h(2))]);
  assert.equal(ok!.ok, true);
  assert.equal(bad!.ok, false);
  assert.equal(bad!.problem, 'digest hash differs from the chain');
});

void test('SEC-029 a digest before the first remaining row is a retention purge, not tampering', () => {
  const [r] = checkDigests(chain, [digest(99, h(1), null)]);
  assert.equal(r!.ok, true);
});

void test('SEC-029 a digested row missing inside or after the chain fails', () => {
  const [inside, after] = checkDigests(chain, [digest(150, h(1), null), digest(250, h(1), null)]);
  assert.equal(inside!.ok, false);
  assert.equal(after!.ok, false);
});

void test('SEC-029 digests over an EMPTY audit table fail (rows deleted or missing from a restore)', () => {
  const [r] = checkDigests({ ok: true, firstSeq: null, lastSeq: null }, [digest(5, h(1), null)]);
  assert.equal(r!.ok, false);
  assert.match(r!.problem ?? '', /audit chain is empty/);
});

void test('SEC-029 an empty audit table with the chain head above zero is a truncation', () => {
  const empty = { ok: true, firstSeq: null, lastSeq: null };
  assert.match(headProblem(empty, 42) ?? '', /chain head is at seq 42/);
  assert.equal(headProblem(empty, 0), null);
  assert.equal(headProblem(empty, null), null);
  assert.equal(headProblem(chain, 200), null);
});
