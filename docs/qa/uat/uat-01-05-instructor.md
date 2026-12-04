# UAT scripts: Instructor (UAT-01 to UAT-05)

Role: Instructor (owner-instructor or assistant), account role **Center Staff**. Source: DOC-038 §7.
Record per step: **P** pass, **F** fail, **B** blocked. Thresholds are provisional (OQ-044).
Screen names are the English UI labels; the Bangla script uses the Bangla UI labels.

---

## UAT-01 Run an afternoon session's check-ins

|               |                                                                                                         |
| ------------- | ------------------------------------------------------------------------------------------------------- |
| Requirements  | FR-036, FR-037, NFR-073                                                                                 |
| Environment   | Staging with the UAT data set, or a pilot center                                                        |
| Preconditions | Station enrolled and showing "Show your code here"; six test cards (including S-1003); tester signed in |

| #   | Action                                                                                          | Expected result                                                                                           | P/F/B | Notes |
| --- | ----------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ----- | ----- |
| 1   | Open **Today** at the start of class                                                            | Today shows "In the center now" and "Needs attention"; the data status says **Live**                      |       |       |
| 2   | Let six test students scan in at the station, one after another                                 | Each child sees the "You're in" screen; no time or other child's data on the station                      |       |       |
| 3   | Watch **In the center now**                                                                     | Each arrival appears within **5 s** of its scan; the present count rises to 6                             |       |       |
| 4   | Ask yourself: "Is student S-1003 here?" Use **Is this student here?** and type part of the name | The student is found and shown as present with the arrival time (12-hour, e.g. 4:35 PM) in **under 10 s** |       |       |
| 5   | Switch the language in the header and back                                                      | The screen changes language; the list stays; times show Bangla digits in Bangla                           |       |       |

Result: [ ] Pass [ ] Fail - Time taken: ____ - Difficulty (1-5): ____ - Comments:

---

## UAT-02 Fix a missed check-out

|               |                                                                |
| ------------- | -------------------------------------------------------------- |
| Requirements  | FR-046, FR-048, NFR-074                                        |
| Environment   | Staging                                                        |
| Preconditions | One student arrived and left without scanning out (open visit) |

| #   | Action                                                                        | Expected result                                                                                                                       | P/F/B | Notes |
| --- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ----- | ----- |
| 1   | Find the student who left without scanning out (Today, In the center now)     | The student is still listed as in the center                                                                                          |       |       |
| 2   | Open the visit and choose to add the departure; enter the time the child left | The time field accepts a 12-hour time; a time before the arrival is refused with a clear message                                      |       |       |
| 3   | Choose reason **Missed scan**; save                                           | Saved message; the child leaves "In the center now"; the visit is marked Corrected                                                    |       |       |
| 4   | Open **History** for the child and the visit                                  | Departure shows with reason, your name and the time of the change; the original "no departure" is still visible beside the correction |       |       |
| 5   | Count actions and time from step 2 to step 3                                  | About **30 s** and **5 actions or fewer**                                                                                             |       |       |

Result: [ ] Pass [ ] Fail - Time taken: ____ - Difficulty (1-5): ____ - Comments:

---

## UAT-03 Fix a wrong arrival (sibling's worksheet)

|               |                                                                                 |
| ------------- | ------------------------------------------------------------------------------- |
| Requirements  | FR-049, FR-050                                                                  |
| Environment   | Staging                                                                         |
| Preconditions | Child A scanned child B's (sibling's) worksheet: B shows an arrival, A does not |

| #   | Action                                                                  | Expected result                                                                                                                                                                    | P/F/B | Notes |
| --- | ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | ----- |
| 1   | Find the arrival recorded for the wrong child (B)                       | B's visit is found from Today or History                                                                                                                                           |       |       |
| 2   | Choose **Move to another student**, pick A, reason **Wrong sheet used** | The panel shows both names and the arrival time before you confirm                                                                                                                 |       |       |
| 3   | Confirm the move                                                        | B's visit is **Voided** with a link to the new visit; A has the arrival; if BKL's rules require approval, the change shows as waiting for approval and is not final until approved |       |       |
| 4   | Open History for A and for B                                            | Both show the correction with reason, actor, time and the original scan                                                                                                            |       |       |

Result: [ ] Pass [ ] Fail - Time taken: ____ - Difficulty (1-5): ____ - Comments:

---

## UAT-04 Find last week's attendance for a child

|              |                                            |
| ------------ | ------------------------------------------ |
| Requirements | FR-041, FR-042, FR-043                     |
| Environment  | Staging (UAT data has 3 months of history) |

| #   | Action                                                    | Expected result                                                                                                          | P/F/B | Notes |
| --- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ----- | ----- |
| 1   | Open **Students**; search the child by name **in Bangla** | The child is found                                                                                                       |       |       |
| 2   | Search the same child **in English**                      | The same child is found                                                                                                  |       |       |
| 3   | Open the child's history; filter to last week             | Visits with arrival, departure and duration (e.g. "1 h 07 min") are listed; times in the center's time zone (Asia/Dhaka) |       |       |
| 4   | Open a corrected visit                                    | The correction and the original evidence (scan) are shown side by side                                                   |       |       |

Result: [ ] Pass [ ] Fail - Time taken: ____ - Difficulty (1-5): ____ - Comments:

---

## UAT-05 Check last month's AB Report figures

|               |                                                                                                             |
| ------------- | ----------------------------------------------------------------------------------------------------------- |
| Requirements  | FR-088, BIZ-009, TC-PIL-002 (with TEST-015, TC-PIL-001)                                                     |
| Environment   | Pilot month end                                                                                             |
| Preconditions | The paper record book for the month is complete and transcribed with the template (pilot-paper-register.md) |

| #   | Action                                                                                                                                                   | Expected result                                                                                       | P/F/B | Notes |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ----- | ----- |
| 1   | Open **Reports**, choose **Monthly student summary** for last month; export as CSV or Excel                                                              | A file is produced; the name shows the center, the month and "provisional" if any visit is unresolved |       |       |
| 2   | Export the **Daily register** for every pilot day of the month                                                                                           | One file per day (or one for the month)                                                               |       |       |
| 3   | Run the reconciliation: `node tools/pilot/src/cli.ts --paper <transcribed paper> --system <daily register files> --out <folder>`                         | The tool prints counts and writes `reconciliation-summary.md` and `mismatches.csv`                    |       |       |
| 4   | For each mismatch, find the cause and write it in the `explanation` column; correct the system when it was wrong (UAT-02, UAT-03), never edit the export | Every mismatch has an explanation                                                                     |       |       |
| 5   | Run the tool again with `--explained mismatches.csv`                                                                                                     | **Zero unexplained mismatches** (exit code 0)                                                         |       |       |
| 6   | Compare each child's attended days in the monthly summary with the paper book                                                                            | Same number of attended days per child; unresolved visits listed separately                           |       |       |
| 7   | Open the CSV from step 1 in Microsoft Excel (double-click, no import wizard); check three Bangla names; save it as CSV UTF-8, close and open it again    | The Bangla names read correctly before and after saving; no garbled characters (FR-088 acceptance)    |       |       |

Result: [ ] Pass [ ] Fail - Time taken: ____ - Difficulty (1-5): ____ - Comments:
