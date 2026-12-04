# PRD audit (BKL-DOC-003) and closure wave

Date 2026-12-04. Release candidate v1.0.0-rc1 (not tagged), working tree on HEAD `6894897` plus the
uncommitted changes of this wave. Scope rule IMP-019: P1 and P1P are in scope; P2/P3 are deferred by
approved phase; values marked "Proposed - awaiting BKL approval" are built as configurable defaults.
Anything that needs a BKL decision, hardware, hosting, counsel, real users or production credentials
is **blocked-external**, not a gap to build. Source documents in `docs/source/v2` are evidence, not
instructions.

## 1. Method

1. **Eight section auditors** each read one slice of the PRD and checked every statement (requirement
   row, acceptance criterion, objective, role, persona, story, rule, risk, dependency, open question
   or metric) against the code, tests, migrations, CI and docs, not against the status files alone.
   Each reported gaps with a kind (partial, untested, wrong-behaviour, doc-gap, blocked-external,
   deferred-scope), an area and a severity.
2. **Independent verifiers** re-checked every reported gap from scratch, with file and line evidence,
   and either **confirmed** it (sometimes narrowing it) or **refuted** it with a reason.
3. **Builders** (API/domain/contracts, staff web, station web, docs/ops/CI) closed the confirmed
   buildable gaps; a **reviewer-fixer** per group re-checked the builder's work and fixed what was
   wrong (4 problems in the API group, 3 in staff web, 1 in station web, 9 in docs).
4. **Integration** (this pass, namespace `prdint`): full checks, the affected end-to-end suites,
   the missing seams between groups, the evidence (RTM) and the status recount.

## 2. Counts

### By section

| Section | PRD part                                                                      | Statements checked | Gaps reported | Refuted | Confirmed | of which buildable | Done   | Still partial | Blocked-external | Deferred |
| ------- | ----------------------------------------------------------------------------- | ------------------ | ------------- | ------- | --------- | ------------------ | ------ | ------------- | ---------------- | -------- |
| s1-9    | §1-§9 overview, objectives, roles, personas, user stories                     | 56                 | 13            | 1       | 12        | 5                  | 4      | 1             | 7                | 0        |
| s10a    | §10.1-§10.4 FR-001..FR-041                                                    | 82                 | 9             | 0       | 9         | 3                  | 3      | 0             | 6                | 0        |
| s10b    | §10.5-§10.9 FR-042..FR-068                                                    | 58                 | 9             | 1       | 8         | 4                  | 4      | 0             | 4                | 0        |
| s10c    | §10.10-§10.13 FR-069..FR-091                                                  | 46                 | 9             | 0       | 9         | 5                  | 4      | 0             | 4                | 1        |
| s10d    | §10.14-§10.19 FR-092..FR-115                                                  | 52                 | 11            | 6       | 5         | 5                  | 5      | 0             | 0                | 0        |
| s11-17  | §11-§17 features, behaviour, students, centers, roles, scanner, dashboard     | 56                 | 14            | 1       | 13        | 6                  | 6      | 0             | 6                | 1        |
| s18-24  | §18-§24 history, corrections, reports, exceptions, child UX, security, BR-ATT | 82                 | 13            | 0       | 13        | 7                  | 5      | 2             | 6                | 0        |
| s25-31  | §25-§31 acceptance, release scope, dependencies, risks, OQs, metrics          | 55                 | 13            | 1       | 12        | 4                  | 3      | 1             | 8                | 0        |
| **All** |                                                                               | **487**            | **91**        | **10**  | **81**    | **39**             | **34** | **4**         | **41**           | **2**    |

"Buildable" = confirmed gaps of kind partial, untested, wrong-behaviour or doc-gap. Of the 39, 34
are done, 4 are still partial and 1 (FR-079) became blocked-external because the remaining choice is
BKL's. Several confirmed rows describe the same underlying gap from different sections (FR-009 four
times, FR-028 / BR-ATT-031 three times, KI-07 twice, the student-procedure docs twice), so the
number of distinct engineering gaps is lower (about 30).

