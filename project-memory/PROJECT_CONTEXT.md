# Project Context

## Product

**BKL Student Attendance System.** Children scan their worksheet code at a child-facing scanning station when they arrive at and leave a Kumon center. The system records arrivals, departures and stay duration, shows staff who is in the center, keeps the full history, supports authorized corrections that preserve the original record, and produces a monthly per-student summary that helps instructors fill in the AB Report by hand.

- What BKL asked for: client brief Part 1, requirements A-I and the seven-step process (`docs/source/brief/00 - Documents brief ...md`); business objectives BIZ-001..BIZ-012 (DOC-002; MASTER_REQUIREMENTS.md).
- How it is built: the v2 documentation package (54 documents plus QA-001, QA-002, REG-001, REG-002), the implementation decisions in ARCHITECTURE_DECISIONS.md (IMP-001..IMP-020) and the binding contracts in INTEGRATION_CONTRACTS.md.

## Client, vendor and stakeholders

| Party | Role | Source |
|---|---|---|
| BRAC Kumon Limited (BKL) | Client; operator of Kumon Math and English centers in Bangladesh; proposed data fiduciary (subject to counsel, OQ-010) | Brief; DOC-002; DOC-050 s.5 |
| Nimikh | Vendor: product, engineering, QA, hosting operations and support proposal | All v2 documents ('Prepared by Nimikh') |
| Students (about 4 years and up) and guardians | Children scan; guardians are informed and give consent where required | BIZ-007; DOC-003 s.7-s.8; SEC-035 |
| Center Staff (assistants) | Monitor attendance, help children, record missed scans for today | DOC-017 s.9 |
| Center Lead (owner-instructor / center manager) | Accountable for the center's attendance, corrections, students and exports; phone-first | DOC-017 s.9; DOC-003 s.8 |
| BKL head office (HQ Administrator, HQ Viewer if approved, operations, IT) | Centers, users, credential rules, approvals of older corrections; aggregates only if approved | DOC-017 s.9; FR-091 |
| Technical Administrator (Nimikh) | System status, devices, backups; break-glass only for personal data | FR-077 |
| Auditor (if BKL appoints one) | Read-only reports and audit log | DOC-017 s.9 |
| Gate signers | BKL sponsor, BKL program lead, BKL IT, Nimikh QA lead, engineering lead, UX lead, security tester, Nimikh CEO (names open, OQ-043) | DOC-034 s.3; DOC-028 s.12 |
| BKL legal counsel | PDPA 2026 classification, consent, hosting abroad, retention | DOC-050 s.18; OQ-010, OQ-016, OQ-029..OQ-031 |

## Scope

| Scope class | Phases | Count (REG-002) | Rule |
|---|---|---|---|
| In scope | P1 (pilot release) and P1P (production release, needed before national rollout) | 437 | Built in this delivery (IMP-019) |
| Deferred | P2 (FR-091 HQ aggregate view, API-014 integration scopes) and P3 (HW-018 companion agent, SEC-033 SIEM/ISO 27001, SEC-034 passkeys for all and signed scanner identity) | 5 | Not built; design hooks only where the requirement says so |
| Business-level | BIZ-001..BIZ-012 (phase '-') | 12 | Accepted through UAT and pilot evidence |

Phase one is standalone: no IMS or other BKL system connection (BIZ-004); API-ready through a dormant boundary (BIZ-006, API-013). Not in phase one: automatic AB Report, parent notifications, IMS synchronisation, biometrics or photos, HQ identifiable dashboards. Scope control and change requests: DOC-031.

Delivery phases (DOC-028 s.3-s.4): Phase 0 discovery (worksheet test, site survey, rule decisions, signed requirements baseline); design; student data preparation (BKL-led); UI/UX prototype validation with children and instructors; core development; scanner integration; QA and hardware testing; DevOps; pilot deployment; pilot run; production rollout by waves. Phase 2 (IMS integration and extended features) starts only after paid IMS discovery; Phase 3 is optional.

## Phase gates

