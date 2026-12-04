# Performance and load test report (WP-G3)

Status: lab run on a development container. These numbers are **not** production or staging
evidence. DOC-039 §10/§11 entry criteria (staging sized like production, D-6 at 3 years for 50
centers, load generators in a nearby region and in Bangladesh) are **not met**, so no threshold in
this report is claimed as passed for production. The report records what the current build does on
this machine and where it breaks first.

Requirements: NFR-001..NFR-010, NFR-063, TEST-006 (performance part), TC-PERF-001..008,
TC-NFR-002/003/010, TC-STF-002..004, TC-PIL-003 (lab precursor only).

## 1. Run facts

| Item           | Value                                                                                                                                                                                                                                        |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Run date       | 2026-12-03, 16:30-16:55 UTC (load), 17:00-17:10 UTC (station run)                                                                                                                                                                            |
| Build          | git `f48e2c8` working tree (with this package's hub and audit fixes), `apps/api/dist/server.js` built 16:25 UTC, run with `node dist/server.js`, jobs enabled, log level warn                                                                |
| Machine        | 4 vCPU Intel Xeon 2.30 GHz, 16 GB RAM, shared container; Node v22.23.5                                                                                                                                                                       |
| Database       | PostgreSQL 16 on the same host, default configuration (`shared_buffers` 128 MB, no `pg_stat_statements`), API pool max 20, connect timeout 10 s, statement timeout 30 s                                                                      |
| Load generator | same host as API and database (`tools/perf`, Node `worker_threads`, `fetch` and `node:http`): it competes for the same 4 CPUs, so every latency here is pessimistic for the server and optimistic for the network (no WAN leg, T4 = 0)       |
| Data           | `tools/testdata` scenario `large`, tag PRF, scratch DB `bkl_prf_perf_scratch`: 25 centers, 7,500 students, 50,000 credentials, 2,979,350 raw scans, 1,153,677 sessions, 313 business days (about 12 months). Generation took about 8 minutes |
| Stations       | 25 (one per center), enrolled through the real API: HQ administrator `POST /devices/enrolment`, public redeem, first heartbeat                                                                                                               |
| Staff sessions | real sign-in with password + TOTP MFA, session cookie, CSRF header                                                                                                                                                                           |
| k6 / Locust    | not installed; not needed. The Node harness drives the scan API with unique event IDs and `Idempotency-Key` headers and opens real SSE clients (DOC-039 §7)                                                                                  |

Raw results: `<PERF_RUN_DIR>/results/{sync,burst,stress,reads,soak,dayclose}.json` (the run dir held
generated secrets and was deleted after the run; the numbers below are copied from it).

How to repeat:

```sh
export PERF_RUN_DIR=/some/private/dir   # holds generated secrets (mode 0600)
pnpm --filter @bkl/api build
node tools/perf/src/cli.ts setup        # drop/create bkl_prf_perf_scratch, migrate, generate `large`
node tools/perf/src/cli.ts enrol        # 25 stations through the API
node tools/perf/src/cli.ts run          # sync, burst, stress, reads, soak (15 min), dayclose
node tools/perf/src/cli.ts teardown     # drop the scratch DB
```

`--only a,b`, `--soak-min N`, `--rate N`, `--dashboards N` narrow a run. The database URL must name a
database containing `scratch` (refused otherwise).

## 2. DOC-039 §12 report table

Latencies in ms, client-side (request start to full response) unless stated.

| Scenario                         | Load                                                                                           | p50     | p95     | p99      | Errors            | Threshold met?                                  | Notes                                                                                                                                                         |
| -------------------------------- | ---------------------------------------------------------------------------------------------- | ------- | ------- | -------- | ----------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PERF-01 (TC-PERF-001) online     | 30 consecutive scans, one station, Chromium kiosk PWA, local stack (two runs)                  | 50 / 41 | 95 / 64 | 116 / 68 | 0                 | NFR-001 yes in lab (1.0 s / 2.0 s)              | Enter key to result screen in the page (T3+T5+T6). No scanner (T1/T2) and no WAN (T4); the video method of §7 is still required on hardware                   |
| PERF-01 (TC-PERF-001) from queue | same 30 scans with the API unreachable (two runs)                                              | 7 / 6   | 31 / 26 | 60 / 64  | 0                 | NFR-002 yes in lab (0.3 s / 0.5 s)              | Local-first confirmation from the IndexedDB outbox                                                                                                            |
| PERF-02 (TC-PERF-002)            | H-2 x 25 centers: 20 arrivals per center, all centers at once, compressed from 10 min to 120 s | 22.4    | 52.0    | 111.8    | 0 / 500           | NFR-003 yes (200 / 500)                         | Max 167.7 ms. All 500 recorded as arrivals                                                                                                                    |
| PERF-04 (TC-PERF-004)            | 630 SSE dashboards during the 15-min soak, 30 scans/s                                          | 33      | 109     | 277      | 0 dropped streams | NFR-006 yes (5 s / 10 s)                        | Scan-to-screen = receive time minus the UUIDv7 time of the scan. 680,400 of 680,400 expected events delivered; every subscriber got every event of its center |
| PERF-05 (TC-PERF-005)            | history 12 months, 75 sequential requests (3 rounds x 25 centers)                              | 310     | 418     | 497      | 0                 | NFR-008 yes (2 s / 4 s)                         | 12 months online, not 3 years (D-6 not loaded)                                                                                                                |
| PERF-05 search by code           | same                                                                                           | 312     | 439     | 500      | 0                 | NFR-008 yes                                     |                                                                                                                                                               |
| PERF-06 (TC-PERF-006)            | monthly attendance summary, one center, last month                                             | 21.9    | 43.1    | 69.3     | 0                 | NFR-009 yes (10 s)                              |                                                                                                                                                               |
| PERF-08 (TC-PERF-008)            | 500 scans at the same instant, 25 centers x 20                                                 | 3,514   | 5,348   | 5,904    | 0 / 500           | NFR-003 **no**; NFR-001 **no**                  | 25 centers, not 50 (H-5). See finding F-3                                                                                                                     |
| PERF-09 (TC-PERF-009)            | 15 minutes at 30 scans/s (not 10 h of normal load)                                             | 23.3    | 97.5    | 259.7    | 0 / 27,000        | No degradation seen; 5xx 0%                     | Shortened endurance; see section 5                                                                                                                            |
| PERF-11 (TC-NFR-010)             | 30 scans/s for 15 min with 630 dashboards                                                      | 23.3    | 97.5    | 259.7    | 0 / 27,000        | NFR-010 yes in lab; NFR-003 yes under this load | Max 2,095 ms (one spike, minute 9). 0.5% of scans used unknown codes                                                                                          |

## 3. Other measurements

### Scan API and sync (NFR-003, NFR-004, NFR-013, FR-096, FR-099)

| Measure                                                        | Result                                                                                                                              |
| -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Offline backlog, one station: 1,000 scans in 10 batches of 100 | 17.8 s total, 16.8 ms per scan; batch p50 1,478 ms, p95 3,113 ms; 0 errors; outcomes arrival 495, departure 342, ignored_repeat 163 |
| Offline backlog, five stations at once: 5 x 1,000 scans        | 31.8 s total, 30.7 ms per scan; batch p95 3,554 ms; 0 errors                                                                        |
| Ramp 30 scans/s (30 s)                                         | p50 20.4, p95 52.4, p99 122.5 ms, 0 errors                                                                                          |
| Ramp 60 scans/s (30 s)                                         | p50 35.5, p95 293.4, p99 519.5 ms, 0 errors (NFR-003 missed)                                                                        |
| Ramp 120 scans/s (30 s)                                        | p50 5,159, p95 6,968, p99 7,299 ms, 0 errors; ramp stopped (knee)                                                                   |
| Knee                                                           | between 60 and 120 scans/s on this machine (NFR-010 asks 30/s)                                                                      |

No request failed in any scan scenario: under overload the API queued rather than shed, so latency
grew instead of 429/503 answers (DOC-039 §8 expects 429/503 with Retry-After; see F-2).

NFR-004 (database commit) was **not measured directly**: `pg_stat_statements` is not preloaded on
this server, and the harness read of the server-side duration histogram from `/ops/metrics` filtered
on a `status` label that the histogram does not carry, so it collected no samples
(`serverScanHistogram.count = 0`). The filter is fixed in `tools/perf/src/scenarios.ts`; it was not
re-run because the shared `apps/api/dist` was rebuilt by another agent after the run (newer schema
than the scratch DB). The client-side burst p95 of 52 ms is an upper bound that includes HTTP,
identification, rules and the commit.

### Staff reads (NFR-003, NFR-005, NFR-008, NFR-009; TC-STF-002..004)

75 sequential requests each (3 rounds over 25 centers), center-lead or HQ session:

| Endpoint                                            | p50   | p95   | p99   | NFR-003 (200/500)               |
| --------------------------------------------------- | ----- | ----- | ----- | ------------------------------- |
| `GET /centers/{id}/today`                           | 1,504 | 2,121 | 2,897 | **no** (F-1)                    |
| `GET /centers/{id}/present`                         | 17.2  | 44.4  | 131   | yes                             |
| daily register                                      | 27.0  | 97.7  | 122   | yes                             |
| history 12 months                                   | 310   | 418   | 497   | no for NFR-003, yes for NFR-008 |
| history search by code                              | 312   | 439   | 500   | no for NFR-003, yes for NFR-008 |
| `POST /credentials/lookup` (NFR-005 student lookup) | 13.7  | 35.7  | 129   | NFR-005 yes (p95 50)            |
| monthly attendance summary                          | 21.9  | 43.1  | 69.3  | yes; NFR-009 yes                |

Concurrent: 75 Today + 75 present requests at once (three staff screens per center opening
together, H-4 x 25): **41 x 200, 109 x 500**, p50 10,316 ms, p95 17,040 ms. See F-1 and F-2.

### Day close (BR-ATT-018/019, NFR-063)

`sweepCenter` + `runIntegrityChecks` for all 25 centers, evaluated as at the next local day after the
soak: 2,142 open sessions closed in 12.5 s total; per center p50 463 ms, p95 686 ms, max 891 ms;
5.8 ms per closed session. Far inside the overnight window. (The run's `openSessionsBefore` field
read 0 because the count ran outside a center scope and row-level security hid the rows; the
harness now counts inside the scope. `dayClosed` is the correct figure.)

## 4. Findings

| ID  | Severity                           | Finding                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Evidence                                                                      | Owner / suggested fix                                                                                                                                                                                                                                                                                                       |
| --- | ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F-1 | High                               | `GET /centers/{id}/today` takes 1.5-2.9 s with 12 months of data. The time is in the activity feed: the `rs` LEFT JOIN in `apps/api/src/modules/live/activity.ts` (`rs.scan_id = CASE WHEN e.source_ref ~ ... THEN e.source_ref::uuid END`) is planned as a hash right join over a **parallel sequential scan of `raw_scan_event`** (0.9 s of a 1.0 s query; 121,324 rows of the center read to join 1,746 events). Other parts of Today: stations 3 ms, attention queue 55 ms, present 3 ms | `EXPLAIN ANALYZE` as `bkl_app` with the center scope, center 1 after the soak | Live module owner: make the lookup a `LEFT JOIN LATERAL (SELECT ... FROM raw_scan_event WHERE scan_id = <expr> LIMIT 1)` (nested loop on the primary key), or store the source scan id in a typed column. Re-run `node tools/perf/src/cli.ts run --only reads`                                                              |
| F-2 | High                               | Pool exhaustion and database connection errors answer **500**, not 503 with Retry-After. 150 concurrent Today/present requests with a 20-connection pool: requests waiting more than the 10 s connect timeout fail with 500. The same mapping shows in resilience R-1                                                                                                                                                                                                                        | `reads.json` statuses `{200: 41, 500: 109}`, p50 10.3 s                       | Foundation (`apps/api/src/core/errors/handler.ts`): map pool connect timeouts and connection errors (no SQLSTATE: `ECONNREFUSED`, `connection terminated`, `timeout exceeded when trying to connect`) to 503 problem + `Retry-After`; consider a shorter acquire timeout for reads. Fixing F-1 removes most of the pressure |
| F-3 | Medium                             | Throughput knee between 60 and 120 scans/s; 500 scans at one instant queue for up to 6 s (no errors). Likely cause: every scan transaction appends to the single audit hash chain, which is serialised (one writer at a time), so scan commits are serialised too. Not proven with a lock profile in this run                                                                                                                                                                                | `stress.json` ramp and instant                                                | Audit/scan owners: measure lock waits with `pg_locks` sampling or `log_lock_waits`; if confirmed, shorten the chain-lock hold (take it last in the transaction) before H-5 (50 centers at the same opening time) is tested                                                                                                  |
| F-4 | Low (harness)                      | The server-side duration histogram was not captured (harness filtered on a label the metric does not have), so the server/client split of NFR-003 and NFR-004 is not reported                                                                                                                                                                                                                                                                                                                | `serverScanHistogram.count = 0`                                               | Fixed in `tools/perf/src/scenarios.ts`; re-run `--only stress` on the next build                                                                                                                                                                                                                                            |
| F-5 | Low (harness, fixed after the run) | The reads scenario built the history window and the summary month from UTC dates. From 18:00 to 24:00 UTC the Asia/Dhaka business date is already the next day, so `to=` excluded the current business day and the timing missed today's rows. The run above was at 16:30-16:55 UTC (Dhaka 22:30-22:55, same date as UTC), so its numbers are not affected                                                                                                                                   | `tools/perf/src/scenarios.ts` now uses `dhakaDate()`                          |

## 5. Soak (PERF-09 shortened; NFR-010)

15 minutes, 30 scans/s (27,000 scans), 630 SSE dashboards on center-lead sessions (sessions kept
alive with `/auth/me` every 60 s), sampling every 10 s:

| Measure                              | Start                 | End                                        | Max                                                                             |
| ------------------------------------ | --------------------- | ------------------------------------------ | ------------------------------------------------------------------------------- |
| API RSS                              | 230.9 MB              | 275.3 MB                                   | 338.8 MB (GC sawtooth; first-quarter mean 276.0 MB, last-quarter mean 275.3 MB) |
| Open file descriptors                | 824 (630 SSE sockets) | 694 before the dashboards closed, 68 after | 839                                                                             |
| Database connections (pool + LISTEN) | 22                    | 22                                         | 23                                                                              |
| Scan errors                          |                       |                                            | 0 / 27,000                                                                      |
| SSE drops                            |                       |                                            | 0 / 630                                                                         |

Per-minute scan p95 (ms): 201, 134, 67, 44, 65, 75, 77, 40, 339, 81, 69, 52, 109, 80, 89. Minutes 1-2
include the 630 dashboards' initial load. Minute 9 had one p99 spike (1,665 ms; max 2,095 ms), most
likely an autovacuum or checkpoint on the shared disk; it did not repeat.

No memory or connection growth was seen in 15 minutes. That is evidence against a fast leak only;
the 10-hour PERF-09 run is still required.

## 6. Not done, and why

| Item                        | Reason                                                                                                                                                                                       |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| H-5 50 centers, D-6 3 years | 50 centers measured on 2026-12-04 with 6 months of history (section 12). 50 centers x 3 years needs about 39 GB of database and did not fit this shared disk; it belongs on staging (BLK-01) |
| NFR-007 INP (TC-PERF-003)   | Measured in the lab on 2026-12-04 with CPU throttling, see section 11 (p75 32 ms at 4x, 48 ms at 6x). Still open: the same spec on the slowest real center PC                                |
| PERF-10 slow network        | Not run (needs network shaping at the station; the local-first path is covered by TC-PERF-001 from the queue)                                                                                |
| PERF-09 10 hours            | Shortened to 15 minutes in this run                                                                                                                                                          |
| NFR-004 commit time         | See section 3 (no `pg_stat_statements`, server histogram empty)                                                                                                                              |
| TC-PIL-003                  | Pilot measurement; only the method (scan-to-screen from UUIDv7 time) is prepared                                                                                                             |

## 7. Caveats

- 4 vCPUs shared by the load generator, API, PostgreSQL and other agents' processes; production will
  be different hardware in Singapore (DEC-009) with a WAN leg (T4, about 85-120 ms indicative).
- PostgreSQL runs with default memory settings, so the 3-million-row tables are partly read from disk.
- The thresholds are provisional objectives (RISK-026), not guarantees.

## 8. After fixes: F-1, F-2 / R-1, R-2 (re-run 2026-12-03, 18:03-18:20 UTC)

Fixes measured here (NFR-003, NFR-006, API-002, DOC-039 §8):

- **F-1** `apps/api/src/modules/live/activity.ts`: both raw-scan lookups of the activity feed are now
  `LEFT JOIN LATERAL (SELECT ... FROM raw_scan_event WHERE scan_id = <key> LIMIT 1)`, one primary-key
  probe per event of the day. The `LIMIT 1` matters: without it PostgreSQL pulls the lateral
  subquery up into the same hash join over a parallel sequential scan (measured: no change,
  944-978 ms). No new index or migration was needed (`raw_scan_event_pkey` serves the probe).
- **F-2 / R-1** `apps/api/src/core/errors/handler.ts`: connection-level database failures
  (`ECONNREFUSED`, `ECONNRESET`, `ETIMEDOUT`, unreachable host, `AggregateError` of those,
  "Connection terminated", pg-pool "timeout exceeded when trying to connect", SQLSTATE class 08,
  53300, 53400, 57P01/57P02/57P03/57P05) answer **503 service-unavailable** problem+json with
  `Retry-After: 5` and `code: database_unavailable`; a request that ran out of its pool wait gets
  `Retry-After: 2` and `code: database_busy`. Also fixed: a connection terminated while checked out
  emitted an unhandled `error` event that would have stopped the API process (found by the new
  57P01 test); every pooled client now has an error listener (`core/db/pool.ts`).
- **R-2** `apps/api/src/core/db/pool.ts`, `core/db/acquire-budget.ts`, `config.ts`: the pool acquire
  wait is configurable. `DATABASE_POOL_ACQUIRE_TIMEOUT_MS` (default 10,000) for scans, sync, other
  writes and jobs; `DATABASE_POOL_READ_ACQUIRE_TIMEOUT_MS` (default 3,000, capped at the write value)
  for GET/HEAD requests. Documented in `docs/deployment/environment-variables.md` (generator
  `--check` passes).

Method. Same machine, same scenario (`tools/testdata` `large`, seed `perf-2026`, re-generated because
the earlier scratch database had been dropped: 25 centers, 7,500 students, 50,000 credentials,
2,979,350 raw scans, 2,284,286 attendance events, 1,153,677 sessions, 313 business days), `VACUUM
ANALYZE` after generation, 25 stations enrolled through the API. Two private builds compiled from
commit `93d31cb`: **before** = the commit as is, **after** = the commit plus only the files above
(not the other agents' uncommitted work), each run with `PERF_API_ENTRY` and its own copy of the
committed migrations. `node tools/perf/src/cli.ts run --only stress,reads`, before first, then after
(the after run therefore had about 130 more events per center today, which only makes it harder).
Another agent's load harness and Playwright suites were running on the same 4 vCPUs at the time
(load average 4.7-9.8), so absolute numbers are noisier than in section 2.

### `EXPLAIN (ANALYZE, BUFFERS)` of the activity feed query

As `bkl_app` inside a center-scoped transaction (`app.center_ids` = SYNPRF01), center with 119,080
raw scans and 100 events today; second execution of each:

| Plan                                    | raw_scan_event access for the `source_ref` lookup                 | Execution time |
| --------------------------------------- | ----------------------------------------------------------------- | -------------- |
| Before (set LEFT JOIN on computed key)  | Hash Right Join over Parallel Seq Scan (3 x 39,693 rows, ~900 ms) | 1,032.8 ms     |
| LATERAL without `LIMIT 1` (pulled up)   | same Parallel Seq Scan                                            | 944.0 ms       |
| After (LATERAL with `LIMIT 1`, shipped) | Index Scan using `raw_scan_event_pkey`, 100 loops, 0.000 ms each  | **1.6 ms**     |

### Staff reads, 75 sequential requests each (3 rounds x 25 centers)

| Endpoint                    | Before p50 / p95 / p99 (ms) | After p50 / p95 / p99 (ms) | NFR-003 (200 / 500) after   |
| --------------------------- | --------------------------- | -------------------------- | --------------------------- |
| `GET /centers/{id}/today`   | 970.8 / 1,684.7 / 3,190.3   | **36.5 / 52.4 / 69.6**     | yes (was no)                |
| `GET /centers/{id}/present` | 11.4 / 33.6 / 110.5         | 5.6 / 8.5 / 73.7           | yes                         |
| daily register              | 15.4 / 43.0 / 71.2          | 11.8 / 17.7 / 28.9         | yes                         |
| history 12 months           | 212.1 / 525.7 / 1,035       | 170.3 / 219.8 / 232.5      | p95 no (219.8), NFR-008 yes |
| history search by code      | 215.6 / 423.8 / 474.2       | 162.0 / 210.1 / 232.1      | p95 no (210.1), NFR-008 yes |
| `POST /credentials/lookup`  | 9.4 / 39.5 / 188.6          | 7.1 / 11.1 / 35.9          | NFR-005 yes                 |
| monthly summary             | 16.4 / 38.8 / 52.8          | 13.3 / 19.6 / 21.4         | yes; NFR-009 yes            |

The history and search differences other than Today are machine noise (those code paths did not
change); history stays just above the 200 ms NFR-003 p95 and well inside NFR-008.

### Concurrent staff reads (PERF-03: 75 Today + 75 present at once, pool 20)

| Build  | Statuses            | p50 (ms) | p95 (ms) | max (ms) |
| ------ | ------------------- | -------- | -------- | -------- |
| Before | 48 x 200, 102 x 500 | 10,167.5 | 14,591.4 | 15,509.6 |
| After  | **150 x 200**       | 482.1    | 841.8    | 877.4    |

Today no longer exhausts the pool, so F-2 does not occur at this load. The burst still exceeds the
NFR-003 p99 of 500 ms (150 requests arrive in the same instant on 4 shared vCPUs).

### Pool exhaustion forced (F-2 / R-2): pool of 2 connections, the same 150 requests

Ad-hoc probe with the harness's `startApi(run, { poolMax: 2 })`:

| Build  | Statuses                              | p50 (ms) | p95 (ms) | max (ms) |
| ------ | ------------------------------------- | -------- | -------- | -------- |
| Before | 38 x 200, 112 x **500**               | 10,182   | 11,523   | 13,310   |
| After  | 112 x 200, 38 x **503 database_busy** | 3,099    | 3,978    | 4,046    |

Overloaded reads now fail fast (read budget 3 s) with 503 + `Retry-After: 2` instead of hanging 10 s
and answering 500; more requests succeed because abandoned waits no longer hold the queue.
(`Retry-After` values are asserted in `apps/api/src/core/errors/db-unavailable.test.ts`; the harness
staff client does not expose headers.)

### Stress (PERF-08 and ramp)

| Measure                                                           | Before                                         | After                                          |
| ----------------------------------------------------------------- | ---------------------------------------------- | ---------------------------------------------- |
| 500 scans at one instant                                          | p50 3,367 / p95 5,121 / p99 5,316 ms, 0 errors | p50 3,288 / p95 5,012 / p99 5,078 ms, 0 errors |
| Ramp 30/s                                                         | p95 91.4, p99 206.6 ms                         | p95 31.7, p99 50.4 ms                          |
| Ramp 60/s                                                         | p95 2,740.1, p99 2,908.9 ms (knee)             | p95 71.5, p99 362.6 ms                         |
| Ramp 120/s                                                        | not reached                                    | p95 8,460, p99 8,735 ms (knee)                 |
| Errors                                                            | 0                                              | 0                                              |
| Mean backends waiting on `Lock:advisory` during the instant burst | 8.1                                            | 7.1                                            |

The scan path was not changed by these fixes, and the instant burst is unchanged: F-3 (scan
commits serialised on an advisory lock; the lock sampler shows about 7-8 backends waiting on
`Lock:advisory` during the burst) is still open and owned elsewhere. The 60/s difference is not
attributable to these fixes; the before run's 60/s step coincided with the highest load average from
the other agent's processes (9.8), so treat the knee as "between 60 and 120 scans/s", as in section 3.
The server-side duration histogram was captured this time (F-4 fixed): `POST /api/v1/scans`, 6,800
requests, mean 2,066.5 ms over the whole stress run (dominated by the instant burst and the 120/s
step). NFR-004 (commit time) is still not measured directly: `pg_stat_statements` is not loaded.

### Findings status after this run

| ID  | Status                                                                                                      |
| --- | ----------------------------------------------------------------------------------------------------------- |
| F-1 | **Fixed.** Today p95 1,685 -> 52 ms (sequential), feed query 1,033 -> 1.6 ms                                |
| F-2 | **Fixed.** Connection-level errors and pool waits answer 503 + Retry-After; concurrent Today burst 0 errors |
| F-3 | Open (scan path, not in this change)                                                                        |
| F-4 | Fixed in the harness; histogram captured in this run                                                        |
| F-5 | Fixed earlier                                                                                               |

How to repeat this comparison:

```sh
export PERF_RUN_DIR=/some/private/dir
node tools/perf/src/cli.ts setup && node tools/perf/src/cli.ts enrol
# build two private bundles next to a copy of the committed migrations, e.g. apps/api/.pfx-perf/{before,after}
PERF_API_ENTRY=apps/api/.pfx-perf/before/server.js node tools/perf/src/cli.ts run --only stress,reads
PERF_API_ENTRY=apps/api/.pfx-perf/after/server.js  node tools/perf/src/cli.ts run --only stress,reads
```

### Reviewer corrections to section 8 (2026-12-03)

An independent review of the F-1, F-2 / R-1 and R-2 changes confirmed the measurements above and
changed two behaviours. Neither change touches the scan path or the Today query, so the numbers above
still apply:

- **Busy versus unreachable.** A read can run out of its pool wait in two ways. Either every pooled
  connection is in use (overload), or the pool had room but a new connection never opened (the
  database is unreachable or black-holed). Before the review, both answered `database_busy` with
  `Retry-After: 2`, so monitoring reported an outage as overload. `PoolAcquireTimeoutError` now
  records `waitingFor` (`free_connection` or `new_connection`), and the second case answers
  `database_unavailable` with `Retry-After: 5`. The forced pool-of-2 probe above is true pool
  saturation, so it is still `database_busy`.
- **Log volume under overload.** A shed request (`database_busy`) is now logged once at warn level
  without a stack trace. Outages and other 5xx answers are still logged at error level with the
  redacted stack.
- **Still open, outside this change:**
  - NFR-004 is not measured directly. Its p95 needs per-statement timings, which `pg_stat_statements`
    does not provide (it reports only mean and max) and which needs a server restart. The lock
    sampler's open-transaction ages give only a lower bound. F-3 (the advisory-lock serialisation)
    dominates the commit time under bursts anyway.
  - The SSE path (NFR-006) was not changed and was not re-measured.

Tests: `apps/api/src/core/errors/db-unavailable.test.ts`.

## 9. F-3: audit hash-chain serialisation (investigated and fixed, 2026-12-03, 18:05-18:48 UTC)

Requirements: NFR-003, NFR-004 (peak burst); FR-102, FR-103, DATA-009, SEC-029 unchanged in strength.

### Proof (lock profile)

The stress scenario now samples `pg_stat_activity` and `pg_locks` every 25 ms during the instant
burst and every ramp step (`tools/perf/src/lock-sampler.ts`; results under `locks` in
`stress.json`), and the scratch database ran with `log_lock_waits = on`, `deadlock_timeout = 100ms`.
On the build without this change (commit `9d9d1b2` as is), during the 500-scan instant burst:

| Run     | Mean backends on `Lock:advisory` (of 20) | Share of lock waits on advisory key `1:3125074807` (= 7420042103, the audit chain lock) | Waits > 100 ms logged for the run |
| ------- | ---------------------------------------- | --------------------------------------------------------------------------------------- | --------------------------------- |
| before  | 8.93 (peak at the 120/s knee: 13.3)      | 100 %                                                                                   | 3,483 on the advisory lock        |
| before2 | 7.20                                     | 100 %                                                                                   | 1,825 on the advisory lock        |
| before3 | 8.85                                     | 100 %                                                                                   | 481 on the advisory lock          |
| before4 | 6.57                                     | 100 %                                                                                   | 149 on the advisory lock          |
| before5 | 7.12                                     | 100 %                                                                                   | 364 on the advisory lock          |

**F-3 is confirmed.** Every scan writes `scan.recorded` through `writeAudit`, which took the global
advisory lock plus the `audit_chain_head` row lock and held them to COMMIT, so the scan transactions
of all 25 centers committed one at a time. No other lock had waiting backends.

### Change

- Migration `0160_audit_center_chains.sql` (forward-only, expand-only): one hash chain per center
  plus the global chain (rows without a center). Existing rows are not touched: they stay
  version-1 rows of the global chain, and the global chain continues from its head. A new row links
  to the head of its own chain only (`audit_center_chain_head`, row lock to COMMIT). `seq` stays
  globally unique and ordered along every chain (sequence `audit_event_seq`), and `chain_seq` is the
  gapless position in the chain. The hash covers `chain_seq` (version 2), and the trigger re-checks
  every link. Daily digests record every chain head (`audit_digest.chains_hash`,
  `audit_digest_chain`), and `verifyAll` / `POST /audit-log/verification` checks every chain, its
  head and the stored per-chain digests.
- `chain_mode`: an upgraded database with audit rows stays in `global` mode, which behaves as
  before, so an older release can run beside the new one (OPS-003). It switches with
  `node src/cli/audit-chains.ts enable` (audited `audit.chain_mode_changed`). A fresh database starts
  in `per_center` mode.
- `apps/api/src/modules/attendance/ingestion.ts`: the live path's `scan.recorded` row is appended as
  the last statement of the scan transaction (after the idempotency record), so the chain-head lock
  is held only for the commit.

### Before / after: same machine, same data, interleaved runs

Setup: `large` scenario (25 centers, 2.98 M raw scans) plus 78 audit rows from enrolment. Each run
used a fresh copy of the same snapshot database. Builds: **before** = `9d9d1b2`; **after** =
`9d9d1b2` plus this change, with migration 0160 applied to the copy and then `audit-chains enable`;
**after, global mode** = the same build without `enable`. The machine has 4 vCPUs shared with other
agents' work (load average 1.0-7.5 during the runs). Latencies are client-side in ms, 0 errors in
every run.

| Run (UTC start)            | Instant 500 scans p50 / p95 / p99 | Advisory waiters (mean) | Open tx age p95 | Ramp p95 at 30 / 60 / 120 / 200 per s |
| -------------------------- | --------------------------------- | ----------------------- | --------------- | ------------------------------------- |
| before3 (18:26)            | 3,194 / 5,161 / 5,354             | 8.85                    | 222.7           | 85.9 / 25.4 / 21.3 / 61.7             |
| before4 (18:30)            | 1,871 / 3,137 / 3,255             | 6.57                    | 123.5           | 51.0 / 22.8 / 26.6 / 546.2            |
| before5 (18:42)            | 2,603 / 4,234 / 4,332             | 7.12                    | 185.9           | 47.1 / 100.1 / 22.2 / 1,205.4         |
| **after5** (18:34)         | **1,801 / 2,590 / 2,657**         | **0**                   | **102.0**       | 27.0 / 18.2 / 24.1 / 53.4             |
| **after6** (18:45)         | **1,535 / 2,457 / 2,554**         | **0**                   | **102.3**       | 29.9 / 38.3 / 53.1 / 647.0            |
| after, global mode (18:38) | 1,892 / 3,250 / 3,380             | 5.03                    | 133.3           | 41.3 / 16.7 / 30.9 / 116.5            |

Summary, instant burst: mean p95 of the before runs is 4,177 ms and of the after runs 2,524 ms
(-40 %); mean p99 is 4,314 ms before and 2,606 ms after. After the switch no backend waits on the
advisory lock, and the logged lock waits go from 149-3,483 per run on the advisory lock to 0. The
remaining logged waits (30-51 per run) are `AccessExclusiveLock on object`, the commit-time NOTIFY
lock, which is shorter. Open-transaction age p95 (the NFR-004 proxy: time from BEGIN to now of open
transactions) falls from 123-223 ms to 102 ms. Global mode keeps the old serialisation, as designed
(5.03 advisory waiters), and gains only from the shorter lock hold of the deferred append.

Earlier iterations of this change (same per-center design, different migration details): after1
4,095 ms p99 (no deferral of the append), after2 3,430, after3 4,301 (host load 6-7.5 during that run).
None had advisory waits.

Ramp: the before knee did not reproduce reliably. It was at 120/s in the first run (p95 4,367 ms)
and at 200/s in the second (8,231 ms), and absent at 120/s in before3-5. It follows host load more
than build. In the final interleaved runs both builds hold p95 under 60 ms up to 120/s. At 200/s
both show spikes when other agents' load rises (before5 1,205 ms, after6 647 ms), so this run does
not claim a new knee position. A fixed 200/s run on dedicated hardware is still needed.

### What limits the burst now (not F-3)

- **Client:ClientRead, 15.5 of 20 connections.** The database waits for the single Node process
  (event loop and CPU) and the 20-connection pool queues the rest. The 500-scan instant burst
  remains above the NFR-003 p95 of 200 ms (2.5 s). The next steps are more API processes or
  instances, or a larger pool once CPU allows, measured on production-sized hardware.
- **Commit-time NOTIFY lock** (`AccessExclusiveLock on object`, 30-51 waits > 100 ms per run): the
  live module's `pg_notify` on every scan serialises commits briefly. Owner: live module
  (`core/live`), for example by batching notifications.
- **Same-center contention.** `Lock:tuple` and `Lock:transactionid` average about 0.5-0.85
  backends: scans of one center still wait for each other on that center's chain head and session
  rows. This is expected and bounded by the per-center rate.

### Integrity checks kept (FR-102, FR-103, DATA-009, SEC-029)

Tests are in `apps/api/src/core/audit/audit.test.ts`, `chain-migration.test.ts`,
`apps/api/src/modules/audit/*.test.ts` and `tools/testdata/src/migrations.test.ts`. They cover:

- forged, modified, deleted, gap and truncated rows in each chain, each detected with the chain
  named;
- application UPDATE of a head, or `nextval` by the app role, refused;
- concurrent appends across chains, plus a held lock on chain A that does not block chain B;
- a rolled-back append leaves only a `seq` gap;
- version-1 rows verified after the upgrade, and tampering of a version-1 row detected after the
  switch;
- an older release appending in global mode, then refused after the switch;
- per-chain digest heads stored and re-checked, with a tampered per-chain digest reported with its
  center;
- the retention prefix purge, including a fully purged center chain, accepted only with retention
  evidence.

### Independent review of this section (2026-12-03)

- The history statements, migration 0180, the lookup scenario and the commit profiler were re-read
  against NFR-003/004/005/008 and TC-PERF-005. The measured numbers above were not re-run.
- One defect was fixed in the search (not a performance change): without `center_id` the code
  alternative matched credential assignments of every visible center, so a user who is lead at one
  center and staff at another could search visits by a code of the staff center. The code
  alternative is now limited to the centers where the caller holds `credentials.read`. Q21 and
  `history-explain.ts` carry the same predicate (one more condition on the credential assignment
  row already read by the probe; the plan shape is unchanged).
- Tests added in `history-query.test.ts`: the mixed-role code search and the Center Staff window
  clamp (`staff_history_days`) on the per-center and the search paths.

### How to repeat

```sh
export PERF_RUN_DIR=/some/private/dir PERF_DATABASE_URL=postgres://.../scratch
node tools/perf/src/cli.ts setup && node tools/perf/src/cli.ts enrol
# private build of each tree next to a copy of its migrations, e.g. apps/api/.aud-{before,after}/{dist,migrations}
(cd apps/api && DATABASE_MIGRATION_URL=$PERF_DATABASE_URL node src/core/db/migrate-cli.ts \
  && DATABASE_MIGRATION_URL=$PERF_DATABASE_URL node src/cli/audit-chains.ts enable)
PERF_API_ENTRY=apps/api/.aud-after/dist/server.js node tools/perf/src/cli.ts run --only stress
```

F-3 status: **Fixed** (once `audit-chains enable` has run). The burst limit is now the API process
and pool, not the audit chain.

### Reviewer corrections to section 9 (2026-12-03)

- **"before" build.** The table calls the before build "commit `9d9d1b2` as is". That commit already
  contains migration 0160 and the per-center writer. The before runs actually used the private
  `apps/api/.aud-before/` copy, whose migrations end at 0142 and which predates the per-center
  writer, so "before" means "the single global chain before this change". The numbers stand; only
  the label was wrong. The `.aud-before/` and `.aud-after/` copies that `9d9d1b2` committed are
  deleted in the working tree.
- **Migration checksum.** Section 9's change list describes 0160 with RLS on the two new chain
  tables. The final working-tree 0160 differed from the committed one only by those policies, so a
  database that had applied the committed file would fail the migration checksum. 0160 is now back to
  the committed bytes, and the policies are in `0161_audit_chain_rls.sql`. Behaviour and lock profile
  are unchanged; the lock-profile runs above did not depend on RLS on those tables.
- **Other scan paths.** Only the interpreted scan appended its audit row last. A debounce-suppressed
  read (BR-ATT-016) and a test-card readiness check (FR-010) appended `scan.recorded` /
  `station.self_test` before the idempotency record, so the chain head stayed locked longer. All
  three now append last. `apps/api/src/modules/attendance/scan-audit-order.test.ts` checks the
  statement order of each scan transaction: after the chain reservation come only the INSERT and the
  COMMIT. The perf scenario sends no suppressed or test-card reads, so the measured numbers are not
  affected.
- **NFR-004 is still not measured as specified.** The specification is DB commit time p95 <= 50 ms
  and p99 <= 150 ms from statement statistics. The open-transaction age p95 of about 102 ms is a
  lower-bound proxy taken while all 20 connections were saturated; it is neither a pass nor a fail.
  NFR-004 stays open until a run with `pg_stat_statements` (or server-side transaction timing) on
  dedicated hardware.
- **Not a new risk, but now possible.** A transaction that appends to two chains in opposite order
  to another transaction can deadlock; PostgreSQL aborts one and `withTransaction` re-runs it
  (40P01). The scan path appends to one chain only. See the test "opposite lock orders across two
  chains" in `core/audit/audit.test.ts`.

F-3 status after review: **Fixed for the audit chain** (once `audit-chains enable` has run).
NFR-003 (500-scan burst p95 2.5 s against 200 ms) and NFR-004 remain **not met / not measured**.

## 10. History query fix, NFR-005 lookup benchmark and NFR-004 commit time (2026-12-03, 20:56-21:36 UTC)

Requirements: NFR-003, NFR-004, NFR-005, NFR-008; TC-PERF-005, TC-STF-003, TC-STF-004, TC-NFR-002.

### Run facts

| Item     | Value                                                                                                                                                                                                                                                                                                                                                                     |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Data     | `large` scenario, seed `perf-2026`, generated fresh: 25 centers, 7,500 students, 50,000 credentials (7,410 active), 2,979,350 raw scans, 2,284,286 events, 1,153,677 sessions, 313 business days. `VACUUM ANALYZE` after generation                                                                                                                                       |
| Clusters | (a) the shared local cluster (port 5432, default settings) for the history and lookup runs; (b) a second disposable cluster made for this run (port 5433, same defaults plus `shared_preload_libraries = pg_stat_statements`, `logging_collector = on`, `log_destination = csvlog`) with its own copy of the data, for NFR-004 only. The shared cluster was not restarted |
| Builds   | **before** = the working tree at the start of this run; **after** = the same tree plus `reporting/history.ts` and migration 0180 (below). Both were compiled privately (`apps/api/.p17-perf/{before,after}`) and run with `PERF_API_ENTRY`                                                                                                                                |
| Machine  | the same 4 vCPUs, shared with other agents' test suites during every run (load average 1.9-7.2). Absolute numbers are noisy; the history change is far larger than the noise                                                                                                                                                                                              |

### History (NFR-003; TC-PERF-005): cause and fix

`EXPLAIN (ANALYZE, BUFFERS)` as `bkl_app` inside a transaction scoped to center SYNPRF01, which has
45,758 sessions in the 12-month range (`node tools/perf/src/history-explain.ts`):

| Statement                                | Plan                                                                                                                                 | Buffers | Execution time |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------: | -------------: |
| 12-month page, before                    | bitmap scan of all 45,758 sessions, three PK probes each (student, arrival and departure events), then a top-N sort for 51 rows      | 501,128 |       172.1 ms |
| 12-month page, before, with 0180 present | unchanged: the planner cannot use the order of the index through `center_id = ANY (...)` and the joined rows                         | 501,128 |       155.1 ms |
| 12-month page, after                     | Index Scan on `attendance_session_center_arrival_idx` for the 51 newest ids, then the joins for those 51 rows only                   |     804 |    **0.69 ms** |
| search by code, before                   | the same 45,758 joined rows, each tested against `name ILIKE ... OR number = ... OR EXISTS (code)`                                   | 364,048 |       163.6 ms |
| search by code, after                    | students resolved first (code hash, number, trigram indexes), then 164 sessions through `attendance_session_student_center_date_idx` |   1,582 |     **1.7 ms** |

An intermediate version, per-center `LATERAL` with the joins inside the `LIMIT`, was **slower**
(341 ms). The RLS filters on the three joined tables made the planner estimate 94 joined rows
instead of 45,758, so it sorted rather than reading the index in order. The shipped version takes
the 51 session ids from the session table alone, where only that table's filter applies.

The change (no API contract change: same parameters, order, cursor and response):

- `apps/api/src/modules/reporting/history.ts` `listHistory`:
  - **Without a student filter or source filter:** one `LATERAL` per center in scope (or every
    visible center for HQ). Each takes the newest `limit + 1` session ids of the center in
    `(arrival_time, session_id)` order, with the keyset cursor applied on the session itself. Only
    those rows are joined, and the per-center pages are merged.
  - **Search (`q`):** the matching students are a `UNION` of index lookups. The alternatives are
    the same as before: names in both scripts, student number, and current or former worksheet code
    for lead roles only.
  - **Student or source filter:** unchanged shape.
- `apps/api/migrations/0180_session_center_arrival_idx.sql`: `CREATE INDEX CONCURRENTLY IF NOT EXISTS
attendance_session_center_arrival_idx ON attendance_session (center_id, arrival_time DESC, session_id DESC)`,
  expand-only. It built in 0.9 s on 1.15 million sessions and is 65 MB.
- Tests: `apps/api/src/modules/reporting/history-query.test.ts` (10 tests) covers:
  - the global newest-first order across centers for HQ;
  - cursor walks with page sizes 1, 2 and 3 across centers and equal arrival instants;
  - state, source and flag filters with paging;
  - center isolation (lead without `center_id`, another center 404);
  - search by name fragment, student number, current and replaced code, LIKE wildcards taken
    literally, another center's code or name, Center Staff code search, search plus student filter;
  - plan checks: the center page can be read in index order (one Sort node, the merge, with sorting
    disabled), and the code search resolves students by index probes.

  The existing `history.test.ts`, `performance.test.ts` and `program-filter.test.ts` pass unchanged.

### History and search over HTTP (TC-PERF-005, NFR-003, NFR-008)

New scenario `history`: 10 rounds x 25 centers, sequential, one center lead per center. Each round
requests the 12-month first page, the next page by cursor, a search by worksheet code and a search
by a name word taken from the first page. Two interleaved rounds per build (before, after, before,
after), client-side ms, all 200, 0 code searches without a result:

| Request (n = 250 per run)     | Before run 1 p50 / p95 / p99 | Before run 2          | After run 1            | After run 2            | NFR-003 (200 / 500) after |
| ----------------------------- | ---------------------------- | --------------------- | ---------------------- | ---------------------- | ------------------------- |
| history 12 months, first page | 162.9 / 219.8 / 266.2        | 183.9 / 276.2 / 341.2 | **8.2 / 15.5 / 19.2**  | **7.8 / 15.0 / 19.4**  | **yes** (was no)          |
| history 12 months, next page  | 161.0 / 213.3 / 240.8        | 183.4 / 277.4 / 297.4 | **8.0 / 14.8 / 19.3**  | **7.8 / 14.0 / 19.0**  | **yes** (was no)          |
| search by worksheet code      | 155.6 / 208.1 / 236.6        | 178.6 / 267.2 / 319.0 | **11.5 / 20.2 / 32.0** | **11.0 / 18.9 / 27.8** | **yes** (was no)          |
| search by name word           | 61.2 / 195.0 / 212.3         | 75.4 / 239.1 / 302.2  | **34.6 / 53.6 / 70.8** | **32.8 / 46.6 / 57.3** | **yes**                   |

The unchanged `reads` scenario (75 requests each, same run as before run 1 and after run 1):
history 12 months 178.3 / 250.4 / 287.3 -> **8.2 / 17.1 / 39.5**; search by code
168.4 / 235.0 / 259.9 -> **13.3 / 23.1 / 34.1**. The other reads did not change (Today
30.3 / 48.1 / 66.9 and 26.9 / 44.2 / 70.0). The concurrent Today + present burst (150 at once) is
still above the NFR-003 p99 (537-601 ms p50 in both builds). That path is not part of this change.

A name word is common in the synthetic names (several hundred students share it), so the name
search reads several hundred sessions. It is still the slowest of the four, at p95 47-54 ms.

3-year check without the new index (`bkl_scratch_qa_capacity`, 3.47 million sessions, migrations up
to 0060, not modified): the old 12-month page took 945 ms. The new statement took 60 ms there, using
an index-only scan of the keys plus a sort, because 0180 is absent. The new code search took 23 ms
(cold). See `docs/qa/db-capacity-review.md` section 8a. NFR-008 at 3 years with 0180 is still to be
recorded on that data set.

### NFR-005: credential lookup at 50,000 credentials (TC-PERF-005, TC-STF-003)

New scenario `lookup`: `POST /credentials/lookup` by every center lead against the 50,000-credential
data set (`credentials` and `activeCredentials` are read from the database and recorded in
`lookup.json`). The mix is 80 % codes of the center (found), 10 % well-formed codes that do not
exist (unknown) and 10 % malformed values (invalid). Every answer matched its class: 400 found,
50 unknown, 50 invalid per run. The lookup code did not change.

| Measure (ms)                                                  | Run 1 p50 / p95 / p99 | Run 2 p50 / p95 / p99 | NFR-005 (p95 <= 50)                                |
| ------------------------------------------------------------- | --------------------- | --------------------- | -------------------------------------------------- |
| sequential, all 500 (20 per center)                           | 4.5 / 8.0 / 10.7      | 3.9 / 7.5 / 13.6      | **yes**                                            |
| sequential, found only (400)                                  | 4.7 / 8.5 / 11.1      | 4.2 / 7.8 / 15.0      | **yes**                                            |
| 25 leads at once, 20 each (500; 647-710 lookups/s)            | 37.2 / 59.7 / 72.4    | 32.2 / 52.3 / 109.5   | client side no (52-60)                             |
| server-side histogram, same 1,000-1,075 requests (mean 16-17) | 98 % <= 50 ms         | 97.8 % <= 50 ms       | yes at the server (p95 inside the 25-50 ms bucket) |

The database part is one unique-index probe (Q01 in the capacity review: p95 0.7 ms). With 25
simultaneous lookups, the client-side p95 over 50 ms is time spent waiting for the single Node
process on 4 vCPUs shared with the load generator. NFR-005 is met in the lab sequentially and at the
server. Under the 25-way concurrent load it is borderline on the client side. That load is far above
how often staff look up codes. The specified validation is a load test on staging, which still has
to be run there.

### NFR-004: database commit time of one scan transaction (TC-NFR-002)

Method. `pg_stat_statements` gives only means and maxima, so `tools/perf` now has
`--commit-profile`. For the run it sets `log_min_duration_statement` on the scratch database only
(with `log_parameter_max_length = 0`, so no bind values such as scan codes reach the log). It then
reads the server's CSV log back through `pg_read_binary_file` and rebuilds every transaction of every
backend. A scan transaction is one that inserts into `raw_scan_event`. The profile ran on the
separate disposable cluster (b), against the after build with 0180 applied, under the existing
`burst` (PERF-02, H-2 spread over 120 s) and `stress` (500 scans at one instant, then a ramp of
30/60/120/200 scans/s) scenarios. Two modes:

1. **Full statement log** (`--commit-profile`): every statement is timed, which slows every
   statement. The instant-burst client p95 was 3,820 ms with it and 2,558 ms without it.

   | Scenario (scan transactions) | COMMIT statement p50 / p95 / p99 / max | BEGIN..COMMIT on the server p50 / p95 / p99 | Server work inside the transaction p50 / p95 / p99 | Statements per transaction |
   | ---------------------------- | -------------------------------------- | ------------------------------------------- | -------------------------------------------------- | -------------------------: |
   | burst (500)                  | 0.7 / 3.1 / 6.6 / 16.2                 | 16 / 33 / 55                                | 8.0 / 15.2 / 24.6                                  |                         30 |
   | stress (12,800)              | 1.8 / 15.4 / 54.1 / 344.7              | 70 / 147 / 200                              | 10.1 / 31.5 / 79.1                                 |                       25.2 |

2. **Threshold mode** (`--commit-profile --commit-threshold 50`): only statements at or over 50 ms
   are logged (29 KB of log for the whole stress run), so the load is close to unperturbed.
   `pg_stat_statements` counts the scan transactions.

   | Scenario | Scan transactions | COMMITs >= 50 ms | COMMITs > 150 ms | Share >= 50 ms | Share > 150 ms | Slowest COMMIT |
   | -------- | ----------------: | ---------------: | ---------------: | -------------: | -------------: | -------------: |
   | burst    |               500 |                0 |                0 |            0 % |            0 % |        < 50 ms |
   | stress   |            12,800 |               68 |               50 |         0.53 % |         0.39 % |       328.7 ms |

   All slow COMMITs are attributed to scan transactions: a read-only transaction commits without a
   WAL flush. The shares are therefore upper bounds. Fewer than 5 % at or over 50 ms means p95 < 50
   ms, and fewer than 1 % over 150 ms means p99 < 150 ms.

Reading:

- **Read as the COMMIT statement**, NFR-004 is **met in the lab** in both modes and both
  scenarios: p95 3.1-15.4 ms, p99 6.6-54.1 ms with full logging, and under 0.6 % of scan COMMITs at
  or over 50 ms in threshold mode.
- **Read as the whole scan transaction on the server** (BEGIN to COMMIT end, including waits for
  the API between its 25-30 statements):
  - at the H-2 burst it is met (p95 33, p99 55 ms);
  - under the stress run it is not (p95 147, p99 200 ms, with logging overhead).

  The server's own work inside those transactions is p95 31.5 ms. The rest is waiting for the
  single Node process: `Client:ClientRead` averaged 12.35 of 20 backends during the instant burst.

- The 68 slow COMMITs (250-330 ms at the top) fall in the instant burst and the 200/s step. There
  the commit-time `pg_notify` lock (section 9) and WAL flushes queue behind each other.

NFR-004 status: **measured**. Met for the COMMIT statement under the lab load (H-2 burst and stress).
Met for the full transaction at the H-2 burst, not under the 500-instant / 200 per second stress.
The DOC-039 entry criteria (staging sized like production) are still not met, so this is not a
production pass.

### What remains (not in our control on this machine)

- **NFR-003, the 500-scan instant burst (PERF-08):** client p95 2,558 ms without statement logging
  in this run (2.5 s in section 9). The limit is the single API process and its pool of 20:
  `Client:ClientRead` is 12-15 of 20 backends, and the database work per scan is about 10 ms. It
  needs horizontal scaling: several API processes or instances behind the load balancer, then a
  larger pool once CPU allows. This has to be measured on production-sized hardware, not on these
  4 shared vCPUs.
- **NFR-004, full-transaction reading under stress:** this follows the same limit (time between
  statements waiting for the API), plus the commit-time NOTIFY lock owned by the live module.
- **NFR-005 under 25-way concurrency:** client-side p95 52-60 ms, for the same reason (one Node
  process). It is met sequentially and at the server.
- **PERF-05 at 3 years (D-6):** the history statements are bounded by the page size, not the table
  size (51 index entries per center), but the HTTP run used 12 months. The 3-year check was EXPLAIN
  only, and without 0180.

### Independent review of this section (2026-12-03)

- The history statements, migration 0180, the lookup scenario and the commit profiler were re-read
  against NFR-003/004/005/008 and TC-PERF-005. The measured numbers above were not re-run.
- One defect was fixed in the search (not a performance change): without `center_id` the code
  alternative matched credential assignments of every visible center, so a user who is lead at one
  center and staff at another could search visits by a code of the staff center. The code
  alternative is now limited to the centers where the caller holds `credentials.read`. Q21 and
  `history-explain.ts` carry the same predicate (one more condition on the credential assignment
  row already read by the probe; the plan shape is unchanged).
- Tests added in `history-query.test.ts`: the mixed-role code search and the Center Staff window
  clamp (`staff_history_days`) on the per-center and the search paths.

### How to repeat

```sh
export PERF_RUN_DIR=/some/private/dir PERF_DATABASE_URL=postgres://postgres@localhost:5432/bkl_prf_perf_scratch
node tools/perf/src/cli.ts setup && node tools/perf/src/cli.ts enrol
node tools/perf/src/history-explain.ts                     # before/after plans, RLS on
node tools/perf/src/cli.ts run --only reads,history,lookup --rounds 10
# NFR-004, on a DISPOSABLE cluster with pg_stat_statements preloaded and csvlog on:
PERF_DATABASE_URL=postgres://postgres@localhost:5433/bkl_prf_perf_scratch \
  node tools/perf/src/cli.ts run --only burst,stress --commit-profile                       # full log
PERF_DATABASE_URL=... node tools/perf/src/cli.ts run --only burst,stress --commit-profile --commit-threshold 50
```

Results: `history.json`, `lookup.json`, `commit-burst.json` and `commit-stress.json` in
`<run dir>/results/`. The run directories hold generated secrets, and both scratch databases were
dropped after the run.

## 11. NFR-007 staff interaction INP (TC-NFR-003, TC-PERF-003; 2026-12-04, 16:01-16:02 UTC)

Lab measurement in Chromium (Playwright 1.63.0, headless), not on a BKL center PC. The slowest
supported center PC is not known (hardware list open), so the CPU was slowed through the Chrome
DevTools Protocol (`Emulation.setCPUThrottlingRate`) at 4x and 6x. During the run one of the 4 vCPUs
was busy with the 50-center data generation of section 12, so the numbers are slightly pessimistic.

Method (`e2e/review/staff-inp.review.ts`): Event Timing API (`PerformanceObserver`, type `event`,
`durationThreshold` 16 ms), entries grouped by `interactionId`, the longest entry of each interaction
is its latency (the same source web-vitals uses for INP). Signed in as a Center Lead with password and
TOTP against the real API and a seeded scratch database (synthetic data), 13 interactions repeated in
5 rounds = 65 interactions: navigation to Today, Students, History, Corrections and Reports; typing
in and clearing the student search; opening and closing (Escape) the Add student panel; opening a
student; the three History tabs. An interaction with no Event Timing entry (faster than 16 ms) is
counted as 16 ms. Web app: production build (`vite build`, served by `vite preview` with the same
`/api` proxy).

| CPU throttling | Interactions (with an entry) | p75 ms | p98 ms | Max ms | NFR-007 (p75 <= 200 ms) |
| -------------- | ---------------------------- | ------ | ------ | ------ | ----------------------- |
| 4x             | 65 (60)                      | 32     | 80     | 96     | Yes in lab              |
| 6x             | 65 (65)                      | 48     | 96     | 120    | Yes in lab              |

Reproduced by the independent review pass (2026-12-04 16:37 UTC, 4x, production build, no other
load): 65 interactions, p75 32 ms, p98 64 ms, max 80 ms; slowest kinds clear the search (p75 56 /
max 80) and open the Add student panel (56 / 64).

Slowest interactions in the first run (p75 / max, ms): open the Add student panel 80 / 96 at 4x and 88 / 120 at 6x;
open a student 48 / 64 and 88 / 96; clear the search 48 / 80 and 48 / 56; close the panel with Escape
48 / 56 and 56 / 88. Every other interaction was at or below 48 ms.

The development server (React development build, unminified) gave p75 208 ms at 4x in an earlier
2-round run on the same machine under heavier load (Add student panel 624 ms); that number is not
the product and is recorded only to explain why the measurement must use the production build.

Not covered: a real low-end PC (run the same spec on the slowest PC BKL buys, with
`INP_CPU_RATE=1`), field INP from real staff sessions (no client telemetry in this release), and
screens with large result sets (the seeded center has 160 students).

How to repeat:

```sh
REVIEW_WEB=build npx playwright test -c e2e/review/playwright.config.ts staff-inp
INP_CPU_RATE=6 INP_ROUNDS=5 REVIEW_WEB=build npx playwright test -c e2e/review/playwright.config.ts staff-inp
```

Result: `e2e/test-results/review/inp.json` (every interaction, p75 per kind and overall). The run
uses its own scratch database (`bkl_review_scratch`) and ports 3337 / 5337.

## 12. BIZ-012 / H-5: 50 centers, instant burst with 1, 2 and 3 API processes (2026-12-04, 16:02-16:29 UTC)

Requirements: BIZ-012 (50 centers on one installation), NFR-003, NFR-010, NFR-063, PERF-08
(TC-PERF-008), PERF-03, PERF-05 (TC-PERF-005). Lab only, same caveats as section 7.

### Run facts

| Item      | Value                                                                                                                                                                                                                                 |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Build     | git `6894897` working tree; API `apps/api/dist` built 2026-12-03 22:01 UTC, `node dist/server.js`, jobs enabled in the first process only                                                                                             |
| Machine   | 4 vCPU Intel Xeon 2.30 GHz, shared with other agents (load average 0.8-1.4 before each run); PostgreSQL 16 default memory settings, API pool max 20 per process                                                                       |
| Data      | `h5` scenario with `--history-months 6`, scratch DB: 50 centers, 15,000 students, 20,978 enrolments, 15,050 credentials, 157 business days, 2,985,228 raw scans, 1,156,143 sessions; 6.3 GB. Generation 8.5 min                       |
| Stations  | 50 (one per center), enrolled through the real API                                                                                                                                                                                    |
| Isolation | after enrolment the database was copied (`CREATE DATABASE ... TEMPLATE`), and each stress run started from a fresh copy, so every run scanned the same codes as first arrivals                                                        |
| Topology  | `--api-processes n`: n API processes on their own ports behind the harness's round-robin TCP balancer (`tools/perf/src/run-env.ts`, `startApiCluster`) on `PERF_API_PORT`; the balancer splits connections, and the split is recorded |

The 50 centers x 3 years data set (D-6, NFR-063) was started first (`--history-months 36`) and
stopped after 10 centers: 10 centers x 36 months took 7.8 GB, so 50 centers would need about 39 GB
of database on a disk that had 28 GB free and is shared with other work. The 3-year size is
therefore **not** loaded here; the history statements are bounded by page size (section 10), and
the full D-6 run stays on staging (BLK-01).

### PERF-08: 1,000 scans at the same instant (50 centers x 20) and the ramp

| API processes | Connections per process | Instant p50 / p95 / p99 ms | Errors   | Waiting DB backends (`Client:ClientRead`, mean) | Ramp p95 / p99 ms at 30, 60, 120, 200 scans/s | Knee          |
| ------------- | ----------------------- | -------------------------- | -------- | ----------------------------------------------- | --------------------------------------------- | ------------- |
| 1             | all                     | 3,301 / 5,198 / 5,356      | 0 / 1000 | 15.5                                            | 62 / 433; 25 / 121; 26 / 94; 33 / 117         | none to 200/s |
| 2             | 545 / 545               | 3,682 / 5,395 / 5,551      | 0 / 1000 | 30.1                                            | 28 / 61; 25 / 45; 39 / 78; 97 / 204           | none to 200/s |
| 3             | 389 / 389 / 389         | 3,804 / 5,946 / 6,106      | 0 / 1000 | 46.3                                            | 36 / 157; 25 / 28; 37 / 62; 570 / 763         | none to 200/s |

All 1,000 instant scans were recorded as arrivals in every run; no ramp step had errors. The
achieved ramp rate equalled the target at every step.

What this shows:

- **Sustained load is met at 50 centers.** Up to 200 scans/s (for comparison, all 15,000 H-5 students arriving within 10 minutes is 25 scans/s) p95 stays at or under 100 ms with one or two processes. NFR-003 and NFR-010 hold in
  the lab for sustained arrival rates.
- **The single-instant burst is a throughput limit of this host, not a lock or pool limit.** 1,000
  requests at once drain at about 185-200 scans/s, so the last ones wait about 5 s (NFR-003 p95
  500 ms **not met** for this model). More API processes did not help on these 4 shared vCPUs: each
  extra process adds a pool of 20 whose connections mostly sit in `Client:ClientRead` (the database
  waits for Node), and the extra Node processes compete with PostgreSQL and the load generator for
  the same CPUs, so the burst got slightly slower (p95 5.2 s, 5.4 s, 5.9 s) and the 200/s step
  degraded with 3 processes. No advisory-lock waits were seen (F-3 fixed, section 9).
- **Limits of the multi-process measurement (reviewer note).** The harness balancer is a TCP pipe
  inside the load-generator process (one Node.js thread that also sends the 1,000 requests), so with
  2 and 3 processes every byte crosses one more single-threaded hop on the same 4 vCPUs. The 2 and 3
  process rows are therefore an upper bound on latency, not a measurement of the production edge
  (Caddy, `infra/compose/caddy/Caddyfile`, on its own CPU). This does not change the conclusion
  below: the burst is CPU-bound on this host. (The soak monitor now sums memory and descriptors over
  every API process of a cluster; the runs in this section did not use the soak.)
- **What would meet it:** throughput of roughly 2,000 scans/s for a 1,000-scan instant burst, i.e.
  API processes on separate cores or instances from the database. That can only be measured on
  production-sized hardware (BLK-01). The instant model is also harsher than reality (children queue
  at one scanner per center: 50 stations can submit at most 50 scans at the same moment); a burst of
  50 simultaneous scans is well inside the measured sustained capacity.

### Staff reads at 50 centers (1 API process, 3 rounds x 50 centers = 150 sequential requests each)

| Read                                     | p50 ms | p95 ms | p99 ms | Errors |
| ---------------------------------------- | ------ | ------ | ------ | ------ |
| Today                                    | 27.0   | 51.8   | 60.3   | 0      |
| Present now                              | 6.6    | 10.7   | 15.1   | 0      |
| Daily register                           | 8.5    | 12.6   | 17.6   | 0      |
| History, 12-month window (6 months held) | 29.6   | 45.4   | 54.0   | 0      |
| History, next page                       | 33.1   | 45.5   | 50.1   | 0      |
| History search by code                   | 21.4   | 32.5   | 44.2   | 0      |
| History search by name                   | 40.1   | 55.5   | 65.7   | 0      |
| Credential lookup                        | 7.8    | 12.7   | 18.5   | 0      |
| Monthly summary                          | 15.9   | 26.4   | 29.1   | 0      |
| PERF-03: 150 Today + 150 present at once | 886    | 1,415  | 1,462  | 0      |

Day close across 50 centers: 50 centers in 0.6 s (p95 14 ms per center); there were no open sessions
on the run day (fresh copy), so this times the per-center pass only, not session closing.

### How to repeat

```sh
export PERF_RUN_DIR=/some/private/dir PERF_DATABASE_URL=postgres://postgres@localhost:5432/bkl_prf_perf_scratch
node tools/perf/src/cli.ts setup --scenario h5 --history-months 6   # 36 for D-6 where the disk allows (~40 GB)
node tools/perf/src/cli.ts enrol
psql -c "CREATE DATABASE bkl_prf_perf_tpl_scratch TEMPLATE bkl_prf_perf_scratch"   # optional: same start for each run
for n in 1 2 3; do
  # optional: drop bkl_prf_perf_scratch and recreate it from the template here
  node tools/perf/src/cli.ts run --only stress --api-processes $n
done
node tools/perf/src/cli.ts run --only reads,history,dayclose --rounds 3
node tools/perf/src/cli.ts teardown
```

Results: `stress.json` (with `topology.apiProcesses` and `topology.balancerConnections`),
`reads.json`, `history.json`, `dayclose.json` in `<run dir>/results/`. The run directory held
generated secrets; the numbers above are copied from it, and both scratch databases were dropped
after the run.
