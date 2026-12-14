#!/bin/bash
# Phase 0 backup helper. The 30-daily / 12-monthly retention test is Phase 7.
# --dry-run prints what would be dumped and does not print passwords.
set -euo pipefail

dry_run=0
if [[ "${1:-}" == "--dry-run" ]]; then
  dry_run=1
fi

project="${COMPOSE_PROJECT_NAME:-instacertify-dev}"
stamp="$(date -u +%Y%m%dT%H%M%SZ)"
out_dir="${BACKUP_DIR:-./backups}"

echo "Project: ${project}"
echo "Would dump Twenty database 'default' and Hub database 'hub' to ${out_dir}/${stamp}/"

if [[ "$dry_run" -eq 1 ]]; then
  echo "Dry run only. No dump was taken."
  exit 0
fi

mkdir -p "${out_dir}/${stamp}"
compose=(docker compose -f infra/docker-compose.yml --env-file .env)

"${compose[@]}" exec -T db pg_dump -U "${PG_DATABASE_USER:-postgres}" --dbname default > "${out_dir}/${stamp}/twenty.sql"
"${compose[@]}" exec -T db pg_dump -U "${PG_DATABASE_USER:-postgres}" --dbname hub > "${out_dir}/${stamp}/hub.sql"
echo "Wrote ${out_dir}/${stamp}/twenty.sql and hub.sql"
