#!/bin/sh
set -eu
# Run from repository root. Pausing app keeps metadata and files consistent.
out="${1:-backup-$(date +%Y%m%d-%H%M%S)}"
umask 077
mkdir -p "$out"
docker compose stop app
trap 'docker compose start app >/dev/null' EXIT INT TERM
docker compose exec -T db pg_dump -U sabar -d sabar -Fc > "$out/database.dump"
docker compose run --rm --no-deps -T app tar -C /app/backend/storage/private_berkas -czf - . > "$out/files.tar.gz"
printf 'Backup complete: %s\n' "$out"
