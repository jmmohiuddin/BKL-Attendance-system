# User acceptance testing (UAT) pack

Work package WP-G7: TEST-014 (UAT), TEST-015 (pilot reconciliation), OPS-028, NFR-072. Test cases
TC-UAT-001, TC-PIL-001, TC-PIL-002, TC-HW-006. Source: DOC-038 (UAT Plan and Scripts), DOC-026
(Pilot, Rollout and Change Management), DOC-047 (defects), DOC-049 (sign-off templates).

UAT is run by BKL's own people. Nimikh QA observes and records; the observer does not help.
Round 1 runs in staging on synthetic data (data set D-2); round 2 runs in the pilot under BKL's
rules. Each script exists in English here; the Bangla copy is produced by the native reviewer from
these files (DOC-038 §4, entry criterion 5) and must use the glossary terms
(`docs/content/glossary.md`).

## Files

| File                                                                                   | Use                                                                                                                          |
| -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| [uat-plan.md](uat-plan.md)                                                             | Objectives, participants, entry and acceptance criteria, how to record, defects, sign-off templates                          |
| [uat-01-05-instructor.md](uat-01-05-instructor.md)                                     | UAT-01 to UAT-05, Instructor                                                                                                 |
| [uat-06-08-center-lead.md](uat-06-08-center-lead.md)                                   | UAT-06 to UAT-08, Center Lead                                                                                                |
| [uat-09-10-hq-admin.md](uat-09-10-hq-admin.md)                                         | UAT-09 and UAT-10, HQ Administrator                                                                                          |
| [uat-11-12-it.md](uat-11-12-it.md)                                                     | UAT-11 and UAT-12, IT personnel                                                                                              |
| [peak-interval-and-consecutive-children.md](peak-interval-and-consecutive-children.md) | NFR-072 peak interval from pilot video and TC-HW-006 30 consecutive children (DOC-043 D2); `tools/pilot/src/interval-cli.ts` |
| [peak-interval-template.csv](peak-interval-template.csv)                               | Timing sheet transcribed from the video                                                                                      |
| [pilot-paper-register.md](pilot-paper-register.md)                                     | Parallel paper record during the pilot, paper fallback sheet, daily / weekly / month-end reconciliation routine              |
| [pilot-paper-register-template.csv](pilot-paper-register-template.csv)                 | Transcription template for the paper register, read by the reconciliation tool                                               |

The reconciliation tool is `tools/pilot` (`node tools/pilot/src/cli.ts --help`); see
pilot-paper-register.md §4.

## Status

All thresholds in the scripts (5 s, 10 s, 30 s, 5 actions, 30 min, 10 min time tolerance) are
**provisional** until BKL sets them after round 1 / pilot week 1 (OQ-044). Testers and approvers
are named by BKL (OQ-043).
