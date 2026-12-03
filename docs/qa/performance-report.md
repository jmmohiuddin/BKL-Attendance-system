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

| Item                        | Reason                                                                                                                                                                                                               |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| H-5 50 centers, D-6 3 years | The generator's `large` scenario is 25 centers x 12 months (about 8 min to generate on this machine). 50 centers x 3 years would be about 6x the data and the default 128 MB `shared_buffers`; it belongs on staging |
| NFR-007 INP (TC-PERF-003)   | No browser-side INP measurement was run for staff screens; needs Playwright/Lighthouse traces on representative hardware                                                                                             |
| PERF-10 slow network        | Not run (needs network shaping at the station; the local-first path is covered by TC-PERF-001 from the queue)                                                                                                        |
| PERF-09 10 hours            | Shortened to 15 minutes in this run                                                                                                                                                                                  |
| NFR-004 commit time         | See section 3 (no `pg_stat_statements`, server histogram empty)                                                                                                                                                      |
| TC-PIL-003                  | Pilot measurement; only the method (scan-to-screen from UUIDv7 time) is prepared                                                                                                                                     |

## 7. Caveats

- 4 vCPUs shared by the load generator, API, PostgreSQL and other agents' processes; production will
  be different hardware in Singapore (DEC-009) with a WAN leg (T4, about 85-120 ms indicative).
- PostgreSQL runs with default memory settings, so the 3-million-row tables are partly read from disk.
- The thresholds are provisional objectives (RISK-026), not guarantees.