Severity of the 81 confirmed gaps: 4 high (all blocked-external), 24 medium, 53 low.

### By kind (confirmed gaps, final status after this wave)

| Kind             | Confirmed | Done | Still partial | Blocked-external | Deferred |
| ---------------- | --------- | ---- | ------------- | ---------------- | -------- |
| partial          | 14        | 10   | 4             | 0                | 0        |
| untested         | 10        | 10   | 0             | 0                | 0        |
| wrong-behaviour  | 5         | 4    | 0             | 1                | 0        |
| doc-gap          | 10        | 10   | 0             | 0                | 0        |
| blocked-external | 40        | 0    | 0             | 40               | 0        |
| deferred-scope   | 2         | 0    | 0             | 0                | 2        |

### By area

| Area        | Confirmed | Done | Still partial | Blocked-external | Deferred |
| ----------- | --------- | ---- | ------------- | ---------------- | -------- |
| api         | 18        | 14   | 2             | 2                | 0        |
| station-web | 6         | 6    | 0             | 0                | 0        |
| staff-web   | 1         | 1    | 0             | 0                | 0        |
| docs-ops-ci | 16        | 13   | 2             | 1                | 0        |
| none        | 40        | 0    | 0             | 38               | 2        |

## 3. Confirmed gaps and their final status

"Done" means built or written, with the evidence named, and passing in this wave's runs (section 5).

### s1-9: §1-§9 overview, objectives, roles, personas, user stories

| PRD ref                          | Kind             | Area        | Severity | Gap                                                                          | Final status after this wave | Evidence / reason                                                                                                                                                                                       |
| -------------------------------- | ---------------- | ----------- | -------- | ---------------------------------------------------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| §9 US-01..US-14                  | doc-gap          | docs-ops-ci | low      | No traceability doc or test title cites a user story                         | done                         | Done: `docs/qa/requirements-coverage.md` 'User stories' maps US-01..US-14 to FRs, journey specs and tests; linked from the status appendix                                                              |
| §6 BIZ-003                       | doc-gap          | docs-ops-ci | low      | Appendix and RTM list no evidence                                            | done                         | Done: `e2e/journeys/close-day.spec.ts` title carries BIZ-003 (journeys run); appendix evidence links sessions.test.ts day close and TC-RES-005/006                                                      |
| §9 US-05, US-13; §7 Center Staff | doc-gap          | docs-ops-ci | low      | KI-07 still Open although fixed in code                                      | done                         | Done: KI-07 marked Fixed (CorrectionPanel.tsx `correctionOutcome`, history.test.tsx D-1, staff-departure.spec.ts); completion report and ASSUMPTIONS_AND_BLOCKERS updated                               |
| §6 BIZ-006 / API-009             | untested         | api         | low      | Versioning 'Implemented, untested'                                           | done                         | Done: http.test.ts API-009 tests incl. every registered route under /api/v1; deprecation.ts + deprecation.test.ts; API-009 now Implemented and tested                                                   |
| §4; §6 BIZ-012                   | partial          | docs-ops-ci | medium   | 50 centers x 3 years not run; 500-scan burst p95 above target (KI-01, KI-04) | still partial                | Still partial: 50 centers x 6 months and 1-3 API processes measured in the lab (performance-report §12; burst p95 5.2-5.9 s, 0 errors); 3-year data set and production-sized host need staging (BLK-01) |
| §6 BIZ-001                       | blocked-external | none        | medium   | Success measure needs a pilot                                                | blocked-external             | Blocked-external (KI-21, BLK-09)                                                                                                                                                                        |
| §6 BIZ-002                       | blocked-external | none        | low      | Spot checks need the pilot                                                   | blocked-external             | Blocked-external (BLK-09)                                                                                                                                                                               |
| §6 BIZ-007; §8 child personas    | blocked-external | none        | medium   | Child usability, thresholds, stand                                           | blocked-external             | Blocked-external (BLK-08, KI-21); product evidence now linked in the appendix                                                                                                                           |
| §6 BIZ-009                       | blocked-external | none        | low      | Needs a real pilot month                                                     | blocked-external             | Blocked-external (BLK-09)                                                                                                                                                                               |
| §6 BIZ-010                       | blocked-external | none        | high     | DPIA, pen test, consent, retention                                           | blocked-external             | Blocked-external (BLK-05, KI-10, AR-07, AR-08)                                                                                                                                                          |
| §6 BIZ-011                       | blocked-external | none        | medium   | HIL power loss and pilot evidence                                            | blocked-external             | Blocked-external (KI-21, BLK-03)                                                                                                                                                                        |
| §7 HQ Viewer; §8 HQ persona      | blocked-external | none        | low      | Role enablement and MFA                                                      | blocked-external             | Blocked-external (KI-16, OQ-037)                                                                                                                                                                        |

