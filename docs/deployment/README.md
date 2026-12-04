# Deployment guide

How to install and update the BKL Student Attendance System on a server. Requirements: DOC-011,
OPS-001 to OPS-005, OPS-008, OPS-012, OPS-014, SEC-019 to SEC-022, NFR-023, NFR-045, NFR-092, NFR-093.

The operating side is covered elsewhere:

- day-to-day running: [runbooks](../runbooks/README.md)
- releases and rollback: [release](../ops/release/README.md)
- backup and restore: [backup](../ops/backup/README.md) and [restore](../ops/restore/README.md)
- monitoring: [monitoring](../ops/monitoring/README.md)
- environments and secrets: [environments](../ops/environments/README.md) and
  [security](../ops/security/README.md)

This guide covers what a first installation needs and why.

## Contents

1. [Architecture](#architecture)
2. [Prerequisites](#prerequisites)
3. [PostgreSQL roles](#postgresql-roles)
4. [Configuration and secrets](#configuration-and-secrets)
5. [Migrations](#migrations)
6. [Audit chains (per-center hash chains)](#audit-chains-per-center-hash-chains)
7. [First administrator](#first-administrator)
8. [TLS and reverse proxy](#tls-and-reverse-proxy)
9. [Serving the web app and the station service worker](#serving-the-web-app-and-the-station-service-worker)
10. [Background jobs](#background-jobs)
11. [Scaling out](#scaling-out)
12. [Backups](#backups)
13. [Key and pepper rotation](#key-and-pepper-rotation)
14. [Verifying an installation](#verifying-an-installation)
15. [Updates and rollback](#updates-and-rollback)
16. [Production checklist](#production-checklist)
17. [Decisions still open](#decisions-still-open)

## Architecture

```
 browsers (staff app /staff/, station kiosk /station/)
        │ HTTPS (TLS 1.2+, HSTS)
        ▼
 edge: Caddy ─── /api/*, /health, /ready ──▶ api (Node 22, Fastify; 1..n containers)
        │                                         │  SET ROLE bkl_app, RLS
        └── everything else: /srv/web             ▼
            (web build from the same image)    PostgreSQL 16 (private network only)
                                                  ▲
                                   backup (nightly encrypted dump, WAL) ┘
```

- **One release image** (`Dockerfile`) contains the API build, the web build (`apps/web/dist`), the
  migrations and the ops scripts.
- The API does **not** serve the web build. The edge proxy serves it from a volume that a one-shot
  `web-assets` container fills from the same image. This keeps API and web on one version.
- The reference shape is `docker-compose.staging.yml`. It has the services `db`, `migrate`, `api`,
  `web-assets`, `edge` and `backup`, and `docker-compose.monitoring.yml` adds the monitoring stack.
- Production uses the same image and the same order of steps. Where a managed database or secret
  manager replaces a compose service, the requirements in this guide still apply.

## Prerequisites

| Item              | Version or requirement                                                                                                                      |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Container runtime | Docker Engine with Compose v2 (or any OCI runtime that can run the same image and the same steps)                                           |
| Image             | `bkl-attendance:<version>`, built by CI from `Dockerfile` (`node:22-bookworm-slim`). Pin it by digest in production                         |
| PostgreSQL        | 16, UTF-8, data checksums on, not reachable from the internet                                                                               |
| Domain and TLS    | A DNS name for the service. Caddy obtains and renews ACME certificates (port 80 and 443 reachable), or put your own TLS terminator in front |
| Time              | NTP on the host. Station clocks are checked against server time (`clock_tolerance_s`)                                                       |
| Region            | Hosting region **BKL-pending** (OQ-031, [environments](../ops/environments/README.md#region-decision-oq-031-bkl-blocker))                   |
| Build from source | Node.js 22 (`engines: >=22`) and pnpm 10.28 (`packageManager: pnpm@10.28.0`); only for development and CI                                   |

## PostgreSQL roles

The API never connects as the owner or as a superuser (SEC-019).

| Role         | Kind          | Rights                                                                                                                                                                      | Used by                                                |
| ------------ | ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| `bkl_owner`  | LOGIN         | Owns database `bkl` and the schema; **`CREATEROLE`**, no superuser                                                                                                          | migration runner only (`DATABASE_MIGRATION_URL`)       |
| `bkl_app`    | NOLOGIN group | Created by migration `0001` with `NOLOGIN NOINHERIT NOBYPASSRLS`. It has the table privileges; row-level security applies; it has no DELETE or UPDATE on append-only tables | assumed by the API with `SET ROLE` on every connection |
| `bkl_api`    | LOGIN         | No rights of its own; member of `bkl_app`                                                                                                                                   | the API (`DATABASE_URL`)                               |
| `bkl_backup` | LOGIN         | `pg_read_all_data`, `BYPASSRLS`, read-only by default                                                                                                                       | backups                                                |

Additional monitoring and replication roles are described in
[environments](../ops/environments/README.md#secrets-ops-012).

**The CREATEROLE note.** Migration `0001` creates the `bkl_app` group role. After applying the
migrations, the runner runs `GRANT bkl_app TO <DATABASE_APP_LOGIN_USER>`. Both steps need the owner to
hold `CREATEROLE`. On PostgreSQL 16, the owner also needs admin rights on `bkl_app`; it gets them
automatically when it created the role.

If your platform does not allow `CREATEROLE` (some managed services), an administrator does both steps
once, before the first migration:

```sql
CREATE ROLE bkl_app NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
GRANT bkl_app TO bkl_api;
GRANT bkl_app TO bkl_owner WITH ADMIN OPTION;  -- so later runs can repeat the grant
```

Migration `0001` creates `bkl_app` only when it does not exist yet.

For compose environments, `infra/compose/postgres/init/10-bkl-roles.sh` creates `bkl_owner`
(LOGIN CREATEROLE), `bkl_api` and `bkl_backup`, and the database, when the database volume is first
initialised. The passwords come from compose secrets.

## Configuration and secrets

**[Environment variables](environment-variables.md)** lists every variable with its default and rules.
That file is generated from `apps/api/src/config.ts`.

**Minimum for the API:** `NODE_ENV=production`, `BASE_URL` (https), `TRUST_PROXY`, `DATABASE_URL`,
`SESSION_SECRET`, `CREDENTIAL_PEPPER` and `DATA_ENCRYPTION_KEY`.

**Minimum for the migrate job:** `DATABASE_MIGRATION_URL` and `DATABASE_APP_LOGIN_USER`. The same
environment (compose: `migrate.env`) runs the one-off owner job `audit-chains`. `rotate-keys` needs
the API environment (it validates it and reads the keys) **plus** the owner connection
`DATABASE_MIGRATION_URL`; see [key and pepper rotation](#key-and-pepper-rotation).

**Recommended for the API as well:**

| Variable                                | Default        | Why                                                                                                                                                                                   |
| --------------------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_POOL_ACQUIRE_TIMEOUT_MS`      | `10000`        | Longest wait for a pooled connection on scans, sync, writes and jobs. On expiry the answer is 503 + `Retry-After` and the station keeps the scan queued. Keep it below proxy timeouts |
| `DATABASE_POOL_READ_ACQUIRE_TIMEOUT_MS` | `3000`         | The same for staff reads (GET/HEAD), so an overloaded or unreachable database answers quickly instead of hanging. Capped at the write value                                           |
| `OPS_METRICS_TOKEN`                     | unset          | At least 32 characters; lets Prometheus scrape `/api/v1/ops/metrics` with a Bearer token. Put the same value in the Prometheus `metrics_token` secret                                 |
| `DATABASE_MIGRATION_URL` (on the API)   | `DATABASE_URL` | Only when the setting `retention_purge_enabled` is turned on: the API opens the owner connection for retention purges and for nothing else                                            |

`CREDENTIAL_PEPPER_PREVIOUS` and `DATA_ENCRYPTION_KEY_PREVIOUS` stay unset except during a
[key rotation](#key-and-pepper-rotation) window.

- Generate secrets with a CSPRNG, for example
  `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`.
  `infra/compose/generate-secrets.sh staging --domain <host> --acme-email <mailbox>` writes all secret
  and env files of a compose environment to `infra/compose/secrets/<env>/` (git-ignored).
- **`CREDENTIAL_PEPPER` and `DATA_ENCRYPTION_KEY` are never simply replaced.** Rotate them only with the
  re-key job (`docs/runbooks/README.md`, "Key and pepper rotation"), keeping the old values as
  `CREDENTIAL_PEPPER_PREVIOUS` / `DATA_ENCRYPTION_KEY_PREVIOUS` until `verify` is clean.
  - Changing the pepper without the job makes every stored card code unknown: every scan then
    answers "ask your teacher".
  - Changing the data key makes stored code values, MFA secrets and export files unreadable.
  - Keep both in the secret manager with two named holders (OQ-034, **BKL-pending**), and in the
    sealed key escrow used for restores.
  - See [key and pepper rotation](../runbooks/README.md#key-and-pepper-rotation).
- The API logs never contain these values. A configuration error names the variable, never its value.

## Migrations

- Files are in `apps/api/migrations/NNNN_name.sql`. They are forward-only.
- Each file runs in its own transaction, under an advisory lock, so two runners cannot collide.
- `schema_migration` records each file with its SHA-256 checksum. The runner stops if an applied file
  changed or is missing. **Never edit an applied migration.** Add a new one.

| Where             | Command                                                                             |
| ----------------- | ----------------------------------------------------------------------------------- |
| Release image     | `node apps/api/dist/core/db/migrate-cli.js` (the compose `migrate` service)         |
| Compose (staging) | `docker compose -f docker-compose.staging.yml run --rm migrate`                     |
| Source checkout   | `pnpm --filter @bkl/api migrate` (reads `.env` at the repository root if it exists) |

- The runner uses `DATABASE_MIGRATION_URL`, or `DATABASE_URL` when that is unset.
- It prints `[migrate] done: N applied, M already applied`. Exit code 1 means it failed; the API must
  not start on a failed migration (compose: `service_completed_successfully`).
- Migrations are **expand-then-contract**: a release never removes what the previous release still
  uses. Because of this, a rollback does not need a schema rollback
  ([release](../ops/release/README.md#rollback--15-minutes-nfr-093)).
- `/ready` answers 503 `schema not current` until the database schema matches the release.

## Audit chains (per-center hash chains)

Migration `0160_audit_center_chains.sql` (with `0161_audit_chain_rls.sql`) adds one audit hash chain per center next
to the global chain. Scans of different centers then append to different chains and no longer wait
for each other; this removed the single-chain serialisation that limited the opening-time scan burst
(finding F-3, [performance report](../qa/performance-report.md) section 9). Tamper evidence is
unchanged: every chain is hash-linked, has its own head and is covered by the daily digest and by
`verify-audit-chain.mts` (FR-102, FR-103, SEC-029).

| Database                              | Chain mode after migrating | What to do                                         |
| ------------------------------------- | -------------------------- | -------------------------------------------------- |
| New installation (no audit rows yet)  | `per_center`               | Nothing: `status` shows `per_center`               |
| Upgraded installation with audit rows | `global` (as before)       | Run `audit-chains enable` once, as described below |

An upgraded database stays in `global` mode so that the previous release, which writes only to the
global chain, can still run beside the new one during the rolling release. The switch is a separate,
deliberate step:

```sh
# Release image (compose): the migrate service has the owner connection (migrate.env)
docker compose -f docker-compose.staging.yml run --rm --no-deps migrate \
  node apps/api/dist/cli/audit-chains.js status        # add --json for machine-readable output
docker compose -f docker-compose.staging.yml run --rm --no-deps migrate \
  node apps/api/dist/cli/audit-chains.js enable

# Source checkout (reads .env at the repository root)
cd apps/api
node --env-file-if-exists=../../.env src/cli/audit-chains.ts <status|enable> [--json]
```

- It connects with `DATABASE_MIGRATION_URL` (the schema owner); as the API login it fails with
  "permission denied". It prints no secret. Exit code 0 means done, 1 failed, 2 usage error.
- `enable` is idempotent: a second run prints "already enabled" and changes nothing. The switch is
  recorded in the audit log as `audit.chain_mode_changed` in the same transaction.

**When to enable.**

1. **After migrating, and only after every API and worker instance runs a release that includes
   migration 0160.** Older releases cannot append audit rows once the switch is made: their writes
   would be refused.
2. **During a quiet window** (outside center hours, OPS-005): the switch locks the chain head
   briefly.
3. Before enabling, confirm the rollback plan: **the switch is one-way.** After `enable`, a rollback
   to a release below migration 0160 is no longer possible (forward-fix only, see
   [updates and rollback](#updates-and-rollback)). Until `enable` has run, the previous release can
   still be redeployed as usual. OPS-003 requires the previous artifact to stay deployable for at
   least one release, so **enable only after this release is accepted in the release log** (its
   rollback window is closed: the pilot or production checks after the deploy have passed and the
   release manager has signed it off), and at the latest together with the next release. Never enable
   in the same window as the deploy.
4. Afterwards: `audit-chains status` shows `per_center`, and
   `node scripts/ops/verify-audit-chain.mts --database-url <read-only url>` exits 0.

Horizontal scaling only helps the scan burst once the chains are per center (see
[scaling out](#scaling-out)).

## First administrator

Create the first HQ Administrator once, after the migrations. The command refuses to run while an
active HQ Administrator exists (`--force` overrides that; use it only for recovery).

Source checkout:

```sh
BOOTSTRAP_ADMIN_LOGIN=farida.rahman BOOTSTRAP_ADMIN_DISPLAY_NAME="Farida Rahman" \
  pnpm --filter @bkl/api bootstrap:admin
# the initial password is read from standard input when BOOTSTRAP_ADMIN_PASSWORD is unset
```

Release image (compose):

```sh
docker compose -f docker-compose.staging.yml run --rm api \
  node apps/api/dist/cli/bootstrap-admin.js --login farida.rahman --display-name "Farida Rahman"
```

- Use the named login of the person who will hold the account (FR-071). The command refuses a
  generic login such as `admin`, `hq.admin` or `center1` and exits with code 1, the same rule the
  API applies when a user is created (`422 generic_login`).
- The command uses `DATABASE_URL` and `DATABASE_APP_ROLE` from the API environment.
- The password is never accepted as a command-line argument, because arguments are visible in process
  lists.
- At first sign-in the account must change its password (at least 15 characters, or 8 with MFA) and
  enrol MFA.
- Continue in the [administrator manual](../admin/README.md).

## TLS and reverse proxy

The bundled edge is Caddy (`infra/compose/caddy/Caddyfile`, configured by `BKL_DOMAIN` and
`ACME_EMAIL`):

- **TLS:**
  - TLS 1.2 and 1.3 only, ACME certificates renewed automatically, HTTP redirected to HTTPS
  - HSTS `max-age=31536000; includeSubDomains`
  - The synthetic check alerts 14 days before expiry
    ([certificates](../ops/security/README.md#certificates-and-dns-ops-014))
- **Routing:**
  - `/api/*`, `/health` and `/ready` go to every running `api` container (DNS A records refreshed every
    2 s). A failed dial is retried on another container for up to 15 s, which is what makes rolling
    releases possible.
  - **Server-Sent Events** (`/api/v1/centers/{id}/stream`) are proxied with `flush_interval -1`. The API
    also sends `X-Accel-Buffering: no`.
- **Proxy timeouts:** idle and read timeouts must be longer than the 15 s SSE heartbeat; 60 s or more is
  recommended. See [SSE](../api/sse.md#proxies-and-load-balancers).
- **Client addresses:** set `TRUST_PROXY` on the API to the proxy hop or its address. Rate limits,
  lockout and logs then use the real client address.
- **Body size:** allow at least 7 MiB request bodies on `/api/v1/imports*` (a 5 MiB import file is sent base64-encoded, about 6.7 MiB). Other
  requests are limited to 1 MiB by the API itself.

If you use another proxy or load balancer, reproduce these rules: TLS, HSTS, the routing split, no
buffering for the stream, timeouts, forwarded headers and the cache rules below.

## Serving the web app and the station service worker

The web build (`apps/web/dist`) is one single-page application with two parts:

- the staff app under `/staff/`
- the station kiosk under `/station/`, a PWA with its own service worker `station-sw.js`

| Path                         | Cache rule                                                   | Why                                                                                                                                                                                     |
| ---------------------------- | ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/assets/*`, `/workbox-*.js` | `public, max-age=31536000, immutable`; a missing file is 404 | File names carry a content hash. A missing bundle must never fall back to `index.html` (it would be cached as a script)                                                                 |
| `*.map`                      | 404                                                          | Source maps stay inside the image                                                                                                                                                       |
| everything else              | `no-cache`, single-page fallback to `/index.html`            | `index.html`, `station-sw.js` and `station.webmanifest` must be revalidated on every load, so that a release reaches the stations without anyone at the center doing anything (NFR-092) |

**Station service worker scope.**

- The worker is registered from `/station/` with **scope `/station/`**, and the manifest has
  `start_url` and `scope` `/station/`.
- The worker therefore never controls `/staff/` pages or `/api/` requests. Staff pages are never served
  from a cache, and the API is never cached.
- Requirements:
  - Serve `station-sw.js` from the web root with a JavaScript content type.
  - Do not move the station under another path. Changing the path changes the scope, and existing
    stations keep the old worker until re-registered.
  - Do not add a `Service-Worker-Allowed` header that widens the scope.
- **Updates:**
  - The worker is registered in _prompt_ mode. A new build is downloaded in the background, but it is
    applied only when the station is quiet, its unsent queue is empty and the time is inside the update
    window (`station_update_from` to `station_update_to`).
  - Queued scans live in IndexedDB, not in the worker cache, so an update never loses them.
  - `station_min_version` forces old stations to update (426 `station-outdated`); see the
    [station update channel](../ops/release/station-update-channel.md).
- **Release order** (`scripts/ops/rolling-deploy.sh` and the compose `web-assets` service):
  - New hashed bundles are **added** next to the previous release's bundles. `index.html`, the worker
    and the manifest are replaced last.
  - A station that loaded the old `index.html` can therefore still fetch its chunks. Do not wipe the
    web root on deploy.

**Content-Security-Policy.**

- The API sets its own CSP.
- For the web app, the edge sends the same policy plus `worker-src 'self'` and `manifest-src 'self'`.
  These are needed for the station worker and manifest.
- `connect-src 'self'` means the web app and the API must be on the **same origin**.

## Background jobs

- Jobs run inside the API processes (`JOBS_ENABLED`, default on).
- Jobs are claimed with `FOR UPDATE SKIP LOCKED`, so several API containers can run them safely.
- A failed job is retried 5 times with backoff and then marked dead. Dead jobs show in `/api/v1/ops/status`
  and raise an alert ([RB-08](../ops/runbooks/README.md#rb-08-disk-storage-or-job-failure)).

| Job                                               | When                                  | Does                                                      |
| ------------------------------------------------- | ------------------------------------- | --------------------------------------------------------- |
| `attendance.day_close`                            | daily per center at `day_close_local` | Closes the attendance day; open visits become Incomplete  |
| `attendance.presence_sweep`                       | every 5 min                           | Safety-net day close, long-stay flags                     |
| `devices.station_watch`                           | every 30 s                            | Station offline, silence, unsent and readiness alerts     |
| `corrections.period_lock_reminder`                | daily per center at 09:00             | Reminds Center Leads to lock the previous month           |
| `reporting.monthly_summary_sweep`                 | every 15 min                          | Regenerates monthly summaries whose records changed       |
| `reporting.export_purge`                          | hourly                                | Deletes expired export files                              |
| `audit.daily_digest`                              | 00:20 Asia/Dhaka                      | Stores the audit chain digest and logs an off-system copy |
| `privacy.retention`                               | 02:30 Asia/Dhaka                      | Retention report, or purge when `retention_purge_enabled` |
| `core.session_cleanup`                            | every 5 min                           | Removes ended sessions                                    |
| `core.idempotency_expiry`, `core.live_feed_purge` | hourly                                | Expire request keys and old live events                   |
| `core.job_purge`, `core.login_attempt_purge`      | daily                                 | Remove old job rows and sign-in attempts                  |

## Scaling out

Several API containers of the same image can run behind the edge. Live updates work across them
(every process listens on PostgreSQL `LISTEN/NOTIFY` and serves the SSE streams of its own
clients), sessions and idempotency records live in the database, and jobs are claimed with
`SKIP LOCKED`. More instances are the planned path to the NFR-003 opening-time burst targets
(the lab limit with one process is the Node process, not the database, once the
[audit chains](#audit-chains-per-center-hash-chains) are per center). Pool sizing, rate limits per
process and the measured numbers are in
[environments: horizontal scaling](../ops/environments/README.md#horizontal-scaling-nfr-003-burst-targets).

## Backups

Backups are owned by operations ([backup](../ops/backup/README.md); OPS-008):

- managed point-in-time recovery (7 days) or WAL archiving
- a nightly encrypted dump off-site (35 daily, 12 weekly, 12 monthly)
- a weekly base backup
- a monthly isolated copy

In compose, the `backup` service (`infra/backup/`) runs as `bkl_backup` and is configured with the
`BACKUP_*` variables.

What deployment must provide:

- the `bkl_backup` role
- off-site storage credentials
- the age recipient (public key) for the encryption
- the decryption identity held by the key holders, **not** on the server

Restores and drills: [restore](../ops/restore/README.md) and the
[restore runbook](../runbooks/README.md#restore). A restored database needs the **same**
`CREDENTIAL_PEPPER` and `DATA_ENCRYPTION_KEY`.

## Key and pepper rotation

`CREDENTIAL_PEPPER` and `DATA_ENCRYPTION_KEY` are rotated with the re-key job, never by replacement
alone. The full procedure (two key holders, the window variables `*_PREVIOUS`, rolling restart, dry
run, re-key, verify, closing the window after at least 7 days) is the
[key and pepper rotation runbook](../runbooks/README.md#key-and-pepper-rotation). The command:

```sh
# Release image (compose): the API environment plus the owner connection from migrate.env, by name
set -a; . infra/compose/secrets/staging/migrate.env; set +a
docker compose -f docker-compose.staging.yml run --rm --no-deps -e DATABASE_MIGRATION_URL api \
  node apps/api/dist/cli/rotate-keys.js <status|rotate|verify> [--dry-run] [--json]

# Source checkout
cd apps/api
node --env-file-if-exists=../../.env src/cli/rotate-keys.ts <status|rotate|verify> [options]
```

Exit codes: 0 done or clean, 1 error or not clean, 2 usage, 3 stopped early by `--max-batches`.

## Verifying an installation

```sh
curl -fsS https://<host>/health                 # {"status":"ok"}: process alive (no database)
curl -fsS https://<host>/ready                  # {"status":"ready",...}: database reachable, schema current
curl -fsS https://<host>/api/v1/ops/version     # release version and commit
```

Then:

1. Sign in as the first administrator, enrol MFA, and create one center.
2. Enrol one station and scan its test card ([docs/station](../station/enrolment.md)).
3. Check the Today screen shows "Live".
4. Run `node scripts/ops/verify-audit-chain.mts --database-url <read-only url>`. It exits 0 when the
   chain verifies. `audit-chains status` shows `per_center` on a new installation.
5. Confirm monitoring receives `/api/v1/ops/metrics` (`OPS_METRICS_TOKEN`) and the synthetic check runs
   ([monitoring](../ops/monitoring/README.md)).

`scripts/ops/stack-smoke.sh` automates the edge checks (routing, cache headers, HSTS, CSP, rolling
release and rollback) against a compose stack.

## Updates and rollback

`BKL_IMAGE=<image@digest> scripts/ops/rolling-deploy.sh -f docker-compose.staging.yml` does the
following:

1. runs the migrations
2. starts a second API container on the new image and waits for `/ready`
3. publishes the new web build
4. stops the old container

Rollback is the same command with the previous digest (≤ 15 min, NFR-093). Rules, windows and the
release log are in [release](../ops/release/README.md) and runbooks
[RB-03/RB-04](../ops/runbooks/README.md#rb-03-deploy-a-release).

**Upgrading to the release with migration 0160 (per-center audit chains).** Deploy as usual: the
migration is expand-only and the database stays in `global` chain mode, so rolling back to the
previous image still works. Then run `audit-chains enable` in a quiet window
([audit chains](#audit-chains-per-center-hash-chains)). **From that moment there is no rollback
below migration 0160**: a release older than 0160 cannot append audit rows any more, so a problem
after the switch is fixed forward (a new release), not by redeploying an older image. Record the
switch time in the release log.

## Production checklist

- [ ] `NODE_ENV=production` and `BASE_URL` set to the https origin. `TRUST_PROXY` matches the proxy.
- [ ] The API connects as `bkl_api` with `DATABASE_APP_ROLE=bkl_app`. The owner URL is given only to
      the migrate job.
- [ ] PostgreSQL is not reachable from the internet. Data checksums are on. TLS is used if the database
      is on another host.
- [ ] Secrets are in the secret manager with two named holders. `CREDENTIAL_PEPPER` and
      `DATA_ENCRYPTION_KEY` are escrowed for restore.
- [ ] TLS 1.2+ and HSTS are on. The SSE route is unbuffered. Proxy timeouts are over 15 s. Imports allow
      7 MiB.
- [ ] The web root is served with the cache rules above. `station-sw.js` is revalidated. Old hashed
      bundles are kept across releases.
- [ ] `API_DOCS_IN_PRODUCTION` is unset, unless it was decided otherwise.
- [ ] The first HQ Administrator is created and `BOOTSTRAP_ADMIN_*` is removed from the environment.
- [ ] `audit-chains status` shows `per_center` (new installation), or `enable` is planned for a quiet
      window after every instance runs the release (upgrade). The release log records the switch.
- [ ] `DATABASE_POOL_ACQUIRE_TIMEOUT_MS` / `DATABASE_POOL_READ_ACQUIRE_TIMEOUT_MS` are below the edge
      and station timeouts. `*_PREVIOUS` key variables are unset outside a rotation window.
- [ ] Pool sizing for the planned number of API instances fits the database's `max_connections`
      ([scaling out](#scaling-out)).
- [ ] Backups run and the first restore drill has passed ([restore](../ops/restore/README.md)).
- [ ] Monitoring, alert routing and the synthetic check are live. `OPS_METRICS_TOKEN` is set on both
      sides.
- [ ] The settings are reviewed with BKL ([settings reference](../admin/settings-reference.md)).

## Decisions still open

These are **BKL-pending**. Do not treat the proposals as decided:

- hosting region and provider (OQ-031)
- RPO and RTO targets (OQ-033)
- key holders (OQ-034)
- contacts and escalation (OQ-049)
- center hours and maintenance windows (OQ-017, OQ-054)

The status of each is kept in [docs/ops](../ops/README.md#status-of-decisions-this-handbook-depends-on).
