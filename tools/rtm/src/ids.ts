/**
 * Traceability IDs in test names (INTEGRATION_CONTRACTS §8, TEST-001): test-case IDs (TC-ARR-001,
 * TC-BR-ATT-…) and requirement IDs (FR-018, BR-ATT-005, NFR-005, SEC-042, …).
 */

export const REQUIREMENT_TYPES = [
  'BR-ATT',
  'FR',
  'NFR',
  'SEC',
  'UX',
  'OPS',
  'DATA',
  'API',
  'HW',
  'TEST',
  'BIZ',
] as const;

const REQ_RE = new RegExp(`(?<![A-Z0-9-])(${REQUIREMENT_TYPES.join('|')})-(\\d{3})(?![0-9])`, 'g');
const TC_RE = /(?<![A-Z0-9-])TC-([A-Z][A-Z0-9]*(?:-[A-Z][A-Z0-9]*)*)-(\d{3})(?![0-9])/g;

export interface ExtractedIds {
  testCases: string[];
  requirements: string[];
}

/** IDs mentioned in a test name; a requirement inside a TC id (TC-FR-015) is not a requirement. */
export function extractIds(text: string): ExtractedIds {
  const testCases = new Set<string>();
  const requirements = new Set<string>();
  const withoutTc = text.replace(TC_RE, (m) => {
    testCases.add(m);
    return ' '.repeat(m.length);
  });
  for (const m of withoutTc.matchAll(REQ_RE)) requirements.add(`${m[1]}-${m[2]}`);
  return { testCases: [...testCases].sort(), requirements: [...requirements].sort() };
}

/** Marker for tests of rules BKL has not confirmed (TEST-002). */
export const BKL_PENDING_RE = /blocked\s*[-–:]\s*bkl decision pending/i;
