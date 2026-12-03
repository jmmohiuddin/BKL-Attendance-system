# Environments, configuration and hosting portability

WP-I2: OPS-001, OPS-012, OPS-014, SEC-019, SEC-022; DOC-022 §2-§6, §9, §13.

## Environments

| Environment         | Purpose                                                                         | Data                                                                         | How it runs                                                                                                                    | Who deploys                                                        |
| ------------------- | ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------ |
| Development         | Engineer workstations                                                           | Generated fixtures (`apps/api` factories, `scripts/ops/drill-seed.mts`)      | `pnpm dev:api` + `pnpm dev:web` on a local PostgreSQL 16, or `docker compose up -d db` (+ `--profile app` for the built image) | Engineers                                                          |
| Test (CI)           | Every push and pull request                                                     | Generated, reset every run (namespaced test databases)                       | `.github/workflows/ci.yml` with a `postgres:16` service                                                                        | Pipeline                                                           |
| QA / hardware bench | Functional, hardware and recovery tests                                         | Synthetic only (DOC-035)                                                     | Staging image on the bench host                                                                                                | Pipeline after QA approval                                         |
| Staging             | Release candidate, UAT, migration and rollback rehearsal                        | Generated or irreversibly anonymised only, never production copies (SEC-042) | `docker-compose.staging.yml` (+ `docker-compose.monitoring.yml`) on the staging server                                         | Pipeline (`deploy-staging`)                                        |
| Pilot channel       | Pilot centers on the **production** deployment, selected by the station channel | Real data of the pilot centers under BKL rules                               | Production + `infra/release/station-versions.json` pilot channel                                                               | Pipeline with manual approval                                      |
| Production          | All centers                                                                     | Real data                                                                    | Same image as staging; host per the region decision (below)                                                                    | Pipeline with manual approval (`production` environment reviewers) |

Each environment has its own database, bucket, domain, credentials and age recipients. Nothing is shared
between staging and production. Never copy a production backup into staging.

## Configuration matrix

The application is configured only through environment variables, read and validated in
`apps/api/src/config.ts`. In production the API refuses to start with a missing value, a weak or placeholder
secret, or a non-HTTPS `BASE_URL`.

| Variable                                                     | Development                   | Staging                                                                                     | Production                                                                                           | Secret? |
| ------------------------------------------------------------ | ----------------------------- | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ------- |
| `NODE_ENV`                                                   | development                   | production                                                                                  | production                                                                                           | no      |
| `BASE_URL`                                                   | http://localhost:3000         | https://staging host                                                                        | https://production host (BKL subdomain)                                                              | no      |
| `TRUST_PROXY`                                                | false                         | 1 (Caddy edge)                                                                              | 1 (edge/load balancer hop count)                                                                     | no      |
| `PORT` / `HOST`                                              | 3000 / 0.0.0.0                | 3000                                                                                        | 3000                                                                                                 | no      |
| `DATABASE_URL`                                               | local `bkl_api` login         | `bkl_api@db`                                                                                | `bkl_api` on managed PostgreSQL, `sslmode=verify-full`                                               | yes     |
| `DATABASE_APP_ROLE`                                          | bkl_app                       | bkl_app                                                                                     | bkl_app                                                                                              | no      |
| `DATABASE_MIGRATION_URL`                                     | owner login                   | `bkl_owner` (`migrate.env`: migrate service, `audit-chains`; with `api.env`: `rotate-keys`) | owner login (migrate job and the one-off jobs; on the API only once `retention_purge_enabled` is on) | yes     |
| `DATABASE_APP_LOGIN_USER`                                    | bkl_api                       | bkl_api                                                                                     | bkl_api                                                                                              | no      |
| `DATABASE_POOL_MAX`                                          | 10                            | 20                                                                                          | 20 (per instance; within the managed plan's connection limit)                                        | no      |
| `DATABASE_POOL_ACQUIRE_TIMEOUT_MS`                           | 10000 (default)               | 10000 (`api.env`)                                                                           | 10000; keep well below the edge and station request timeouts                                         | no      |
| `DATABASE_POOL_READ_ACQUIRE_TIMEOUT_MS`                      | 3000 (default)                | 3000 (`api.env`)                                                                            | 3000; never above the write value (capped)                                                           | no      |
| `SESSION_SECRET`, `CREDENTIAL_PEPPER`, `DATA_ENCRYPTION_KEY` | random per developer          | generated (`generate-secrets.sh`)                                                           | secret manager, 32 random bytes each                                                                 | yes     |
| `CREDENTIAL_PEPPER_PREVIOUS`, `DATA_ENCRYPTION_KEY_PREVIOUS` | unset                         | unset; commented lines in `api.env`                                                         | unset; set only during a key rotation window, then removed                                           | yes     |
| `JOBS_ENABLED`                                               | true                          | true                                                                                        | true on exactly one instance (Package C: one worker instance)                                        | no      |
| `OPS_METRICS_TOKEN`                                          | unset (staff `ops.read` only) | generated                                                                                   | secret manager (≥ 32 chars)                                                                          | yes     |
| `APP_VERSION`, `GIT_COMMIT`                                  | dev                           | baked into the image                                                                        | baked into the image                                                                                 | no      |
| `LOG_LEVEL`                                                  | debug / info                  | info                                                                                        | info                                                                                                 | no      |
| `WEB_DIST_DIR`                                               | n/a (Vite dev server)         | `/app/apps/web/dist` (set in the image)                                                     | same                                                                                                 | no      |
| Backup (`BACKUP_*`, `PG*`)                                   | optional                      | `backup.env`                                                                                | `/etc/bkl-backup/env` + secret manager                                                               | partly  |
| Monitoring (`BKL_MONITOR_DATABASE_URL`, `PGPASSWORD`)        | optional                      | `monitor.env`                                                                               | secret manager                                                                                       | yes     |

`WEB_DIST_DIR` is set by the image, but the API does not read it yet. Until the API serves the web build
itself (an integration item for the API owner), the staging stack serves it from the edge: the one-shot
`web-assets` service copies `apps/web/dist` out of the **same release image** into a volume, and Caddy
serves it with the single-page fallback, long-lived caching for hashed bundles, `no-cache` for
`index.html`, the station service worker and manifest, and the same CSP as the API
(`infra/compose/caddy/Caddyfile`). API and web therefore always come from one image and one version. A
host without Caddy needs the same three rules (or a CDN in front).

## Encryption at rest (SEC-019, NFR-051)

| Data                          | How it is encrypted at rest                                                                                                                                   |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Database volume (self-hosted) | the host's disk encryption (LUKS on the data volume, or the provider's encrypted block storage); a host-provisioning item, checked in the configuration audit |
| Database (managed)            | the provider's storage encryption (on by default on the researched providers; confirm in the configuration record)                                            |
| Backups and WAL archive       | age, before anything leaves the database host (`infra/backup`)                                                                                                |
| Card codes, encrypted fields  | application-level, `DATA_ENCRYPTION_KEY` / `CREDENTIAL_PEPPER` (API)                                                                                          |

