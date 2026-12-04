"""Final requirement status recount on the release tree (deliverable 15).

Produces docs/reports/requirements-status-appendix.md (one row per REG-002 requirement, 454 rows)
and the generated section 10 of project-memory/COMPLETENESS_AUDIT.md (between the
`<!-- final-status:begin -->` / `<!-- final-status:end -->` markers).

Usage:
    python3 project-memory/tools/final_status.py            # write both files
    python3 project-memory/tools/final_status.py --check    # exit 1 if either file would change

Inputs (python3 stdlib only):
  1. REG-002 Requirements + Tests sheets (docs/source/v2/csv) - the authoritative list (454 IDs).
  2. COMPLETENESS_AUDIT.md section 7 register (437 rows; already includes the section 8 reviewer
     corrections) - the starting status of every in-scope requirement ("section 1 status").
  3. Test reports in test-results/rtm (vitest-*.json, playwright*.json, written by
     `node tools/rtm/src/cli.ts`). A test traces to a requirement exactly as in tools/rtm: its name
     carries the requirement ID, or a REG-002 test-case ID linked to it. A report counts as part of
     the final verification run when it started after the HEAD commit (FINAL_RUN_AFTER).
     test-results/ is git-ignored: regenerate the reports first (RTM command in the appendix) or
     the script falls back to project-memory/RTM_EVIDENCE.md for per-requirement results only.
  4. OVERRIDES below: every status that differs from section 7, with reason and evidence. Section 9
     outcomes are encoded here (they are additive notes in the audit file, not register rows).

Guard rails (the script fails rather than write a wrong number):
  - every REG-002 ID appears exactly once; the section 7 register covers exactly the P1/P1P IDs;
  - no traced automated test failed;
  - a requirement moved to "Implemented and tested" must have >= 1 passing traced test in a
    final-run report (or an entry in UNTRACED_EVIDENCE naming the command that was run);
  - every section 7 "Implemented+tested" row must still have passing evidence (traced, in any
    report, or UNTRACED_EVIDENCE).
"""
from __future__ import annotations

import collections
import datetime as dt
import json
import os
import re
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common as c  # noqa: E402

AUDIT_MD = os.path.join(c.PM_DIR, "COMPLETENESS_AUDIT.md")
RTM_MD = os.path.join(c.PM_DIR, "RTM_EVIDENCE.md")
REPORTS_DIR = os.path.join(c.REPO_ROOT, "test-results", "rtm")
APPENDIX_MD = os.path.join(c.REPO_ROOT, "docs", "reports", "requirements-status-appendix.md")
RECOUNT_DATE = "2026-12-04"
BEGIN, END = "<!-- final-status:begin -->", "<!-- final-status:end -->"

IT, IU, PA, MI, DE, BL, MA, BZ = (
    "Implemented and tested", "Implemented, untested", "Partial", "Missing",
    "Deferred (approved scope)", "Blocked (external)", "Manual only", "Business-level (UAT/pilot)")
STATUS_ORDER = [IT, IU, PA, MI, BL, MA, DE, BZ]
IN_SCOPE_STATUSES = [IT, IU, PA, MI, BL, MA]
AUDIT_TO_FINAL = {"Implemented+tested": IT, "Implemented, untested": IU, "Partial": PA, "Missing": MI,
                  "Blocked-external": BL, "Manual-only": MA}

