"""Generate DESIGN_AND_UX_REFERENCE_INDEX.md, TECHNICAL_REFERENCE_INDEX.md and TESTING_DOCUMENT_INDEX.md.

Each index has (1) a curated topic lookup: topic -> document section with exact line range in the local conversion,
and (2) a complete section map (every numbered heading of level 1-2) of the documents in that index.
Patterns are regexes against heading titles; the build fails if a pattern no longer resolves.
"""
from __future__ import annotations

import os
import re
from typing import Dict, List, Tuple

import common as c
import work_packages as w

DESIGN = os.path.join(c.PM_DIR, "DESIGN_AND_UX_REFERENCE_INDEX.md")
TECH = os.path.join(c.PM_DIR, "TECHNICAL_REFERENCE_INDEX.md")
TESTING = os.path.join(c.PM_DIR, "TESTING_DOCUMENT_INDEX.md")


def xlsx_md(doc: str) -> str:
    key = f"BKL-{doc}_"
    for n in sorted(os.listdir(c.V2_DIR)):
        if n.startswith(key) and n.endswith(".xlsx.md"):
            return os.path.join(c.V2_DIR, n)
    raise FileNotFoundError(doc)


def resolve(doc: str) -> Tuple[str, str]:
    """'DOC-030' -> Word conversion; 'DOC-030:xlsx' -> workbook conversion."""
    if doc.endswith(":xlsx"):
        d = doc.split(":")[0]
        return d + " (workbook)", xlsx_md(d)
    return doc, c.v2_doc_path(doc)


