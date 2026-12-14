#!/bin/bash
# Creates the Hub database on a fresh Postgres volume.
# Twenty keeps using the database named in POSTGRES_DB (default: default).
set -euo pipefail

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres -tc \
  "SELECT 1 FROM pg_database WHERE datname = 'hub'" | grep -q 1 \
  || psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres -c "CREATE DATABASE hub"

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname hub -c \
  "CREATE SCHEMA IF NOT EXISTS hub"