# --------------------------------------------------------------------------------------------
# Overrides: final status, reason, evidence (human-readable; traced tests are added automatically).
# "s9" = COMPLETENESS_AUDIT.md section 9 (gpw / gpa packages); KI-nn = known-issues register.
# --------------------------------------------------------------------------------------------
PERF = "docs/qa/performance-report.md"
A11Y = "docs/qa/accessibility-report.md"
OVERRIDES = {
    # ---- Partial -> Implemented and tested
    "FR-012": (IT, "s9 gpw item 2: staff mode only through real staff sign-in (POST /auth/sign-in, MFA), session in memory, sign-out on exit/idle/de-enrolment; reviewer fixes in s9.",
               "controller.test.ts 'FR-012 staff sign-in at the station' (TC-CHD-010); staffMode.test.tsx sign-in dialog. Offline staff mode (PIN fallback) not built: KI-15, BKL decision."),
    "FR-034": (IT, "s9 gpa item 6 (API, contracts, migration 0141) + s9 gpw (station symbol rendering) + e71c632 (symbol picker, cleared on anonymisation, in access export).",
               "symbol.test.ts (TC-CHD-012), controller.test.ts 'FR-034 personal symbol confirmation'. The 20-symbol set is provisional (OQ-021, KI-17)."),
    "FR-062": (IT, "s9 gpa item 16 (status_strip.incomplete_records_count) + s9 gpw (Today status strip).",
               "today-incomplete.test.ts, today/completeness.test.tsx (TC-STU-004)."),
    "FR-076": (IT, "s9 gpa item 17: offline breach-derived list (NCSC + xato, 142,493 entries) loaded with the common-password list.",
               "password-policy.test.ts 'TC-SEC-008 FR-076 bundles an offline breach-derived list and refuses breached passwords'."),
    "FR-100": (IT, "Gap item 7 closed in b131f7f: unsent count in the staff shell banner on every staff screen.",
               "today/gaps.test.tsx 'FR-100 every staff screen shows the unsent count while live'."),
    "FR-106": (IT, "s9 gpa item 8: per-center default staff language (staff_default_locale, migration 0140).",
               "locale-default.test.ts (TC-LOC-001, 7 tests); a11y suite runs every staff screen in bn and en."),
    "UX-024": (IT, "s9 gpw item 1: station 'Help a student scan' sends assisted: true (also offline); history/Today show the flag.",
               "controller.test.ts 'UX-024 assisted scanning' (TC-UX-007); assisted.test.ts (API)."),
    "NFR-002": (IT, "s9 gpw item 18: station records capture-to-result timing; final resilience run measured from-queue p50 4 / p95 7 / p99 12 ms over 30 scans (target 300 / 500 ms).",
                "resilience 'TC-PERF-001 NFR-001 NFR-002 30 consecutive scans' (annotation confirmation-ms); timing.test.ts. Lab only; the 30 fps video on station hardware stays manual (TEST-006/pilot)."),
    "NFR-013": (IT, "Gap item 21 closed: fault injection now runs 50 trials (30 power cuts during the write, 20 within 1 s after confirmation).",
                "resilience 'TC-RES-005 TC-RES-006 TEST-006 NFR-013 NFR-024 power cut ... (30 times) ... (20 times)': trials 50, confirmedButMissing 0, duplicated 0 (final run). HIL power cuts on hardware remain TEST-006 (manual)."),
    # ---- Partial -> Blocked (external): lab measurement met, only the staging run remains
    "NFR-005": (BL, "BLK-11 resolved (Node load harness in tools/perf). 50,000-credential lookup measured in the lab: sequential p95 7.5-8.0 ms, server histogram 98 % <= 50 ms; client p95 52-60 ms only under 25-way concurrency on 4 shared vCPUs. The specified validation is a staging load test: needs a production-sized host (BLK-01).",
                f"{PERF} s.10 'NFR-005'; BLK-01"),
    "NFR-006": (BL, "BLK-11 resolved. Lab soak PERF-04: 630 SSE dashboards, scan-to-screen p50 33 / p95 109 / p99 277 ms (target 5 s / 10 s), 680,400 of 680,400 events delivered. Staging run and pilot measurement (T12 M16) need the host (BLK-01) and the pilot (BLK-09).",
                f"{PERF} s.2 PERF-04; BLK-01, BLK-09"),
    "UX-012": (BL, "Same measurement as NFR-006 (lab p95 109 ms against 5 s). Remaining: staging/pilot measurement (BLK-01, BLK-09).",
               f"{PERF} s.2 PERF-04; BLK-01, BLK-09"),
    # ---- Partial, reason updated
    "NFR-001": (PA, "Lab: single station p95 33 ms online (final resilience run, asserted <= 1.0 s); but the 500-scan instant burst (PERF-08) gives p95 about 2.5 s (KI-01). Needs horizontal scaling of the API, then a staging run; 30 fps pilot video manual.",
                f"{PERF} s.2, s.9, s.10; KI-01"),
    "NFR-003": (PA, "Sustained load and history now meet p95 <= 200 ms in the lab (history p95 ~15-20 ms after index 0180, e9e4f6e); the 500-scan instant burst does not (p95 about 2.5 s, KI-01). Needs several API processes and a staging run.",
                f"{PERF} s.9, s.10; KI-01"),
    "NFR-004": (PA, "Measured with the commit profiler (tools/perf --commit-profile): the COMMIT statement meets p95 <= 50 / p99 <= 150 ms under burst and stress; the whole scan transaction does not under the 500-instant / 200 per s stress (p95 147, p99 200 ms). Lab only.",
                f"{PERF} s.10 'NFR-004'; commit-profile.test.ts"),
    "NFR-080": (PA, "Automated part done and in CI: axe-core 0 A/AA violations on 138 screen states in bn and en, keyboard traversal, reflow, contrast (final a11y run 24/24). Still open: NVDA pass (TC-ACC-007, A11Y-03) and the DOC-042 manual checklist (A11Y-04) - needs a person.",
                f"{A11Y} s.1, s.6; KI-12"),
    "TEST-010": (PA, "Same as NFR-080: automated accessibility checks run in CI (a11y job + zero-violation gate); the manual review (NVDA, keyboard checklist) has not been done.",
                 f"{A11Y} s.6; KI-12"),
    "UX-023": (PA, "Unchanged: step counts tested for close-the-day, correct missing check-out, void, link code; other step targets and 'add student < 2 min' need usability task timing (TEST-009, BLK-08).",
               "corrections.test.tsx, history.test.tsx, students.test.tsx"),
    # ---- Implemented, untested -> Implemented and tested
    "NFR-025": (IT, "s9 gpa item 23.", "durability.test.ts (TC-NFR-008): synchronous_commit on inside the scan transaction; configuration audit."),
    "NFR-065": (IT, "s9 gpa item 13.", "schema-guarantees.test.ts 'TC-NFR-028 NFR-065 every business table has center_id NOT NULL'."),
    "NFR-071": (IT, "s9 gpa item 14 (API) + s9 gpw (station).", "ask-teacher-alerts.test.ts, controller.test.ts 'NFR-071 every Ask-teacher state reaches staff' (TC-CHD-007)."),
    "NFR-082": (IT, "s9 gpw item 34; now also a vitest test of every station staff control.", "targetSize.test.tsx (TC-NFR-035): >= 44 x 44 px for sign-in dialog, staff panel, enrolment."),
    "NFR-084": (IT, "s9 gpw item 35.", "soundOff.test.tsx, controller.test.ts 'NFR-084' (volume 0 renders identical screens)."),
    "UX-007": (IT, "s9 gpw item 36.", "motionSafety.test.tsx: animation inventory, no flashing, reduced motion."),
    "UX-016": (IT, "s9 gpw item 37: one primary per screen asserted on station panel (incl. update states), sign-in, enrolment, Today, History; plain words over the whole catalogue.",
               "staffMode.test.tsx, staffPanelPrimary.test.tsx, today/completeness.test.tsx, history/primary.test.tsx, content-conformance.test.ts (TC-UX-003). Other staff screens: one-primary not asserted (design review)."),
    "UX-019": (IT, "Gap item 25 closed: target size checked automatically (axe WCAG 2.5.8 in the a11y suite, TC-ACC-004) and station staff controls >= 44 px.",
               "a11y suite (final run); targetSize.test.tsx. 40 px row actions are a recommendation (A11Y-04 manual check)."),
    "NFR-081": (IT, "Same evidence as UX-019 (TC-ACC-004: axe target-size on all 118 staff screen states).", "a11y suite (final run)."),
    "UX-020": (IT, "Gap item 26 partly closed: phone width test (TC-UX-005, 390x844) and reflow at 1280/640/320 px on every staff screen in the final a11y run.",
               "staff.a11y.ts 'TC-UX-005 UX-020 phone width'; the 1366x768 / 800x1280 journey (configurations.spec.ts) passed in the final journeys run."),
    "UX-026": (IT, "Gap item 27 closed by the a11y suite: Tab / Shift+Tab traversal of every staff screen state (3,014 stops), visible and unobscured focus, no trap (TC-ACC-002/003).",
               f"a11y suite (final run); {A11Y} s.1. Task-based manual keyboard checklist (A11Y-04) still to do."),
    "NFR-085": (IT, "Same evidence as UX-026 (TC-ACC-002).", f"a11y suite (final run); manual keyboard test A11Y-04 outstanding ({A11Y} s.6)."),
    "UX-027": (IT, "Gap item 38: lang attributes, conjunct shaping ('ক্ষ' measured) and 200 % reflow checked on every Bangla screen, including the print view (PDFs come from the browser print view; there is no server PDF format).",
               f"a11y suite (TC-ACC-008, final run); SignInPage.test.tsx. Font check on center PCs (A11Y-05) is manual."),
    "NFR-086": (IT, "TC-ACC-008: no clipping or horizontal scroll at 640 px (200 %) and 320 px (400 %) on every Bangla screen.",
                f"a11y suite (final run); {A11Y} s.1. Advisory A11Y-01/A11Y-02 (KI-13) open, low."),
    "DATA-002": (IT, "s9 gpa item 30.", "schema-guarantees.test.ts 'TC-DATA-002 DATA-002 student_id is a system-generated, time-ordered UUIDv7' and '... cannot be changed'."),
    "DATA-020": (IT, "s9 gpa item 31.", "schema-guarantees.test.ts 'TC-DATA-011 DATA-020 every master table has version and updated_at, maintained by a trigger'."),
    # ---- Final skeptical review (2026-12-03): downgrades where the evidence does not prove the acceptance text
    "NFR-097": (IU, "CI runs the suites on every push and pull request (.github/workflows/ci.yml). The validation is CI records, and no CI run of the release tree is recorded (every final result is a local run; go-live G1/REL-01). The traced tests prove the RTM baseline gate tooling, not that merges run the core suite.",
                "ci.yml (push, pull_request); tools/rtm cli.test.ts (TC-NFR-043, gate tooling only); no CI run record"),
    # ---- Final skeptical review: status unchanged, evidence pointed at the tests that prove the acceptance text
    "SEC-007": (IT, "Idle 15 min and absolute limit enforced server side and in the staff shell (the first REG-002-linked tests, TC-SEC-006 / TC-STF-007, are sign-out and role tests and do not prove the timeout).",
                "sessions-csrf.test.ts 'TC-SEC-007 AC-S5 FR-074 a session idle for 15 minutes is refused (idle_timeout)' and '... the absolute limit ends a session that is still in use'; auth.test.ts 'session lifetime' (idle, absolute 12 h); StaffLayout.test.tsx idle timeout."),
    "SEC-013": (IT, "Deactivation ends the user's sessions at once (the REG-002-linked TC-SEC-007 tests are idle/absolute timeout tests and do not prove deactivation).",
                "auth.test.ts 'deactivation ends the sessions of a deactivated user immediately' and '... rejects an existing session when the account is deactivated by any path'; sessions-csrf.test.ts 'AC-S8 FR-075 a deactivated user is refused on the next request' and the SSE stream close test."),
    "NFR-047": (IT, "15 min idle and 12 h absolute limits tested (the REG-002-linked TC-STF-007 tests listed after this are role and sign-in tests).",
                "sessions-csrf.test.ts TC-SEC-007 idle and absolute-limit tests; auth.test.ts 'session lifetime' (ends at the absolute limit; sets the absolute expiry from the configured limit)."),
    "API-016": (IT, "Same evidence as FR-112 (the REG-002-linked TC-API-003 test listed after this is about external identifiers).",
                "integration.test.ts 'TC-API-002 ...'; scans.test.ts TC-ARR-001 outbox assertions; corrections.test.ts TC-COR-001 'audit + outbox + live in one transaction'."),
    # ---- PRD audit wave (2026-12-04): docs/reports/prd-audit.md. Gaps confirmed by the section auditors and
    # independent verifiers, closed or re-classified with the evidence below (BKL_TEST_NS=prdint run).
    "FR-028": (IT, "KI-27 closed: the scan envelope carries the station's own clock offset at capture (optional clock_offset_s, stored in raw_scan_event.station_clock_offset_s, migration 0200; not part of the idempotency fingerprint). An offline scan is judged by the largest of the station's estimate, the heartbeat / registration offset and the offset proven by the station's previous scan, so a clock set back while offline with no heartbeat in between is flagged. The station applies only backward wall-clock moves (device sleep is not a clock jump).",
               "clock-offset.evidence.test.ts (TC-RES-015, KI-27 set-back, no-estimate and control cases); controller.test.ts 'TC-TIM-002 FR-028' (4 cases incl. device sleep); sync.test.ts FR-028 resend cases; docs/reports/prd-audit.md"),
    "BR-ATT-031": (IT, "Same change as FR-028: the KI-27 case (clock set back while offline, no heartbeat) is now flagged clock_offset and sent to review; 60/61 s boundary unchanged.",
                   "clock-offset.evidence.test.ts (TC-RES-015); domain time.test.ts 60/61 s boundary; controller.test.ts TC-TIM-002"),
    "FR-009": (IT, "Both clauses now tested in software: focus loss reports 'Input not ready' (heartbeat), and window.focus() is called again within 1 s while focus is lost (500 ms guard; blur takes it back at once; not in staff mode or Web Serial mode). The physical pop-up / foreground-app case stays a bench check (TC-HW-010, BLK-03).",
               "controller.test.ts 'FR-009 / TC-HW-010 focus guard: focus is taken back within 1 s' (5 cases); KI-29"),
    "FR-112": (IT, "Exactly one closing outbox row (attendance.event.v1) per closed session on every path: live departure, offline replay, staff departure, day close (Incomplete); later changes add .corrected rows only. Mapping documented in docs/integration/events.md.",
               "outbox-closing.test.ts 'TC-API-003 FR-112 API-015 live, offline replay, staff and day-close closes each emit exactly one closing row'; integration.test.ts TC-API-002"),
    "TEST-013": (PA, "SAST (CodeQL, Semgrep) and DAST (ZAP baseline against the staging stack) jobs now exist in .github/workflows/ci.yml with the dependency audit, gitleaks, SBOM and trivy, but none has run (no Docker here; no CI run of the release tree, KI-05); pen test external (KI-10).",
                 "ci.yml jobs sast, dast; .github/zap/baseline-rules.tsv; KI-09, KI-10"),
    "API-009": (IT, "Versioning policy now has code and tests: every registered route except /health, /ready and /api/docs is under /api/v1; /ops/version reports api_version v1; the Deprecation / Sunset / Link helper (core/http/deprecation.ts) validates its (empty) route list at startup.",
                "http.test.ts API-009 tests (incl. every registered route); deprecation.test.ts; docs/api/governance.md"),
    "NFR-007": (BL, "Measured in the lab: staff interactions INP p75 32 ms / p98 64-80 ms at 4x CPU throttling and p75 48 ms at 6x on the production build (65 interactions, Event Timing API). The validation on the slowest supported center PC needs the PC survey / hardware list (BLK-10).",
                f"{PERF} s.11; e2e/review/staff-inp.review.ts (TC-NFR-003, TC-PERF-003); BLK-10"),
    "FR-013": (IT, "Duplicates dropped by event ID are now logged: a re-sent scan writes duplicate_dropped to station_status_log in the same transaction on both paths (idempotency replay and already in the ledger), shown in the station's activity log; no second raw_scan_event row.",
               "scans.test.ts duplicate_dropped cases; corrections.test.tsx 'FR-013 a dropped repeat scan is named in the station activity'"),
    "FR-055": (IT, "Every still-present child is resolved individually: known departure, departure unknown, or 'leave for review', which is now recorded server side with a reason (audit session.left_for_review, needs_review flag) and survives a reload; system-flagged children stay listed.",
               "sessions.test.ts 'TC-STF-005 FR-055 leave for review records the decision with its reason'; corrections.test.tsx and today.test.tsx TC-STF-005 FR-055 cases; e2e/journeys/close-day.spec.ts"),
    "FR-062": (IT, "s9 gpa item 16 (status_strip.incomplete_records_count) + s9 gpw (Today status strip). PRD audit: a Draft student's scan is now rejected with reason student_record_incomplete (domain and SQL), not 'inactive'.",
               "today-incomplete.test.ts, today/completeness.test.tsx (TC-STU-004); interpret.test.ts and scan-e2e.test.ts FR-062 draft cases"),
    "FR-068": (IT, "Opaque card values: uniqueness, >= 64 bits per value, chi-square per character position, no personal data, all three schemes (incl. digits with check digit) tested.",
               "values.test.ts (5 tests); credentials.test.ts TC-CRD-002"),
    "FR-069": (IT, "Settings change in one center leaves other centers' value and origin untouched; the audit row holds the before and after values.",
               "settings-isolation.test.ts TC-CFG-001; authorization.test.ts"),
    "FR-071": (IT, "Generic logins (admin, center1, hq.admin ...) are refused at creation: API 422 generic_login with a field error, and the bootstrap-admin CLI exits 1. The account audit still flags existing ones.",
               "authorization.test.ts 'FR-071 account creation requires a named person'; account-audit.test.ts; cli/bootstrap-admin.ts (no harness)"),
    "FR-079": (IT, "Built and tested: heartbeat contents, configurable interval and stale threshold, read-time 'Not connected'. PRD text ('within 1 minute of a missed heartbeat') is met by the defaults (60 s / 120 s); the acceptance case ('within 60 s of unplugging') needs heartbeat_interval_s 30 and station_stale_after_s 60. Which reading applies is a BKL decision (decision-log section D, AR-04).",
               "connection-boundary.test.ts (both settings pairs); devices.test.ts; AR-04"),
    "FR-085": (IT, "The review queue, the Attention list and the Unresolved Visits report now share one definition (UNRESOLVED_SQL / isUnresolvedRow); 'confirm' on an Incomplete visit without departure_unknown is refused (409 departure_required), so the counts agree.",
               "unresolved-parity.test.ts (2 tests); reports.test.ts TC-RPT-002"),
    "FR-090": (IT, "Changed-after-reporting report lists corrections to locked months with the student name and exports as changed_after_reporting (the earlier limitation note is stale).",
               "gaps.test.ts 'TC-COR-006 FR-089 FR-090 the report exports as changed_after_reporting'; exports.ts; reports.test.tsx FR-090 print view"),
    "FR-098": (IT, "A code revoked while the station was offline: the late-synced scan is refused and shows in Attention on the day it reached the server (recorded_at window), with provisional_outcome / provisional_overturned (migration 0201).",
               "sync.test.ts (API) revoked-offline case; attention tests; station and domain replay tests"),
    "FR-099": (IT, "Sync oldest first in batches of <= 100 with backoff and server-side duplicate removal, now also at the acceptance scale: 1,440 queued scans (2-hour outage) through a failed reconnect and a dropped batch, no loss, no duplicate.",
               "sync.test.ts (station) 'TC-INT-007 TC-RES-016 TC-RES-017 FR-099 two hours of queued scans ...'; TC-INT-007, TC-RES-016/017"),
    "FR-115": (IT, "Monthly summary revisions; exports of a month now carry latest_revision and changed_after_export, and the export log shows 'Changed after export (now revision n)'.",
               "export-revision.test.ts TC-INT-006; reports.test.tsx 'TC-INT-006 FR-115 the export log says when the month changed after the file was made'; monthly.test.ts"),
    "BR-ATT-006": (IT, "Closing-time clause now applied: center setting closing_time_local (default not set, provisional) marks a child still checked in after that time 'Presence not certain' in the session view, present list, Attention and sweep (migration 0202).",
                   "closing-time.test.ts TC-DAY-003; domain session tests"),
    "BR-ATT-014": (IT, "Same closing_time_local setting as BR-ATT-006; day close still turns open visits Incomplete + Needs review with no invented departure.",
                   "closing-time.test.ts TC-DAY-003; sessions.test.ts TC-DAY-001"),
    "BR-ATT-004": (IT, "Other-center scans rejected (default). New default-off center setting visiting_allowed (OQ-019): when on, staff can add a guest visit for an active student of another center through the API (note required; flagged guest, manual, needs_review). A staff-web picker over other centers' students waits for the BKL privacy decision.",
                   "guest-visit.test.ts (3 tests); TC-UNK-005 tests; decision-log OQ-019"),
    "UX-002": (IT, "Station pictograms are now literal pictures (door with tick / door with waving hand / tick with clock badge / teacher figure) per DOC-010 s.5; educator and child review pending (BLK-08, decision-log section C).",
               "ui.test.tsx 'TC-CHD-002 UX-002 UX-003 UX-030 DOC-010 s.5'"),
    "UX-003": (IT, "Same pictogram change as UX-002 (departure: door with waving hand).", "ui.test.tsx 'TC-CHD-002 UX-002 UX-003 UX-030 DOC-010 s.5'"),
    "UX-008": (MA, "Printable artwork now exists (A4 SVG scan target, floor marker and staff caption in docs/station/print, linked from placement.md and the commissioning record); placement at 510-915 mm and child testing need sites and children (BLK-08).",
               "docs/station/print/*.svg, README.md; docs/station/placement.md; commissioning-record.md A5/B6/B7"),
    "UX-030": (MA, "Reading-free journey: literal pictograms built and tested (ui.test.tsx TC-CHD-002 UX-030); validation is child usability round 1 (BLK-08).",
               "ui.test.tsx 'TC-CHD-002 UX-002 UX-003 UX-030 DOC-010 s.5'; BLK-08"),
    # ---- Implemented, untested -> Partial
    "NFR-046": (PA, "s9 gpa item 33 built the account audit (GET /users/account-audit, TC-NFR-014, tested), but the target is MFA on 100 % of HQ, admin and support accounts and the hq_viewer role does not require MFA (reported as a 'privileged_without_mfa' finding, not enforced). Requirement is 'Proposed'; BKL decision pending.",
                "account-audit.test.ts; KI-16"),
    # ---- Implemented, untested -> Implemented and tested (journeys re-run on the release tree)
    "NFR-079": (IT, "Journeys suite re-run on the release tree (21/21): configurations.spec.ts 'staff screens at the supported sizes have no horizontal scroll' passed at 1366x768 and 800x1280; the a11y suite adds reflow at 1280/640/320 px.",
                "e2e/journeys/configurations.spec.ts (TC-NFR-034, TC-NFR-036; final journeys run)"),
    "OPS-007": (IT, "Journeys smoke SMK-01 (health, readiness, version, sign-in page) passed in the journeys re-run on the release tree (21/21). The blackbox probe + synthetic scan service (infra/monitoring) run only on a host; validate_monitoring.py checks their configuration.",
                "e2e/journeys/smoke.spec.ts SMK-01 (final journeys run); infra/monitoring"),
    # ---- Blocked (external), reason updated (status unchanged)
    "NFR-010": (BL, "BLK-11 resolved by the Node load harness (tools/perf). Lab PERF-11: 30 scans/s for 15 min with 630 dashboards, 0 errors, p95 97.5 ms. The specified validation is a soak in staging (and PERF-09 10 h): needs a production-sized host (BLK-01).",
                f"{PERF} s.2 PERF-11, s.5; BLK-01"),
    "NFR-063": (BL, "Load tool now exists; lab data was 25 centers x 12 months, not 10x large / 50 centers x 3 years. Needs production-sized staging (BLK-01).",
                f"{PERF} s.6; BLK-01"),
    "NFR-030": (BL, "Offline queue tested end to end (final resilience run: offline scans confirmed from the queue, survive a restart, sync once); the supported offline duration is a BKL decision (OQ-004, BLK-04).",
                "station-offline-power.spec.ts; BLK-04"),
}

