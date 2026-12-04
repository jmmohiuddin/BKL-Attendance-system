# Reports: user guide

Requirements (user view): FR-084..FR-090, BIZ-009, DEC-022 pilot reporting set. Screens:
**Reports** (`apps/web/src/staff/features/reports`). Labels from
`packages/contracts/src/i18n/en-staff-reports.ts`.

## 1. Who sees which report

| Report                      | What it shows                                                                                                            | Center Staff | Center Lead         | HQ Administrator |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ------------ | ------------------- | ---------------- |
| **Daily register**          | Every visit of one day with times, time at center, status and source. Visits and unique students are counted separately  | View, print  | View, print, export | All centers      |
| **Unresolved visits**       | Visits without a departure or that need review, oldest first, with waiting time                                          |              | View, print, export | All centers      |
| **Corrections log**         | Every correction in a period: before and after, who, reason, approval                                                    |              | View, print, export | All centers      |
| **Rejected scans**          | Refused scans: unknown, blocked or inactive codes, other center. Codes are masked                                        |              | View, print, export | All centers      |
| **Monthly student summary** | Per student: attended days, visits, total time from complete visits, unresolved visits. Helps fill the AB Report by hand |              | View, print, export | All centers      |
| **Changed after reporting** | Every change made to a month after it was locked                                                                         |              | View, print, export | All centers      |

HQ Viewers see aggregate figures only. Head-office totals per center are not part of this phase
(FR-091 deferred).

## 1.1 Which center a report is for (FR-070)

Every report, print view and export is for the center selected in the header (**Center**). If you
work at more than one center, choose the center first (see `staff-manual-en.md` s.2.1). The print
view shows "Center: {name} ({code})" and the exported file name starts with the center code. A
report never mixes two centers. To compare centers, run the report once per center.

## 2. Reading a report

- **Provisional** means figures can still change (visits still need review, corrections wait for
  approval, or the month has not ended). **Final** means nothing is waiting.
- Time at center is in whole minutes, rounded down, and only for complete visits. "- no data" is
  not the same as 0 min.
- Monthly summary: "Visits without a recorded departure count as attended days." _(setting
  summary_incomplete_counts_as_attended, OQ-020)_. The report says which rule is in force.
- Each monthly summary has a revision number. **Recalculate now** makes a new revision if anything
  changed. Older revisions stay readable.
- "What the words in this report mean" explains statuses, sources and marks.

## 3. Printing

**Print view** shows the center, the period, the time printed and a line "Checked by (name and
signature):". Long reports show the first rows only; export the file for every row. Printed
reports contain children's names: do not leave them on the counter (SEC-043).

## 4. Exporting a file

1. Open the report and set the filters (**Show report**).
2. **Export**, choose **File type**: "CSV (UTF-8, opens in Excel)" or "Excel workbook (.xlsx)".
3. **Make the file**, then **Download {name}**.

- Exports need two-step sign-in. If you signed in without the code, sign out and in again with it.
- Every export is recorded with your name, the time, the report, the filters and the number of
  rows.
- The download link stops working after 24 hours _(setting export_link_ttl_h)_. **My exports**
  lists your files and when they expire.
- The file contains student names. Keep it safe and delete it when you are done.

## 5. Month end and the AB Report (Center Lead)

1. **Corrections and approvals**, **Review queue**: resolve every visit. **Approvals**: decide
   every waiting change.
2. **Reports**, **Unresolved visits** for the month: "No visits need review."
3. **Reports**, **Monthly student summary**, the month: check it says **Final**. Export or print.
4. Fill in the AB Report by hand from the summary (the system does not connect to IMS).
5. **Corrections and approvals**, **Reporting months**, **Lock {month}**.
6. Later changes to that month are listed in **Changed after reporting**; tell HQ if an AB Report
   must be amended.
