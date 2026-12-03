# Release scope: phase one

Sources: DOC-031 s.2-5 (baseline, in-scope, out-of-scope, phase definitions), REG-002 requirement
phases, IMP-019 (P1 and P1P in scope; P2/P3 deferred; provisional values as configurable defaults),
`project-memory/MASTER_REQUIREMENTS.md`.

Baseline status: **Proposed - awaiting BKL approval** (frozen at design sign-off, milestone M2).

## 1. Phase labels

| Label   | Meaning                                               | This delivery                                                        |
| ------- | ----------------------------------------------------- | -------------------------------------------------------------------- |
| P1      | Phase 1, pilot release                                | In scope: built and tested                                           |
| P1P     | Phase 1, production release (before national rollout) | In scope: built; some items are process or need BKL/counsel evidence |
| P2      | Phase 2: IMS integration and extended capabilities    | Deferred: not built (design hooks only where a requirement says so)  |
| P3      | Phase 3: optional future enhancements                 | Deferred: not built                                                  |
| - (BIZ) | Business objectives                                   | Accepted through UAT and pilot evidence (`business-acceptance.md`)   |

## 2. Requirement counts (REG-002, 454 requirements)

| Type      | P1      | P1P    | P2    | P3    | Business |
| --------- | ------- | ------ | ----- | ----- | -------- |
| API       | 19      | 0      | 1     | 0     | 0        |
| BIZ       | 0       | 0      | 0     | 0     | 12       |
| BR-ATT    | 36      | 0      | 0     | 0     | 0        |
| DATA      | 23      | 1      | 0     | 0     | 0        |
| FR        | 109     | 5      | 1     | 0     | 0        |
| HW        | 18      | 1      | 0     | 1     | 0        |
| NFR       | 88      | 21     | 0     | 0     | 0        |
| OPS       | 22      | 6      | 0     | 0     | 0        |
| SEC       | 33      | 9      | 0     | 2     | 0        |
| TEST      | 16      | 0      | 0     | 0     | 0        |
| UX        | 30      | 0      | 0     | 0     | 0        |
| **Total** | **394** | **43** | **2** | **3** | **12**   |

In scope: 437 (P1 + P1P). Deferred: 5. Business-level: 12.

## 3. Deferred requirements (not built)

| ID      | Phase | Title                                           | What exists instead                                                                     |
| ------- | ----- | ----------------------------------------------- | --------------------------------------------------------------------------------------- |
| FR-091  | P2    | Head-office aggregate view                      | HQ Viewer role with aggregate permission only; no HQ live view (OQ-037)                 |
| API-014 | P2    | Dormant integration scopes                      | Design only; integration boundary dormant (external identifiers, outbox relay disabled) |
| HW-018  | P3    | Companion agent trigger                         | Keyboard-wedge and Web Serial only; no local agent (IMP-020)                            |
| SEC-033 | P3    | SIEM and ISO/IEC 27001 alignment                | Audit log, hash chain and security alerting in phase one                                |
| SEC-034 | P3    | Passkeys for all staff; signed scanner identity | Passwords + TOTP MFA for privileged roles                                               |

## 4. In scope, by area (DOC-031 s.3, functional requirements)

Scan capture; attendance interpretation; child feedback; live dashboard; attendance history;
manual entry and correction; day close and incomplete sessions; student management; worksheet
code (credential) management; center management and settings; users, roles and authentication;
station, scanner and readiness; reports and exports (monthly summary export included); student
data import; offline tolerance and synchronization; audit trail; paper fallback; language and
localization; integration readiness and data rights.

## 5. Out of scope (DOC-031 s.4)

- IMS integration, automatic AB Report filing, any IMS change (phase 2 after paid discovery).
- Parent notifications, SMS, portals; native mobile apps.
- Fees, billing, grading, timetables, worksheet management, LMS, analytics or AI.
- Biometrics, face, RFID, photos, geolocation.
- Hardware supply, center PCs, networking, internet; legal advice; data clean-up; 24/7 support.

## 6. In scope but dependent on BKL, counsel or field evidence

These are in scope and built as far as software allows; acceptance needs external input.

| Item                                                         | Dependency                                                    | Where tracked                             |
| ------------------------------------------------------------ | ------------------------------------------------------------- | ----------------------------------------- |
| Real worksheet code format, scanner model and symbologies    | DEP-001, DEP-006, OQ-001, OQ-002                              | `docs/station/scanner-configuration.md`   |
| Production hosting region                                    | OQ-031, counsel (NFR-062, SEC-041)                            | `docs/privacy/hosting-region-approval.md` |
| Consent, notices, processor agreement, incident notification | Counsel and BKL (SEC-031, SEC-035, SEC-036, SEC-040, SEC-044) | `docs/privacy/evidence-pack.md`           |
| Native Bangla wording beyond research-quoted strings         | LOC-04                                                        | `docs/user/staff-manual-bn.md`            |
| Center PCs, internet, power                                  | OQ-023, OQ-024                                                | `docs/station/site-survey.md`             |
| Child usability thresholds                                   | OQ-042, OQ-044, WP-G6                                         | `business-acceptance.md`                  |
| All provisional settings                                     | DEC-005 and the OQs                                           | `decision-log.md`                         |

## 7. Changing the scope

Only through change control (`change-control.md`). A Should may be swapped for another Should or
Could without changing price (Track 11 swap pool, DOC-031 s.8) if BKL's named authority agrees in
writing.
