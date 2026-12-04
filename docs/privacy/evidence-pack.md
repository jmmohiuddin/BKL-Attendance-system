# Privacy and child-protection evidence pack

Acceptance criterion (WP-H3): evidence pack per control; items needing counsel or BKL are tracked
as **external blockers, never self-certified**.

Legend for "Status":

- **System evidence available**: the software behaviour exists and has automated tests in the
  repository (run results come from CI / release evidence, not from this page).
- **Procedure drafted**: a procedure or template exists in this repository; it becomes evidence
  when completed and signed.
- **External blocker**: needs a decision, document or signature from BKL, counsel or a center.
  Nimikh cannot close it.

No control on this page is marked as met. A control is met only when every row for it has filed
evidence and the named owner has signed.

## 1. Controls

### SEC-031 - Data processing agreement, incident procedure, staff guidance sheet (P1)

| #    | Evidence                                                                                               | Status                                           | Owner       |
| ---- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------ | ----------- |
| E-01 | Signed BKL-Nimikh data processing agreement (see SEC-040)                                              | **External blocker** (DEP-014)                   | BKL, Nimikh |
| E-02 | Incident procedure: `docs/ops/incident/README.md`, DOC-054 playbook                                    | Procedure drafted (WP-H5)                        | Nimikh      |
| E-03 | Incident contacts and deputies at BKL; who files Authority and CERT notices (OQ-049)                   | **External blocker**                             | BKL         |
| E-04 | Staff guidance sheet: `privacy-notice-staff-draft.md` Part B, approved and signed by each staff member | Procedure drafted; approval **external blocker** | BKL         |
| -    | Test: TC-SEC-019 incident tabletop exercise                                                            | Not run (needs BKL participants)                 | BKL, Nimikh |

### SEC-035 - Guardian consent (P1); NFR-057 - consent recorded before scanning (P1)

| #     | Evidence                                                                                                                                                                           | Status                                                         | Owner            |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- | ---------------- |
| E-05  | Consent reference field, consent gate (default OFF), consent report: `apps/api/src/modules/privacy/privacy.test.ts` (TC-NFR-022), `apps/api/src/modules/students/students.test.ts` | System evidence available                                      | Nimikh           |
| E-05a | Procedure: `consent-reference-procedure.md`                                                                                                                                        | Procedure drafted                                              | Nimikh           |
| E-06  | Whether consent is required, the consent form, who collects it (OQ-010, OQ-029, DOC-050 s.18 Q2)                                                                                   | **External blocker**                                           | BKL, counsel     |
| E-07  | Monthly consent report showing `target_met` per center (from production)                                                                                                           | **External blocker** (no production data)                      | HQ Administrator |
| -     | Tests: TC-SEC-032 (SEC-035), TC-NFR-022 (NFR-057)                                                                                                                                  | TC-NFR-022 automated; TC-SEC-032 needs the BKL consent process | -                |

### SEC-036 - Transparency notice (P1)

| #    | Evidence                                                                                | Status                                                                       | Owner        |
| ---- | --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ------------ |
| E-09 | Guardian notice draft: `privacy-notice-guardians-draft.md`                              | Procedure drafted (DRAFT for counsel)                                        | Nimikh       |
| E-10 | Counsel-approved English and Bangla notice, displayed at each center and on the website | **External blocker** (BKL responsibility; Bangla by native reviewer, LOC-04) | BKL, counsel |
| -    | Test: TC-SEC-033                                                                        | Not run (needs the approved notice)                                          | BKL          |

### SEC-039 - No biometrics or photos (P1)

| #     | Evidence                                                                                                                                | Status                    | Owner  |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- | ------ |
| E-11  | Data inventory: no photo, biometric, date of birth, contact or location fields (`dpia-support-pack.md` s.2-3, migrations `0002`-`0100`) | System evidence available | Nimikh |
| E-11a | Minimum-data student creation: `apps/api/src/modules/students/students.test.ts` (TC-STU-001)                                            | System evidence available | Nimikh |
| E-11b | Change control requires a DPIA review for any new field (`docs/product/change-control.md`)                                              | Procedure drafted         | Nimikh |

