# Pilot: parallel paper record and reconciliation

Requirements: TEST-015, OPS-028, NFR-072, BIZ-001, BIZ-011; test cases TC-PIL-001, TC-PIL-002.
Source: DOC-026 (pilot at least one full calendar month alongside the paper record book; daily
5-minute check for the first two weeks, then weekly, plus a student-by-student month-end
reconciliation; target **zero unexplained mismatches**), DOC-038 UAT-05.

During the pilot the center keeps its paper record book exactly as before. The system is checked
against it; neither replaces the other until BKL signs the pilot exit (DOC-026).

## 1. The paper register (what staff write)

Keep the existing record book. If a center has no book, print this page per day:

|                 |                                       |
| --------------- | ------------------------------------- |
| Center          | ______________________ (code: ______) |
| Date            | ____ / ____ / ________                |
| Staff in charge | ______________________                |

| #   | Student name | Student number | Arrival (time) | Departure (time) | Initials | Note |
| --- | ------------ | -------------- | -------------- | ---------------- | -------- | ---- |
| 1   |              |                |                |                  |          |      |
| 2   |              |                |                |                  |          |      |
| ... |              |                |                |                  |          |      |

Rules for writers:

- One line per visit. A child who comes twice in a day gets two lines.
- Write the time from the wall clock or phone as you see it ("4:35 PM" or "16:35").
- Write the student number when you know it; the name alone is accepted.
- Never copy times from the system screen; the point is an independent record.
- If the child left and you did not see when, leave Departure empty and write "not seen" in Note.

## 2. Paper fallback sheet (scanner or station down)

When the station cannot record scans (power cut, scanner broken, station offline with storage
failure), staff switch to this sheet at once; it is later back-entered in the app (Paper back-entry,
correction reason **Paper record**).

|                                        |     |
| -------------------------------------- | --- |
| Center                                 |     |
| Date                                   |     |
| Incident start time / end time         |     |
| Cause (what stopped working)           |     |
| Staff in charge                        |     |
| Incident number (from the support log) |     |

| #   | Student name or number | Arrival | Departure | Initials |
| --- | ---------------------- | ------- | --------- | -------- |
| 1   |                        |         |           |          |
| ... |                        |         |           |          |

| Back-entered by | Date | All rows entered (tick) |
| --------------- | ---- | ----------------------- |
|                 |      | [ ]                     |

The rows on a fallback sheet also belong in the paper register for that day.

## 3. Transcribing for the tool

Type the register into a spreadsheet using
[pilot-paper-register-template.csv](pilot-paper-register-template.csv) (UTF-8; in Excel use
"CSV UTF-8" when saving, or Bangla names become "?"). Columns:

| Column           | Content                      | Accepted forms                                                    |
| ---------------- | ---------------------------- | ----------------------------------------------------------------- |
| `center_code`    | Center code                  | as printed in the app                                             |
| `date`           | Day of the visit             | `2026-12-01` or `01/12/2026` (day first)                          |
| `student_number` | Student number from the book | optional if the name is written                                   |
| `student_name`   | Name as written              | Bangla or English                                                 |
| `arrival`        | Arrival time                 | `16:35`, `4:35 PM`, `4.35 pm`, `৪:৩৫ PM` (Bangla digits accepted) |
| `departure`      | Departure time               | same; empty when not seen                                         |
| `initials`       | Writer's initials            | free text                                                         |
| `note`           | Note                         | free text, e.g. "paper fallback 3:25-3:40"                        |

The tool never guesses: a line it cannot read is reported with its line number and the run stops
with exit code 2.

## 4. Running the reconciliation

1. In the staff app open **Reports**, **Daily register**, choose the day (or the period) and export
   as CSV. Keep the file with the pilot records; it contains student names.