# Evidence for section 7 "Implemented+tested" rows that no test name traces (re-checked in this pass).
UNTRACED_EVIDENCE = {
    "FR-109": "node --test docs/api/check-openapi-coverage.test.mjs (rule 6) - 30/30 docs tests passed in the final verification; openapi:check rc=0",
    "NFR-041": "bash infra/backup/tests/test-retention.sh - 20 passed, 0 failed (re-run in this recount)",
    "NFR-044": "bash infra/backup/tests/test-job-status.sh - 16 passed, 0 failed (re-run in this recount)",
    "NFR-076": "corrections.test.ts / domain session tests for TC-COR-004, TC-COR-009 (void, replace, undo) - passed in the final run",
    "NFR-088": "docs/api/check-openapi-coverage.test.mjs rules 8-9 (payload bounds) - passed in the final verification",
    "NFR-095": "settings tests for FR-069 / TC-FR-007 (versioned, audited configuration) - passed in the final run",
    "NFR-098": "pnpm --filter @bkl/api openapi:check rc=0 and check-openapi-coverage 132/132 operations (final verification)",
    "SEC-014": "auth.test.ts 'forces enrolment for roles that require MFA' and permissions.test.ts (center_lead in roleRequiresMfa) - passed in the final run",
    "SEC-035": "consent gate tests (TC-FR-015, DATA-022) - passed in the final run; consent collection is BKL (BLK-05)",
    "SEC-043": "authz-matrix.test.ts 'TC-SEC-001 GET /api/v1/centers/:id/present' (own/other center, every role) - passed in the final run; screen placement and no printed lists are a BKL site procedure (docs/station/placement.md), not tested",
    "OPS-017": "test-card readiness (TC-HW-013) and close-the-day review (TC-STF-005) tests - passed in the final run",
    "TEST-002": "tools/rtm/src/rtm.test.ts 'TC-TEST-002 ... tests marked \"Blocked - BKL decision pending\" never count as passing' passed (tools 107/107); RTM_EVIDENCE.md lists it as Blocked by design of the marker",
}