DESIGN_TOPICS: List[Tuple[str, str, str]] = [
    ("Child-centred design principles", "DOC-007", r"Child-centered design principles"),
    ("Staff UX principles", "DOC-007", r"Staff UX principles"),
    ("Feedback principles (station and staff)", "DOC-007", r"^12\. Feedback"),
    ("Error prevention", "DOC-007", r"Error prevention"),
    ("Interaction patterns", "DOC-007", r"Interaction patterns"),
    ("Design constraints", "DOC-007", r"Design constraints"),
    ("UX success criteria (measurable)", "DOC-007", r"UX success criteria"),
    ("User roles in the IA", "DOC-008", r"^2\. User roles"),
    ("Application modules (IA)", "DOC-008", r"Application modules"),
    ("Navigation structure", "DOC-008", r"Navigation structure"),
    ("Student-facing architecture", "DOC-008", r"Student-facing architecture"),
    ("Role-dependent views", "DOC-008", r"Role-dependent views"),
    ("Search and filter architecture", "DOC-008", r"Search and filter architecture"),
    ("Information exposure controls", "DOC-008", r"Information exposure controls"),
    ("Navigation flows", "DOC-008", r"Navigation flows"),
    ("How to read the wireframes", "DOC-009", r"How to read the wireframes"),
    ("Station screens W01-W08", "DOC-009", r"Student station screens"),
    ("W01 Student-ready scanning screen", "DOC-009", r"W01 "),
    ("W03 Successful check-in", "DOC-009", r"W03 "),
    ("W04 Successful check-out", "DOC-009", r"W04 "),
    ("W05 Duplicate scan message", "DOC-009", r"W05 "),
    ("W06 Unknown-code message", "DOC-009", r"W06 "),
    ("W07 Scanner unavailable / station resting", "DOC-009", r"W07 "),
    ("W08 Not saved", "DOC-009", r"W08 "),
    ("Staff screens W09-W23", "DOC-009", r"Staff web app screens"),
    ("W10 Live attendance dashboard (Today)", "DOC-009", r"W10 "),
    ("W15 Correction form (side panel)", "DOC-009", r"W15 "),
    ("W18 Student import", "DOC-009", r"W18 "),
    ("W21 Device status", "DOC-009", r"W21 "),
    ("W23 Close the day", "DOC-009", r"W23 "),
    ("Coverage of UX states S0-S12 and screens", "DOC-009", r"Coverage of UX states"),
    ("Cross-screen rules", "DOC-009", r"Cross-screen rules"),
    ("Typography", "DOC-010", r"^3\. Typography"),
    ("Colour roles and tokens", "DOC-010", r"Colour roles"),
    ("Status semantics (Live/Delayed/Stale/Offline, states)", "DOC-010", r"Status semantics"),
    ("Spacing and layout", "DOC-010", r"Layout rules"),
    ("Component inventory", "DOC-010", r"Component inventory"),
    ("Notifications", "DOC-010", r"Notifications"),
    ("Accessibility (design system)", "DOC-010", r"^16\. Accessibility"),
    ("Responsive behaviour", "DOC-010", r"Responsive behaviour"),
    ("Student feedback patterns (four families, timing)", "DOC-010", r"Student feedback patterns"),
    ("Staff interaction patterns", "DOC-010", r"Staff interaction patterns"),
    ("Component states", "DOC-010", r"Component states"),
    ("Error patterns", "DOC-010", r"Error patterns"),
    ("Language model (Bangla first, English)", "DOC-052", r"Language model"),
    ("Tone and register", "DOC-052", r"Tone and register"),
    ("Station string catalogue (approved Bangla strings)", "DOC-052", r"Station string catalogue"),
    ("Staff terminology and key strings", "DOC-052", r"Staff interface terminology"),
    ("Bangla typography and rendering", "DOC-052", r"Typography and rendering"),
    ("Numbers, dates and times", "DOC-052", r"Numbers, dates and times"),
    ("Names and input", "DOC-052", r"Names and input"),
    ("File encoding for imports/exports", "DOC-052", r"File encoding"),
    ("Audio and symbol content", "DOC-052", r"Audio and symbol"),
    ("String catalogue structure", "DOC-052", r"String catalogue structure"),
    ("Localisation acceptance criteria", "DOC-052", r"^14\. Acceptance criteria"),
    ("Student arrival journey", "DOC-006", r"Student arrival journey"),
    ("Student departure journey", "DOC-006", r"Student departure journey"),
    ("Staff attendance monitoring flow", "DOC-006", r"Staff attendance monitoring"),
    ("Manual correction flow", "DOC-006", r"^8\. Manual correction"),
    ("Unknown-code handling flow", "DOC-006", r"Unknown-code handling"),
    ("Scanner failure flow", "DOC-006", r"Scanner failure"),
    ("Incomplete session flow", "DOC-006", r"Incomplete session"),
    ("Student import flow", "DOC-006", r"Student import flow"),
    ("Service blueprint", "DOC-006", r"Service blueprint"),
    ("Station accessibility checklist", "DOC-042", r"Child station checklist"),
    ("Staff accessibility checklist", "DOC-042", r"Staff interface checklist"),
    ("Physical scanning point", "DOC-042", r"Physical scanning point"),
    ("Child usability scenarios", "DOC-041", r"^6\. Scenarios"),
    ("Child usability safeguarding and ethics", "DOC-041", r"Safeguarding and ethics"),
    ("Provisional personas", "DOC-053", r"Provisional personas"),
    ("Hypotheses to validate", "DOC-053", r"Hypotheses to validate"),
    ("Quick-reference card (all center staff)", "DOC-027", r"Quick-reference card"),
    ("M1 Students: how to check in and out", "DOC-027", r"M1 Students"),
]