2. Run:

   ```bash
   node tools/pilot/src/cli.ts \
     --paper paper-2026-12.csv \
     --system DEMO_daily-register_2026-12-01.csv --system DEMO_daily-register_2026-12-02.csv \
     --out reconciliation-2026-12-02
   ```

   Keep the file names the app gives (`<CENTER>_daily-register_<YYYY-MM-DD>.csv`): the tool reads
   the center and the day from them. A day with no visit at all (scanner down all day) exports a
   file with only the header line; it is still needed, and every paper row of that day is then
   reported as `missing_in_system`. Supply **one export for every day on the paper** and each
   export once: a paper day without its export, the same export twice, or exports of two centers
   in one run are input problems (exit 2), never silently skipped.

   Options: `--tolerance-min 10` (minutes two times may differ and still agree; provisional,
   OQ-044), `--presence-only` (when BKL reduces the paper book to presence only), `--explained
<earlier mismatches.csv>` (carry explanations forward), `--pairing-window-min 120`, `--center
<CODE>` (only when the export files were renamed and the paper book lists more than one center),
   `--date <YYYY-MM-DD>` (the day of a renamed header-only export).

3. Read `reconciliation-summary.md`. The terminal shows counts only, never names.
4. Open `mismatches.csv`. For each line find the cause and fill in `explanation`, `resolved_by` and
   `resolved_on`:

   | Mismatch type                                     | Usual causes                                            | What to do                                                          |
   | ------------------------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------- |
   | `missing_in_system`                               | missed scan; scanner down; child used a sibling's sheet | correct in the app (add the visit with reason) or explain           |
   | `missing_on_paper`                                | writer missed the child; wrong code scanned (sibling)   | check the child was there; fix the paper or move the visit (UAT-03) |
   | `voided_in_system`                                | the visit was voided by a correction                    | check the correction was right                                      |
   | `arrival_time_differs` / `departure_time_differs` | clock read late; paper written later; late sync         | explain; correct the system only if the system is wrong             |
   | `departure_missing_in_system`                     | child left without scanning out                         | add the departure (UAT-02) or mark it unknown                       |
   | `departure_missing_on_paper`                      | writer did not see the child leave                      | explain                                                             |
   | `duplicate_paper_row`                             | same child written twice                                | fix the paper copy                                                  |

5. Run the tool again with `--explained mismatches.csv` until it reports **zero unexplained
   mismatches** (exit code 0). Each mismatch keeps the same `mismatch_id` between runs, so
   explanations carry over.
6. File the summary, the explained mismatch list and the paper scan in the pilot evidence folder.

## 5. Schedule

| When                                    | Who                        | What                                                                                          |
| --------------------------------------- | -------------------------- | --------------------------------------------------------------------------------------------- |
| Daily, weeks 1-2 (5 minutes at day end) | Center Lead                | Export today's Daily register, run the tool, explain or correct every mismatch before leaving |
| Weekly, weeks 3-4 and after             | Center Lead with Nimikh QA | Run the tool for the week; review open explanations; record counts in the pilot log           |
| Month end                               | Center Lead, HQ observer   | Full month run plus UAT-05 (monthly summary vs paper, student by student)                     |
| Any day with a paper fallback sheet     | Center Lead                | Back-enter first, then reconcile                                                              |

## 6. Pilot log (one row per run)

| Date / period | Paper visits | System visits | Agree | Mismatches | Unexplained | Corrections made | Run by |
| ------------- | ------------ | ------------- | ----- | ---------- | ----------- | ---------------- | ------ |
|               |              |               |       |            |             |                  |        |

The numbers come from the tool's summary. Pilot exit needs zero unexplained mismatches across the
whole pilot month (DOC-026); thresholds for timing differences are set by BKL after week 1
(OQ-044).

## 7. Data handling

The paper register, its transcription, exports and the tool's output contain children's names.
Keep them on BKL devices or the agreed pilot folder, never in e-mail or chat; delete working copies
when the pilot evidence is filed (DOC-017 retention). The tool runs locally and sends nothing
anywhere.
