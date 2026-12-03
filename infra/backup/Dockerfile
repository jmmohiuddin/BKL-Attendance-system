# Backup runner image (WP-H4): PostgreSQL 16 client tools + age + AWS CLI for off-site copies.
# Used by the `backup` service in docker-compose.staging.yml; production may run the same scripts
# from systemd timers on a backup host (infra/backup/systemd).
# hadolint global ignore=DL3008
FROM postgres:16-bookworm

RUN apt-get update \
 && apt-get install -y --no-install-recommends age awscli ca-certificates curl tzdata \
 && rm -rf /var/lib/apt/lists/* \
 && groupadd --system --gid 10001 bkl-backup \
 && useradd --system --uid 10001 --gid bkl-backup --home-dir /var/lib/bkl-backup --shell /usr/sbin/nologin bkl-backup \
 && mkdir -p /var/lib/bkl-backup /var/lib/node_exporter/textfile \
 && chown bkl-backup:bkl-backup /var/lib/bkl-backup /var/lib/node_exporter/textfile

COPY --chmod=0755 bin/ /opt/bkl/infra/backup/bin/
COPY --chmod=0644 lib/ /opt/bkl/infra/backup/lib/

USER bkl-backup
WORKDIR /var/lib/bkl-backup
# The scripts are on PATH so runbooks can call them directly (docker compose exec backup bkl-backup-dump.sh).
ENV BACKUP_REPO_DIR=/var/lib/bkl-backup \
    BACKUP_METRICS_DIR=/var/lib/node_exporter/textfile \
    PATH=/opt/bkl/infra/backup/bin:$PATH
ENTRYPOINT ["/opt/bkl/infra/backup/bin/bkl-backup-scheduler.sh"]