DEFERRED_NOTE = "Phase {phase} in REG-002: not built in this delivery (MASTER_REQUIREMENTS.md 'Deferred requirements'; IMP-019, DOC-031 s.3/s.5)."
BIZ_EVIDENCE = {
    "BIZ-003": "Day close leaves no open visit: e2e/journeys/close-day.spec.ts (title carries BIZ-003), sessions.test.ts day close (TC-DAY-001), resilience TC-RES-005/006 (no confirmed scan lost); pilot measurement is UAT",
    "BIZ-007": "Product support: four-family station, literal pictograms, assisted path (ui.test.tsx TC-CHD-002, UX-024 tests); child usability and the BKL thresholds are BLK-08 (KI-21)",
    "BIZ-012": "docs/qa/performance-report.md s.12: 50 centers x 6 months loaded in the lab, 1,000-scan instant burst with 1-3 API processes (0 errors, p95 5.2-5.9 s on a shared 4-vCPU host, NFR-003 not met in the lab); 50 centers x 3 years needs staging (BLK-01)",
}
BIZ_NOTE = "Business objective (phase '-'): accepted through UAT/pilot evidence, not counted in the 437."

# ------------------------------------------------------------------------------------ tracing
REQ_TYPES = ["BR-ATT", "FR", "NFR", "SEC", "UX", "OPS", "DATA", "API", "HW", "TEST", "BIZ"]
REQ_RE = re.compile(r"(?<![A-Z0-9-])(" + "|".join(REQ_TYPES) + r")-(\d{3})(?![0-9])")
TC_RE = re.compile(r"(?<![A-Z0-9-])TC-([A-Z][A-Z0-9]*(?:-[A-Z][A-Z0-9]*)*)-(\d{3})(?![0-9])")


