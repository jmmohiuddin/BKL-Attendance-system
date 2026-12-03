# Database integrity and capacity review (WP-E1)

Review of migrations 0001-0020 (plus the read paths added up to 0060) and of the hot queries in
`modules/attendance` and `modules/students`. The question is whether PostgreSQL 16 holds the BKL
pilot-to-scale workload: **25 centers × 300 students × about 2.5 scans per visit × 3 years online**
(DOC-039 H-6).

Requirements: DATA-011 (integrity constraints), OPS-003 (safe migrations) and NFR-066 (scaling triggers).
Test cases: TC-DUP-005, TC-INT-003, TC-NFR-029, TC-OPS-003. Supporting requirements: NFR-005 and
NFR-008 (index plan), NFR-004, NFR-009, NFR-010, DATA-012, DATA-013 and OPS-021.

Status: measured on synthetic data, 2026-12-03. NFR-066 thresholds are **Proposed - awaiting BKL
approval**; the measurements do not depend on them.

## 1. Summary

| #   | Finding                                                                                                                                                                         | Severity                     | Action                                                                |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- | --------------------------------------------------------------------- |
| F-1 | Every scan reads and sorts **all** of the student's past sessions to lock the last Closed one                                                                                   | Medium (grows per student)   | **Fixed:** migration `0080_session_last_closed_idx.sql`               |
| F-2 | `outbox` grows without bound (no consumer, no retention). At 3 years it is the second-largest table (6.2 GB), and `/ops/status` and `/ops/metrics` count it in full (1.3 s p95) | High for ops endpoints; disk | Not an index problem. Recommendation for the API-016 / ops owner (§5) |
| F-3 | The global audit-chain advisory lock serialises scan transactions: 20 simultaneous scans gave p95 299 ms                                                                        | Medium (peak bursts only)    | Recorded. Re-measure with the realistic H-2 spread; options in §5     |
| F-4 | `raw_scan_event.attendance_event_id` (FK) has no index                                                                                                                          | Low today (no deletes)       | Deferred until attendance archive/purge is approved (CNF-27, OQ-016)  |
| F-5 | Retention "count only" of `attendance_event` older than N years scans the table (no `effective_time` index)                                                                     | Low (monthly job)            | Deferred together with F-4                                            |

All 17 hot attendance/student queries pass their p95 targets at 3-year volume. Their worst p95 was
29 ms (needs-review queue), against targets of 50 ms to 10 s. Only the outbox count fails (F-2).
The DATA-011 constraints are all present and are proven by tests (§3).

## 2. Method and data

- **Data:** `node tools/testdata/src/cli.ts generate --scenario capacity --seed capacity-2026 --as-of 2026-12-01`
  into the scratch database `bkl_scratch_qa_capacity`. The data set has:
  - 25 centers, 7,500 students and 50,000 credentials (including retired and revoked ones), with 35 stations
  - **8,951,446 raw scans over 939 attendance days** (36 months, Fridays closed)
  - 3,467,465 sessions (69,507 incomplete, i.e. a missing departure) and 6,865,423 attendance events
  - 6,934,930 outbox rows
  - 18.4 GB database in total

  Behaviour follows the DOC-039 model:
  - 50% of students attend on a given day
  - 2.5 raw scans per visit (repeats inside the guards)
  - 30% of arrivals fall in the busiest 15 minutes
  - 2% of departures are missing, and 0.5% of scans are unknown codes

  Generation took 30 min (bulk SQL, one transaction per center-month).

- **Queries:** `node tools/testdata/src/cli.ts capacity --runs 30`.
  - It runs `EXPLAIN (ANALYZE, BUFFERS)` and 30 timed executions of each query.
  - Queries run **as `bkl_app` under row-level security** with a one-center scope, as the API does. The ops queries use the system scope.
  - Locking queries run in a rolled-back transaction.
  - The SQL is copied from the module code, and `Q18` imports the ops SQL directly. `tools/testdata/src/capacity.ts` names the source of every query.
- **Server:** a local PostgreSQL 16 with default settings (shared_buffers 128 MB) and a shared developer container.
  - Absolute timings are pessimistic for buffer hits and optimistic for disk.
  - The **buffer counts** are the stable evidence.

