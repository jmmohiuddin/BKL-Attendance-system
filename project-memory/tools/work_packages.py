"""Engineering organisation: groups, leads and work packages (single source of truth).

WORK_ASSIGNMENTS.md, AGENT_REGISTRY.md, REQUIREMENT_COVERAGE_MATRIX.md and REQUIREMENTS_TRACEABILITY.md
are generated from this file. Every one of the 454 REG-002 requirement IDs must have exactly one
*primary* work package (validated by build_all.py); `supports` lists record secondary contributors.

Module names are the API modules of INTEGRATION_CONTRACTS.md s.1; web features are the folders under
apps/web/src/staff/features/ plus `station` (apps/web/src/station) and `shared`/`app` (web foundation).
Foundation work packages keep their pre-assigned IDs (WP-F1, WP-F2, WP-F3, WP-K1). Group F
(hardware/integration) uses the prefix WP-HI to avoid a clash with the foundation IDs.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Dict, List


def R(prefix: str, a: int, b: int) -> List[str]:
    width = 3
    return [f"{prefix}-{i:0{width}d}" for i in range(a, b + 1)]


def ids(*parts) -> List[str]:
    out: List[str] = []
    for p in parts:
        if isinstance(p, str):
            out.append(p)
        else:
            out.extend(p)
    return out


@dataclass
class Group:
    code: str
    name: str
    lead_id: str
    lead_role: str
    mandate: str


@dataclass
class WorkPackage:
    id: str
    group: str
    title: str
    owner_role: str
    wave: str
    status: str
    primary: List[str]
    supports: List[str]
    api_modules: List[str]
    web_features: List[str]
    owned_paths: List[str]
    depends_on: List[str]
    reading: List[str]
    acceptance: List[str]
    notes: str = ""


GROUPS: List[Group] = [
    Group("A", "Product and Requirements", "LEAD-A", "Product Lead (Head of Product)",
          "Owns scope (P1/P1P), requirement registers, BKL decision tracking, change control and the bilingual content catalogue."),
    Group("B", "Architecture", "LEAD-B", "Principal Architect",
          "Owns the modular-monolith structure, API core and contracts, domain rules engine and the dormant integration boundary."),
    Group("C", "Backend", "LEAD-C", "Head of Backend Engineering",
          "Owns every API feature module (attendance, students, credentials, devices, live, corrections, reporting, audit, privacy, ops)."),
    Group("D", "Frontend", "LEAD-D", "Head of Frontend Engineering",
          "Owns the kiosk station PWA and the staff web app features, accessibility and responsive behaviour."),
    Group("E", "Database", "LEAD-E", "Database Architect",
          "Owns schema evolution, integrity constraints, RLS, indexing/capacity and synthetic data sets."),
    Group("F", "Hardware and Integration", "LEAD-F", "Hardware and Device Integration Lead",
          "Owns scanner selection/configuration evidence, station PC set-up and kiosk hardening, and the deferred companion agent."),
    Group("G", "Quality Assurance", "LEAD-G", "QA Architect",
          "Owns the RTM, automated suites (unit/integration/E2E), performance, resilience, accessibility, usability and UAT."),
    Group("H", "Security and Reliability", "LEAD-H", "Security and Reliability Lead",
          "Owns application security, authorization matrix, privacy/child-protection controls, backup/DR and incident response."),
    Group("I", "DevOps", "LEAD-I", "DevOps and SRE Lead",
          "Owns CI/CD, environments and hosting portability, monitoring/alerting and the station update channel."),
    Group("J", "Documentation", "LEAD-J", "Technical Writing Lead",
          "Owns API documentation, user/admin manuals, runbooks, release notes and go-live documentation."),
]

DOC_CORE = ["ARCHITECTURE_DECISIONS.md", "INTEGRATION_CONTRACTS.md", "ENGINEERING_HANDOFF.md"]

WORK_PACKAGES: List[WorkPackage] = [
    # ------------------------------------------------------------------ A Product and Requirements
    WorkPackage(
        "WP-K1", "A", "Knowledge base and requirements registers", "Requirements Engineer / Documentation", "0 (foundation)",
        "Done (this delivery)", [], R("BIZ", 1, 12) + ["TEST-001"], [], [], ["project-memory/"], [],
        ["BRIEF", "MEETING", "DOC-000", "QA-001", "QA-002", "DOC-030", "DOC-031", "DOC-032", "REG-002", "DOC-021", "T25"],
        ["All registers regenerate from project-memory/tools/build_all.py without errors",
         "454 requirements registered with scope classification; every requirement has a primary WP",
         "Every Drive file in DRIVE_SOURCE_INDEX.md has a GDRIVE-DOC register entry"],
        "Maintains the registers; re-run build_all.py whenever WP assignments or tests change."),
    WorkPackage(
        "WP-A1", "A", "Product acceptance, BKL decision log and change control", "Product Manager", "1",
        "Partial (wave 8): docs/product/ done; BIZ-001..012 acceptance needs UAT (OQ-043), pilot (OQ-009), thresholds (OQ-044) and load tests (WP-G3); no open question answered yet", R("BIZ", 1, 12), [], [], [], ["project-memory/PROGRESS_TRACKER.md", "project-memory/MISSING_INFORMATION_REGISTER.md", "docs/product/"],
        ["WP-K1"], ["BRIEF", "MEETING", "DOC-002", "DOC-003", "DOC-030", "DOC-031", "DOC-032", "DOC-033", "QA-002"],
        ["Each BIZ objective has a named acceptance measure (DOC-002 s.4) and linked E2E/UAT evidence",
         "Every OQ answered by BKL is propagated to configuration defaults and the affected tests (TEST-002)",
         "Change requests logged CR-### per DOC-031 s.6 with impact analysis"],
        "Business-level IDs are accepted through UAT/pilot evidence, not unit tests."),
    WorkPackage(
        "WP-A2", "A", "Bangla/English content catalogue and formats", "UX Writer / Localisation Engineer", "1",
        "Partial (wave 10): glossary, style guide, i18n audit (0 blocking) and TC-UX-003/004/009 conformance tests done; most Bangla strings are drafts awaiting native review (LOC-04); export ISO 8601 test belongs to reporting", ids("FR-106", "FR-107", "FR-108", "UX-009", "UX-016", "UX-017", "UX-027", "UX-028", "NFR-077"),
        ids("BR-ATT-035", "FR-031", "UX-029"), [], ["shared (i18n)", "station"],
        ["packages/contracts/src/i18n/", "apps/web/src/shared/i18n/", "apps/web/src/shared/format/"],
        ["WP-F3"], ["DOC-052", "DOC-010", "DOC-007", "DOC-027"],
        ["100% of user-facing keys present in bn and en catalogues (catalogue test)",
         "Only Bangla strings given by DOC-052 s.5 are used; others marked 'to be written by native reviewer' (no invented Bangla)",
         "Times 12-hour 'h:mm AM/PM, D Mon YYYY' Asia/Dhaka; durations '1 h 07 min'; exports ISO 8601 with Latin digits"]),
    # ------------------------------------------------------------------ B Architecture
    WorkPackage(
        "WP-F1", "B", "API core, database foundation, access and centers", "Backend Platform Engineer", "0 (foundation)",
        "Partial (wave 13): foundation done; wave 13 added DATA-013/SEC-020 RLS, view and definer-function guards, NFR-065 center_id, DATA-002 immutable UUIDv7 keys, DATA-020 version/updated_at, NFR-025 synchronous commit, FR-076 breached-password list, FR-106 per-center staff default language and the NFR-046 account audit; NFR-046 MFA for hq_viewer not enforced (requirement Proposed, awaits BKL); schema guard fails until migration 0160 (W9) classifies its two audit chain tables",
        ids(R("FR", 69, 77), "FR-102", "API-001", "API-002", "API-005", "API-007", "API-008", "API-011", "API-017", "API-018",
            "DATA-001", "DATA-002", "DATA-010", "DATA-012", "DATA-013", "DATA-016", "DATA-020",
            "NFR-025", "NFR-045", "NFR-046", "NFR-047", "NFR-049", "NFR-051", "NFR-065", "NFR-095",
            "SEC-006", "SEC-007", R("SEC", 10, 14), "SEC-020"),
        ids("BR-ATT-028", "OPS-003", "SEC-008"), ["access", "centers", "core"], ["app (auth shell)", "settings", "users"],
        ["apps/api/src/server.ts", "apps/api/src/app.ts", "apps/api/src/config.ts", "apps/api/src/core/", "apps/api/migrations/0001-0006",
         "apps/api/src/modules/access/", "apps/api/src/modules/centers/", "apps/api/src/modules/registry.ts", "packages/contracts/src/ (core schemas, permissions, problems)"],
        [], ["DOC-011", "DOC-012", "DOC-013", "DOC-014", "DOC-015", "DOC-017", "DOC-004", "T16"],
        ["Center isolation: role x endpoint x own/other center returns 404 for out-of-scope objects (SAC-01)",
         "Ledger tables reject UPDATE/DELETE for the application role (SAC-06)",
         "MFA, idle 15 min / absolute 12 h, same-day deactivation within 1 minute (SAC-05, SAC-07)",
         "Audit entry written in the same transaction as every state change (SAC-04)"]),
    WorkPackage(
        "WP-F2", "B", "Domain rules engine (packages/domain)", "Domain Engineer", "0 (foundation)", "Done (foundation wave)",
        ids(R("BR-ATT", 1, 15), R("BR-ATT", 29, 31), "BR-ATT-033", "BR-ATT-036", "FR-027", "FR-028", "FR-029", "FR-030"),
        ids(R("FR", 18, 22), "FR-025", "FR-026", "FR-054", "FR-098", "BR-ATT-016", "BR-ATT-032"), ["(packages/domain used by attendance)"], ["station (provisional offline result)"],
        ["packages/domain/src/", "packages/domain/test/"], [], ["DOC-005", "DOC-004", "DOC-021", "DOC-003", "QA-001", "T09"],
        ["Pure functions per INTEGRATION_CONTRACTS s.7 with all parameters passed as configuration (no constants)",
         "Acceptance examples AC-01..AC-33 (DOC-005 s.20) encoded as unit tests and passing",
         "Track 9 interpretation order (debounce, idempotency, code, student status, center, guard windows, open session) honoured"]),
    WorkPackage(
        "WP-B1", "B", "API contract governance (OpenAPI, versioning, resource inventory)", "API Architect", "1", "Partial (wave 8): docs gate not yet in CI (WP-I1); API-009 Deprecation/Sunset headers not needed until the first deprecation; NFR-088 contract gaps (instant digits, heartbeat detail) need packages/contracts",
        ids("FR-109", "API-009", "API-012", "NFR-088", "NFR-098"), ids("API-001", "API-002", "API-015"), ["(all modules - contract review)"], [],
        ["apps/api/openapi.json (review gate)", "packages/contracts/src/problems.ts (catalogue review)", "apps/api/src/core/http/ (contract test)"],
        ["WP-F1"], ["DOC-015", "DOC-051", "DOC-011"],
        ["CI fails when the running API differs from openapi.json or a UI calls an undocumented endpoint (FR-109)",
         "Every phase-one resource of API-012 present; nothing listed in API-013 exposed",
         "Scan request < 2 KB and heartbeat < 10 KB measured (NFR-088)"]),
    WorkPackage(
        "WP-B2", "B", "Integration readiness (dormant): external identifiers, outbox, event contract", "Integration Architect", "1", "Done (wave 4); API-014 is P2, design only (DORMANT_INTEGRATION_SCOPES)",
        ids("FR-110", "FR-111", "FR-112", "API-013", "API-014", "API-015", "API-016", "DATA-014", "NFR-032"),
        ids("BIZ-004", "BIZ-006", "FR-115"), ["integration"], [],
        ["apps/api/src/modules/integration/", "packages/contracts/src/events.ts (attendance.event.v1)"],
        ["WP-F1", "WP-C2"], ["DOC-015", "DOC-051", "DOC-013", "DOC-011", "T18"],
        ["Exactly one outbox row (schema_version attendance.event.v1) per session opened/closed/corrected, same transaction",
         "external_identifier table exists, empty and unexposed; no IMS host, credential, job or endpoint (code/config review)",
         "API-014 scopes designed only (P2) - not issued"],
        "API-014 is phase P2 (deferred): design note only."),
    # ------------------------------------------------------------------ C Backend
    WorkPackage(
        "WP-C1", "C", "Scan ingestion: POST /scans, idempotency, raw scan ledger, rejections", "Backend Engineer (attendance)", "1", "Partial (wave 14): every scan path appends its audit row last, after the idempotency record (F-3 fix, wave 14); NFR-003 500-scan burst still fails in the lab (p95 about 2.5 s; limit is one Node process and a pool of 20); NFR-004 commit-time p95 not measured (needs pg_stat_statements); NFR-005 load target needs staging",
        ids("FR-010", R("FR", 13, 17), "FR-024", "API-003", "API-004", "BR-ATT-017", "BR-ATT-034", "DATA-005", "DATA-018",
            "NFR-003", "NFR-004", "NFR-005", "NFR-011", "NFR-012", "NFR-014", "SEC-016"),
        ids(R("BR-ATT", 1, 4), "FR-099", "NFR-001"), ["attendance"], ["station"],
        ["apps/api/src/modules/attendance/ (scans.*, ingestion.*)"], ["WP-F1", "WP-F2"], ["DOC-005", "DOC-011", "DOC-013", "DOC-015", "DOC-004"],
        ["One scan = one transaction in the IMP-010 order; synchronous_commit on",
         "Same Idempotency-Key + payload returns original; different payload 422; in-flight 409; missing 400 (API-004)",
         "Unknown/revoked/inactive/other-center scans create no attendance and are logged with masked value"]),
    WorkPackage(
        "WP-C2", "C", "Attendance events and sessions (arrival, departure, pairing, multi-visit, present list)", "Backend Engineer (attendance)", "1", "Partial (wave 1): NFR-015 is measured in the pilot from the scan log",
        ids(R("FR", 18, 22), "FR-025", "DATA-006", "DATA-007", "NFR-015"), ids("BR-ATT-005", "BR-ATT-006", "BR-ATT-008", "BR-ATT-009", "BR-ATT-011", "DATA-011"),
        ["attendance"], ["today", "history"], ["apps/api/src/modules/attendance/ (sessions.*, present.*)"], ["WP-C1", "WP-F2"],
        ["DOC-005", "DOC-013", "DOC-015", "DOC-011"],
        ["At most one Open session per student per center (partial unique index) under concurrent stations",
         "Sessions are rebuildable from events and the rebuild equals the live table",
         "Session resource returns duration_minutes for Closed sessions only (floor of seconds/60)"]),
    WorkPackage(
        "WP-C3", "C", "Day close, long stays and unresolved-visits queue", "Backend Engineer (attendance jobs)", "2", "Done (wave 1)",
        ids("FR-026", "FR-054", "FR-055", "FR-056"), ids("BR-ATT-014", "BR-ATT-015", "BR-ATT-013"), ["attendance"], ["today", "history"],
        ["apps/api/src/modules/attendance/ (day-close.*, jobs.ts)"], ["WP-C2", "WP-F1"], ["DOC-005", "DOC-006", "DOC-019"],
        ["At the center's day-close time every Open session becomes Incomplete + Needs review with no invented departure",
         "Review queue oldest first; resolutions: known departure with source, departure unknown, void with reason",
         "Long-stay threshold shows 'Presence uncertain' without closing the session"]),
    WorkPackage(
        "WP-C4", "C", "Offline sync (server): batch ingestion, re-interpretation in occurred-at order, reconciliation", "Backend Engineer (sync)", "2", "Partial (wave 17): FR-028/BR-ATT-031 offline scans captured before the station's registration are flagged clock_offset/needs_review even without a fresh heartbeat (wave 17); a clock drifting back to a date after registration while offline without a heartbeat is still undetectable (needs a per-scan offset, contract change); NFR-029 heartbeat has no station-sent scan counter; reconciliation uses sequence gaps and queue depth",
        ids("FR-099", "BR-ATT-032", "NFR-029", "OPS-021"), ids("FR-098", "NFR-013", "NFR-036"), ["attendance"], ["station", "devices"],
        ["apps/api/src/modules/attendance/ (sync.*, reconciliation.*)"], ["WP-C1", "WP-C2"], ["DOC-005", "DOC-011", "DOC-044", "DOC-016"],
        ["Late batches re-applied in occurred_at + sequence order; changed sessions flagged 'synced late'",
         "Duplicates dropped by event ID for all time (UNIQUE event_id), not only within the idempotency-key retention",
         "Daily station-sent vs server-received reconciliation and session rebuild-and-compare job"]),
    WorkPackage(
        "WP-C5", "C", "Student register: minimum data, duplicates, status, assignments, enrollments, merge, consent reference", "Backend Engineer (students)", "1", "Done (wave 13): wave 13 added the FR-034 student symbol (provisional set, OQ-021) and the FR-062 incomplete-records count; BKL number location (OQ-028) and consent-gate adoption (PRV-002) await BKL; the staff symbol picker was added in wave 15 (WP-D6)",
        ids(R("FR", 57, 63), "FR-114", "DATA-003", "DATA-022"), ids("BR-ATT-003", "BR-ATT-004"), ["students"], ["students"],
        ["apps/api/src/modules/students/"], ["WP-F1"], ["DOC-013", "DOC-014", "DOC-008", "DOC-046", "DOC-003"],
        ["Only minimum fields stored (DEC-016); optional BKL number goes to external_identifier, not the student table",
         "No status change deletes history; Merged is system-only and preserves both histories",
         "Consent gate configurable (FR-114); default OFF until BKL approves PRV-002"]),
    WorkPackage(
        "WP-C6", "C", "Scan credentials: link, states, revoke/replace, several per student, opaque cards", "Backend Engineer (credentials)", "1", "Done (wave 1)",
        ids(R("FR", 64, 68), "DATA-004", "SEC-005"), ids("BR-ATT-001", "BR-ATT-002", "FR-003"), ["credentials"], ["students"],
        ["apps/api/src/modules/credentials/"], ["WP-C5"], ["DOC-013", "DOC-016", "DOC-014", "DOC-005"],
        ["Value unique for all time (hash) and never reassigned; states Registered/Active/Suspended/Revoked/Retired",
         "Opaque generated codes >= 64 bits with no embedded personal data (FR-068)",
         "Conflicting value names its student only to authorized staff"]),
    WorkPackage(
        "WP-C7", "C", "Student import with dry run, row-level errors and reversible batches", "Backend Engineer (import)", "2", "Done (wave 1)",
        ids(R("FR", 92, 95), "DATA-015"), ids("FR-058", "UX-023"), ["students"], ["imports"],
        ["apps/api/src/modules/students/ (import.*)"], ["WP-C5", "WP-C6"], ["DOC-046", "DOC-014", "DOC-052"],
        ["Rejects files with replacement characters; accepts .xlsx and CSV UTF-8",
         "Dry run shows row-level errors, duplicates and counts before commit; whole-batch reversal",
         "Bulk import limited to HQ Administrator (Center Lead only if BKL allows)"]),
    WorkPackage(
        "WP-C8", "C", "Devices: enrolment, heartbeat, roster, readiness, silence and unsent alerts", "Backend Engineer (devices)", "1", "Done (wave 2); TC-HW-013 / TC-E2E-001 on real hardware need the HIL bench and staging; FR-079 push lag up to 30 s after the 60 s read-time threshold (interpretation of TC-FR-010)",
        ids("FR-078", "FR-079", R("FR", 81, 83), "API-006", "DATA-017", "NFR-017", "NFR-048", "NFR-104", "NFR-105", "NFR-106", "SEC-002", "BR-ATT-020"),
        ids("FR-097", "FR-080", "NFR-031"), ["devices"], ["devices", "station"], ["apps/api/src/modules/devices/"], ["WP-F1", "WP-C6"],
        ["DOC-016", "DOC-015", "DOC-011", "DOC-024"],
        ["Station credential can only submit scans, heartbeat and read its own center's minimal roster (403 elsewhere)",
         "Missed heartbeat warning within 1 minute; silence prompt after configured minutes in class hours",
         "Roster versioned; values exposed only as salted hashes"]),
    WorkPackage(
        "WP-C9", "C", "Live presence: Today API, present list, activity feed, attention queue, SSE stream", "Backend Engineer (live)", "2", "Partial (wave 14): Today feed lookup rewritten (F-1, wave 14: lab p95 1,685 to 52 ms); NFR-006 / UX-012 5 s p95 push latency met only in the lab run (TC-PERF-004 on the performance environment open); staff Today UI is WP-D4",
        ids(R("FR", 36, 40), "API-010", "NFR-006", "NFR-021", "UX-012"), ids("BR-ATT-006", "FR-100"), ["live", "attendance"], ["today"],
        ["apps/api/src/modules/live/", "apps/api/src/modules/attendance/ (present.*)"], ["WP-C2", "WP-C8"],
        ["DOC-019", "DOC-015", "DOC-011", "DOC-009", "DOC-008"],
        ["New event visible to staff within 5 s p95 (NFR-006) with Last-Event-ID replay",
         "Freshness Live/Delayed/Stale/Offline correct under throttling (NFR-021)",
         "Attention queue covers unknown codes, ignored repeats, long stays, incomplete, unsent, silence, assistance"]),
    WorkPackage(
        "WP-C10", "C", "Corrections: manual entries, convert repeat, void/replace/move, authority and approvals", "Backend Engineer (corrections)", "2", "Done (wave 3): API complete; correction/history web screens are WP-D work",
        ids(R("FR", 45, 50), "FR-053", "FR-101", R("BR-ATT", 21, 26), "DATA-008", "NFR-028", "NFR-055", "NFR-076"),
        ids("FR-052", "BR-ATT-028"), ["corrections"], ["corrections", "history"], ["apps/api/src/modules/corrections/"], ["WP-C2", "WP-F1"],
        ["DOC-005", "DOC-017", "DOC-006", "DOC-015", "DOC-027"],
        ["Every correction is a new linked record with reason code and note; originals never overwritten",
         "Authority matrix by role and record age (DEC-021) with different-person approval; single-staff self-approval flagged",
         "Optimistic locking conflict on concurrent edits (409)"]),
    WorkPackage(
        "WP-C11", "C", "Reporting periods, changed-after-reporting and paper fallback back-entry", "Backend Engineer (corrections)", "3", "Done (wave 3): API complete; paper back-entry and period screens are WP-D work",
        ids("FR-051", "FR-090", "FR-105", "BR-ATT-027", "OPS-016"), ids("FR-050"), ["corrections", "reporting"], ["corrections", "reports"],
        ["apps/api/src/modules/corrections/ (periods.*, paper.*)"], ["WP-C10"], ["DOC-005", "DOC-019", "DOC-026", "DOC-027"],
        ["Manual month lock; later corrections need approval and appear on the changed-after-reporting report",
         "Paper back-entry checks for existing records and never silently creates a second record"]),
    WorkPackage(
        "WP-C12", "C", "Audit viewer and tamper evidence (hash chain, daily digest)", "Backend Engineer (audit)", "2", "Partial (wave 14): per-center audit hash chains with per-chain digest heads and RLS (migrations 0160/0161, switched on with the audit-chains enable CLI after a full rollout; wave 14); FR-103/SEC-029 off-system digest copy is a log line only (no object-store/email target configured); audit viewer UI is WP-D8",
        ids("FR-103", "FR-104", "DATA-009", "NFR-050", "SEC-015", "SEC-029", "BR-ATT-028"), ids("FR-102"), ["audit"], ["audit"],
        ["apps/api/src/modules/audit/"], ["WP-F1"], ["DOC-017", "DOC-013", "DOC-014", "DOC-045"],
        ["Hash chain verifies; daily digest stored off-database; gap/tamper detected in tests",
         "Center Lead sees own center; Auditor all, read-only, may export only the audit log"]),
    WorkPackage(
        "WP-C13", "C", "History, search and daily reports (Daily Register, Unresolved, Corrections Log, Rejected Scans)", "Backend Engineer (reporting)", "3", "Done (wave 3): API complete; TC-BK-007/TC-E2E-008 need staging; FR-091 (P2) deferred",
        ids("FR-041", R("FR", 42, 44), R("FR", 84, 87), "FR-091", "NFR-008", "UX-013"), ids("BR-ATT-012", "BR-ATT-036"), ["reporting", "attendance"], ["history", "reports"],
        ["apps/api/src/modules/reporting/ (reports.*, history.*)"], ["WP-C2", "WP-C10"], ["DOC-019", "DOC-005", "DOC-009", "DOC-015"],
        ["Visits and unique students shown separately; status and source per visit",
         "12-month history p95 <= 2 s; search < 1 s at 5,000 students in either script",
         "FR-091 HQ aggregate view is P2 - not built (deferred)"],
        "FR-091 is phase P2 (deferred)."),
    WorkPackage(
        "WP-C14", "C", "Monthly student summary, attendance-summaries API and safe exports", "Backend Engineer (reporting)", "3", "Done (wave 16): FR-108 export instants (incl. monthly generated_at and About sheet) are ISO 8601 with the center offset; TC-BK-007/TC-E2E-008 need staging",
        ids("FR-088", "FR-089", "FR-115", "API-019", "API-020", "DATA-021", "DATA-024", "NFR-009", "SEC-009"), ids("BR-ATT-036", "API-015"), ["reporting"], ["reports"],
        ["apps/api/src/modules/reporting/ (monthly.*, exports.*)"], ["WP-C13"], ["DOC-019", "DOC-015", "DOC-014", "DOC-052"],
        ["Monthly summary: attended days, sessions, total time from Closed sessions, unresolved, 'Provisional' flag, revision",
         "Exports role-gated (MFA), logged, expiring, CSV UTF-8 with Bangla intact and formula injection neutralised"]),
    WorkPackage(
        "WP-C15", "C", "Privacy operations: data-subject requests, anonymisation, retention jobs, consent gate", "Backend Engineer (privacy)", "3", "Partial (wave 15): FR-113/SEC-037 anonymisation also clears the personal symbol (record and merged duplicates; migration 0170 extends the one-way guard) and the access export includes it (wave 15); DATA-019 / BR-ATT-034 attendance archive is report-only until CNF-27 / OQ-016 decide target and period; purging is off by default (retention_purge_enabled)",
        ids("FR-113", "DATA-019", "NFR-057", "NFR-060", "NFR-061", "NFR-109", "OPS-027", "SEC-037"), ids("FR-114", "BR-ATT-034"), ["privacy"], ["privacy"],
        ["apps/api/src/modules/privacy/"], ["WP-C5", "WP-C12"], ["DOC-050", "DOC-014", "DOC-017", "DOC-013"],
        ["Access export for one student contains all their data and nothing about others",
         "Retention periods configurable per data type; placeholders (attendance 3 y, audit 5 y, rejected scans 90 d) not hard-coded",
         "Anonymisation removes name, keeps internal ID; no hard delete of students with attendance"]),
    WorkPackage(
        "WP-C16", "C", "Ops module: health, readiness, metrics and fleet view", "Backend Engineer (ops)", "3", "Done (wave 4); TC-PERF-009 10-hour soak is a staging activity (5xx-ratio instrumentation built and tested)",
        ids("NFR-018", "NFR-020", "NFR-108"), ids("NFR-102", "NFR-103"), ["ops"], ["devices"], ["apps/api/src/modules/ops/"], ["WP-C8"],
        ["DOC-024", "DOC-018", "DOC-022"],
        ["/health and /ready endpoints without personal data; per-center latency histograms p50/p95/p99",
         "Capture availability computed from heartbeat and queue logs per center"]),
    # ------------------------------------------------------------------ D Frontend
    WorkPackage(
        "WP-F3", "D", "Web foundation: router, shell, API client, i18n hook, UI kit and design tokens", "Frontend Platform Engineer", "0 (foundation)",
        "Done (foundation wave)",
        ids("UX-018", "UX-019", "UX-020", "UX-025", "UX-026", "NFR-007", "NFR-078", "NFR-079", "NFR-081", "NFR-083", "NFR-085", "HW-014"),
        ids("UX-016", "UX-017", "NFR-077"), [], ["app", "shared"], ["apps/web/src/main.tsx", "apps/web/src/app/", "apps/web/src/shared/", "apps/web/src/staff/routes.tsx"],
        [], ["DOC-010", "DOC-008", "DOC-007", "DOC-052", "DOC-042"],
        ["Design tokens from DOC-010 s.4 with WCAG contrast; status never by colour alone",
         "Staff UI usable at 1366x768, 10-inch tablet and phone; keyboard operable with visible focus"]),
    WorkPackage(
        "WP-D1", "D", "Station capture and child feedback (kiosk PWA states S0-S12)", "Frontend Engineer (station)", "1", "Partial (wave 17): FR-012 staff mode now needs the staff member's own sign-in (PIN dialog removed); offline staff mode / PIN fallback not built (BKL decision and a migration range needed); FR-034 symbol mode built with 20 provisional pictures (OQ-021 educator review); NFR-071, NFR-082, NFR-084, UX-007, UX-024 assisted scans and NFR-002 timing done (wave 17 evidence: target size, motion safety, sound-off incl. S7/S10, NFR-002 timing on the IndexedDB outbox; real-browser layout is the Playwright run); NFR-002 30 fps check on real hardware manual; stn.* Bangla drafts need native review (LOC-04); HIL and child-usability cases open; UX-016 staff panel keeps exactly one primary action (wave 15)",
        ids(R("FR", 1, 3), "FR-007", "FR-009", "FR-011", "FR-012", "FR-023", R("FR", 31, 35), "BR-ATT-016", "BR-ATT-035",
            R("UX", 1, 7), "UX-030", "NFR-056", "NFR-067", "NFR-070", "NFR-071", "NFR-082", "NFR-084", "SEC-003", "SEC-004"),
        ids("FR-010", "UX-009", "NFR-068", "NFR-069"), ["attendance (client)"], ["station"], ["apps/web/src/station/ (capture, feedback, screens)"],
        ["WP-F3", "WP-A2"], ["DOC-007", "DOC-009", "DOC-010", "DOC-052", "DOC-016", "DOC-005", "T13"],
        ["Four feedback families only; short display name about 3 s in S3/S4 only; never time, duration, ID or list",
         "Keyboard-wedge capture at page level with terminator, prefix/suffix strip, timeout, pattern validation, ~2 s debounce",
         "Amber not red; sound < 1 s and optional; reduced motion honoured"]),
    WorkPackage(
        "WP-D2", "D", "Station durability and offline queue (IndexedDB outbox, roster cache, restart recovery)", "Frontend Engineer (station offline)", "1", "Done (wave 2); power-loss and bench resilience cases (TC-RES-003..007) need the HIL bench",
        ids(R("FR", 4, 6), "FR-008", R("FR", 96, 98), "BR-ATT-018", "BR-ATT-019", "DATA-023",
            "NFR-002", "NFR-013", "NFR-024", "NFR-026", "NFR-027", "NFR-030", "NFR-031", "NFR-036", "NFR-091"),
        ids("FR-099", "FR-100", "BR-ATT-032"), ["attendance (client)", "devices (client)"], ["station"], ["apps/web/src/station/ (outbox, roster, sync)", "apps/web/src/shared/storage/"],
        ["WP-D1", "WP-C1", "WP-C8"], ["DOC-011", "DOC-016", "DOC-044", "DOC-005", "DOC-018"],
        ["Success shown only after server commit or IndexedDB strict-durability write; else S9 'Not saved'",
         "3 s server wait then local confirm; 5 s without durable store -> S9 (CNF-30)",
         "Queue survives browser/PC restart; sent events kept 7 days for resend; persistence requested and shown"]),
    WorkPackage(
        "WP-D3", "D", "Station readiness, scanner modes (keyboard wedge, Web Serial), test card, diagnostics", "Frontend Engineer (station devices)", "2", "Done (wave 2); scanner programming and symbology cases need the HIL bench (WP-HI1)",
        ids("FR-080", "HW-002", "HW-003", "HW-017", "UX-011", "NFR-096", "OPS-020"), ids("FR-010", "FR-081", "BR-ATT-020", "FR-009"), ["devices (client)"], ["station", "devices"],
        ["apps/web/src/station/ (readiness, web-serial, diagnostics)"], ["WP-D1", "WP-C8"], ["DOC-016", "DOC-043", "DOC-024", "DOC-009"],
        ["Keyboard mode shows 'Scan input ready / Last scan received hh:mm', never 'connected'",
         "Web Serial mode (Chrome/Edge) shows true connect/disconnect; 'Copy diagnostics' contains no names"]),
    WorkPackage(
        "WP-D4", "D", "Staff Today screen (status strip, Needs attention, In the center now, activity)", "Frontend Engineer (staff)", "2", "Partial (wave 13): Today, Close the day, resolve panel, FR-040 pending-approval attention item, FR-100 unsent banner on every staff screen, TC-FR-005 activity link and the FR-062 incomplete-records count (wave 13) done; NFR-073 10 s median needs the DOC-038 usability task; 5 s p95 freshness not measured (TC-PERF-004 needs the performance environment)",
        ids("UX-010", "UX-015", "UX-021", "FR-100", "NFR-073"), ids(R("FR", 36, 40), "UX-012", "NFR-021", "FR-055"), [], ["today"],
        ["apps/web/src/staff/features/today/"], ["WP-F3", "WP-C9"], ["DOC-009", "DOC-008", "DOC-019", "DOC-010", "DOC-027"],
        ["Four zones in fixed order; no modal pop-ups for live events; offline banner with unsent count",
         "'Is this student here?' answered in <= 10 s median"]),
    WorkPackage(
        "WP-D5", "D", "Staff history and corrections UI (side panel, undo, approvals, close the day)", "Frontend Engineer (staff)", "2", "Partial (wave 16): D-1 correction button label follows the server correction authority (BR-ATT-026/027, wave 16); history (with program filter), corrections panel, undo, approvals, close the day, review queue, periods and paper back-entry done; UX-024/TC-UX-007 done end to end (station PWA sends assisted since wave 13); NFR-074 30 s and UX-023 timings need usability task T3; TC-E2E-002/TC-BK-007 need staging; hist/cor/apr/cday/per/ppr/aud Bangla drafts need native review (LOC-04)",
        ids("FR-052", "UX-014", "UX-022", "UX-023", "UX-024", "NFR-074"), ids(R("FR", 42, 51), "FR-053", R("FR", 54, 56), "FR-105"), [], ["history", "corrections"],
        ["apps/web/src/staff/features/history/", "apps/web/src/staff/features/corrections/"], ["WP-F3", "WP-C10", "WP-C13"],
        ["DOC-009", "DOC-006", "DOC-005", "DOC-010", "DOC-027"],
        ["Missed scan corrected in <= 30 s and <= 5 actions; 10 s undo; confirmations for risky changes",
         "Original evidence shown beside every correction"]),
    WorkPackage(
        "WP-D6", "D", "Staff students, codes and import UI", "Frontend Engineer (staff)", "2", "Done (wave 15): wave 15 added the FR-034 personal symbol picker in Add student / Edit details and the profile (provisional set, OQ-021; sym.* Bangla drafts LOC-04); UX-023 timings not measured, transfer/merge/program dialogs have no component tests, staff-admin Bangla drafts need native review (LOC-04)",
        [], ids(R("FR", 57, 68), R("FR", 92, 95), "UX-023"), [], ["students", "imports"],
        ["apps/web/src/staff/features/students/", "apps/web/src/staff/features/imports/"], ["WP-F3", "WP-C5", "WP-C6", "WP-C7"],
        ["DOC-009", "DOC-046", "DOC-008", "DOC-052"],
        ["Add student in < 2 min with duplicate warning; link code by scanning in staff mode",
         "Import dry-run preview of >= 500 rows with downloadable error report"]),
    WorkPackage(
        "WP-D7", "D", "Staff reports and exports UI", "Frontend Engineer (staff)", "3", "Partial (wave 11): all six reports, print view, exports, export log, DOC-019 s.12 program filter and FR-090 changed-after-reporting list with student name/number and bounded export done; TC-E2E-008 and TC-COR-006 E2E need staging; rpt.* Bangla drafts need native review (LOC-04)",
        [], ids(R("FR", 84, 90), "NFR-009"), [], ["reports"], ["apps/web/src/staff/features/reports/"], ["WP-F3", "WP-C13", "WP-C14"],
        ["DOC-019", "DOC-009", "DOC-052"],
        ["Each report shows numerator/denominator, 'Provisional' flag and filters within scope; export MFA step-up"]),
    WorkPackage(
        "WP-D8", "D", "Staff administration UI: center settings, users and roles, devices, audit, privacy", "Frontend Engineer (staff admin)", "2", "Partial (wave 5): settings, centers, users/roles and break-glass done (FR-069..073, FR-075..077); device screens FR-078..083 done (wave 6, hardware-bench TC-HW-013/TC-STF-006 not run); audit viewer FR-104 (filters, MFA export, chain verification, digests) done (wave 7); privacy screen FR-113 (requests, consent check, retention panel) and the Operations screen done (wave 9); FR-074 left to the app shell; NFR-046 account review tab and the named allowed_student_symbols editor done (wave 15; hq_viewer MFA enforcement awaits BKL, usr.audit.* Bangla drafts LOC-04)",
        [], ids(R("FR", 69, 79), R("FR", 81, 83), "FR-104", "FR-113"), [], ["settings", "users", "devices", "audit", "privacy"],
        ["apps/web/src/staff/features/settings/", "apps/web/src/staff/features/users/", "apps/web/src/staff/features/devices/",
         "apps/web/src/staff/features/audit/", "apps/web/src/staff/features/privacy/"],
        ["WP-F3", "WP-F1", "WP-C8", "WP-C12", "WP-C15"], ["DOC-008", "DOC-009", "DOC-017", "DOC-016"],
        ["Per-center settings edit within HQ limits, versioned; device enrolment shows pairing code once"]),
    WorkPackage(
        "WP-D9", "D", "Accessibility and responsive conformance (WCAG 2.2 AA, Bangla at 200%)", "Frontend Accessibility Engineer", "3", "Partial (final verification): axe WCAG A/AA, keyboard, reflow and Bangla shaping automated on 138 screen states (118 staff incl. 62 inner-panel states, 20 station; A11Y-06 closed), 0 violations in the final run; NVDA pass (TC-ACC-007) and manual DOC-042 checks need a person",
        ids("NFR-080", "NFR-086"), ids(R("UX", 18, 20), "UX-026", "UX-027", "NFR-079", "NFR-081", "NFR-083", "NFR-085"), [], ["(all staff features)", "station"],
        ["apps/web/src/shared/ui/ (a11y fixes, with WP-F3)"], ["WP-F3"], ["DOC-042", "DOC-010", "DOC-052"],
        ["axe-core zero A/AA violations; manual keyboard and NVDA review; Bangla correct at 200% zoom"]),
    # ------------------------------------------------------------------ E Database
    WorkPackage(
        "WP-E1", "E", "Data integrity, migrations governance, indexing and capacity review", "Database Engineer", "2", "Partial (wave 5): DATA-011 and OPS-003 done (schema-compat check per migration, rollback reads newer schema); NFR-066 thresholds Blocked - BKL decision pending",
        ids("DATA-011", "OPS-003", "NFR-066"), ids("DATA-012", "DATA-013", "NFR-005", "NFR-008", "OPS-021"), ["(migrations)"], [],
        ["apps/api/migrations/ (review of new numbered files)", "apps/api/src/core/db/ (with WP-F1)"], ["WP-F1"],
        ["DOC-013", "DOC-014", "DOC-012", "DOC-039", "T17"],
        ["Integrity constraints (one Open session, departure after arrival, unique event ID) proven by tests",
         "Expand-then-contract policy enforced; previous artifact deployable against new schema",
         "Index plan meets NFR-005/NFR-008 at the large scenario"]),
    WorkPackage(
        "WP-E2", "E", "Synthetic test data and large-scenario data sets", "Test Data Engineer", "1", "Done (wave 5; TC-TEST-006 scripted day made independent of the time of day in 78c29b2, tools 107/107 in the final run); H-1..H-6 volumes hypothetical until BKL confirms them; NFR-010 10-hour soak not run",
        ids("TEST-011", "TEST-016", "SEC-042"), ids("NFR-005", "NFR-008", "NFR-010"), [], [], ["apps/api/src/core/testing/ (factories, with WP-F1)", "e2e/fixtures/", "apps/api/scripts/synthetic-data/"],
        ["WP-F1"], ["DOC-035", "DOC-039", "DOC-046"],
        ["Only synthetic data outside pilot/production; workloads H-1..H-6 reproducible from a seed",
         "50,000 synthetic credentials and 12 months of synthetic attendance for performance tests"]),
    # ------------------------------------------------------------------ F Hardware and Integration
    WorkPackage(
        "WP-HI1", "F", "Scanner bench test, configuration sheets and approved-configuration record", "Hardware Integration Engineer", "2", "Blocked (DEP-001, DEP-006)",
        ids("HW-001", "HW-004", "HW-012", "HW-013", "HW-016", "NFR-016", "NFR-089", "TEST-005"), ids("HW-002", "HW-003", "HW-017"), [], ["station"],
        ["docs/hardware/", "e2e/hardware/ (bench harness)"], ["WP-D1", "WP-D3"], ["DOC-016", "DOC-043", "DOC-029", "DOC-005", "T05", "T15"],
        ["Bench test with >= 50 real worksheets x 10 scans; first-pass read rate recorded (target >= 98%)",
         "Approved configuration record per model (firmware, mode, suffix, keyboard country, PC, OS, browser)"],
        "Cannot complete without real worksheets (DEP-001) and physical scanners; software harness can be built now."),
    WorkPackage(
        "WP-HI2", "F", "Station PC set-up, kiosk hardening, placement and replacement procedure", "Field Integration Engineer", "2", "Partial (wave 8): procedures written (docs/station/); bench/HIL verification needs scanner model and PCs (DEP-001, DEP-006, OQ-023), drills need a pilot center (OQ-009), SEC-025 at-rest deviation needs BKL acceptance (XB-10)",
        ids(R("HW", 5, 11), "HW-015", "HW-019", "HW-020", "SEC-001", "SEC-024", "SEC-025", "NFR-037", "NFR-090", "OPS-024", "OPS-025", "UX-008"),
        ids("HW-014", "NFR-087"), [], ["station"], ["docs/ops/station-setup/", "infra/kiosk/"], ["WP-D1", "WP-D2"],
        ["DOC-016", "DOC-022", "DOC-017", "DOC-027", "DOC-026"],
        ["Kiosk OS account separate from staff account, English keyboard layout locked, no admin rights",
         "Station or scanner swap in <= 30 min with spare and setup sheet, no code change"]),
    WorkPackage(
        "WP-HI3", "F", "Companion device agent (deferred, phase 3 trigger only)", "Hardware Integration Engineer", "Deferred", "Deferred (P3)",
        ids("HW-018"), [], [], [], [], ["WP-HI1"], ["DOC-016", "DOC-011"],
        ["Built only if the pilot shows a trigger listed in HW-018"], "Not in phase-one scope (IMP-020)."),
    # ------------------------------------------------------------------ G QA
    WorkPackage(
        "WP-G1", "G", "Test strategy, RTM automation and core regression suite", "QA Lead (automation)", "1", "Partial (final verification 2026-12-03, re-run on HEAD d7df087): RTM gate rc=0 locally, 1865/1865 tests passing, 342/437 requirements with passing evidence, 0 failing, none lost, baseline refreshed 338 -> 342 IDs (NFR-030, NFR-083, NFR-085, UX-026), 8 core suites passing (restart 16/19, permission 4/4); a11y titles now spell out TC-ACC-001..008 for the RTM; TC-RES-013 backup alert blocked on BLK-01 and TC-RES-001 hardware/-004/-008 need bench or network shaping; no green CI run yet; TEST-004 HIL evidence manual; load-sensitive station tests TC-CHD-012/confirmTimingRun need robust rewrites (KI-25)",
        ids(R("TEST", 1, 4), "NFR-097"), ids("TEST-002"), [], [], ["e2e/ (structure, helpers)", "project-memory/tools/ (RTM grep, with WP-K1)"], ["WP-K1", "WP-F1"],
        ["DOC-020", "DOC-021", "DOC-034", "DOC-037", "DOC-036"],
        ["Every requirement has >= 1 test before G1; test names carry TC/requirement IDs",
         "Core suites (arrival, departure, duplicate, unknown, correction, audit, restart, permission) on every build",
         "Tests of unconfirmed rules marked 'Blocked - BKL decision pending' where expected results depend on BKL"]),
    WorkPackage(
        "WP-G2", "G", "End-to-end suites (Playwright): station and staff journeys", "QA Engineer (E2E)", "3", "Partial (final verification): 21 journeys incl. TC-DEP-002 two-codes and D-1 staff-departure (wave 16); 21/21 on HEAD d7df087 (22:45 UTC, 0 skipped; KI-28 resolved, NFR-079 and OPS-007 now tested); --list no longer overwrites the JSON report; keyboard-wedge emulation on Chromium (e2e/journeys); the HIL bench with a real scanner and a Windows power-cycle restart (TC-E2E-001/006/007), two leftover children plus the nightly close job (TC-E2E-004) and a month of history (TC-E2E-008) remain for staging",
        [], ids("BIZ-001", "BIZ-002", "BIZ-003", "BIZ-008", "FR-001", "FR-018", "FR-020", "FR-036", "FR-037"), [], ["station", "today", "history", "corrections", "reports"],
        ["e2e/station/", "e2e/staff/"], ["WP-D1", "WP-D2", "WP-D4", "WP-D5"], ["DOC-021", "DOC-020", "DOC-038", "DOC-009"],
        ["TC-E2E-* and journey TCs (ARR, DEP, DUP, UNK, COR) automated against a real API + PostgreSQL"]),
    WorkPackage(
        "WP-G3", "G", "Performance and load testing", "Performance Engineer", "3", "Partial (wave 17): history list/search rewritten on index 0180 (12-month first page p95 about 15-20 ms, name search about 50 ms; NFR-008 met in lab, 3 years EXPLAIN only); lookup scenario (NFR-005 sequential p95 about 8 ms, 25 concurrent 52-60 ms, staging run open); NFR-004 commit profiler (COMMIT statement met in lab; whole scan transaction under stress p95 147 ms, not met); wave 14: F-1 fixed (Today p95 52 ms), F-2/R-1/R-2 fixed, F-3 fixed; the 500-simultaneous case still fails NFR-003 (p95 about 2.5 s; needs horizontal scaling); NFR-063/TC-PERF-007/008 only 25 centers x 12 months; NFR-007 INP and PERF-10 slow network not measured; soak shortened to 15 min",
        ids("NFR-001", "NFR-010", "NFR-063"), ids(R("NFR", 3, 9)), [], [], ["e2e/perf/"], ["WP-E2", "WP-C1", "WP-C9"], ["DOC-039", "DOC-018", "DOC-021"],
        ["30 scans/s for 15 min with 630 open dashboards; p95/p99 targets of NFR-001..NFR-009 reported"],
        "Load tool (k6/Locust) is not in the installed dependencies; record need or implement with Node built-ins."),
    WorkPackage(
        "WP-G4", "G", "Resilience testing: offline, network, power loss, restart", "QA Engineer (resilience)", "3", "Partial (final verification): e2e/resilience 10/10 on HEAD d7df087 (22:55 UTC; 50 power-cut trials, 30 cut before confirmation, 0 confirmed-but-missing; from-queue confirmation p95 7 ms); hardware power-loss bench (TEST-006 HIL, TC-HW-016) pending; NFR-030 2-hour outage not run (OQ-004); API-002 503+Retry-After on DB loss verified end to end (wave 16)",
        ids("TEST-006"), ids("NFR-013", "NFR-024", "NFR-030", "BR-ATT-018", "BR-ATT-019", "FR-008", "FR-096", "FR-099"), [], ["station"],
        ["e2e/resilience/"], ["WP-D2", "WP-C4"], ["DOC-044", "DOC-018", "DOC-021"],
        ["Power cut during write and within 1 s after confirmation, each >= 20 times; zero confirmed-but-missing events"]),
    WorkPackage(
        "WP-G5", "G", "Accessibility testing (automated and manual)", "QA Engineer (accessibility)", "3", "Partial (final verification): automated suite 24/24 on HEAD d7df087 (23:01 UTC; 138 screen states, 0 axe A/AA violations, gate script pass, 3,014 keyboard stops), wired into CI job a11y with the zero-violation gate (a11y-gate.mts, TC-ACC-001); no GitHub run yet; NVDA (TC-ACC-007) and manual DOC-042 checklist need a person",
        ids("TEST-010"), ids("NFR-080", "NFR-083", "NFR-085", "NFR-086"), [], ["(all staff features)"], ["e2e/a11y/"], ["WP-D9"], ["DOC-042", "DOC-021"],
        ["axe-core (@axe-core/playwright) in CI with zero A/AA violations; manual checklist recorded"]),
    WorkPackage(
        "WP-G6", "G", "Child and staff usability study protocols and instrumentation", "UX Researcher", "4", "Blocked (needs BKL centers, guardian permission)",
        ids("TEST-008", "TEST-009", "NFR-068", "NFR-069", "NFR-075"), ids("NFR-072", "NFR-073", "NFR-074"), [], ["station", "today"], ["docs/qa/usability/"],
        ["WP-D1", "WP-D4"], ["DOC-041", "DOC-053", "DOC-038", "DOC-042"],
        ["Two rounds each with written guardian permission and child assent; findings never invented (DOC-041/053 empty until run)"]),
    WorkPackage(
        "WP-G7", "G", "UAT scripts, pilot reconciliation tooling and parallel paper record", "QA Lead (UAT)", "4", "Partial (wave 10): UAT scripts, paper register, reconciliation and peak-interval tools ready (tools/pilot); running UAT/pilot (TC-UAT-001, TC-PIL-001, NFR-072/TC-HW-006) needs BKL testers (OQ-043), the pilot month and the HIL bench",
        ids("TEST-014", "TEST-015", "OPS-028", "NFR-072"), ids("NFR-015", R("BIZ", 1, 12)), [], [], ["docs/qa/uat/", "apps/api/scripts/reconciliation/"],
        ["WP-C13", "WP-C14"], ["DOC-038", "DOC-026", "DOC-049", "DOC-047"],
        ["UAT executed by BKL users with signed approval per role (G5 evidence)",
         "Daily system-vs-paper reconciliation for two weeks, then weekly and at month end"]),
    WorkPackage(
        "WP-G8", "G", "Smoke/sanity checklists and supported-configuration matrix", "QA Engineer (release)", "4", "Partial (wave 10): smoke SMK-01..10 automated, matrix automated rows pass (D-2 phone overflow fixed); NFR-087 needs the 9 pairwise hardware-bench runs and the device survey (OQ-023); SMK-11/12 manual",
        ids("NFR-087"), ids("NFR-092", "NFR-094"), [], [], ["e2e/smoke/", "docs/qa/smoke/"], ["WP-I1", "WP-HI2"], ["DOC-036", "DOC-035", "DOC-048", "DOC-037"],
        ["Smoke suite runs after every deployment; compatibility matrix after device survey (OQ-023)"]),
    # ------------------------------------------------------------------ H Security and Reliability
    WorkPackage(
        "WP-H1", "H", "Application security hardening and security test suite", "Application Security Engineer", "3", "Partial (wave 6): suite done (222 tests); SEC-028 alert rules missing (ops, O-06); NFR-052 dependency findings D-01 zod / D-02 uuid need package updates; SEC-032/NFR-054 external pen test; TEST-013 no SAST/DAST tool; SEC-023 edge rate limiting is infrastructure",
        ids("SEC-008", "SEC-017", "SEC-018", "SEC-023", "SEC-028", "SEC-030", R("SEC", 32, 34), "SEC-038",
            "NFR-052", "NFR-053", "NFR-054", "NFR-058", "NFR-059", "NFR-100", "TEST-013"),
        ids("API-011", "API-017", "API-018", "SEC-004"), ["core (http, logging)"], [], ["e2e/security/", "apps/api/src/core/http/ (headers/CSP, with WP-F1)"],
        ["WP-F1"], ["DOC-017", "DOC-040", "DOC-015", "DOC-050", "T19"],
        ["ASVS 5.0 L1 + selected L2 checklist; SAST/dependency/secret scanning in CI; CSP and CSRF verified",
         "No names or full codes in logs or error pages (log sampling test)",
         "SEC-033/SEC-034 are P3 (deferred); penetration test before national rollout (P1P) is external"]),
    WorkPackage(
        "WP-H2", "H", "Authorization matrix test (role x endpoint x own/other center)", "Security Test Engineer", "2", "Done (wave 6)",
        ids("TEST-007"), ids("NFR-049", "NFR-055", "SEC-006", "API-005", "API-006", "FR-072", "NFR-048"), [], [], ["apps/api/src/core/testing/authz-matrix/ (with WP-F1)", "e2e/security/authz/"],
        ["WP-F1", "WP-C8"], ["DOC-017", "DOC-040", "DOC-008", "DOC-015"],
        ["Matrix runs on every build with zero unexpected allows; new endpoints fail CI until listed"]),
    WorkPackage(
        "WP-H3", "H", "Privacy and child-protection compliance pack (DPIA support, notices, consent, hosting approval)", "Privacy Engineer", "3", "Partial (wave 8): docs/privacy/ pack done (DPIA inventory covers every migration table); SEC-031/035/036/040/041/044, NFR-057/062 blocked on counsel/BKL decisions XB-01..XB-11",
        ids("SEC-031", "SEC-035", "SEC-036", "SEC-039", "SEC-040", "SEC-041", "SEC-043", "SEC-044", "NFR-062"), ids("NFR-056", "NFR-057", "SEC-003"), [], [],
        ["docs/privacy/"], ["WP-C15"], ["DOC-050", "DOC-017", "DOC-054", "DOC-014"],
        ["Evidence pack per control; items needing counsel/BKL tracked as external blockers, never self-certified"]),
    WorkPackage(
        "WP-H4", "H", "Backup, PITR and restore drills", "Site Reliability Engineer (data)", "3", "Partial (wave 4): NFR-039 / OPS-009 off-site bucket and the real-host drill (TC-BK-011, TC-RES-014) wait on OQ-031 (hosting); off-site copy enforced in code",
        ids("NFR-033", "NFR-034", R("NFR", 38, 44), "NFR-107", R("OPS", 8, 10), "SEC-026", "SEC-027", "TEST-012"), ids("NFR-035"), [], [],
        ["infra/backup/", "docs/ops/restore/"], ["WP-I2"], ["DOC-023", "DOC-045", "DOC-022", "DOC-024"],
        ["Nightly encrypted dump off-host, 35/12/12 retention configurable; restore drill reconciles counts and verifies hash chain",
         "RPO 15 min / RTO 4 h proposals measured in drills (not guaranteed until BKL approves OQ-033)"]),
    WorkPackage(
        "WP-H5", "H", "Incident response and security event alerting", "Security Operations Engineer", "4", "Done (wave 4); tabletop rehearsal and the P1 restore drill are BKL operational activities",
        ids("NFR-035"), ids("SEC-028", "SEC-044"), [], [], ["docs/ops/incident/"], ["WP-I3"], ["DOC-054", "DOC-024", "DOC-025", "DOC-047"],
        ["Playbook steps rehearsed in a tabletop; P1 center restore within 4 business hours in drill"]),
    # ------------------------------------------------------------------ I DevOps
    WorkPackage(
        "WP-I1", "I", "CI/CD pipeline and release mechanics", "DevOps Engineer", "1", "Partial (wave 16): a11y/journeys/resilience jobs, typed a11y gate and R-2 env-file test (ops job) added (wave 16), actionlint not run locally; docs/OpenAPI/reference and release-notes checks in CI and release.yml, merge_group trigger; OPS-002 hosted deploy step blocked on OQ-031 (no host chosen); rolling deploy/rollback rehearsed in CI",
        ids("OPS-001", "OPS-002", "OPS-004", "NFR-023", "NFR-093"), ids("NFR-097", "FR-109"), [], [], [".github/workflows/", "infra/ci/"], ["WP-F1", "WP-F3"],
        ["DOC-022", "DOC-024", "DOC-012", "DOC-037"],
        ["Pipeline: lint, typecheck, unit, integration against PostgreSQL, OpenAPI drift, build, E2E; manual production approval; rollback <= 15 min"]),
    WorkPackage(
        "WP-I2", "I", "Containerisation, environments, hosting portability and infrastructure hardening", "Infrastructure Engineer", "2", "Done (wave 16): R-2 .env.example lists every envSchema variable, checked in CI (env-files.test.mts); OPS-012 key/pepper rotation tooling (rotate-keys, migration 0130) added; the edge serves the web build from the release image instead of the API (deviation); region-agnostic IaC waits on OQ-031; secrets manager and two named key holders BKL-pending (OQ-034, SEC-022 partial)",
        ids("SEC-019", "SEC-021", "SEC-022", R("OPS", 12, 14), "NFR-019", "NFR-022", "OPS-005"), ids("NFR-045", "NFR-051"), [], [],
        ["infra/Dockerfile", "infra/compose/", "infra/iac/"], ["WP-I1"], ["DOC-022", "DOC-012", "DOC-023", "DOC-017"],
        ["One Docker image (API serves web assets); compose for local/staging; region-agnostic IaC (hosting region is a BKL decision, OQ-031)"]),
    WorkPackage(
        "WP-I3", "I", "Monitoring, alerting and synthetic checks", "Site Reliability Engineer", "3", "Done (wave 4)",
        ids("OPS-006", "OPS-007", "OPS-011", "OPS-022", "NFR-064", R("NFR", 101, 103)), ids("NFR-104", "NFR-105", "NFR-106", "NFR-107", "NFR-108"), ["ops"], [],
        ["infra/monitoring/"], ["WP-C16", "WP-I2"], ["DOC-024", "DOC-018", "DOC-025"],
        ["External health check every minute; synthetic scan every 5 min in operating hours; symptom-based paging"]),
    WorkPackage(
        "WP-I4", "I", "Station update channel and fleet version control", "DevOps Engineer (station releases)", "3", "Partial (wave 9): NFR-094 version gate (426 station_outdated, station_min_version) and NFR-092 prompt-mode updater with fleet versions board done; OPS-015 update window and crash-loop recovery done, pilot channel/soak is release process and rollback depends on the server image rollback",
        ids("OPS-015", "NFR-092", "NFR-094"), ids("OPS-004"), ["devices"], ["station"], ["apps/web/ (service-worker update flow, with WP-D2)", "infra/release/"],
        ["WP-D2", "WP-I1"], ["DOC-024", "DOC-022", "DOC-037"],
        ["Pilot channel first; never during operating hours; outdated stations blocked with a clear message"]),
    # ------------------------------------------------------------------ J Documentation
    WorkPackage(
        "WP-J1", "J", "API documentation and integration guide alignment", "Technical Writer (API)", "3", "Partial (wave 8): docs/api/ done with 10-rule gate; CI wiring is WP-I1; NFR-088 bench measurement and TC-INT-008 staging run are QA",
        [], ids("NFR-098", "API-001", "API-002", "API-015", "FR-109"), [], [], ["docs/api/"], ["WP-B1"], ["DOC-015", "DOC-051"],
        ["Published API reference generated from openapi.json; problem catalogue documented"]),
    WorkPackage(
        "WP-J2", "J", "User manuals: station card, staff manual (bn/en), quick guide, fallback and opening/closing checks", "Technical Writer (users)", "4", "Partial (wave 8): English done; Bangla manual and quick guide await native review (LOC-04); OPS-023 sign-off forms become evidence only when signed at centers",
        ids("UX-029", "OPS-017", "OPS-023"), ids("OPS-016", "FR-105"), [], [], ["docs/user/"], ["WP-D4", "WP-D5"], ["DOC-027", "DOC-026", "DOC-052", "DOC-006"],
        ["One-page quick guide per center; competence sign-off sheet; Bangla text only from approved catalogue"]),
    WorkPackage(
        "WP-J3", "J", "Admin and operations manuals, deployment guide and runbooks", "Technical Writer (operations)", "4", "Partial (wave 16): OPS-003 audit-chains enable only after release acceptance, rotate-keys env corrected (wave 16); docs/admin, docs/deployment, docs/runbooks done; OPS-018 tier/targets and helpdesk owner BKL-pending (OQ-035), named owners pending (OQ-049, OQ-034), drills not run; key and pepper rotation runbook + rotate-keys tooling added (wave 12)",
        ids("NFR-099", "OPS-018", "OPS-019", "OPS-026"), ids("OPS-008", "OPS-009", "NFR-037"), [], [], ["docs/admin/", "docs/ops/"], ["WP-I2", "WP-H4"],
        ["DOC-024", "DOC-022", "DOC-025", "DOC-045", "DOC-054"],
        ["Runbooks for station swap, scanner swap, restore, outage communication; every task doable by two people"]),
    WorkPackage(
        "WP-J4", "J", "Release notes, change log and go-live readiness evidence", "Release Manager / Technical Writer", "4", "Partial (wave 16): release notes v1.0.0-rc1 (OPS-003 enable timing updated in wave 16), CHANGELOG and DOC-048 go-live checklist with real evidence, enforced by docs/release/check-release-notes.mjs; BKL approval and go-live gates blocked (BLK-01..BLK-11, UAT BLK-09); package and station manifest version bump pending",
        [], ids("OPS-004", "TEST-014"), [], [], ["docs/release/"], ["WP-G8", "WP-G7"], ["DOC-048", "DOC-049", "DOC-047", "DOC-031"],
        ["Release notes per version; DOC-048 checklist completed with real evidence only"]),
]


# Additional reading (research evidence and planning documents) merged into the reading lists above, so that every
# research track and v2 document has at least one reader. Research tracks are supporting evidence (DOCUMENT_INDEX.md).
EXTRA_READING: Dict[str, List[str]] = {
    "WP-K1": ["REG-001"],
    "WP-A1": ["DOC-001", "DOC-028", "T01", "T04", "T07", "T11", "T24"],
    "WP-C5": ["T08"],
    "WP-F2": ["T10"],
    "WP-C13": ["T12"],
    "WP-D4": ["T14"],
    "WP-G1": ["T21"],
    "WP-G3": ["T20"],
    "WP-G4": ["T10"],
    "WP-G6": ["T02", "T03"],
    "WP-G7": ["DOC-028", "T23"],
    "WP-I2": ["T06"],
    "WP-I3": ["T22"],
}

for _wp in WORK_PACKAGES:
    for _d in EXTRA_READING.get(_wp.id, []):
        if _d not in _wp.reading:
            _wp.reading.append(_d)


def by_id() -> Dict[str, WorkPackage]:
    return {wp.id: wp for wp in WORK_PACKAGES}


def group_by_code() -> Dict[str, Group]:
    return {g.code: g for g in GROUPS}
