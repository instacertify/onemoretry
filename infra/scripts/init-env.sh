#!/bin/bash
# Writes .env from .env.example when .env is missing, and fills the two
# Twenty secrets if they are still placeholders. Never prints secret values.
# You still type SEED_ADMIN_PASSWORD yourself.
set -euo pipefail

root="$(cd "$(dirname "$0")/../.." && pwd)"
example="$root/.env.example"
target="$root/.env"

if [[ ! -f "$example" ]]; then
  echo "Missing $example" >&2
  exit 1
fi

if [[ ! -f "$target" ]]; then
  cp "$example" "$target"
  echo "Created .env from .env.example"
else
  echo ".env already exists. Placeholders will be filled only where they are still the example text."
fi

replace_placeholder() {
  local key="$1"
  local placeholder="$2"
  local value="$3"
  if grep -q "^${key}=${placeholder}$" "$target"; then
    # Use a delimiter that cannot appear in hex or base64 output.
    local escaped="${value//\\/\\\\}"
    escaped="${escaped//&/\\&}"
    sed -i "s|^${key}=${placeholder}$|${key}=${escaped}|" "$target"
    echo "Filled ${key}"
  fi
}

replace_placeholder "PG_DATABASE_PASSWORD" "replace_me_with_openssl_rand_hex_32" "$(openssl rand -hex 32)"
replace_placeholder "ENCRYPTION_KEY" "replace_me_with_openssl_rand_base64_32" "$(openssl rand -base64 32)"
replace_placeholder "VAULT_KEY" "" "$(openssl rand -base64 32)"

echo "Open .env and set SEED_ADMIN_PASSWORD. Do not commit .env."