## 3. Integrity constraints (DATA-011, TC-INT-003, TC-DUP-005)

| DATA-011 rule                           | Where (migration)                                                                  | Proof                                                                                                               |
| --------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| One Open session per student per center | `attendance_session_one_open` partial UNIQUE (0003)                                | `integrity.test.ts` (generated rows → 23505); `constraints.test.ts`; concurrent scans in `scans.test.ts` TC-DUP-005 |
| Departure after arrival                 | CHECK `attendance_session_departure_after_arrival` (0003)                          | `integrity.test.ts` (23514); `constraints.test.ts`                                                                  |
| UNIQUE event ID                         | `raw_scan_event` PK = station `event_id`; `attendance_event.scan_id` UNIQUE (0003) | `integrity.test.ts` (both 23505); idempotent retries TC-DUP-004 in `scans.test.ts`                                  |
| UNIQUE credential value                 | `scan_credential_value_hash_key` UNIQUE on HMAC value hash, for all time (0002)    | `integrity.test.ts` (23505)                                                                                         |
| One active assignment per credential    | `credential_assignment_no_overlap` EXCLUDE USING gist (0002)                       | `integrity.test.ts` (23P01)                                                                                         |

The other constraints and guards reviewed are all in place:

- **Assignments:**
  - `sca_one_open_per_student` and `sca_no_overlap` (one center at a time)
  - `role_assignment_no_overlap`
  - `enrollment_one_active`
  - `center_test_card_one_current`
  - `roster_secret_one_current`
- **Session shape:**
  - `departure_pair` (departure event and time together)
  - `closed_has_departure` and `open_no_departure`
  - duration only when Closed, and > 0
  - the `departure_unknown` ⇒ incomplete/voided rule (0010)
  - `raw_scan_event`: an outcome of arrival/departure ⇔ an attendance event
- **Ledgers (DATA-012):** triggers reject UPDATE/DELETE/TRUNCATE on raw scans, attendance events (status only), audit and configuration. Covered by `constraints.test.ts`.
- **Center scoping (DATA-013):** `center_id` and RLS on every business table. Covered by `constraints.test.ts` and the RLS tests.

Gaps found: **none** against DATA-011. Two observations (no change, by design):

- `raw_scan_event (device_id, sequence)` is indexed but **not unique**. Stations may reset their counter (re-pairing, cleared storage). Gaps and duplicates are detected by reconciliation (OPS-021) instead. Making it UNIQUE would reject genuine scans after a reset.
- The generated history itself satisfies every rule:
  - `generate.test.ts` finds no duplicate open sessions, no departures before arrivals and no wrong durations
  - every accepted scan has its attendance event
  - every incomplete session is flagged needs-review
  - the audit hash chain verifies

## 4. Hot queries at 3-year volume (NFR-004, NFR-005, NFR-008, NFR-009, TC-NFR-029)

After migration 0080 (`capacity --runs 30`, all as `bkl_app` with RLS):

| ID  | Query                                                      | Requirement      | p50 ms | p95 ms | p99 ms | Target p95 | Result   |
| --- | ---------------------------------------------------------- | ---------------- | -----: | -----: | -----: | ---------: | -------- |
| Q01 | Scan: credential lookup by value hash                      | NFR-005, NFR-004 |    0.2 |    0.7 |    1.0 |         50 | pass     |
| Q02 | Scan: student facts                                        | NFR-005, NFR-004 |    0.5 |    2.3 |    2.9 |         50 | pass     |
| Q03 | Scan: lock the Open session                                | NFR-004          |    0.3 |    0.8 |    5.8 |         50 | pass     |
| Q04 | Scan: lock the last Closed session (F-1)                   | NFR-004          |    0.3 |    2.1 |    2.2 |         50 | pass     |
| Q05 | Scan: today's visit count                                  | NFR-004          |    0.2 |    0.7 |    2.2 |         50 | pass     |
| Q06 | Scan: later scan exists (out-of-order, BR-ATT-032)         | NFR-004          |    0.2 |    0.5 |    0.5 |         50 | pass     |
| Q07 | Present list                                               | NFR-003          |    1.0 |    1.9 |    2.7 |        200 | pass     |
| Q08 | Sessions of the busiest day (first page)                   | NFR-003          |    2.0 |    4.8 |    5.0 |        200 | pass     |
| Q09 | Raw scan log of one day (first page)                       | NFR-003          |    1.2 |    5.0 |    8.2 |        200 | pass     |
| Q10 | Needs-review queue (2,762 unresolved in the sample center) | NFR-003, FR-056  |   18.3 |   29.0 |   29.6 |        200 | pass     |
| Q11 | Student history, 12 months                                 | NFR-008          |    3.5 |    4.9 |    5.0 |      2,000 | pass     |
| Q12 | Monthly attendance of one center (report input)            | NFR-009          |    3.8 |    6.1 |    6.5 |     10,000 | pass     |
| Q13 | Student search by name fragment (Bangla term)              | NFR-005, UX-013  |    2.0 |    5.1 |    6.8 |      1,000 | pass     |
| Q14 | Day close sweep                                            | FR-054           |    0.2 |    0.4 |    0.4 |        200 | pass     |
| Q15 | Daily station reconciliation, one device-day               | OPS-021          |    0.7 |    0.9 |    1.1 |      1,000 | pass     |
| Q16 | Audit viewer, latest of a center                           | FR-102           |    0.2 |    0.4 |    0.5 |        200 | pass     |
| Q17 | Raw scans of one student, 12 months                        | NFR-008          |    1.6 |    2.0 |    6.1 |      2,000 | pass     |
| Q18 | Ops metrics: 24 h capture-to-record latency (every scrape) | NFR-066          |    0.7 |    0.8 |    1.4 |        200 | pass     |
| Q19 | Ops status/metrics: undelivered outbox count (F-2)         | NFR-066          |  1,143 |  1,326 |  1,394 |        200 | **FAIL** |

How each plan scales:

- **NFR-005:** the credential lookup is one unique-index probe over 50,000 credentials (40 buffers including the assignment sub-plan).
- **NFR-008 (12-month history):**
  - Q11 reads `attendance_session_student_center_date_idx` (0050) and 163 sessions, then two PK probes per session: 1,950 buffers in 3.4 ms.
  - Q17 uses `raw_scan_event_student_center_time_idx` (0010).

  Both are bounded by one student's history, not the table size.

- **NFR-009 (monthly report):** a bitmap scan of one center-month on `attendance_session_center_date_idx` reads 3,754 sessions and 124 buffers in 4.1 ms.
- **Name search:** the search is center-scoped first. It reads the center's 300 active assignments and probes the students, so the trigram indexes (0002) are not needed at 300 students per center. They matter for HQ-wide search across centers.

### F-1: last Closed session lock (fixed by 0080)

`ingestion.ts` locks the student's last Closed session on every eligible scan (the P2 "checked out
today" rule; `sync.ts` reads the same row across midnight). The query is:

```sql
SELECT … FROM attendance_session s
 WHERE s.student_id = $1 AND s.center_id = $2 AND s.state = 'closed'
 ORDER BY s.departure_time DESC, s.session_id DESC LIMIT 1 FOR UPDATE
```

Before 0080, the only index on (student, center) was ordered by `business_date`. The plan read every
past session of the student and sorted them, inside the scan transaction, while holding row locks.
The cost grows by about 150 heap pages per student per year:

```text
Limit (actual time=5.273..5.274 rows=1 loops=1)
  Buffers: shared hit=2 read=530 dirtied=1
  ->  LockRows
        ->  Sort  Sort Key: departure_time DESC, session_id DESC   Sort Method: quicksort  Memory: 140kB
              ->  Index Scan using attendance_session_student_center_date_idx on attendance_session s
                    (actual time=0.318..5.077 rows=509 loops=1)
                    Filter: (state = 'closed') …   Rows Removed by Filter: 10
                    Buffers: shared read=530
Execution Time: 5.293 ms
```

After `0080_session_last_closed_idx.sql`, which creates the partial index
`(student_id, center_id, departure_time DESC, session_id DESC) WHERE state = 'closed'` CONCURRENTLY:

```text
Limit (actual time=0.103..0.104 rows=1 loops=1)
  Buffers: shared hit=4 read=3 dirtied=1
  ->  LockRows
        ->  Index Scan using attendance_session_last_closed_idx on attendance_session s
              (actual time=0.070..0.070 rows=1 loops=1)
              Buffers: shared hit=2 read=3
Execution Time: 0.118 ms
```