The compose files cannot enforce disk encryption of the host; the environment's configuration record must
state how it is met before production data is loaded (blocked on the host choice, OQ-031).

`CREDENTIAL_PEPPER` and `DATA_ENCRYPTION_KEY` cannot be rotated by simply changing them. They protect
stored card codes and encrypted fields. Rotation is the planned re-key job `rotate-keys` with the old
values kept as `CREDENTIAL_PEPPER_PREVIOUS` / `DATA_ENCRYPTION_KEY_PREVIOUS` during the window
(`docs/runbooks/README.md`, "Key and pepper rotation"): never replace them without it. `SESSION_SECRET` rotation signs everyone out, which is acceptable outside center hours.

## Secrets (OPS-012)

- Local and staging: `infra/compose/generate-secrets.sh local|staging` writes
  `infra/compose/secrets/<env>/`. The directory is git-ignored and mode 700, and the script refuses to
  overwrite an existing environment.
- Production: the hosting provider's secret manager, or an encrypted vault with **two named holders**.
  Secrets are rotated when a holder leaves and yearly. Record each rotation in the secrets register (date,
  secret, who) and never record the value itself.
- Never put a secret in the repository, an image, a compose file, a workflow file or a log. CI runs a secret
  scan (gitleaks) on every build.
- Database roles (SEC-019):

  | Role              | Rights                                              |
  | ----------------- | --------------------------------------------------- |
  | `bkl_owner`       | owns the schema; migrations only                    |
  | `bkl_api`         | application login, member of `bkl_app`; RLS applies |
  | `bkl_backup`      | read-only, BYPASSRLS, for dumps                     |
  | `bkl_monitor`     | read-only on 6 tables, for monitoring               |
  | `bkl_replication` | base backups only                                   |

  There is no shared superuser in daily use.

## Hosting portability

Everything that runs centrally is one OCI image plus PostgreSQL 16, so any of the researched options can
host it without code changes:

| Option (DOC-022 §2)                                                         | How this repository deploys there                                                                                                                                                                                                          |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| VPS (DigitalOcean Droplet, Lightsail, Hetzner, Alpha Net KVM in Bangladesh) | `docker-compose.staging.yml` as the production template: edge (Caddy, automatic ACME TLS), api, migrate, backup + monitoring overlay. Self-hosted PostgreSQL uses `infra/backup/postgresql/archive.conf` for PITR                          |
| VPS + managed PostgreSQL (Package B)                                        | Same compose file without the `db` service; `DATABASE_URL` points at the managed cluster (`sslmode=verify-full`). The provider's PITR replaces WAL archiving; the nightly encrypted dump and the off-site copy stay (provider-independent) |
| PaaS / container platform                                                   | Run the image with the same environment variables. The `migrate` command (`node apps/api/dist/core/db/migrate-cli.js`) is a release job that runs before the new version starts                                                            |
| Two app servers (Package C)                                                 | Same image on both servers behind a load balancer, `JOBS_ENABLED=true` on one of them only. See [horizontal scaling](#horizontal-scaling-nfr-003-burst-targets)                                                                            |

What changes per host is only infrastructure detail: DNS, firewall rules (inbound 443 and 80 only),
where the secrets come from, and where the backup bucket lives. The backups are logical dumps in the
standard `pg_dump` format, encrypted with age. They restore on any PostgreSQL 16 or later, so moving
providers is a restore (DOC-045 RB-C), not a migration project.

## Horizontal scaling (NFR-003 burst targets)

The lab run of 2026-12-03 ([performance report](../../qa/performance-report.md) sections 8-9) shows
where one API process stops: with per-center audit chains enabled, 500 scans arriving in the same
instant (25 centers x 20) are answered with p95 about 2.5 s against the NFR-003 target of 200 ms,
with 0 errors. The database is no longer the limit (no advisory-lock waits once `audit-chains enable`
has run); about 15 of 20 pool connections wait for the single Node process (`Client:ClientRead`).
Sustained load (30 scans/s with 630 live dashboards) already meets NFR-003 and NFR-010 in the lab.

The path to the opening-time burst targets is **more API processes, not a bigger single process**.
The application is built for it:

- **Live feed across instances.** Every API process holds one PostgreSQL `LISTEN` connection; a scan
  committed on any instance is announced with `pg_notify` and reaches the SSE subscribers of every
  instance. A process that loses its `LISTEN` connection reconnects and catches its subscribers up
  from `live_feed`. Staff screens can therefore be served by any instance; no sticky sessions are
  needed (staff sessions are in the database).
- **Audit chains per center.** After `audit-chains enable`
  ([deployment guide](../../deployment/README.md#audit-chains-per-center-hash-chains)), scans of
  different centers append to different hash chains and commit in parallel, on any instance.
  Without the switch, every audited write of every instance serialises on the one global chain, and
  adding instances does not help the burst.
- **Jobs.** Jobs are claimed with `FOR UPDATE SKIP LOCKED`, so several instances may run them;
  running them on one instance (`JOBS_ENABLED=false` on the others) keeps the request instances free
  for the morning burst.
- **Idempotency** of scans is enforced in the database, so a station retry that lands on another
  instance is still answered once.
- **Rate limits are per process** (SEC-017): with _n_ instances behind the edge the effective limit
  per user or station is up to _n_ times the configured value. The edge or WAF is the outer limit
  (SEC-023).

How to scale:

1. Run _n_ `api` containers of the same image. Compose:
   `docker compose -f docker-compose.staging.yml up -d --no-deps --no-recreate --scale api=<n> api`.
   The Caddy edge balances over every `api` container it resolves (as in the rolling deploy).
2. Size the pool: _n_ x `DATABASE_POOL_MAX` plus the migrate, backup, monitoring and job
   connections, plus one `LISTEN` connection per instance, must stay below the server's
   `max_connections` (managed plans: the plan limit). Two or three instances with
   `DATABASE_POOL_MAX=20` fit a default `max_connections=100`; beyond that lower the pool per
   instance or raise `max_connections`.
3. Keep `DATABASE_POOL_ACQUIRE_TIMEOUT_MS` / `DATABASE_POOL_READ_ACQUIRE_TIMEOUT_MS` at their
   defaults: an overloaded instance answers 503 + `Retry-After` and the station keeps the scan
   queued, instead of hanging.
4. Re-run the burst (`node tools/perf/src/cli.ts run --only stress`) on production-sized hardware
   with the chosen instance count before claiming NFR-003; the lab run is not evidence for
   production (DOC-039 entry criteria are not met).

## Region decision: OQ-031 (BKL blocker)

DEC-009 proposes DigitalOcean Singapore, with Bangalore or AWS Mumbai as alternatives and a priced
Bangladesh-hosted fallback (Alpha Net KVM). This is a **proposal awaiting BKL**:

- OQ-031 asks whether BKL or the BRAC/Kumon group has a hosting policy, and whether the data must stay in
  Bangladesh.
- Counsel has not classified child attendance data under the February 2026 amendment (restricted data or
  CII).

Until BKL answers:

- No production host, domain, bucket or secret manager is provisioned. The release workflow records the
  approved image digest but deploys nowhere (`deploy-production`).
- The full DR drill (RB-C), the off-site bucket and the log store for the access log are blocked.
- Everything above is portable, so the answer changes only the hosting row, not the code.

## Network and access (DOC-022 §6, §9)

- Centers: outbound HTTPS 443 only; no inbound ports.
- Cloud:
  - the edge terminates TLS 1.2/1.3 with HSTS (`infra/compose/caddy/Caddyfile`)
  - api, db, backup and monitoring run on private networks; `backend` is `internal: true` in compose, and
    the database never has a public port
  - Prometheus and Alertmanager bind to the host's 127.0.0.1
- Administration only with named accounts and MFA, over SSH from allow-listed addresses or a VPN.
  Review the firewall rules quarterly.