TECH_TOPICS: List[Tuple[str, str, str]] = [
    ("Business terminology", "DOC-005", r"Business terminology"),
    ("Attendance event definitions", "DOC-005", r"Attendance event definitions"),
    ("Session definitions and states", "DOC-005", r"Session definitions"),
    ("Arrival rules", "DOC-005", r"Arrival rules"),
    ("Departure rules", "DOC-005", r"Departure rules"),
    ("Duplicate scan rules (debounce, guards)", "DOC-005", r"Duplicate scan rules"),
    ("Unknown identifier rules", "DOC-005", r"Unknown identifier rules"),
    ("Child feedback rules", "DOC-005", r"Child feedback rules"),
    ("Multiple-visit rules (P1-P4)", "DOC-005", r"Multiple-visit rules"),
    ("Incomplete-session rules (day close)", "DOC-005", r"Incomplete-session rules"),
    ("Stay-duration calculations", "DOC-005", r"Stay-duration calculations"),
    ("Timestamp rules (clock tolerance, business date)", "DOC-005", r"Timestamp rules"),
    ("Student-status rules", "DOC-005", r"Student-status rules"),
    ("Correction rules and authority", "DOC-005", r"Correction rules"),
    ("Audit requirements", "DOC-005", r"^16\. Audit requirements"),
    ("State-transition diagrams", "DOC-005", r"State-transition diagrams"),
    ("Invalid transitions", "DOC-005", r"Invalid transitions"),
    ("Recovery scenarios", "DOC-005", r"Recovery scenarios"),
    ("Acceptance examples AC-01..AC-33", "DOC-005", r"Acceptance examples"),
    ("SRS validation rules VR-01..VR-08", "DOC-004", r"Validation rules"),
    ("SRS state transitions", "DOC-004", r"State transitions"),
    ("SRS error handling", "DOC-004", r"^11\. Error handling"),
    ("PRD role and permission matrix", "DOC-003", r"Staff and permissions"),
    ("PRD MVP and release scope", "DOC-003", r"MVP and release scope"),
    ("Architecture overview", "DOC-011", r"Architecture overview"),
    ("Component architecture", "DOC-011", r"Component architecture"),
    ("Attendance event processing (scan transaction)", "DOC-011", r"Attendance event processing"),
    ("Live updates (SSE)", "DOC-011", r"Live updates"),
    ("Multi-center architecture", "DOC-011", r"Multi-center architecture"),
    ("Offline strategy", "DOC-011", r"Offline strategy"),
    ("Data synchronization", "DOC-011", r"Data synchronization"),
    ("Security architecture", "DOC-011", r"Security architecture"),
    ("Logging and monitoring (architecture)", "DOC-011", r"Logging and monitoring"),
    ("Future IMS integration boundary", "DOC-011", r"Future IMS integration"),
    ("Architecture decision record", "DOC-011", r"Architecture Decision Record"),
    ("Language/framework selection criteria", "DOC-012", r"Programming-language"),
    ("Supported browsers", "DOC-012", r"^9\. Browsers"),
    ("Scanner protocols (TRD)", "DOC-012", r"Scanner protocols"),
    ("Deployment requirements (TRD)", "DOC-012", r"Deployment requirements"),
    ("Data integrity constraints", "DOC-013", r"Data integrity"),
    ("Indexing", "DOC-013", r"^16\. Indexing"),
    ("Transactions", "DOC-013", r"^17\. Transactions"),
    ("Data retention (database)", "DOC-013", r"^18\. Data retention"),
    ("Logical tables", "DOC-013", r"^21\. Logical tables"),
    ("Table scan_credential", "DOC-013", r"^21\.6 scan_credential"),
    ("Table raw_scan_event", "DOC-013", r"^21\.12 raw_scan_event"),
    ("Table attendance_event", "DOC-013", r"^21\.13 attendance_event"),
    ("Table attendance_session", "DOC-013", r"^21\.14 attendance_session"),
    ("Table correction", "DOC-013", r"^21\.15 correction"),
    ("Table reporting_period", "DOC-013", r"^21\.16 reporting_period"),
    ("Table audit_event", "DOC-013", r"^21\.17 audit_event"),
    ("Table configuration", "DOC-013", r"^21\.18 configuration"),
    ("Table outbox", "DOC-013", r"^21\.22 outbox"),
    ("Table idempotency_key", "DOC-013", r"^21\.23 idempotency_key"),
    ("Station local store (IndexedDB)", "DOC-013", r"^21\.24 station_local_store"),
    ("Field definitions", "DOC-014", r"^3\. Field definitions"),
    ("Validation and import validation", "DOC-014", r"^6\. Validation"),
    ("Sensitivity classification", "DOC-014", r"Sensitivity classification"),
    ("Access permissions (data)", "DOC-014", r"^10\. Access permissions"),
    ("Retention schedule", "DOC-014", r"^11\. Retention"),
    ("Deletion", "DOC-014", r"^13\. Deletion"),
    ("API design principles", "DOC-015", r"API design principles"),
    ("API resource inventory", "DOC-015", r"Resource inventory"),
    ("API endpoint descriptions", "DOC-015", r"Endpoint descriptions"),
    ("API request/response contracts", "DOC-015", r"Request/response contracts"),
    ("API authentication", "DOC-015", r"^9\. Authentication"),
    ("API authorization", "DOC-015", r"^10\. Authorization"),
    ("API pagination", "DOC-015", r"^12\. Pagination"),
    ("API error handling (problem+json)", "DOC-015", r"^14\. Error handling"),
    ("API idempotency", "DOC-015", r"^15\. Idempotency"),
    ("Attendance event delivery (outbox)", "DOC-015", r"Attendance event delivery"),
    ("Integration boundaries", "DOC-015", r"Integration boundaries"),
    ("Example requests/responses", "DOC-015", r"Example requests"),
    ("Worksheet identifier assumptions", "DOC-016", r"Worksheet identifier assumpti"),
    ("Scanner connection protocol", "DOC-016", r"Connection protocol"),
    ("USB HID / keyboard wedge integration", "DOC-016", r"USB HID"),
    ("Device readiness", "DOC-016", r"Device readiness"),
    ("Input parsing", "DOC-016", r"Input parsing"),
    ("Duplicate input protection", "DOC-016", r"Duplicate input protection"),
    ("Workstation setup", "DOC-016", r"^14\. Workstation setup"),
    ("Scanner failure recovery", "DOC-016", r"^19\. Failure recovery"),
    ("Data classification", "DOC-017", r"Data classification"),
    ("Child data protection", "DOC-017", r"Child data protection"),
    ("Threat model T-01..T-23", "DOC-017", r"Threat model"),
    ("Authentication controls", "DOC-017", r"^7\. Authentication"),
    ("Role permissions matrix", "DOC-017", r"Role permissions"),
    ("Center isolation", "DOC-017", r"Center isolation"),
    ("Encryption", "DOC-017", r"^11\. Encryption"),
    ("Session security", "DOC-017", r"Session security"),
    ("Scanner/workstation security", "DOC-017", r"Scanner/workstation security"),
    ("Audit integrity", "DOC-017", r"Audit integrity"),
    ("Bangladesh legal considerations", "DOC-017", r"Bangladesh legal"),
    ("Security acceptance criteria SAC-01..SAC-09", "DOC-017", r"Security acceptance criteria"),
    ("NFR scan responsiveness", "DOC-018", r"Scan responsiveness"),
    ("NFR dashboard latency", "DOC-018", r"Dashboard latency"),
    ("NFR availability", "DOC-018", r"^5\. Availability"),
    ("NFR data persistence", "DOC-018", r"Data persistence"),
    ("NFR offline behaviour", "DOC-018", r"Offline behaviour"),
    ("NFR RPO and RTO", "DOC-018", r"RPO and RTO"),
    ("NFR validation summary", "DOC-018", r"Validation summary"),
    ("Instructor dashboard (Today)", "DOC-019", r"Instructor dashboard"),
    ("Daily reports", "DOC-019", r"Daily reports"),
    ("Periodic reports (monthly summary)", "DOC-019", r"Periodic reports"),
    ("Exports", "DOC-019", r"^14\. Exports"),
    ("Metric dictionary M01-M17", "DOC-019", r"Metric dictionary"),
    ("Report calculations", "DOC-019", r"^16\. Calculations"),
    ("Hosting architecture", "DOC-022", r"Hosting architecture"),
    ("CI/CD", "DOC-022", r"^12\. CI/CD"),
    ("Configuration management", "DOC-022", r"^13\. Configuration"),
    ("Rollback", "DOC-022", r"^15\. Rollback"),
    ("Bangladesh deployment considerations", "DOC-022", r"Bangladesh deployment"),
    ("Backup frequency", "DOC-023", r"Backup frequency"),
    ("Backup retention", "DOC-023", r"^6\. Retention"),
    ("RPO", "DOC-023", r"Recovery point objective"),
    ("RTO", "DOC-023", r"Recovery time objective"),
    ("Monitoring", "DOC-024", r"^6\. Monitoring"),
    ("Alerts", "DOC-024", r"^8\. Alerts"),
    ("Scanner health", "DOC-024", r"Scanner health"),
    ("Application updates (station)", "DOC-024", r"Application updates"),
    ("Privacy data inventory", "DOC-050", r"Data inventory"),
    ("Data not collected in phase one", "DOC-050", r"Data not collected"),
    ("Transfer and hosting location", "DOC-050", r"Transfer and hosting location"),
    ("Data subject rights", "DOC-050", r"Data subject rights"),
    ("Questions for counsel", "DOC-050", r"Questions for counsel"),
    ("Consumer conventions (API)", "DOC-051", r"Conventions every consumer"),
    ("Identifiers and linking rules (future IMS)", "DOC-051", r"Identifiers and linking"),
    ("Not built in phase one (integration)", "DOC-051", r"Not built in phase one"),
    ("Key parameters (provisional values)", "QA-001", r"Key parameters"),
    ("Conflicts between tracks", "QA-001", r"Conflicts between tracks"),
    ("Contradictions and gaps fixed", "QA-001", r"Contradictions and gaps fixed"),
    ("Open issues", "QA-001", r"Open issues"),
    ("Risks RSK-*", "DOC-030:xlsx", r"Sheet: Risks"),
    ("Assumptions ASM-*", "DOC-030:xlsx", r"Sheet: Assumptions"),
    ("Dependencies DEP-*", "DOC-030:xlsx", r"Sheet: Dependencies"),
    ("Decisions DEC-001..DEC-030", "DOC-030:xlsx", r"Sheet: Decisions"),
    ("Architecture decision records (ADRs)", "DOC-030:xlsx", r"Sheet: ADRs"),
    ("Open questions OQ-001..OQ-055", "DOC-030:xlsx", r"Sheet: Open questions"),
    ("Conflicts CNF-01..CNF-30", "DOC-030:xlsx", r"Sheet: Conflicts"),
    ("Requirements register (REG-002)", "REG-002:xlsx", r"Sheet: Requirements"),
]