### SEC-040 - Data processing agreement (P1)

| #    | Evidence                                                                                                   | Status                                                                         | Owner       |
| ---- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ----------- |
| E-01 | Written BKL-Nimikh processor contract before any production data, naming sub-processors (hosting, backups) | **External blocker** (DEP-014; depends on SEC-041 for the sub-processor annex) | BKL, Nimikh |
| -    | Test: TC-SEC-036                                                                                           | Not run                                                                        | -           |

### SEC-041 - Hosting location approval (P1); NFR-062 - hosting consistent with law (P1)

| #    | Evidence                                                                              | Status                             | Owner        |
| ---- | ------------------------------------------------------------------------------------- | ---------------------------------- | ------------ |
| E-13 | Checklist: `hosting-region-approval.md` (HR-1..HR-12)                                 | Procedure drafted                  | Nimikh       |
| E-14 | Counsel opinion on file; region approved and signed (OQ-031, OQ-010, DOC-050 s.18 Q3) | **External blocker**               | BKL, counsel |
| E-15 | Bangladesh-hosted fallback priced (DOC-022)                                           | Available in DOC-022               | Nimikh       |
| E-16 | Infrastructure portable; no production environment created (IMP-018)                  | System evidence available (WP-I2)  | Nimikh       |
| -    | Tests: TC-SEC-037 (SEC-041), TC-NFR-026 (NFR-062)                                     | Not run (need the counsel opinion) | -            |

### SEC-043 - Present list exposure (P1)

| #    | Evidence                                                                                                                                                                 | Status                                                            | Owner       |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------- | ----------- |
| E-17 | Present list for own center only; other centers answer 404; role checks: `apps/api/src/security-tests/` (authorization matrix), `apps/api/src/modules/live/live.test.ts` | System evidence available                                         | Nimikh      |
| E-18 | Idle sign-out 15 min, absolute 12 h (settings); print views carry a warning and signature line                                                                           | System evidence available                                         | Nimikh      |
| E-19 | Screens face away from the entrance; no printed lists left out: placement (`docs/station/placement.md`), commissioning items B6/B8, staff guidance                       | Procedure drafted; per-center sign-off **external** (center)      | Center Lead |
| -    | Test: TC-SEC-039                                                                                                                                                         | Partly automated (access); physical part checked at commissioning | -           |

### SEC-044 - Incident notification (P1)

| #    | Evidence                                                                                                                               | Status                                                            | Owner        |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ------------ |
| E-20 | Nimikh notifies BKL within 24 hours of confirming a personal-data incident: incident runbook (`docs/ops/incident/`) and the DPA clause | Procedure drafted; contractual clause **external blocker** (E-01) | Nimikh, BKL  |
| E-21 | BKL decides Authority and guardian notices with counsel; timing and who files (OQ-049, DOC-050 s.18 Q5)                                | **External blocker**                                              | BKL, counsel |
| -    | Test: TC-SEC-019 tabletop                                                                                                              | Not run                                                           | BKL, Nimikh  |

### Supporting: SEC-003 minimal child display; NFR-056 station data minimisation

