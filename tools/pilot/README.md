# Pilot reconciliation tool

Compares the transcribed paper register with the system's Daily register exports (WP-G7;
TEST-015, OPS-028, TC-PIL-001). Procedure and templates:
[docs/qa/uat/pilot-paper-register.md](../../docs/qa/uat/pilot-paper-register.md).

```bash
node tools/pilot/src/cli.ts --paper paper.csv --system daily-register.csv [--system ...] \
  [--explained mismatches.csv] [--out dir] [--tolerance-min 10] [--presence-only]
```

Exit 0: zero unexplained mismatches; 1: unexplained mismatches remain; 2: input problems.
Every paper day needs its Daily register export (a header-only export for a day without visits);
keep the app's file name `<CENTER>_daily-register_<YYYY-MM-DD>.csv` or pass `--center` / `--date`.

Peak interval and consecutive children (NFR-072, TC-HW-006):
`node tools/pilot/src/interval-cli.ts --sheet timing.csv`, see
[docs/qa/uat/peak-interval-and-consecutive-children.md](../../docs/qa/uat/peak-interval-and-consecutive-children.md).
`examples/` holds synthetic files (no real children) to try it; the 2 Dec export has no visit
(scanner down all day), so both paper rows of that day are reported:

```bash
node tools/pilot/src/cli.ts --paper tools/pilot/examples/paper-register-example.csv \
  --system tools/pilot/examples/DEMO_daily-register_2026-12-01.csv \
  --system tools/pilot/examples/DEMO_daily-register_2026-12-02.csv --out /tmp/pilot-demo
```

Tests: `BKL_TEST_NS=<ns> npx vitest run --config tools/vitest.config.ts pilot`.