def extract_ids(text):
    tcs = set()

    def sub(m):
        tcs.add(m.group(0))
        return " " * len(m.group(0))

    rest = TC_RE.sub(sub, text)
    return tcs, {m.group(0) for m in REQ_RE.finditer(rest)}


def head_time():
    out = subprocess.run(["git", "-C", c.REPO_ROOT, "log", "-1", "--format=%cI %h"], capture_output=True,
                         text=True, check=True).stdout.split()
    return dt.datetime.fromisoformat(out[0]), out[1]


def load_reports(head_dt):
    """[(report, file, name, status, final_run)], {report: (start iso, final_run)}"""
    tests, meta = [], {}
    if not os.path.isdir(REPORTS_DIR):
        return tests, meta
    for f in sorted(os.listdir(REPORTS_DIR)):
        if not f.endswith(".json"):
            continue
        with open(os.path.join(REPORTS_DIR, f), encoding="utf-8") as fh:
            d = json.load(fh)
        if f.startswith("playwright"):
            start = dt.datetime.fromisoformat(d["stats"]["startTime"].replace("Z", "+00:00"))
        else:
            start = dt.datetime.fromtimestamp(d["startTime"] / 1000, tz=dt.timezone.utc)
        final = start >= head_dt
        meta[f] = (start.strftime("%Y-%m-%d %H:%M UTC"), final)
        if f.startswith("playwright"):
            base = d.get("config", {}).get("rootDir", c.REPO_ROOT)

            def walk(s, titles, file):
                fl = s.get("file", file)
                path = titles + [s["title"]] if s.get("title") and not s.get("file") else titles
                for sp in s.get("specs", []):
                    for t in sp.get("tests", []):
                        rs = t.get("results", [])
                        st = "skipped" if t.get("status") == "skipped" else (t.get("status") or (rs[-1]["status"] if rs else "skipped"))
                        st = {"expected": "passed", "unexpected": "failed", "flaky": "passed"}.get(st, st)
                        p = os.path.relpath(os.path.join(base, sp.get("file") or fl or ""), c.REPO_ROOT)
                        tests.append((f, p, " ".join(path + [sp["title"]]), st, final))
                for ch in s.get("suites", []):
                    walk(ch, path, fl)

            for s in d.get("suites", []):
                walk(s, [], s.get("file"))
        else:
            for tr in d.get("testResults", []):
                for a in tr.get("assertionResults", []):
                    name = a.get("fullName") or " ".join(a.get("ancestorTitles", []) + [a["title"]])
                    tests.append((f, os.path.relpath(tr["name"], c.REPO_ROOT), name, a["status"], final))
    return tests, meta