| Gate | Meaning | Signers (proposed) | Source |
|---|---|---|---|
| G1 | Internal QA passed | Nimikh QA lead + engineering lead | DOC-034 s.3/s.9; DOC-028 s.12 |
| G2 | Hardware validated (bench test) | QA lead + BKL IT | DOC-043; DOC-028 s.12 |
| G3 | Child usability passed | BKL program lead + Nimikh UX lead | DOC-041; DOC-028 s.12 |
| G4 | Security ready | Security tester + BKL IT | DOC-040; DOC-028 s.12 |
| G5 | Pilot ready (UAT signed) | BKL sponsor | DOC-038; DOC-048 s.4 |
| G6 | Production ready | BKL sponsor + Nimikh CEO | DOC-048 s.5 |
| RG1-RG4 | Rollout gates: pilot start, pilot exit after at least one month (RG3), per-wave (RG4) | BKL | DOC-026; DOC-048 s.5-s.6 |

Milestones (DOC-028 s.5, proposal): M1 contract 20%; M2 design sign-off 20%; M3 UAT sign-off 25%; M4 pilot acceptance 20%; M5 production acceptance 15%.

**Readiness verdict** (QA-002 s.2): the package is ready for BKL review; it is **not approved** as a build baseline (needs B1-B8 answers and four approvals); building formally follows Phase 0 discovery. This engineering effort builds the configurable product now, with every unconfirmed value as configuration (IMP-019); see MISSING_INFORMATION_REGISTER.md and ASSUMPTIONS_AND_BLOCKERS.md.

## Key constraints

1. **No success without a durable save**: the child sees success only after a server commit or a durable local queue write (BR-ATT-018, FR-005).
2. **Child privacy at the station**: only the approved short display name, about 3 s, in S3/S4; never a time, duration, ID or list (BR-ATT-035).
3. **Evidence is never overwritten**: append-only ledger, corrections as new records, audit in the same transaction, no hard deletes within retention (BR-ATT-024, BR-ATT-028, FR-102).
4. **Center isolation** on every query and export; out-of-scope objects return 404 (DOC-017 s.10; IMP-008).
5. **Bangla first**, complete Bangla and English staff UI; no invented Bangla text (FR-106, DOC-052, QA-001 s.5.4).
6. **Minimum data**: no photo, biometrics, national ID, address, health, religion or fee data (DATA-003).
7. **Provisional values are configuration** (IMP-019): guards, debounce, day close, multi-visit policy, retention, thresholds.
8. **Synthetic data only** outside production; no production environment until hosting region and counsel decisions (SEC-042; OQ-031).
9. **Time**: stored in UTC, displayed in Asia/Dhaka; attendance day is the local date of the arrival (BR-ATT-029, BR-ATT-030).
10. **Phase-one stack and boundaries**: INTEGRATION_CONTRACTS.md (module ownership, HTTP conventions, auth, station contract, SSE, domain API, testing contract).

## Where to find things (glossary and indexes)

| Need | File |
|---|---|
| One-page start | ENGINEERING_HANDOFF.md |
| Rules, parameters, roles, catalogues, targets | PRODUCT_KNOWLEDGE_BASE.md |
| All 454 requirements with scope | MASTER_REQUIREMENTS.md |
| Requirement -> module -> WP -> tests | REQUIREMENTS_TRACEABILITY.md, REQUIREMENT_COVERAGE_MATRIX.md |
| Who builds what | WORK_ASSIGNMENTS.md, AGENT_REGISTRY.md |
| Sources and authority | DOCUMENT_INDEX.md, DRIVE_DOCUMENT_REGISTER.md, DRIVE_SOURCE_INDEX.md |
| Section pointers | DESIGN_AND_UX_REFERENCE_INDEX.md, TECHNICAL_REFERENCE_INDEX.md, TESTING_DOCUMENT_INDEX.md |
| Conflicts and resolutions | DOCUMENT_CONFLICT_REGISTER.md |
| Unknowns and defaults | MISSING_INFORMATION_REGISTER.md |
| Assumptions and external blockers | ASSUMPTIONS_AND_BLOCKERS.md |
| Status | PROGRESS_TRACKER.md |
| Glossaries | DOC-005 s.2 (business terms), DOC-052 s.6 (staff terminology), the Glossary section at the end of every v2 document |