TEST_TOPICS: List[Tuple[str, str, str]] = [
    ("QA objectives", "DOC-020", r"QA objectives"),
    ("Test strategy", "DOC-020", r"^4\. Test strategy"),
    ("Test levels", "DOC-020", r"Test levels"),
    ("Scanner testing", "DOC-020", r"Scanner testing"),
    ("Hardware-in-the-loop testing", "DOC-020", r"Hardware-in-the-loop"),
    ("End-to-end testing", "DOC-020", r"End-to-end testing"),
    ("Failure/recovery testing", "DOC-020", r"Failure/recovery"),
    ("UAT (strategy)", "DOC-020", r"^18\. UAT"),
    ("Pilot testing", "DOC-020", r"Pilot testing"),
    ("Exit criteria", "DOC-020", r"Exit criteria"),
    ("Test data sets", "DOC-021", r"^3\. Test data sets"),
    ("Test case catalogue", "DOC-021", r"Test case catalogue"),
    ("Detailed scenario specifications", "DOC-021", r"Detailed scenario"),
    ("Requirements traceability matrix", "DOC-021", r"Requirements traceability mat"),
    ("Coverage summary", "DOC-021", r"Coverage summary"),
    ("Test cases (workbook)", "DOC-021:xlsx", r"Sheet: Test cases"),
    ("Quality gates G1-G6", "DOC-034", r"Quality gates"),
    ("Entry and exit criteria by test level", "DOC-034", r"Entry and exit criteria"),
    ("Quality metrics", "DOC-034", r"Metrics and continuous"),
    ("QA tools", "DOC-034", r"^13\. Tools"),
    ("Test environments", "DOC-035", r"^2\. Environments"),
    ("HIL bench", "DOC-035", r"Hardware-in-the-loop bench"),
    ("Network and power simulation", "DOC-035", r"Network and power simulation"),
    ("Test accounts", "DOC-035", r"Test accounts"),
    ("Test data sets (synthetic)", "DOC-035", r"^8\. Test data sets"),
    ("Anonymisation rules", "DOC-035", r"Anonymisation rules"),
    ("Environment readiness checklist", "DOC-035", r"Environment readiness"),
    ("Build verification test", "DOC-036", r"Build verification test"),
    ("Deployment smoke test", "DOC-036", r"Deployment smoke test"),
    ("Daily station opening check", "DOC-036", r"Daily station opening"),
    ("Close-of-day check", "DOC-036", r"Close-of-day check"),
    ("Regression suites", "DOC-037", r"Regression suites"),
    ("Regression selection rules", "DOC-037", r"Selection rules"),
    ("Attendance-state regression", "DOC-037", r"Attendance-state regression"),
    ("Automation approach", "DOC-037", r"Automation approach"),
    ("UAT scenarios", "DOC-038", r"^6\. Scenarios"),
    ("UAT scripts", "DOC-038", r"UAT scripts"),
    ("UAT acceptance criteria", "DOC-038", r"^8\. Acceptance criteria"),
    ("UAT sign-off templates", "DOC-038", r"Sign-off templates"),
    ("Workload model H-1..H-6", "DOC-039", r"Workload model"),
    ("Performance thresholds", "DOC-039", r"Thresholds"),
    ("Scan timing budget", "DOC-039", r"Scan timing budget"),
    ("Performance scenarios", "DOC-039", r"^6\. Scenarios"),
    ("Endurance", "DOC-039", r"Endurance"),
    ("Security standards and levels (ASVS)", "DOC-040", r"Standards and levels"),
    ("Threat-driven test areas", "DOC-040", r"Threat-driven test areas"),
    ("Security test acceptance criteria", "DOC-040", r"^5\. Acceptance criteria"),
    ("Child usability method", "DOC-041", r"^3\. Method"),
    ("Child usability metrics", "DOC-041", r"^8\. Metrics"),
    ("Child usability findings template", "DOC-041", r"Findings template"),
    ("Accessibility standards", "DOC-042", r"^3\. Standards"),
    ("Accessibility methods, tools and schedule", "DOC-042", r"Methods, tools and schedule"),
    ("Bench test inputs and candidate models", "DOC-043", r"Inputs and equipment"),
    ("Bench Phase A: worksheet-code verification", "DOC-043", r"Phase A"),
    ("Bench Phase E: disconnection and readiness", "DOC-043", r"Phase E"),
    ("Bench metrics and pass criteria", "DOC-043", r"Metrics and pass criteria"),
    ("Approved configuration record", "DOC-043", r"Approved configuration record"),
    ("Resilience invariant under test", "DOC-044", r"invariant under test"),
    ("Fault-injection tests", "DOC-044", r"Fault-injection tests"),
    ("Offline synchronization cases", "DOC-044", r"Offline synchronization cases"),
    ("Resilience pass criteria", "DOC-044", r"^9\. Pass criteria"),
    ("Restore drill RB-A weekly automated restore", "DOC-045", r"RB-A"),
    ("Point-in-time recovery drill", "DOC-045", r"RB-B"),
    ("Post-restore verification checks", "DOC-045", r"Post-restore verification"),
    ("Import validation rules and rejects", "DOC-046", r"Validation rules and rejects"),
    ("Import reconciliation", "DOC-046", r"^9\. Reconciliation"),
    ("Import testing", "DOC-046", r"^12\. Testing"),
    ("Defect severity", "DOC-047", r"^2\. Severity"),
    ("Gate-blocking and non-waivable defects", "DOC-047", r"Gate-blocking"),
    ("Every-release checklist", "DOC-048", r"Every release"),
    ("Pilot go-live (G5)", "DOC-048", r"Pilot go-live"),
    ("Production go-live (G6, RG3)", "DOC-048", r"Production go-live"),
    ("Test execution log template", "DOC-049", r"Test execution log"),
    ("Quality gate sign-off template", "DOC-049", r"Quality gate sign-offs"),
    ("Pilot daily reconciliation log", "DOC-049", r"Pilot daily reconciliation"),
    ("Business-rule acceptance examples AC-01..AC-33", "DOC-005", r"Acceptance examples"),
    ("Security acceptance criteria SAC-01..SAC-09", "DOC-017", r"Security acceptance criteria"),
    ("Reporting acceptance criteria", "DOC-019", r"^20\. Acceptance criteria"),
    ("NFR validation summary", "DOC-018", r"Validation summary"),
    ("PRD acceptance criteria", "DOC-003", r"^25\. Acceptance criteria"),
    ("Pilot exit criteria", "DOC-026", r"^15\. Exit criteria"),
    ("Pilot success metrics", "DOC-026", r"Success metrics"),
    ("Approval gates (project plan)", "DOC-028", r"Approval gates"),
    ("Readiness verdict", "QA-002", r"^2\. Verdict"),
    ("Client decisions preventing approval (B1-B10)", "QA-002", r"Client decisions preventing approval"),
    ("Material unresolved assumptions", "QA-002", r"Material unresolved assumptions"),
]

