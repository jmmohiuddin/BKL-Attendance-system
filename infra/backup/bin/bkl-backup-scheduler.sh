#!/usr/bin/env bash
# Container scheduler for the compose backup service (staging / single-host Package A). Runs the
# nightly dump + retention at BACKUP_DAILY_AT (default 02:30) in BACKUP_SCHEDULE_TZ (default
# Asia/Dhaka), every day, forever. Production hosts use the systemd timers in ../systemd instead.
# A failed run is logged and reported through metrics/heartbeat; the loop continues.
set -o errexit -o nounset -o pipefail
BKL_SCRIPT_NAME="bkl-backup-scheduler"
# shellcheck source=../lib/common.sh
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/../lib" && pwd)/common.sh"
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
at="${BACKUP_DAILY_AT:-02:30}"
tz="${BACKUP_SCHEDULE_TZ:-Asia/Dhaka}"
[[ "$at" =~ ^([01][0-9]|2[0-3]):[0-5][0-9]$ ]] || bkl_die "BACKUP_DAILY_AT must be HH:MM"

while true; do
  now="$(date +%s)"
  next="$(TZ="$tz" date -d "today $at" +%s)"
  ((next > now)) || next="$(TZ="$tz" date -d "tomorrow $at" +%s)"
  bkl_info "next backup at $(TZ="$tz" date -d "@$next" '+%Y-%m-%d %H:%M %Z')"
  sleep $((next - now))
  if "$here/bkl-backup-dump.sh"; then
    "$here/bkl-backup-retention.sh" --kind dumps || bkl_warn "retention failed"
  else
    bkl_warn "nightly dump failed; BklBackupFailed / BklBackupTooOld will alert"
  fi
done