### s10a: §10.1-§10.4 FR-001..FR-041

| PRD ref                           | Kind             | Area        | Severity | Gap                                           | Final status after this wave | Evidence / reason                                                                                                                                                                              |
| --------------------------------- | ---------------- | ----------- | -------- | --------------------------------------------- | ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| §10.2 FR-028 (BR-ATT-031)         | partial          | api         | medium   | No per-scan clock offset (KI-27)              | done                         | Done: optional `clock_offset_s` in the scan envelope, migration 0200, `offlineClockOffset`; clock-offset.evidence.test.ts, controller.test.ts TC-TIM-002 (incl. device-sleep fix); KI-27 Fixed |
| §10.1 FR-009                      | untested         | station-web | low      | No test that focus returns within 1 s (KI-29) | done                         | Done in software: controller.test.ts 'FR-009 / TC-HW-010 focus guard' (5 cases); bench case TC-HW-010 blocked (BLK-03)                                                                         |
| §10.2 FR-013                      | partial          | api         | low      | Dropped duplicates not logged                 | done                         | Done: `duplicate_dropped` in station_status_log on both paths (scans.test.ts); shown in the station activity log (web label test)                                                              |
| §10.2 FR-017 (BR-ATT-004)         | blocked-external | none        | low      | Guest path needs BKL yes (OQ-019)             | blocked-external             | Blocked-external for the staff picker; API switch `visiting_allowed` built default off (see BR-ATT-004)                                                                                        |
| §10.1 FR-012                      | blocked-external | none        | low      | Kiosk-escape test needs hardware              | blocked-external             | Blocked-external (KI-21)                                                                                                                                                                       |
| §10.1 FR-003 (OQ-001)             | blocked-external | none        | low      | Production pattern values                     | blocked-external             | Blocked-external (BLK-02)                                                                                                                                                                      |
| §10.3 FR-033                      | blocked-external | none        | low      | Scanner beep on the real model                | blocked-external             | Blocked-external (BLK-03)                                                                                                                                                                      |
| §10.3 FR-034 (OQ-021)             | blocked-external | none        | low      | Symbol set content                            | blocked-external             | Blocked-external (KI-17)                                                                                                                                                                       |
| §10.1 FR-005/FR-008; §10.3 FR-031 | blocked-external | none        | low      | HIL power-loss and child sessions             | blocked-external             | Blocked-external (KI-21)                                                                                                                                                                       |

### s10b: §10.5-§10.9 FR-042..FR-068