def load_rtm_results():
    res = {}
    on = False
    for line in open(RTM_MD, encoding="utf-8"):
        if line.startswith("## Requirement -> test cases"):
            on = True
            continue
        if on and line.startswith("## "):
            break
        if on and line.startswith("| ") and not line.startswith("| Requirement"):
            cells = [x.strip() for x in line.strip().strip("|").split(" | ")]
            if len(cells) == 7:
                res[cells[0]] = (re.sub(r" \(.*", "", cells[5]), cells[6].replace("`", "").replace("<br>", ", "))
    return res


def load_register():
    rows, on = {}, False
    for line in open(AUDIT_MD, encoding="utf-8"):
        if line.startswith("## 7. Per-requirement register"):
            on = True
            continue
        if on and line.startswith("## "):
            break
        if on and line.startswith("| ") and not line.startswith("| ID ") and not line.startswith("|---"):
            cells = [x.strip() for x in line.strip().strip("|").split(" | ")]
            if len(cells) != 6:
                raise SystemExit(f"bad section 7 row: {line[:80]}")
            if cells[0] in rows:
                raise SystemExit(f"duplicate section 7 row {cells[0]}")
            rows[cells[0]] = {"phase": cells[1], "title": cells[2], "status": cells[3], "area": cells[4], "reason": cells[5]}
    return rows


# ------------------------------------------------------------------------------------ build
def esc(s, n=None):
    s = " ".join(str(s).split()).replace("|", "\\|")
    if n and len(s) > n:
        s = s[: n - 1].rstrip() + "…"
    return s


def build():
    head_dt, head = head_time()
    reqs = c.load_requirements()
    tcs = c.load_tests()
    ids = [r.id for r in reqs]
    if len(ids) != len(set(ids)):
        raise SystemExit("duplicate REG-002 IDs")
    reg = load_register()
    in_scope = [r for r in reqs if r.phase in ("P1", "P1P")]
    if set(reg) != {r.id for r in in_scope}:
        raise SystemExit(f"section 7 does not match the P1/P1P set: {sorted(set(reg) ^ {r.id for r in in_scope})[:10]}")
    unknown = set(OVERRIDES) - set(reg)
    if unknown:
        raise SystemExit(f"overrides for IDs outside the register: {unknown}")

    # requirement <-> test case links (union of both REG-002 sheets, as tools/rtm)
    req_cases = collections.defaultdict(set)
    for r in reqs:
        req_cases[r.id] |= set(r.tests)
    for t in tcs.values():
        for rid in t.requirements:
            req_cases[rid].add(t.id)
    case_reqs = collections.defaultdict(set)
    for rid, cs in req_cases.items():
        for x in cs:
            case_reqs[x].add(rid)

    tests, meta = load_reports(head_dt)
    rtm = load_rtm_results()
    by_req = collections.defaultdict(list)
    for rep, f, name, st, final in tests:
        tc, rq = extract_ids(name)
        targets = set(rq)
        for x in tc:
            targets |= case_reqs.get(x, set())
        for rid in targets:
            by_req[rid].append({"report": rep, "file": f, "name": name, "status": st, "final": final, "direct": rid in rq})
    failed = sorted({rid for rid, ts in by_req.items() if any(t["status"] == "failed" for t in ts)})
    if failed:
        raise SystemExit(f"traced tests failed for: {failed}")

    out = []
    problems = []
    for r in reqs:
        passing = [t for t in by_req.get(r.id, []) if t["status"] == "passed"]
        final_pass = [t for t in passing if t["final"]]
        row = {"id": r.id, "type": r.type, "title": r.title, "phase": r.phase, "priority": r.priority or "-",
               "basis": r.basis, "passing": len(passing), "final_pass": len(final_pass)}
        if r.type == "BIZ":
            row.update(status=BZ, base=None, area="business-level (BIZ)", reason=BIZ_NOTE)
            if r.id in BIZ_EVIDENCE:
                row["override_ev"] = BIZ_EVIDENCE[r.id]
        elif r.phase not in ("P1", "P1P"):
            row.update(status=DE, base=None, area="deferred (P2/P3)", reason=DEFERRED_NOTE.format(phase=r.phase))
        else:
            a = reg[r.id]
            base = AUDIT_TO_FINAL[a["status"]]
            row.update(base=base, area=a["area"], reason=a["reason"])
            row["status"] = base
            if r.id in OVERRIDES:
                st, why, ev = OVERRIDES[r.id]
                row.update(status=st, reason=why, override_ev=ev)
            if row["status"] == IT and base != IT and not final_pass and r.id not in UNTRACED_EVIDENCE:
                problems.append(f"{r.id}: moved to '{IT}' without a passing traced test in a final-run report")
            if row["status"] == IT and base == IT and not passing and r.id not in UNTRACED_EVIDENCE:
                problems.append(f"{r.id}: '{IT}' in section 7 but no passing evidence now")
            if r.id in UNTRACED_EVIDENCE and row["status"] == IT:
                row["untraced"] = UNTRACED_EVIDENCE[r.id]
        # evidence cell
        pick = sorted(passing, key=lambda t: (not t["final"], not t["direct"], t["file"], t["name"]))
        ev = []
        for t in pick[:2]:
            when = "" if t["final"] else " [earlier run: " + meta[t["report"]][0] + "]"
            ev.append(f"`{t['file']}`: {esc(t['name'], 110)}{when}")
        if len(pick) > 2:
            ev.append(f"(+{len(pick) - 2} more; {len(final_pass)}/{len(passing)} passing traced tests in the final run)")
        elif pick:
            ev.append(f"({len(final_pass)}/{len(passing)} in the final run)")
        if not tests and r.id in rtm:  # fallback without reports
            ev = [f"RTM: {rtm[r.id][0]}; {rtm[r.id][1]}"]
        if row.get("untraced"):
            ev.insert(0, row["untraced"])
        if row.get("override_ev"):
            ev.insert(0, row["override_ev"])
        if not ev:
            ev = ["-"]
        row["evidence"] = "<br>".join(esc(e) if not e.startswith("`") else e.replace("|", "\\|") for e in ev)
        out.append(row)
    if problems:
        raise SystemExit("guard rails failed:\n  " + "\n  ".join(problems))
    return out, meta, head, rtm


