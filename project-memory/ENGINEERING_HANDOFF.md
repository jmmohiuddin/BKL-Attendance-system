# Engineering Handoff (start here)

**What we are building.** The BKL Student Attendance System: children scan their worksheet code at a kiosk PWA station; a central TypeScript/Fastify/PostgreSQL modular monolith interprets scans into arrivals, departures and sessions; staff see who is present, correct records without overwriting evidence, and export a monthly per-student summary for the manual AB Report. Phase one is standalone (no IMS). PROJECT_CONTEXT.md has the one-page product and scope.

**Status of the sources.** The v2 package (54 documents + QA-001/QA-002 + REG-001/REG-002, v1.0 of 1 Dec 2026) is *issued for BKL review, not approved*. No BKL decisions are recorded yet. Every 'Proposed - awaiting BKL approval' value is built as **configuration with the documented default** (IMP-019). Never invent requirements, Bangla text, BKL answers or test results.

## Read in this order

1. `ARCHITECTURE_DECISIONS.md` (IMP-001..IMP-020) and `INTEGRATION_CONTRACTS.md` (binding: module ownership, HTTP, auth, station contract, SSE, domain API, testing).
2. `WORK_ASSIGNMENTS.md`: find your WP; it lists requirement IDs, owned files, dependencies, test cases, acceptance criteria and your reading list with file paths.
3. `PRODUCT_KNOWLEDGE_BASE.md`: states, interpretation order, parameters with defaults, roles and permission matrix, correction authority, reports, station feedback catalogue, offline rules, retention, NFR targets, security controls.
4. Your WP's rows in `REQUIREMENTS_TRACEABILITY.md` (source section and line for each requirement) and the full text in `MASTER_REQUIREMENTS.md`.
5. Section pointers: `TECHNICAL_REFERENCE_INDEX.md`, `DESIGN_AND_UX_REFERENCE_INDEX.md`, `TESTING_DOCUMENT_INDEX.md`. Local sources live under `docs/source/` and are immutable.
6. Before deciding anything contested: `DOCUMENT_CONFLICT_REGISTER.md` (CNF-01..30, QA-001 fixes, KB-CNF-01..16) and the authority hierarchy in `DOCUMENT_INDEX.md`.

## Non-negotiables

- No success shown to a child without a durable save (BR-ATT-018); only the short display name about 3 s in S3/S4, never times, IDs or lists (BR-ATT-035).
- Append-only ledger; corrections are new records with reason; audit in the same transaction; no hard deletes (BR-ATT-024, BR-ATT-028, FR-102).
- Center isolation on every query/export, 404 out of scope (IMP-008); station credential limited to scans, heartbeat, own roster (API-006).
- Scan endpoint is `POST /api/v1/scans` (CNF-17), never `/scan-events`.
- Test names carry TC and requirement IDs (`it('TC-ARR-001 FR-018 ...')`); the traceability generator greps them.
- Only synthetic data; no production environment (hosting region OQ-031 open).

## When you finish a WP

Report requirement IDs implemented, files, exact test commands with pass/fail counts, deviations and blockers. The orchestrator then updates `tools/work_packages.py` (status) and runs:

```
python3 project-memory/tools/build_all.py          # regenerate all registers and validate invariants
python3 project-memory/tools/build_all.py --check  # also fail if committed registers were stale
```

## Open externally (do not wait on these; build the configurable default)

Hosting region and counsel review (BLK-01, BLK-05), real worksheets and scanner bench (BLK-02, BLK-03), BKL rule approvals B1-B10 (BLK-04), native Bangla reviewer (BLK-07), usability rounds and pilot centers (BLK-08, BLK-09). Details: `ASSUMPTIONS_AND_BLOCKERS.md`, `MISSING_INFORMATION_REGISTER.md`. Record any answer first in `PROGRESS_TRACKER.md` (decision log).

## Organisation

Ten groups A-J with leads LEAD-A..LEAD-J and 59 work packages (agents AG-WP-*): `AGENT_REGISTRY.md` (incl. document-to-agent matrix). Foundation wave running: WP-F1 API core + DB + access + centers, WP-F2 domain rules engine, WP-F3 web foundation, WP-K1 knowledge base (this package).