The effect at 3 years:

- buffers per scan drop from **532 to 7**, and execution time from 5.3 ms to 0.12 ms (cold), with no sort
- the timed p95 dropped from 3.5-6.8 ms to 2.1 ms
- cost: **250 MB** of index at 3 years (+9.5% on `attendance_session`) and one extra index entry per closed session
- build: 3.6 s on 3.47 M sessions, CONCURRENTLY, so writes continue

The plan is pinned by `TC-NFR-029` in `tools/testdata/src/integrity.test.ts`.

A second candidate was measured and **rejected**: a plain `raw_scan_event (recorded_at)` index for
the metrics endpoint. With current statistics, the real metrics query joins `center` first and
probes the existing `(center_id, recorded_at)` index once per center (0.8 ms p95, Q18). The
improvement seen on a stale-statistics, unjoined variant did not hold for the code as written, so no
migration was added. On the same grounds no index was added for F-4/F-5.

## 5. Findings without a migration

**F-2: outbox without consumer or retention (NFR-066, API-016).**

- Every session open, close and correction appends an outbox row (`attendance/repo.ts`). Nothing marks rows delivered or removes them.
- At 3 years the outbox holds 6.93 M rows: **5.4 GB of heap + 0.8 GB of indexes**, more than `attendance_event` and almost as much as `raw_scan_event`.
- `/ops/status` and `/ops/metrics` run `count(*) … WHERE delivered_at IS NULL` on every call. The partial index cannot help when every row qualifies: a parallel seq scan reads 693,493 buffers, taking **1.3 s p95** (Q19) and about 14 s cold.

  ```text
  Finalize Aggregate (actual time=13919.268..13920.908 rows=1 loops=1)
    ->  Gather  Workers Launched: 2   Buffers: shared read=693493
          ->  Parallel Seq Scan on outbox (rows=2311643 loops=3)  Filter: (delivered_at IS NULL) …
  Execution Time: 13935.192 ms
  ```

Recommendation (owner: integration/ops, not an index change):

- (a) until a consumer exists, either do not write outbox rows or purge them after N days through the retention framework (`privacy/policies.ts`);
- (b) report the backlog from `pg_class.reltuples` or a bounded `count(*) … LIMIT 10001`, not an exact count;
- (c) once a consumer exists, delete delivered rows in batches.

The trigger to watch is an outbox backlog older than 24 h.

**F-3: audit hash-chain lock under bursts (NFR-003, NFR-010).**

- Every scan writes `scan.recorded` to `audit_event` under the transaction-scoped advisory lock `AUDIT_CHAIN_LOCK` (`core/audit/writer.ts`), held until commit. Scan transactions therefore commit one at a time across **all** centers.
- With 20 arrivals posted at the same instant (`burst --window-s 0`, small data set, real API), latency was p50 280 ms, **p95 299 ms**, p99 301 ms, against NFR-003's p95 ≤ 200 ms. The DOC-039 H-2 workload spreads 20 arrivals over 10 minutes per center, which is far below this.
- NFR-010 (30 scans/s sustained) needs a commit-path time per scan below about 30 ms, including the audit append.

Options if a soak test (TC-PERF-008) confirms it:

- keep the lock but shorten the critical section: the display is already computed before the append (`ingestion.ts`);
- move the chain to per-center chains;
- or append the chain asynchronously from a queue.

DATA-012 and SEC audit requirements must still hold. This review proposes no schema change.

**F-4 / F-5: archive/purge paths (DATA, OQ-016).** The retention job only counts old attendance
(archive not approved, CNF-27).

- If purge is approved, `raw_scan_event.attendance_event_id` needs an index. Otherwise every deleted attendance event triggers a FK check that scans 9 M raw scans.
- The count of `attendance_event.effective_time < cutoff` is a full scan (1.2 GB at 3 years). That is acceptable for a monthly job today. Add `attendance_event (effective_time)` together with the purge.

## 6. Three-year projection and H-5