DESIGN_DOCS = ["DOC-006", "DOC-007", "DOC-008", "DOC-009", "DOC-010", "DOC-027", "DOC-041", "DOC-042", "DOC-052", "DOC-053"]
TECH_DOCS = ["DOC-003", "DOC-004", "DOC-005", "DOC-011", "DOC-012", "DOC-013", "DOC-014", "DOC-015", "DOC-016", "DOC-017",
             "DOC-018", "DOC-019", "DOC-022", "DOC-023", "DOC-024", "DOC-050", "DOC-051", "DOC-054", "QA-001"]
TEST_DOCS = ["DOC-020", "DOC-021", "DOC-034", "DOC-035", "DOC-036", "DOC-037", "DOC-038", "DOC-039", "DOC-040", "DOC-041",
             "DOC-042", "DOC-043", "DOC-044", "DOC-045", "DOC-046", "DOC-047", "DOC-048", "DOC-049", "DOC-026", "QA-002"]


def readers() -> Dict[str, List[str]]:
    out: Dict[str, List[str]] = {}
    for wp in w.WORK_PACKAGES:
        for d in wp.reading:
            out.setdefault(d, []).append(wp.id)
    return out


def topic_table(topics, rd) -> Tuple[str, int]:
    rows = []
    for topic, doc, pattern in topics:
        label, path = resolve(doc)
        h = c.find_section(path, pattern)
        if h is None:
            raise SystemExit(f"Reference index: pattern {pattern!r} not found in {doc}")
        rows.append([topic, label, h.title, f"L{h.start}-L{h.end}", f"`{c.rel(path)}`",
                     ", ".join(rd.get(doc.split(':')[0], [])) or "-"])
    return c.md_table(["Topic", "Document", "Section", "Lines", "File", "Work packages reading it"], rows), len(rows)