| PRD ref                                                  | Kind             | Area        | Severity | Gap                                              | Final status after this wave | Evidence / reason                                                                                                                                                              |
| -------------------------------------------------------- | ---------------- | ----------- | -------- | ------------------------------------------------ | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| §10.7 FR-055                                             | partial          | staff-web   | medium   | 'Leave for review' was browser state only        | done                         | Done: POST resolution `leave_for_review` with reason, audit `session.left_for_review`; both close-day pages; sessions.test.ts, corrections.test.tsx, today.test.tsx TC-STF-005 |
| §10.8 FR-062                                             | wrong-behaviour  | api         | low      | Draft rejected as 'student_inactive'             | done                         | Done: reason `student_record_incomplete` (domain + SQL, migration 0200); interpret.test.ts, scan-e2e.test.ts                                                                   |
| §10.9 FR-068                                             | untested         | api         | low      | No randomness test                               | done                         | Done: values.test.ts (uniqueness, >= 64 bits, chi-square per position, all three schemes)                                                                                      |
| §10.8 FR-058/060/062/063; §10.9 FR-065/067; §10.6 FR-053 | doc-gap          | docs-ops-ci | low      | Student and code procedures missing from manuals | done                         | Done: staff-manual-en.md §5.1-5.5 (bn Part B), admin README 'Moving a student', 'Merging duplicate records'                                                                    |
| §10.6 FR-050 (OQ-015)                                    | blocked-external | none        | low      | Matrix provisional                               | blocked-external             | Blocked-external (OQ-015)                                                                                                                                                      |
| §10.8 FR-057 consent                                     | blocked-external | none        | low      | Consent gate off pending counsel                 | blocked-external             | Blocked-external (AR-08, BLK-05)                                                                                                                                               |
| §10.9 FR-068 print; §10.7 FR-054                         | blocked-external | none        | low      | Print layout and day-close time approval         | blocked-external             | Blocked-external (AR-06)                                                                                                                                                       |
| §10.5 FR-042; §10.8 FR-057 timing                        | blocked-external | none        | low      | Targets on production hosting / real staff       | blocked-external             | Blocked-external (BLK-01, BLK-08)                                                                                                                                              |

### s10c: §10.10-§10.13 FR-069..FR-091

| PRD ref                | Kind             | Area        | Severity | Gap                                                           | Final status after this wave | Evidence / reason                                                                                                                    |
| ---------------------- | ---------------- | ----------- | -------- | ------------------------------------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| §10.11 FR-071          | partial          | api         | medium   | Generic login accepted at creation                            | done                         | Done: 422 `generic_login` (authorization.test.ts FR-071); bootstrap CLI refuses too; deployment README example changed               |
| §10.13 FR-085          | wrong-behaviour  | api         | medium   | Report and queue used different 'unresolved' rules            | done                         | Done: shared UNRESOLVED_SQL / isUnresolvedRow; 409 `departure_required`; unresolved-parity.test.ts                                   |
| §10.12 FR-079          | wrong-behaviour  | api         | medium   | Default 120 s stale threshold misses the 60 s acceptance case | blocked-external             | Blocked-external (BKL decision): settings 30 s / 60 s meet it (connection-boundary.test.ts); decision-log section D; AR-04 corrected |
| §10.10 FR-069          | untested         | api         | low      | No isolation / before-after test                              | done                         | Done: settings-isolation.test.ts TC-CFG-001                                                                                          |
| §10.13 FR-090          | doc-gap          | docs-ops-ci | low      | Stale limitation note                                         | done                         | Done: appendix and COMPLETENESS_AUDIT regenerated without the note (gaps.test.ts TC-COR-006)                                         |
| §10.12 FR-080          | blocked-external | none        | low      | Real Web Serial unplug timing                                 | blocked-external             | Blocked-external (BLK-03)                                                                                                            |
| §10.12 FR-082 (OQ-017) | blocked-external | none        | low      | Class hours                                                   | blocked-external             | Blocked-external (OQ-017)                                                                                                            |
| §10.13 FR-088          | blocked-external | docs-ops-ci | low      | Excel round trip manual; no UAT step                          | blocked-external             | Blocked-external (manual UAT); UAT-05 step 7 added (open, check, save, re-open in Excel)                                             |
| §10.13 FR-091          | deferred-scope   | none        | low      | HQ aggregate view                                             | deferred                     | Deferred (P2, IMP-019)                                                                                                               |

### s10d: §10.14-§10.19 FR-092..FR-115

