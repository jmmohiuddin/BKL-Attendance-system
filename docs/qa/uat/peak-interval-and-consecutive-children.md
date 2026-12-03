# Peak interval between children and 30 consecutive children

Requirements: NFR-072 (interval between children at peak, median <= 5 s, after the pilot, validated
by pilot video timing; P1P); test case TC-HW-006 (DOC-043 Phase D, D2: 30 different test codes in
a row, 30 correct outcomes, no merge or drop). Thresholds are **provisional** until BKL sets them
after the pilot baseline (OQ-044). Any read that records the wrong child is a severity-1 defect
(DOC-043, DOC-047), whatever the timing.

## 1. What is timed

- **Bench run (TC-HW-006):** on the HIL bench (DOC-035: 30 fps camera, approved scanner and
  settings), 30 different synthetic test codes are shown one after the other by children or staff
  simulating them. One run = one continuous queue.
- **Pilot peak (NFR-072):** at a pilot center, the busiest 15 minutes of arrival on at least three
  different days, filmed so that the scan window and the child screen are both visible. Film only
  with BKL's and the parents' agreement under BKL's pilot data rules; the timing sheet holds no
  names, and the video is kept and deleted as those rules say.

## 2. Transcribing the video

Fill one row per child in [peak-interval-template.csv](peak-interval-template.csv):

| Column       | Value                                                                                     |
| ------------ | ----------------------------------------------------------------------------------------- |
| `run`        | A name for the queue, e.g. `bench-2026-12-05-a` or `DEMO-peak-2026-12-08`                 |
| `child_seq`  | 1, 2, 3, ... in the order the children reached the scanner                                |
| `code_shown` | Video time when the code entered the scan window: seconds (`83.4`) or `m:ss.s` (`1:23.4`) |
| `outcome`    | `ok`, `no_read`, `wrong_student`, `merged`, `dropped` or `rescan` (see below)             |
| `note`       | Optional, no names                                                                        |

Outcomes: `ok` = the child screen showed the right child's result once; `no_read` = nothing
happened and the child moved on; `rescan` = the child had to show the code again; `merged` = two
children produced one result; `dropped` = a read did not reach the screen; `wrong_student` = the
result belonged to another child (severity 1).

The interval of a child is the time from the previous child's `code_shown` to this child's, so slow
reads, rescans and confusion all count.

## 3. Running the check

```bash
node tools/pilot/src/interval-cli.ts --sheet timing.csv [--median-max-s 5] [--children 30]
```

The tool prints per-run counts, the median, 90th percentile and longest interval, and two verdicts:

- `nfr072`: the median over every timed interval is within the target (null if nothing timed);
- `tcHw006`: every run of at least 30 children had only `ok` outcomes (null if no run was that
  long).

Exit 0: pass; 1: a verdict failed or a wrong-student read was recorded; 2: the sheet has errors
(reported by line, never guessed). Attach the sheet, the tool output and the video reference to
the bench sheet (TC-HW-006) or the pilot log (NFR-072).
