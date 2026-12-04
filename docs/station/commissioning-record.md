# Center commissioning record

Requirement: OPS-024 (commissioning checklist completed and signed per center). Checklist stages
A-D follow DOC-026 s.6.1, adapted to the software as built. One record per center; one copy to
BKL operations. All items must be ticked and initialled before go-live.

Center name and code: ______________ Go-live date planned: ______________

Nimikh installer: ______________ BKL / center representative: ______________

Stations commissioned (name and PC asset tag): ______________________________________

## A. Before the visit

| #   | Check                                                                                                                                                                        | Initials, date |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| A1  | Site survey complete and reviewed (`site-survey.md`)                                                                                                                         |                |
| A2  | Class hours known and entered in the center's settings (`class_hours`)                                                                                                       |                |
| A3  | Sample worksheets / cards scanned on the bench with the chosen scanner (DEP-001)                                                                                             |                |
| A4  | Scanner pre-configured from the approved configuration record (keyboard mode, Enter, beep neutral)                                                                           |                |
| A5  | Kit packed: scanner, stand, spare (if allocated), cables, cable covers, labels, poster, target pictogram, floor marker, station card, quick guide, paper sheets, test card   |                |
| A6  | Students and codes loaded for the center (import dry run checked)                                                                                                            |                |
| A7  | Staff accounts created with the right roles; Center Lead MFA enrolled                                                                                                        |                |
| A8  | Consent references recorded for every active student, or BKL's written decision that the consent gate is off for this center (`docs/privacy/consent-reference-procedure.md`) |                |
| A9  | Support contacts printed on the station card                                                                                                                                 |                |

## B. On site

| #   | Check                                                                                                                 | Initials, date |
| --- | --------------------------------------------------------------------------------------------------------------------- | -------------- |
| B1  | PC set-up done and hardening checklist passed for each station PC (`hardening-checklist.md`; deviations listed below) |                |
| B2  | Clock and time zone (Dhaka) right; clock difference within 60 s                                                       |                |
| B3  | Browser current; kiosk launch with fixed profile, no private mode                                                     |                |
| B4  | UPS self-test passed; PC and router on battery outlets                                                                |                |
| B5  | Scanner test in station settings passes for the test card and sample codes                                            |                |
| B6  | Position: scan point height ______ mm (inside 510-915); counter ______ cm; screen faces away from entrance            |                |
| B7  | Labels on PC and scanner; poster at child eye level; target and floor (or desk) marker from `print/` in place         |                |
| B8  | Staff screen placed away from the entrance; sign-out and screen lock shown to staff                                   |                |
| B9  | Station enrolled (`enrolment.md`); "Permanent storage: granted"                                                       |                |

## C. Commissioning tests

Use a commissioning test student created for this purpose (for example short name "TEST"),
never a real child's code.

| #   | Test                | Expected                                                                                                                                             | Pass | Initials |
| --- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | -------- |
| C1  | Readiness           | Test card: "Verified with the test card at {time}"; **Stations** "Test card scanned"                                                                 | [ ]  |          |
| C2  | Known code check-in | "Welcome! You're checked in" with the short name (if the center uses short-name mode), sound heard; **Today** lists the student                      | [ ]  |          |
| C3  | Duplicate absorbed  | Same code again at once: "You already scanned"; still one visit                                                                                      | [ ]  |          |
| C4  | Check-out           | Same code after the arrival guard (5 min _(setting)_): "See you next time!"; duration shown on the staff screen only, not on the station             | [ ]  |          |
| C5  | Unknown code        | A code not in the system: "Please ask your teacher" (amber, no red); listed under **Needs attention** and in **Rejected scans** with the code masked | [ ]  |          |
| C6  | Worn sheets / cards | Five worn or creased samples read at the first or second attempt                                                                                     | [ ]  |          |
| C7  | Restart             | Restart the PC: back to "Show your code here" without keyboard action                                                                                | [ ]  |          |
| C8  | Power cut           | Switch off at the wall for 2 minutes with the UPS: station keeps working, or returns by itself after power returns                                   | [ ]  |          |
| C9  | Internet loss       | Disconnect: "Saved on station" mark; scans accepted; reconnect: "All scans sent" within a minute; visits appear on **Today**                         | [ ]  |          |
| C10 | Correction          | Add a missed visit with a reason; the visit history shows the original and the correction                                                            | [ ]  |          |
| C11 | Role limits         | Center Staff account cannot open **Users and roles** or export; Center Lead export asks for MFA                                                      | [ ]  |          |
| C12 | Fallback drill      | Three test arrivals on a paper sheet; back-entered under **Paper sheets**; no duplicates; sheet closed                                               | [ ]  |          |
| C13 | Backup and restore  | Confirmed by Nimikh operations that a restore drill has passed for the environment (`docs/ops/restore/`) - once per environment, not per center      | [ ]  |          |

## D. Handover

| #   | Check                                                                                                                                                                   | Initials, date |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| D1  | Test visits voided with reason "Other" and note "Commissioning test" (records are never deleted; the audit log keeps them); commissioning test student set to Withdrawn |                |
| D2  | Competence sign-off sheets complete for every staff member who will run sessions (`docs/user/competence-sign-off.md`)                                                   |                |
| D3  | Opening and closing check sheets, station card and quick guide left at the center                                                                                       |                |
| D4  | Go-live date confirmed: ______________                                                                                                                                  |                |
| D5  | On-site or remote support booked for the first day                                                                                                                      |                |

## Deviations accepted

| Item | Deviation | Risk | Accepted by (BKL name, date) |
| ---- | --------- | ---- | ---------------------------- |
|      |           |      |                              |

## Sign-off

Center owner / Center Lead: ______________________ Signature: ______________ Date: ______

Nimikh installer: ______________________ Signature: ______________ Date: ______

Copy sent to BKL operations on: ______________
