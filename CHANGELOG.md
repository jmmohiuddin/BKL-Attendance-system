# Changelog

All notable changes to the BKL Student Attendance System. Built from the git history
(`git log`), grouped by feature area. Versions follow semantic versioning (OPS-004). Release notes
per version, with scope, known limitations and blockers, are in [`docs/release/`](docs/release/).

No version has been tagged yet: every commit so far is on the way to the first release candidate,
`v1.0.0-rc1` ([release notes](docs/release/release-notes-v1.0.0-rc1.md)). At the time of writing
the workspace packages still carry version `0.1.0`; the release workflow refuses a tag whose version
does not match the package versions, so the version bump is part of cutting the tag.

Commit hashes are abbreviated. Commits titled "wip: checkpoint" hold work of agents that were still
running when the checkpoint was taken and were not verified when committed; the work in them is
verified when a later wave commit includes it. The latest checkpoint (`f48e2c8`) has no later wave
commit yet. They are listed at the end for completeness.

## [Unreleased]

### Continuous integration and release evidence (WP-I1 follow-up, NFR-097, WP-J4)

- CI `docs` job: API documentation coverage check (`docs/api/check-openapi-coverage.mjs`) and its
  rule tests, and staleness checks of the generated API, settings and environment-variable
  references (`--check`).
- CI `rtm-evidence` job: runs every vitest project and joins the results, plus the Playwright
  report of the e2e job, with REG-002 (`tools/rtm`). Publishes `RTM_EVIDENCE.md` and a JSON summary
  as the `rtm-evidence` artifact. Fails on any failed test, a core regression suite without a
  passing test, an in-scope requirement without a REG-002 test case, a missing E2E report, or an
  in-scope requirement that had passing automated evidence and lost it (NFR-097 regression gate,
  baseline `tools/rtm/evidence-baseline.json`).
- RTM tool: `--baseline`, `--update-baseline` and `--summary` options. A malformed baseline fails
  the run, and `--update-baseline` still compares against the existing baseline first, so a
  refresh cannot hide lost evidence.
- CI also runs on `merge_group`, so merges through a merge queue run the core suite (NFR-097).
- Release workflow: documentation checks, and the release notes for the tagged version must be
  committed under `docs/release/` before the release can be built. `docs/release/check-release-notes.mjs`
  (CI `docs` job and release `verify` job) checks the version, the OPS-004/DOC-048 sections
  (compatibility, BKL approval, limitations, blockers, deployment) and that quoted evidence paths
  exist.
- Release documentation: this changelog, release notes for `v1.0.0-rc1`, and the go-live readiness
  checklist with its evidence map (`docs/release/go-live-readiness.md`).

## Pre-release history (2026-12-03)

### Source documents and project memory

- Repository initialised with the Drive source index (`f80382e`).
- Mechanical conversion of the 91 Drive source files: documentation set v2 (DOC-000..DOC-054,
  QA-001/002, REG-001/002), the brief and the 25 research tracks (`b3b467b`, `dad7801`).
- pnpm monorepo scaffold with pinned dependencies; architecture decisions and integration
  contracts recorded in `project-memory/` (`812a639`).
- Knowledge base, requirement coverage, conflict and missing-information registers and the
  59 work packages (`a9d222e`).

### Foundation

- Six SQL migrations: every DOC-013 table plus support tables, row-level security per center,
  append-only ledgers, audit hash chain, seed programs and default settings (`a9d222e`).
- API core: configuration, scoped RLS transactions, problem+json errors, log redaction,
  helmet/CSP, rate limits, CSRF, OpenAPI, idempotency store, SSE hub, job queue (`a9d222e`).
- Access: Argon2id passwords, TOTP MFA, sessions, lockout, users and roles, break-glass; centers
  and settings; remembered language (`a9d222e`).
- Domain rules engine (`packages/domain`): interpretation, guards, multi-visit policies,
  durations, day close, correction authority, replay, wire converters (`a9d222e`).
- Web shell: router, staff shell, station shell, API client, Bangla/English i18n, design tokens and
  UI kit (`a9d222e`).

### Attendance capture and student register

- `POST /scans` single and batch with idempotency, one scan per transaction, device bearer
  authentication, reserved test card, clock-offset and offline flags (`eab1494`).
- Present list, sessions, raw scan log, unresolved visits and resolutions; day-close and
  presence-sweep jobs; daily integrity checks; offline replay in capture order with
  reinterpretation records (`eab1494`).
- Student register (duplicates, status, assignments, enrollments, transfer, merge, consent
  reference); credential lifecycle; CSV/XLSX import with dry run and reversible batches; consent
  gate at scan time (`eab1494`).

### Devices, live view and station

- Station enrolment, heartbeat, roster, readiness alerts (`2b8a139`).
- Today screen data, needs-attention queue and live updates over SSE (`2b8a139`).
- Station kiosk PWA with a durable offline outbox (`2b8a139`).

### Corrections, audit and reporting

- Corrections with approvals and undo, reporting periods, paper back-entry (`3c5afeb`).
- Audit viewer and audit digest (`3c5afeb`).
- Reports, monthly summaries and safe exports (`3c5afeb`).

### Staff application

- Students, codes, import, settings, users and roles, break-glass screens (`8a60649`).
- Today screen, close the day, stations administration (`ada0401`).
- History, session detail, corrections with undo and approvals, review queue, reporting months,
  paper back-entry, audit viewer; reports, exports and print view (`c1f3dfe`).

### Privacy, security and operations

- Data-subject requests, anonymisation, retention, metrics, readiness, fleet view, dormant
  integration contract (`c8b25f2`).
- Authorization matrix and security test suites, security event logging, error redaction, threat
  model and ASVS checklist (`ada0401`).
- Dockerfile, compose files, CI pipeline, backup and restore drill, alert rules, station update
  channel (`c8b25f2`).

### Fixes

- Dependencies: zod upgraded to 4.6.7 and exceljs's uuid overridden to 11.1.1; `pnpm audit`
  reports no known vulnerabilities (resolves D-01 high, D-02 moderate) (`8400ebd`).

### Quality assurance tooling

- Namespaced test databases (`BKL_TEST_NS`) so concurrent runs do not drop each other's
  databases (`338b9e5`).
- Synthetic data generator, RTM evidence tool, Playwright base, database capacity review
  (`8a60649`).

### Documentation

- API guide with the coverage check; admin manual; generated settings and environment-variable
  references; deployment guide; runbooks; user and station manuals; BKL decision log; privacy pack
  (`73e56c2`).

### Checkpoint commits (unverified at the time they were taken)

`36c6ee2`, `83a00e9`, `a8aacc0`, `1be21ea`, `d74f62c`, `a9f6894`, `f48e2c8`.
