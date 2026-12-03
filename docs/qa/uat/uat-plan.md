# UAT plan

Source: DOC-038 §2-5, §8-11. TEST-014, TC-UAT-001.

## 1. Objectives

1. The system supports the real center routine: twice-weekly visits of about 30 minutes per
   subject, afternoon and evening classes, the paper record book and the monthly AB Report step in
   IMS.
2. Each role does its daily tasks without help after training.
3. The attendance rules behave as BKL approved them (DOC-005).
4. The monthly summary helps the AB Report with zero unexplained differences against paper.

## 2. Participants

| Role                                       | Who (named by BKL, OQ-043)    | Scripts                           |
| ------------------------------------------ | ----------------------------- | --------------------------------- |
| Instructor (owner-instructor or assistant) | at least one per pilot center | UAT-01 to UAT-05                  |
| Center Lead                                | one per pilot center          | UAT-06 to UAT-08                  |
| HQ Administrator                           | one                           | UAT-09, UAT-10                    |
| IT personnel                               | one                           | UAT-11, UAT-12                    |
| Observer / recorder                        | Nimikh QA                     | all - records only, does not help |

Include at least two participants with low computer use.

## 3. Entry criteria (all must be ticked before round 1)

| #   | Criterion                                                                                                                               | Evidence                                          | Done |
| --- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- | ---- |
| 1   | Gate G1 passed; no open S1 defect                                                                                                       | G1 record                                         | [ ]  |
| 2   | Staff trained and competence signed off                                                                                                 | training records (DOC-026)                        | [ ]  |
| 3   | Attendance rule parameters approved or explicitly marked provisional                                                                    | decision log (DOC-032)                            | [ ]  |
| 4   | UAT data loaded (D-2: `node tools/testdata/src/cli.ts generate --scenario uat` in a marked non-production database) and accounts issued | environment checklist (DOC-035)                   | [ ]  |
| 5   | Scripts translated into Bangla and reviewed                                                                                             | Bangla and English scripts                        | [ ]  |
| 6   | Test cards printed: six student codes (incl. S-1003), one unknown code, one deactivated student's code, the scanner test card           | card set                                          | [ ]  |
| 7   | One station enrolled and verified with the test card; scanner configured                                                                | station panel shows "Verified with the test card" | [ ]  |

## 4. How to record

For each step: Pass, Fail or Blocked; on Fail write what you saw. For each script: time taken
(stopwatch from step 1 to the last step), difficulty 1 (easy) to 5 (hard), comments. The observer
notes where the participant hesitated or asked for help. A debrief follows each session.

Severity of a failed step (DOC-047): **S1** blocks the task or loses/corrupts attendance data;
**S2** task possible only with a workaround; **S3** wrong or confusing text, layout or wording;
**S4** cosmetic.

## 5. Acceptance criteria

| #   | Criterion                                                                                       | Status                           |
| --- | ----------------------------------------------------------------------------------------------- | -------------------------------- |
| 1   | Every script run by its role; each step marked pass or fail                                     | Required                         |
| 2   | No open S1 defect; S2 defects closed or waived by BKL with a workaround and a date              | Required                         |
| 3   | Monthly summary reconciles with paper with zero unexplained differences (UAT-05, `tools/pilot`) | Required                         |
| 4   | Task-time and difficulty results meet the thresholds BKL sets after round 1                     | Proposed - awaiting BKL approval |
| 5   | Each role's approval record signed (§7.1)                                                       | Required                         |

## 6. Defects and change requests

UAT findings go to the shared tracker tagged `UAT` and are triaged under DOC-047. Requests for new
behaviour are change requests under DOC-031, not defects. Scope rule: log, do not build, unless the
request fixes a blocking defect.

## 7. Sign-off

### 7.1 Role approval (one per role and center)

|                                              |                                                                                     |
| -------------------------------------------- | ----------------------------------------------------------------------------------- |
| Role                                         |                                                                                     |
| Center                                       |                                                                                     |
| Scripts run                                  |                                                                                     |
| Scripts passed / failed / blocked            |                                                                                     |
| Open defects accepted (IDs, with workaround) |                                                                                     |
| Statement                                    | I have run the scripts for my role and the system supports my daily work as tested. |
| Name and signature                           |                                                                                     |
| Date                                         |                                                                                     |

### 7.2 Overall UAT approval (stored with the G5 evidence)

| Role                     | Name | Organisation | Decision (approve / approve with conditions / reject) | Conditions or waivers | Signature | Date |
| ------------------------ | ---- | ------------ | ----------------------------------------------------- | --------------------- | --------- | ---- |
| BKL project sponsor      |      |              |                                                       |                       |           |      |
| BKL operations lead      |      |              |                                                       |                       |           |      |
| BKL IT representative    |      |              |                                                       |                       |           |      |
| Nimikh QA lead (records) |      |              |                                                       |                       |           |      |

## 8. After UAT

The pilot follows: the same tasks under real conditions with the paper book in parallel for at
least one AB Report month (DEC-023). The parallel record and its reconciliation are described in
[pilot-paper-register.md](pilot-paper-register.md).

## 9. Open questions

OQ-014 (AB Report fields and late corrections), OQ-015 (who corrects and approves, single-staff
centers), OQ-043 (gate signers and testers), OQ-044 (pilot thresholds after week 1), OQ-047 (staff
digital literacy and language preference).