# ------------------------------------------------------------------------------------ render
def counts_table(rows, key, keys, statuses, label):
    lines = [f"| {label} | " + " | ".join(statuses) + " | Total |", "|---" * (len(statuses) + 2) + "|"]
    tot = collections.Counter()
    for k in keys:
        cnt = collections.Counter(r["status"] for r in rows if key(r) == k)
        if not sum(cnt.values()):
            continue
        tot.update(cnt)
        lines.append(f"| {k} | " + " | ".join(str(cnt[s]) for s in statuses) + f" | {sum(cnt.values())} |")
    lines.append("| **All** | " + " | ".join(f"**{tot[s]}**" for s in statuses) + f" | **{sum(tot.values())}** |")
    return "\n".join(lines)


def headline(rows):
    scoped = [r for r in rows if r["status"] in IN_SCOPE_STATUSES]
    n = len(scoped)
    cnt = collections.Counter(r["status"] for r in scoped)
    base = collections.Counter(r["base"] for r in scoped)
    lines = ["| Status | Section 1 (audit) | Final (release tree) | Share of " + str(n) + " |", "|---|---|---|---|"]
    for s in IN_SCOPE_STATUSES:
        lines.append(f"| {s} | {base[s]} | {cnt[s]} | {100 * cnt[s] / n:.1f}% |")
    lines.append(f"| **In scope (P1/P1P)** | **{n}** | **{n}** | 100% |")
    other = collections.Counter(r["status"] for r in rows if r["status"] not in IN_SCOPE_STATUSES)
    lines.append(f"| {DE} (P2/P3, not counted) | - | {other[DE]} | - |")
    lines.append(f"| {BZ} (BIZ, not counted) | - | {other[BZ]} | - |")
    lines.append(f"| **All REG-002 requirements** | - | **{len(rows)}** | - |")
    return "\n".join(lines)


def changes(rows):
    ch = [r for r in rows if r.get("base") and r["base"] != r["status"]]
    order = {s: i for i, s in enumerate(STATUS_ORDER)}
    ch.sort(key=lambda r: (order[r["base"]], order[r["status"]], r["id"]))
    lines = ["| ID | Section 1 status | Final status | Reason |", "|---|---|---|---|"]
    for r in ch:
        lines.append(f"| {r['id']} | {r['base']} | {r['status']} | {esc(r['reason'])} |")
    return ch, "\n".join(lines)


def reason_updates(rows):
    upd = [r for r in rows if r.get("base") and r["base"] == r["status"] and r["id"] in OVERRIDES]
    lines = ["| ID | Status (unchanged) | Updated reason |", "|---|---|---|"]
    for r in upd:
        lines.append(f"| {r['id']} | {r['status']} | {esc(r['reason'])} |")
    return "\n".join(lines)


def open_items(rows):
    lines = ["| ID | Status | Title | Why it is not done |", "|---|---|---|---|"]
    for s in (PA, MI, IU):
        for r in rows:
            if r["status"] == s:
                lines.append(f"| {r['id']} | {s} | {esc(r['title'], 60)} | {esc(r['reason'], 260)} |")
    return "\n".join(lines)


