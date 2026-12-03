#!/usr/bin/env node
// Bangla / English catalogue audit (WP-A2; TC-LOC-001). The logic and its documentation live in
// tools/i18n-audit/audit.ts (loaded through Node 22 type stripping).
//   node tools/i18n-audit.mjs [--write] [--json]
import { main } from './i18n-audit/audit.ts';

main(process.argv.slice(2)).then(
  (code) => {
    process.exitCode = code;
  },
  (err) => {
    process.stderr.write(`${err instanceof Error ? (err.stack ?? err.message) : String(err)}\n`);
    process.exitCode = 2;
  },
);