def section_map(docs) -> Tuple[str, int]:
    out = []
    n = 0
    for d in docs:
        p = c.v2_doc_path(d)
        heads = [h for h in c.parse_headings(p) if h.level <= 2 and re.match(r"^\d", h.title)]
        out += [f"### {d} - `{c.rel(p)}`", "", c.md_table(["Section", "Lines"], [[h.title, f"L{h.start}-L{h.end}"] for h in heads]), ""]
        n += len(heads)
    return "\n".join(out), n


def write_index(path, title, intro, topics, docs, gen) -> dict:
    rd = readers()
    tt, nt = topic_table(topics, rd)
    sm, ns = section_map(docs)
    text = "\n".join([c.GENERATED_BANNER.format(gen=gen), "", f"# {title}", "", intro, "",
                      "Line numbers refer to the local conversions under `docs/source/` (mechanical pandoc conversions of the v2 "
                      "Drive files; see DRIVE_DOCUMENT_REGISTER.md). Inline `[Source: Track N ...]` citations in those files point "
                      "to the research tracks in `docs/source/research/`.", "",
                      f"## Topic lookup ({nt} topics)", "", tt, "",
                      f"## Section map ({len(docs)} documents, {ns} sections)", "", sm])
    c.write_file(path, text)
    return {"topics": nt, "sections": ns}