| Table (36 months, 25 centers)  | Rows   | Heap   | Indexes | Total       |
| ------------------------------ | ------ | ------ | ------- | ----------- |
| raw_scan_event                 | 8.95 M | 2.6 GB | 4.6 GB  | 7.1 GB      |
| outbox (F-2)                   | 6.93 M | 5.4 GB | 0.8 GB  | 6.2 GB      |
| attendance_session (with 0080) | 3.47 M | 0.8 GB | 1.8 GB  | 2.6 GB      |
| attendance_event               | 6.87 M | 1.2 GB | 1.2 GB  | 2.4 GB      |
| everything else                |        |        |         | < 0.1 GB    |
| **database**                   |        |        |         | **18.4 GB** |

Not included: the per-scan `audit_event` rows that the real API writes (about one per raw scan, so
about 9 M rows). By row width this is roughly 4-6 GB more; the history generator writes audit only
for the small scenarios. Planning figures:

| Scenario                  | Estimate                                                                                                |
| ------------------------- | ------------------------------------------------------------------------------------------------------- |
| 25 centers, 3 years       | **about 23 GB**, or about 17 GB with F-2 fixed                                                          |
| 50 centers (H-5), 3 years | about 46 GB (linear: every hot query is center- or student-bounded, so latency is flat in center count) |
| Growth                    | about 6-8 GB per year per 25 centers                                                                    |

Backups (DOC-045) and restore drills should be sized from these figures.

## 7. Scaling triggers (NFR-066, TC-NFR-029)

NFR-066 (proposed): review capacity when any of these holds:

- p95 breaches its target for 2 weeks
- DB CPU exceeds 60% at peak
- the system reaches more than 100 centers

Monthly review procedure:

1. Run `capacity --runs 30` against a restored copy of production, or the `capacity` scenario on staging. Compare it with §4; any hot query over **50% of its target** is a warning.
2. Read `/ops/metrics`: `bkl_scan_latency_seconds` p95 per center (NFR-003), the undelivered outbox count (F-2) and the job backlog.
3. Check table and index growth against §6. More than 20% above the projection means re-checking the workload model with BKL (TEST-011: H-1 to H-6 are hypothetical until BKL gives volumes).
4. Evaluate the triggers with the same limits the tests use (`tools/testdata/src/scaling.ts`, `NFR_066_PROPOSED`): `capacity --cpu-peak <percent>` prints which triggers fire and which inputs were not measured; daily p95 breach runs come from monitoring and are judged with `evaluateScalingTriggers` (14 consecutive breach days per metric). An unmeasured input is recorded as such, never assumed fine. Tests asserting the limits carry the `Blocked - BKL decision pending` marker (TEST-002) until BKL approves them.
5. If a trigger fires, use this order of remedies: a missing index (expand-only, below); then tuning (shared_buffers, work_mem); then F-3 options; then partitioning of `raw_scan_event`/`audit_event` by month. Partitioning is not needed at 3 years and 25-50 centers.

## 8. Safe migrations (OPS-003, TC-OPS-003)

Expand-then-contract rules applied to this work package:

- **Expand only in 0080-0089 and 0180-0189:**
  - new indexes are built `CONCURRENTLY IF NOT EXISTS`, one statement per file with `-- migrate:no-transaction`;
  - new constraints are added `NOT VALID` and validated in a later file;
  - no DROP, RENAME, column type change or data rewrite.

  `integrity.test.ts` enforces this for every `008x` and `018x` file.

- **Every migration after the foundation is checked for backward compatibility** (`tools/testdata/src/migrations.test.ts`, TC-OPS-003): the files are applied one at a time to a blank database and, after each, no table or column may disappear or change type, no nullable column may become NOT NULL, and no NOT NULL column without a default may be added to an existing table. A deliberate contract step must carry a `-- migrate:contract <reason>` line and ship at least one release after its expand step.
- **The previous artifact starts against the new schema** (rollback RB-04). Review finding F-6: the runner and `/ready` used to refuse a database that held any migration unknown to the build, so redeploying the previous image after a migrating release failed at start-up (`server.ts` exits when the schema is not current). `schemaStatus` now treats versions newer than the build's last file as a later release (`ahead`) and serves; an unknown version inside the build's range, or an edited file, is still refused. Tested in `migrations.test.ts`.
- The previous release keeps working on the new schema, because an index changes no query result. Rolling back the app needs no schema rollback.
- If a `CREATE INDEX CONCURRENTLY` fails midway, it leaves an INVALID index, which `IF NOT EXISTS` would then skip. The runbook step is `DROP INDEX CONCURRENTLY <index>` (`attendance_session_last_closed_idx` for 0080, `attendance_session_center_arrival_idx` for 0180) and re-run the migration. Check with `SELECT indexrelid::regclass FROM pg_index WHERE NOT indisvalid`.
- Contract steps (dropping a superseded index or column) belong in a release **after** the one that stopped using it.

