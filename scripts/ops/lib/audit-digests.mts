/**
 * Pure checks of the stored audit digests and the chain head against a verified chain (FR-103,
 * SEC-029, DOC-045 PR-04). Kept free of database access so the rules are unit-tested
 * (scripts/ops/tests/audit-digests.test.mts); scripts/ops/verify-audit-chain.mts feeds them.
 */

export interface ChainSummary {
  ok: boolean;
  firstSeq: number | null;
  lastSeq: number | null;
}

export interface DigestRow {
  digest_date: string;
  last_seq: number;
  last_hash: Buffer;
  /** Hash of the audit_event row at last_seq, or null when that row is not in the table. */
  row_hash: Buffer | null;
}

export interface DigestCheck {
  digest_date: string;
  last_seq: number;
  ok: boolean;
  problem: string | null;
}

/**
 * A retention purge may remove the OLDEST rows, so a digest whose last_seq lies before the first
 * remaining row is not evidence of tampering. A digested row missing inside or after the remaining
 * chain is - including the case where the table is empty (every row deleted, or a restore from a
 * backup without them).
 */
export function checkDigests(chain: ChainSummary, digests: readonly DigestRow[]): DigestCheck[] {
  return digests.map((d) => {
    const lastSeq = Number(d.last_seq);
    if (d.row_hash === null) {
      const purgedBefore = chain.firstSeq !== null && lastSeq < chain.firstSeq;
      return {
        digest_date: d.digest_date,
        last_seq: lastSeq,
        ok: purgedBefore,
        problem: purgedBefore
          ? null
          : chain.firstSeq === null
            ? 'digested rows are missing: the audit chain is empty'
            : 'digested row is missing from the chain',
      };
    }
    const ok = d.row_hash.equals(d.last_hash);
    return {
      digest_date: d.digest_date,
      last_seq: lastSeq,
      ok,
      problem: ok ? null : 'digest hash differs from the chain',
    };
  });
}

/**
 * The chain head (audit_chain_head, maintained by the insert trigger) records how far the chain has
 * grown. Rows at or below it that are gone from the end of the table are a truncation: the API's
 * verifier compares the head only when at least one row exists, so an EMPTY table with a head above
 * zero is checked here.
 */
export function headProblem(chain: ChainSummary, headLastSeq: number | null): string | null {
  const head = headLastSeq === null ? 0 : Number(headLastSeq);
  if (chain.lastSeq === null && head > 0) {
    return `audit chain is empty but the chain head is at seq ${head}`;
  }
  return null;
}