def build() -> dict:
    gen = "tools/gen_reference_indexes.py"
    r1 = write_index(DESIGN, "Design and UX Reference Index",
                     "Where the design, UX, content and usability material lives, section by section. Station work (WP-D1..D3) starts "
                     "with DOC-009 W01-W08 + DOC-010 s.18 + DOC-052 s.5; staff screens with DOC-009 W09-W23 + DOC-008. Wireframe "
                     "images are not extracted (MISSING_INFORMATION_REGISTER MI-IMG); each wireframe's text table is authoritative.",
                     DESIGN_TOPICS, DESIGN_DOCS, gen)
    r2 = write_index(TECH, "Technical Reference Index",
                     "Where the rules, architecture, data, API, scanner, security, NFR, reporting, deployment and operations "
                     "specifications live, section by section. Rules: DOC-005 (Track 9 authority). API: DOC-015 (Track 18 "
                     "authority, CNF-17). Implementation choices: ARCHITECTURE_DECISIONS.md; contracts: INTEGRATION_CONTRACTS.md.",
                     TECH_TOPICS, TECH_DOCS, gen)
    r3 = write_index(TESTING, "Testing Document Index",
                     "Where test strategy, catalogues, plans, checklists, protocols and sign-off templates live. Test names in code "
                     "must carry TC/requirement IDs (INTEGRATION_CONTRACTS s.8) so REQUIREMENTS_TRACEABILITY.md can find them.",
                     TEST_TOPICS, TEST_DOCS, gen)
    return {"design": r1, "technical": r2, "testing": r3}


if __name__ == "__main__":
    print(build())