Process note:

- During this review, uncommitted migration `0040_corrections_audit.sql` changed after it had been applied to a scratch database, so the runner refused that database (checksum mismatch). This is expected before first commit.
- Once a migration has reached any shared environment (staging, pilot), it must never be edited (the runner enforces this).

## 8a. Addendum 2026-12-03: history list and search (Q20, Q21, migration 0180)

Requirements: NFR-003, NFR-008, TC-PERF-005, TC-STF-003. Details and API timings:
`docs/qa/performance-report.md` section 10.

The history list (`GET /history/sessions` without a student filter) and the history search were not
in the hot-query list above. They are now Q20 and Q21 in `tools/testdata/src/capacity.ts`.

- **Q20, newest page of a center over 12 months.** The old statement joined the student and both
  events for every session of the range (46,458 sessions of the busiest center at 3 years) and then
  sorted them for 51 rows: 945 ms on the 3-year data set (`bkl_scratch_qa_capacity`, as `bkl_app`
  with RLS). The new statement reads the 51 newest session ids of the center first and joins only
  those. Migration `0180_session_center_arrival_idx.sql` adds
  `attendance_session (center_id, arrival_time DESC, session_id DESC)`, which returns them in index
  order (0.7 ms, 804 buffers on the 12-month data set). Without 0180 the same statement takes an
  index-only scan of `attendance_session_center_date_arrival_idx` plus a sort of the keys: 60 ms at
  3 years. For a range that ends months in the past, the planner keeps that index-only plan
  (22 ms at 12 months, 6 months back).
- **Q21, search by worksheet code (and name or number).** The old statement tested every session of
  the range against an OR of the name, number and code conditions. The new one resolves the
  matching students first: trigram indexes for names, `student_number_lookup_idx`, and
  `scan_credential_value_hash_key` for the code. It then reads their sessions through
  `attendance_session_student_center_date_idx`. Measured: 23 ms at 3 years (cold cache), 1.7 ms at
  12 months (164 sessions).
- **Write cost of 0180.** One more btree entry per new session. The scan commit times in the
  performance report's section 10 were measured with 0180 applied. The index is 65 MB at 1.15
  million sessions; the existing `center_date_arrival` index is 111 MB.
- **Review fix (2026-12-03): code search scope.** Without a center filter, the code alternative of
  the search matched credential assignments of every visible center, so a user who is lead at one
  center and staff at another could find visits by a code of the center where they are staff
  (FR-041: code search is for lead roles). It is now limited to the centers where the caller holds
  `credentials.read` (`AND ca.center_id = ANY (...)`); Q21 and `history-explain.ts` carry the same
  predicate. Test: `history-query.test.ts` "lead at one center and staff at another".
- 0180 was not applied to `bkl_scratch_qa_capacity`, so Q20 there was measured without it. Re-run
  `capacity` after `migrate` to record Q20 with the index at 3 years.

## 9. Re-running

```sh
# 1. data (about 30 min, about 18 GB); the URL must carry an environment marker
node tools/testdata/src/cli.ts generate --scenario capacity --seed capacity-2026 --as-of 2026-12-01 \
  --database-url postgres://postgres@localhost:5432/bkl_scratch_qa_capacity
# 2. evidence
node tools/testdata/src/cli.ts capacity --runs 30 \
  --database-url postgres://postgres@localhost:5432/bkl_scratch_qa_capacity > capacity.md
# 3. API latency (needs the API on the same database with the pepper/key used for generation)
node tools/testdata/src/cli.ts burst --secrets <out>/secrets-TAG.json --api-url http://localhost:3000 \
  --arrivals 20 --window-s 600
```

When the attendance or student SQL changes, update the copy in `tools/testdata/src/capacity.ts`. Each
query there names its source function. Then re-run steps 2 and 3.
