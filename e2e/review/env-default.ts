import { join } from 'node:path';
import { E2E_DIR } from '../fixtures/env.ts';

/**
 * Defaults of the review suite (e2e/review). Imported FIRST by playwright.config.ts so that the
 * journey-suite helpers it reuses (../journeys/support/env.ts reads these variables when it is
 * evaluated) get this suite's own directory, ports and scratch database: the review suite never shares
 * a database, a port or a secrets file with a journeys run on the same machine.
 *
 *   JRN_DIR           default e2e/test-results/review
 *   JRN_DATABASE_URL  default postgres://postgres@localhost:5432/bkl_review_scratch (dropped and re-seeded)
 *   JRN_API_PORT      default 3337
 *   JRN_WEB_PORT      default 5337
 */
process.env.JRN_DIR ??= join(E2E_DIR, 'test-results', 'review');
process.env.JRN_DATABASE_URL ??= 'postgres://postgres@localhost:5432/bkl_review_scratch';
process.env.JRN_API_PORT ??= '3337';
process.env.JRN_WEB_PORT ??= '5337';