| #    | Evidence                                                                                                                                                                                                     | Status                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Owner     |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| E-22 | Station shows family, icon, text and only the optional short name; no IDs, codes, times, durations, lists: `apps/web/src/station/__tests__/ui.test.tsx` (TC-CHD-002), `apps/web/src/station/core/screens.ts` | System evidence available                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Nimikh    |
| E-23 | Screenshot review of all station states (NFR-056 validation)                                                                                                                                                 | Done 2026-12-04 on the production build of the web app (synthetic data): `REVIEW_WEB=build npx playwright test -c e2e/review/playwright.config.ts station-display` (`e2e/review/station-display.review.ts`) drives S0-S12 (14 screens incl. S3 offline-saved and the S11 staff panel), screenshots each and checks that only catalogue words and the approved short name are shown (no digits, codes, IDs, full names, images); 14/14 passed, reproduced by the independent review pass the same day (16:38 UTC, 14/14), whose reviewer also looked at every screenshot: only the pictogram, the catalogue message and, on arrival and departure, the short name; the staff panel (S11) shows staff data only. Screenshots and `review.json`: `e2e/test-results/review/station-display/` locally, CI artifact `station-display-review` (job `station-display-review`, kept 90 days). Repeat each release: TC-CHD-002 (release screenshot review) in `docs/station/verification-tests.md` | Nimikh QA |
| E-24 | Station data at rest: short names and raw code values stored unencrypted in the browser; mitigated by kiosk account and full-disk encryption (`dpia-support-pack.md` s.4)                                    | **External blocker**: BKL acceptance of the deviation from DOC-050 R-P09                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | BKL       |
| E-25 | Confirmation mode (generic / symbol / short name) decision (OQ-021)                                                                                                                                          | **External blocker**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | BKL       |

### Supporting: data-subject rights, retention, logs

| #    | Evidence                                                                                                                                                              | Status                                                                    | Owner           |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | --------------- |
| E-08 | Request log with due dates, access export, anonymisation with counsel reference: `apps/api/src/modules/privacy/privacy.test.ts`; procedure `data-subject-requests.md` | System evidence available; staff screen in progress (WP-D8), not released | Nimikh          |
| E-26 | Response period and erasure-versus-anonymisation (DOC-050 s.18 Q6)                                                                                                    | **External blocker**                                                      | Counsel         |
| E-27 | Retention periods (OQ-016); purge disabled until set: `GET /api/v1/privacy/retention-policies`                                                                        | System evidence available; periods **external blocker**                   | BKL             |
| E-12 | Log and audit payload review for names and unmasked codes (R-P15)                                                                                                     | Not done (part of the WP-H1 security review)                              | Nimikh security |

## 2. External blockers register

| ID    | Blocker                                              | Needed from                   | Blocks                             | Source          |
| ----- | ---------------------------------------------------- | ----------------------------- | ---------------------------------- | --------------- |
| XB-01 | Data fiduciary identity                              | BKL, counsel                  | SEC-035, SEC-040, SEC-041, notices | OQ-010          |
| XB-02 | Consent requirement, form and collector              | BKL, counsel                  | SEC-035, NFR-057 gate              | OQ-029          |
| XB-03 | Hosting policy and counsel opinion on hosting abroad | BKL, counsel                  | SEC-041, NFR-062, production       | OQ-031, BLK-01  |
| XB-04 | Signed DPA                                           | BKL, Nimikh                   | SEC-040, SEC-031, SEC-044          | DEP-014         |
| XB-05 | Approved bilingual notice                            | BKL, counsel, native reviewer | SEC-036                            | LOC-04          |
| XB-06 | Incident contacts, Authority/CERT filing             | BKL                           | SEC-044                            | OQ-049          |
| XB-07 | Monitoring/profiling and location classification     | Counsel                       | DPIA                               | OQ-030          |
| XB-08 | Erasure method and response period                   | Counsel                       | Data-subject rights                | DOC-050 s.18 Q6 |
| XB-09 | Retention periods                                    | BKL, counsel                  | Retention purge                    | OQ-016          |
| XB-10 | Acceptance of station data-at-rest deviation         | BKL                           | NFR-056 / R-P09                    | This pack       |
| XB-11 | DPIA sign-off (DOC-050 s.19)                         | BKL sponsor, counsel, Nimikh  | BIZ-010, production                | DOC-050         |

## 3. Sign-off

This pack is ready for review when the "Procedure drafted" items are reviewed by BKL. It is complete
only when every "External blocker" row has filed evidence.

| Role                    | Name | Reviewed (date) | Comments |
| ----------------------- | ---- | --------------- | -------- |
| Nimikh privacy engineer |      |                 |          |
| Nimikh security lead    |      |                 |          |
| BKL operations lead     |      |                 |          |
| BKL counsel             |      |                 |          |