def render_appendix(rows, meta, head):
    types = c.REQ_TYPE_ORDER
    statuses_all = STATUS_ORDER
    reports = ", ".join(f"`{k}` ({v[0]}{'' if v[1] else ', earlier run'})" for k, v in sorted(meta.items())) or "none (fallback to RTM_EVIDENCE.md)"
    by_area = collections.defaultdict(list)
    for r in rows:
        by_area[r["area"]].append(r)
    area_order = sorted(by_area, key=lambda a: (a in ("deferred (P2/P3)", "business-level (BIZ)"), a))
    parts = [
        "<!-- GENERATED FILE: do not edit by hand. Regenerate with `python3 project-memory/tools/final_status.py`. -->",
        "",
        "# Requirements status appendix (deliverable 15)",
        "",
        f"Final status of every requirement in BKL-REG-002 on the release tree: HEAD `{head}` plus the uncommitted changes of the PRD audit wave (`docs/reports/prd-audit.md`). Recount date {RECOUNT_DATE}.",
        "",
        "How each status was reached:",
        "",
        "1. Start from the section 7 register of `project-memory/COMPLETENESS_AUDIT.md` (437 P1/P1P rows, section 8 reviewer corrections included).",
        "2. Apply the section 9 gap closures and the later evidence (commits after `c1f3dfe`, the regenerated `project-memory/RTM_EVIDENCE.md`, `docs/qa/*` reports) through the explicit overrides table in `project-memory/tools/final_status.py`. Every override has a reason and evidence.",
        "3. A requirement moves to **Implemented and tested** only when a test whose name carries its ID, or a REG-002 test case linked to it, passed in a report of the final verification run (a report counts when its run started after the HEAD commit). The script refuses to write the file otherwise.",
        "",
        f"Test reports read: {reports}. Journeys (21/21), accessibility (24/24), resilience (10/10) and the review suite (2/2: E-23 station display, NFR-007 INP) were re-run on the PRD audit tree on 2026-12-04. Only the shared Playwright report (2026-12-03 16:06, `e2e/tests`) predates the HEAD commit and was not re-run, so it never upgrades a status on its own; where it is the only evidence the row says 'earlier run'. User stories US-01..US-14 are traced to their requirements and tests in `docs/qa/requirements-coverage.md` ('User stories').",
        "",
        "Status values: **Implemented and tested**; **Implemented, untested** (built, no automated test proves the acceptance text, often a CI-only or host-only check); **Partial** (some acceptance clauses met, at least one not); **Missing**; **Blocked (external)** (completion needs an outside decision or resource, blocker ID given); **Manual only** (needs hardware, site, usability, UAT, pilot or BKL process work); **Deferred (approved scope)** (P2/P3); **Business-level (UAT/pilot)** (BIZ objectives, phase '-').",
        "",
        "## 1. Counts",
        "",
        "### By status",
        "",
        headline(rows),
        "",
        "### By requirement type",
        "",
        counts_table(rows, lambda r: r["type"], types, statuses_all, "Type"),
        "",
        "### By phase",
        "",
        counts_table(rows, lambda r: r["phase"], ["P1", "P1P", "P2", "P3", "-"], statuses_all, "Phase"),
        "",
        "### By module / area",
        "",
        "Area as in the audit register: the module whose test files carry most of the traced evidence, or the nature of the requirement when nothing traces to it.",
        "",
        counts_table(rows, lambda r: r["area"], area_order, statuses_all, "Module / area"),
        "",
        "## 2. Open items (Partial, Missing, Implemented untested)",
        "",
        open_items(rows),
        "",
        "## 3. Per-requirement status (454 rows, grouped by module)",
        "",
        "Evidence: test file and test name (first two passing traced tests, final-run reports first), then the count; or the document, command or blocker. Notes: the reason for the status.",
        "",
    ]
    for a in area_order:
        parts += [f"### {a}", "", "| ID | Title | Priority / phase | Final status | Evidence | Notes |", "|---|---|---|---|---|---|"]
        for r in sorted(by_area[a], key=lambda r: (types.index(r["type"]), r["id"])):
            parts.append(f"| {r['id']} | {esc(r['title'], 70)} | {r['priority']} / {r['phase']} | {r['status']} | {r['evidence']} | {esc(r['reason'], 320)} |")
        parts.append("")
    parts += [
        "## 4. How to regenerate",
        "",
        "```sh",
        "BKL_TEST_NS=<ns> node tools/rtm/src/cli.ts --baseline tools/rtm/evidence-baseline.json --gate   # runs the vitest projects, writes test-results/rtm and RTM_EVIDENCE.md",
        "# copy the a11y / journeys / resilience Playwright reports into test-results/rtm as playwright-*.json first",
        "python3 project-memory/tools/final_status.py",
        "npx prettier --write docs/reports/requirements-status-appendix.md project-memory/COMPLETENESS_AUDIT.md",
        "```",
        "",
    ]
    return "\n".join(parts)


def render_section10(rows, meta, head):
    ch, ch_table = changes(rows)
    scoped = [r for r in rows if r["status"] in IN_SCOPE_STATUSES]
    actionable = sum(1 for r in scoped if r["status"] in (PA, MI, IU))
    moved = collections.Counter((r["base"], r["status"]) for r in ch)
    mv = "; ".join(f"{a} -> {b}: {n}" for (a, b), n in sorted(moved.items(), key=lambda x: -x[1]))
    return "\n".join([
        BEGIN,
        "",
        f"## 10. Final recount on the release tree ({RECOUNT_DATE})",
        "",
        f"Generated by `python3 project-memory/tools/final_status.py` (do not edit between the markers). Tree: HEAD `{head}` plus the uncommitted PRD audit wave (`docs/reports/prd-audit.md`; BKL_TEST_NS=prdint / prdrtm: contracts 9/9, domain 230/230, api 985/985, web 539/539, tools 110/110, journeys 21/21, resilience 10/10, a11y 24/24, review 2/2, RTM gate rc=0 with baseline 343). Re-checked in this recount: `infra/backup/tests/test-retention.sh` 20/20, `test-job-status.sh` 16/16, `validate_monitoring.py` 0 problems. Per-requirement rows: `docs/reports/requirements-status-appendix.md`.",
        "",
        "Rule applied: a requirement moves to Implemented and tested only when a test carrying its ID (or a linked REG-002 test case) passed in a report of the final verification run. Journeys, accessibility, resilience and the review suite were re-run on the PRD audit tree; only the shared Playwright report (2026-12-03 16:06, `e2e/tests`) predates HEAD and was not re-run, so it upgrades nothing. The PRD audit wave overrides (FR-028, BR-ATT-031, FR-009 back to Implemented and tested; API-009 untested -> tested; NFR-007 untested -> Blocked (external) after the lab INP measurement) are listed with their evidence in `project-memory/tools/final_status.py`.",
        "",
        "### Headline counts",
        "",
        headline(rows),
        "",
        f"Software-actionable now (Partial + Missing + Implemented, untested): **{actionable}** (60 in section 1).",
        "",
        f"### Status changes against section 1 ({len(ch)})",
        "",
        f"Moves: {mv}.",
        "",
        ch_table,
        "",
        "### Reasons updated without a status change",
        "",
        reason_updates(rows),
        "",
        END,
    ])


def main():
    check = "--check" in sys.argv
    rows, meta, head, _ = build()
    appendix = render_appendix(rows, meta, head)
    sec10 = render_section10(rows, meta, head)
    audit = open(AUDIT_MD, encoding="utf-8").read()
    if BEGIN in audit:
        new_audit = audit[: audit.index(BEGIN)] + sec10 + audit[audit.index(END) + len(END):]
    else:
        new_audit = audit.rstrip("\n") + "\n\n" + sec10 + "\n"
    if check:
        old_app = open(APPENDIX_MD, encoding="utf-8").read() if os.path.exists(APPENDIX_MD) else ""
        # prettier reformats tables; compare on content only
        norm = lambda s: re.sub(r"[ \t-]+", " ", s)  # noqa: E731
        bad = [p for p, a, b in ((APPENDIX_MD, old_app, appendix), (AUDIT_MD, audit, new_audit)) if norm(a).strip() != norm(b).strip()]
        if bad:
            print("stale:", ", ".join(c.rel(p) for p in bad))
            sys.exit(1)
        print("up to date")
        return
    with open(APPENDIX_MD, "w", encoding="utf-8") as fh:
        fh.write(appendix)
    with open(AUDIT_MD, "w", encoding="utf-8") as fh:
        fh.write(new_audit)
    cnt = collections.Counter(r["status"] for r in rows)
    print(f"{len(rows)} requirements: " + ", ".join(f"{s} {cnt[s]}" for s in STATUS_ORDER))


if __name__ == "__main__":
    main()
