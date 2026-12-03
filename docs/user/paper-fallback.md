# Paper fallback and back-entry

Requirements: OPS-016 (station card 6 steps, paper fallback sheet, back-entry within one working
day), FR-105 (back-entry as corrections with source "paper fallback" and the sheet number; the
tool checks existing records and asks keep or correct). Sources: Track 22 manual fallback
procedure, DOC-026 fallback ladder, DOC-027 s.8. Screens: **Corrections and approvals**,
**Paper sheets** (`apps/web/src/staff/features/paper`).

Status: procedure as built. The deadline "one working day" and the sheet keeping period are BKL
proposals (OQ-045; DOC-050 proposes 3 months for paper sheets) and are written here as proposals.

## 1. When to use paper

Follow the ladder from the top. Go down only when the step above does not work.

| Step | Situation                                                                                | What staff do                                                                      | Paper?         |
| ---- | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | -------------- |
| 1    | Internet gone, station still scans ("Saved on station" mark)                             | Keep scanning. Scans are sent later                                                | No             |
| 2    | Scanner does not read                                                                    | Tap the screen, scan the test card, check the cable, use the spare scanner         | No             |
| 3    | No spare scanner                                                                         | Staff add each arrival in **History**, **Add missed visit**, reason "Scanner down" | No (staff app) |
| 4    | Station PC unusable, power cut, or "Not saved" / "Scans cannot be saved on this station" | **Start the paper sheet** for every child from now on                              | Yes            |
| 5    | Staff app also unusable (no internet on any device)                                      | Paper sheet; enter it later                                                        | Yes            |

Also call support at step 2 if the problem lasts more than 5 minutes, and always at step 4.

## 2. The paper sheet

Keep at least two printed sheets in the fallback drawer (opening check OPN-07). One sheet per
center per day; start a new sheet each day.

Header (write once):

- Sheet number: ______ (letters, digits and . _ / - only, up to 40 characters, starts with a
  letter or digit, for example `DH01-2026-12-03-1`)
- Center: ______ Date: ______ Reason for paper: ______ Started at (time): ______
- Staff in charge (name): ______

Rows:

| Row | Student name | Student number (if used) | Arrival time | Departure time | Staff initials |
| --- | ------------ | ------------------------ | ------------ | -------------- | -------------- |
| 1   |              |                          |              |                |                |
| 2   |              |                          |              |                |                |
| ... |              |                          |              |                |                |

Rules for writing the sheet:

- Write the real time from a clock that is right. Do not round.
- If you did not see a child leave, leave the departure empty. Do not guess.
- One row per visit. A child who comes back later the same day gets a new row.
- Cross out mistakes with one line and initial them. Do not use correction fluid.
- The sheet contains children's names. Keep it in the drawer, not on the counter (SEC-043).

## 3. When the station works again

1. Open station settings and look at **Saved scans**. Wait for "All scans sent". Do not clear
   browser data, reinstall anything or remove the station unless support tells you to.
2. Scan the test card.
3. Children scan normally again. Do not ask children who are already on the paper sheet to scan
   now; their visit is entered from the sheet.

## 4. Entering the sheet (back-entry)

Who: anyone with corrections rights for the center (Center Staff propose, Center Lead and HQ).
When: within one working day _(proposal, BKL to confirm)_. Closing check CLS-03 reminds you.

1. **Corrections and approvals**, **Paper sheets**, **Register a paper sheet**. Enter the **Sheet
   number** exactly as written and the **Date on the sheet**. Press **Register sheet**.
2. Open the sheet. For each row on paper press **Add row** and enter the **Row number**, the
   student, the arrival time, the departure time (if written) and a note if needed.
3. Press **Check rows**. Nothing is saved yet ("Rows checked. Nothing was saved."). Each row shows
   what will happen:

   | Result                 | Meaning                                                                                 | What to do                                                                                           |
   | ---------------------- | --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
   | Will be added          | No record exists; the row becomes a visit                                               | Nothing                                                                                              |
   | Choose keep or correct | The student already has a record at this time (for example a scan saved on the station) | Compare. **Keep the existing record** if the scan is right, or **Correct it with the sheet's times** |
   | Already entered        | This row number was entered before                                                      | Nothing; it is not entered twice                                                                     |
   | Sent for approval      | Your role may only propose this change                                                  | A Center Lead approves under **Approvals**                                                           |
   | Not entered            | The row cannot be used (for example departure before arrival)                           | Fix the row and check again                                                                          |

4. Press **Save rows ({n})**. The result shows "Added", "Existing record kept", "Existing record
   corrected" or "Sent for approval".
5. When every row is entered, press **Close sheet**. No more rows can be added. Rows not saved are
   lost when you close.

Every row saved is a correction with source "paper fallback" and the sheet number. The history of
each visit shows the sheet number, who entered it and when. Original scans are never changed.

## 5. Keeping the sheet

- Write the sheet number on the paper if it is not there yet, and "Entered on {date} by
  {initials}".
- Keep the sheet in the center's locked file for the period BKL sets (proposal: 3 months, DOC-050
  s.15), then shred it.
- The Center Lead checks at month end that every paper sheet of the month is **Closed**.

## 6. Rehearsal

Each center rehearses the paper fallback once before go-live (competence sign-off, item C7) and
then at least once per term _(proposal)_.