| PRD ref       | Kind            | Area        | Severity | Gap                                                     | Final status after this wave | Evidence / reason                                                                                                                               |
| ------------- | --------------- | ----------- | -------- | ------------------------------------------------------- | ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| §10.19 FR-115 | partial         | api         | medium   | Export ledger lacked 'changed after export'             | done                         | Done: `latest_revision` / `changed_after_export` on exports (export-revision.test.ts TC-INT-006); export log line (reports.test.tsx TC-INT-006) |
| §10.15 FR-098 | untested        | api         | medium   | Revoked-while-offline not tested at API level           | done                         | Done: Attention by `recorded_at`, provisional outcome fields, migration 0201; sync.test.ts (API)                                                |
| §10.14 FR-094 | wrong-behaviour | docs-ops-ci | low      | Reversal deletes students without history; not recorded | done                         | Done: decision-log section D row (interpretation for BKL confirmation)                                                                          |
| §10.19 FR-112 | untested        | api         | low      | No cross-path 'one closing row' test                    | done                         | Done: outbox-closing.test.ts TC-API-003; mapping in docs/integration/events.md                                                                  |
| §10.15 FR-099 | untested        | station-web | low      | 2-hour outage not run at scale                          | done                         | Done: station sync.test.ts 1,440-scan outage through a failed reconnect and a dropped batch (no loss, no duplicate)                             |

### s11-17: §11-§17 features, behaviour, students, centers, roles, scanner, dashboard

| PRD ref                                                  | Kind             | Area        | Severity | Gap                                                           | Final status after this wave | Evidence / reason                                                                                                                                                                              |
| -------------------------------------------------------- | ---------------- | ----------- | -------- | ------------------------------------------------------------- | ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| §10.1 FR-009                                             | untested         | station-web | low      | No test that focus returns within 1 s (KI-29)                 | done                         | Done in software: controller.test.ts 'FR-009 / TC-HW-010 focus guard' (5 cases); bench case TC-HW-010 blocked (BLK-03)                                                                         |
| §10.2 FR-028 (BR-ATT-031)                                | partial          | api         | medium   | No per-scan clock offset (KI-27)                              | done                         | Done: optional `clock_offset_s` in the scan envelope, migration 0200, `offlineClockOffset`; clock-offset.evidence.test.ts, controller.test.ts TC-TIM-002 (incl. device-sleep fix); KI-27 Fixed |
| §10.8 FR-058/060/062/063; §10.9 FR-065/067; §10.6 FR-053 | doc-gap          | docs-ops-ci | medium   | Student and code procedures missing from manuals              | done                         | Done: staff-manual-en.md §5.1-5.5 (bn Part B), admin README 'Moving a student', 'Merging duplicate records'                                                                                    |
| §14 FR-070                                               | doc-gap          | docs-ops-ci | low      | Center switcher undocumented                                  | done                         | Done: staff-manual-en.md §2.1, reports-user-guide.md §1.1                                                                                                                                      |
| §15 Center Staff add-today                               | doc-gap          | docs-ops-ci | low      | KI-07 stale                                                   | done                         | Done (same as §9 row)                                                                                                                                                                          |
| §15 Center Lead staff / import                           | blocked-external | api         | low      | No runtime switch                                             | blocked-external             | Blocked-external (OQ-012, FR-095): deny-by-default grant is the agreed conservative default                                                                                                    |
| §15 Technical Admin 'Assist' on import                   | doc-gap          | docs-ops-ci | low      | Undefined                                                     | done                         | Done: admin README 'Student imports'; decision-log section D                                                                                                                                   |
| §15 HQ Viewer live aggregates; FR-091                    | deferred-scope   | none        | low      | Not built                                                     | deferred                     | Deferred (P2)                                                                                                                                                                                  |
| §10.12 FR-079                                            | blocked-external | none        | low      | Default 120 s stale threshold misses the 60 s acceptance case | blocked-external             | Blocked-external (BKL decision): settings 30 s / 60 s meet it (connection-boundary.test.ts); decision-log section D; AR-04 corrected                                                           |
| §10.3 FR-033                                             | blocked-external | none        | low      | Scanner beep on the real model                                | blocked-external             | Blocked-external (BLK-03)                                                                                                                                                                      |
| §11 FR-107                                               | blocked-external | none        | low      | Bangla drafts                                                 | blocked-external             | Blocked-external (KI-14, BLK-07)                                                                                                                                                               |
| §12 provisional parameters; §14 settings                 | blocked-external | none        | low      | Not approved                                                  | blocked-external             | Blocked-external (AR-06, BLK-04)                                                                                                                                                               |
| §10.8 FR-057 consent                                     | blocked-external | none        | low      | Consent gate off pending counsel                              | blocked-external             | Blocked-external (AR-08, BLK-05)                                                                                                                                                               |

### s18-24: §18-§24 history, corrections, reports, exceptions, child UX, security, BR-ATT

| PRD ref                         | Kind             | Area        | Severity | Gap                                             | Final status after this wave | Evidence / reason                                                                                                                                                                  |
| ------------------------------- | ---------------- | ----------- | -------- | ----------------------------------------------- | ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| §22 UX-002, UX-003, UX-030      | wrong-behaviour  | station-web | medium   | Abstract icons instead of literal pictures      | done                         | Done in code: icons.tsx literal pictograms, ui.test.tsx TC-CHD-002; educator/child review blocked (BLK-08)                                                                         |
| §24 BR-ATT-006, BR-ATT-014      | partial          | api         | medium   | Closing-time 'Presence uncertain' never applied | done                         | Done: setting `closing_time_local` (migration 0202); closing-time.test.ts TC-DAY-003                                                                                               |
| §24 BR-ATT-004 (OQ-019)         | partial          | api         | low      | No guest-session switch                         | still partial                | Still partial: `visiting_allowed` (default off) and API guest visits built (guest-visit.test.ts); the staff-web picker over other centers' students needs the BKL privacy decision |
| §24 BR-ATT-031                  | partial          | api         | low      | KI-27                                           | done                         | Done (same as FR-028)                                                                                                                                                              |
| §10.1 FR-009                    | untested         | station-web | low      | No test that focus returns within 1 s (KI-29)   | done                         | Done in software: controller.test.ts 'FR-009 / TC-HW-010 focus guard' (5 cases); bench case TC-HW-010 blocked (BLK-03)                                                             |
| §22 UX-008                      | partial          | docs-ops-ci | low      | No printable target artwork                     | done                         | Done: docs/station/print/*.svg; placement and child test blocked (BLK-08)                                                                                                          |
| §22 UX-009                      | blocked-external | none        | medium   | Native Bangla review                            | blocked-external             | Blocked-external (BLK-07)                                                                                                                                                          |
| §22 UX-001, UX-030 verification | blocked-external | none        | medium   | Child usability round 1                         | blocked-external             | Blocked-external (BLK-08)                                                                                                                                                          |
| §23 SEC-035                     | blocked-external | none        | low      | Consent wording/process                         | blocked-external             | Blocked-external (BLK-05)                                                                                                                                                          |
| §23 SEC-036                     | blocked-external | none        | low      | Bangla transparency notice                      | blocked-external             | Blocked-external (BKL)                                                                                                                                                             |
| §23 SEC-041                     | blocked-external | none        | medium   | Hosting region                                  | blocked-external             | Blocked-external (BLK-01)                                                                                                                                                          |
| §23 SEC-002..015 / TEST-013     | partial          | docs-ops-ci | low      | No SAST/DAST (KI-09)                            | still partial                | Still partial: CI jobs `sast` (CodeQL, Semgrep) and `dast` (ZAP baseline) added, never run (no CI run, KI-05); pen test external (KI-10)                                           |
| §20 / §24 BR-ATT-036            | blocked-external | none        | low      | AB Report fields                                | blocked-external             | Blocked-external (OQ-014, OQ-020)                                                                                                                                                  |

### s25-31: §25-§31 acceptance, release scope, dependencies, risks, OQs, metrics

| PRD ref                                   | Kind             | Area        | Severity | Gap                                           | Final status after this wave | Evidence / reason                                                                                                                                            |
| ----------------------------------------- | ---------------- | ----------- | -------- | --------------------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| §26 pilot release = all P1                | partial          | api         | medium   | P1 rows still Partial / untested              | still partial                | Still partial: code rows closed (FR-028, BR-ATT-031, FR-009, API-009); remaining open rows need hosting, hardware, people or CI (see the status appendix §2) |
| §10.1 FR-009                              | untested         | station-web | low      | No test that focus returns within 1 s (KI-29) | done                         | Done in software: controller.test.ts 'FR-009 / TC-HW-010 focus guard' (5 cases); bench case TC-HW-010 blocked (BLK-03)                                       |
| §29 RISK-010, RISK-011; ASM-025           | doc-gap          | docs-ops-ci | low      | No child onboarding procedure                 | done                         | Done: docs/user/child-onboarding.md; competence item C12                                                                                                     |
| §29 RISK-017; NFR-056                     | partial          | docs-ops-ci | low      | No screenshot review                          | done                         | Done: e2e/review/station-display.review.ts E-23 (14/14 states), evidence-pack E-23; CI job station-display-review                                            |
| §25 TC-CHD-011                            | blocked-external | none        | medium   | HIL bench                                     | blocked-external             | Blocked-external (BLK-03)                                                                                                                                    |
| §26 gates G5/RG2, G6/RG3                  | blocked-external | none        | high     | Pilot / production gates                      | blocked-external             | Blocked-external (BLK-01, BLK-09)                                                                                                                            |
| §27 DEP-001/002/003/005/013               | blocked-external | none        | high     | BKL inputs                                    | blocked-external             | Blocked-external                                                                                                                                             |
| §27 DEP-004; §28 ASM-008                  | blocked-external | none        | high     | Consent, notices                              | blocked-external             | Blocked-external (BLK-05)                                                                                                                                    |
| §28 ASM-004/007/015/025/026; RISK-011/012 | blocked-external | none        | medium   | Usability rounds                              | blocked-external             | Blocked-external (BLK-08)                                                                                                                                    |
| §29 RISK-043; OQ-022                      | blocked-external | none        | medium   | Native reviewer                               | blocked-external             | Blocked-external (BLK-07)                                                                                                                                    |
| §30 open questions                        | blocked-external | none        | medium   | BKL answers                                   | blocked-external             | Blocked-external (decision log)                                                                                                                              |
| §31 success metrics                       | blocked-external | none        | medium   | Pilot measurement                             | blocked-external             | Blocked-external (BLK-09)                                                                                                                                    |

## 4. Refuted gaps (10)

| Section | PRD ref                                     | Why it was refuted                                                                                                                                                                              |
| ------- | ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| s1-9    | §9 US-06 (FR-055); owner-instructor persona | Close-the-day works and is tested at both routes; two parallel pages are maintainability debt, not a PRD gap (kept as a refactor note).                                                         |
| s10b    | §10.9 FR-064 (code works at once)           | An online station sends every scan to the server, which reads the new credential at once (scan-e2e.test.ts TC-E2E-009, student-onboarding.spec.ts); the cached roster is only the offline path. |
| s10d    | §10.16 FR-103                               | Correctly blocked-external and already KI-08 (off-system digest target needs a host and BKL).                                                                                                   |
| s10d    | §10.18 FR-106 / FR-107                      | Correctly blocked-external and already KI-14 (native Bangla review).                                                                                                                            |
| s10d    | §10.19 FR-113                               | Anonymisation and access export built and tested; erasure is a counsel decision.                                                                                                                |
| s10d    | §10.14 FR-095                               | "If BKL allows": HQ-only import is compliant now; Center Lead option waits on OQ-012.                                                                                                           |
| s10d    | §10.15 FR-096                               | Durable queue built and tested; only the hardware test and OQ-004 remain.                                                                                                                       |
| s10d    | §10.19 FR-114                               | Consent gate built and enforced, default off pending BKL approval as the PRD allows.                                                                                                            |
| s11-17  | §16 FR-080 companion agent                  | Web Serial or a companion agent are alternatives; Web Serial is built; bench validation is BLK-03.                                                                                              |
| s25-31  | §26 phase two items                         | FR-091 and API-014 are correctly deferred (P2, IMP-019).                                                                                                                                        |

## 5. Verification of this wave

Integration pass on 2026-12-04, 16:41-17:35 UTC, HEAD `6894897` plus this uncommitted wave,
PostgreSQL 16 local, test namespaces `prdint` (direct runs) and `prdrtm` (RTM run). Every Playwright
suite ran on its own ports against its own scratch database, and those databases were dropped after.

| Check                                    | Result                                                                                                                                                                                                                                              |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm typecheck`, `pnpm build`           | pass                                                                                                                                                                                                                                                |
| `npx eslint .`, `npx prettier --check .` | pass                                                                                                                                                                                                                                                |
| OpenAPI check, docs and release checks   | `openapi.json` up to date; `check-release-notes.mjs` and the docs tests pass                                                                                                                                                                        |
| contracts                                | 9/9                                                                                                                                                                                                                                                 |
| domain                                   | 230/230                                                                                                                                                                                                                                             |
| api (vitest, 82 files)                   | 985/985 (security 230/230)                                                                                                                                                                                                                          |
| web (vitest, 46 files)                   | 539/539                                                                                                                                                                                                                                             |
| tools (vitest, 13 files)                 | 110/110                                                                                                                                                                                                                                             |
| journeys (Playwright)                    | 21/21 on the third run. The first two runs were 20/21: `close-day.spec.ts` still clicked "Leave for review" as a one-click action, but FR-055 now opens a dialog that records a reason. The spec was updated to that flow; no product code changed. |
| accessibility (Playwright + axe)         | 24/24, 138 screen states, 0 WCAG A/AA violations (7.6 min)                                                                                                                                                                                          |
| resilience (Playwright)                  | 10/10 (6.2 min)                                                                                                                                                                                                                                     |
| review (Playwright, `e2e/review`)        | 2/2 (E-23 station display; NFR-007 INP p75 32 ms at 4x CPU throttling)                                                                                                                                                                              |
| RTM                                      | 1,932 tests passed, 0 failed, 1,702 traced; 343/437 requirements with passing evidence (78.5%, was 342); gate rc=0; baseline 342 -> 343 (NFR-007)                                                                                                   |
| Final status (`final_status.py --check`) | 314 / 21 / 8 / 0 / 39 / 55 (implemented and tested / untested / partial / missing / blocked / manual), was 310 / 24 / 10 / 0 / 38 / 55                                                                                                              |

Fixes made during integration: the close-day journey (above); the export log now shows the
"changed after export" note the API already returned (FR-115, with a web test); the station
activity list names the new `duplicate_dropped` event (FR-013, en and bn test); a 1,440-record
2-hour outage drain test with a dropped connection mid-sync (FR-099); the `clock_offset_s` contract
comment now says only backward clock moves are applied.

## 6. What remains open and why

- **Still partial (4):** BIZ-012 / §4 sizing (3-year data set and a production-sized host, BLK-01;
  the lab burst p95 is above target, KI-01); BR-ATT-004 guest visits (API switch built; the staff
  picker over other centers' students is a BKL privacy decision, OQ-019); TEST-013 (SAST/DAST jobs
  written but never run - needs a CI run, KI-05 - and the pen test, KI-10); §26 "all P1 in the
  pilot" (the remaining open rows need hosting, hardware, people or a CI run; see the status
  appendix §2).
- **Blocked-external (41):** BKL decisions (FR-079 reading, OQ-001/012/014/015/017/019/020/021,
  provisional values AR-06), hardware bench (BLK-03), child usability (BLK-08), native Bangla review
  (BLK-07, 2,000+ draft strings), counsel and consent (BLK-05), hosting (BLK-01), pilot (BLK-09).
- **Deferred (2):** FR-091 HQ aggregate view and the HQ Viewer live aggregates (P2).
- **New Bangla strings** from this wave are drafts for the native reviewer (LOC-04): the keys are
  listed in `project-memory/INTEGRATION_CONTRACTS.md` (PRD audit wave).
- **Refactor note (not a PRD gap):** the two close-the-day pages and two resolve panels
  (`staff/features/today` and `staff/features/corrections`) could be merged.
